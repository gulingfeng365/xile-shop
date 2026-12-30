// A per-request view of the authenticated operator register, account and
// transport card. It stages one event in memory. Only a successful, matched
// scene change can bring that event to commitCharge.
import {commitCharge,publicFirm} from './posting.mjs';
import {ensure,whole,period,validCarrier,normalize,ticketPrice,firmFor} from './economy.mjs';
import {viewAccount} from './statement.mjs';
import {airRun} from '../air/schedule.mjs';
import {airLeg} from './economy.mjs';
import {flightDesk} from './flight-desk.mjs';

const account=`SELECT
 (SELECT deposit FROM bank_accounts WHERE user_id=?1 AND frozen=0) AS balance,
 (SELECT revision FROM world63_transit_cards_v1 WHERE scope=?2) AS revision,
 (SELECT state FROM world63_transit_cards_v1 WHERE scope=?2) AS card,
 (SELECT json_group_array(json_object('id',CAST(f.entity_id AS INTEGER),
  'city',json_extract(f.body,'$.city'),'name',json_extract(f.body,'$.name'),
  'sector',json_extract(f.body,'$.sector'),'open',json_extract(f.body,'$.open'),
  'hiring',json_extract(f.body,'$.hiring'),
  'sealed',COALESCE(json_extract(f.body,'$.sealed'),0),'cash',json_extract(f.body,'$.cash')))
  FROM society_entities f WHERE ${publicFirm}) AS firms`;
const token=()=> 'mobility/'+crypto.randomUUID();
const reject=notice=>({payable:false,notice});
const terms=(leg,price,firm)=>{
 const {amount,base,transfer,cap,currency}=price;
 const notice=firm.name+' · '+(leg.trial?'原试运行免票':amount?'确认后从游戏存款支付':'本次免付');
 return {payable:true,amount,base,transfer,cap,currency,free:amount===0,notice};
};
const absent=()=>({ok:false});

export async function openCommerce({db,key,user,subject,clock,record,action,version,rights,ground}){
 const state=await db.prepare(account).bind(user,key).first();
 ensure(state&&whole(version)&&whole(clock.motionMs)&&whole(clock.worldMs));
 const epoch=subject.epochId+'/'+subject.epochAt;
 const context={month:period(clock.worldMs),motionMs:clock.motionMs,worldMs:clock.worldMs};
 const card=state.card?JSON.parse(state.card):null,available=whole(state.balance)?state.balance:null;
 const revision=state.revision??0;
 const firms=new Map(JSON.parse(state.firms).map(f=>[f.id,f]));
 const firmAt=city=>firms.get(firmFor(city));
 const enabled=city=>validCarrier(firmAt(city),city);
 let pending=null;
 function stage(fields){
  ensure(!pending&&!clock.paused);
  pending={event:token(),...context,...fields};
  return pending;
 }
 function evaluate(request){
  if(!request)return reject('缺少车次。');
  const leg=normalize(request);
  const firm=firms.get(leg.firm);
  if(!validCarrier(firm,leg.originCity))return reject('承运单位暂不受理新行程。');
  const price=ticketPrice(leg,{card,month:context.month,nowMs:clock.motionMs,journey:record?.metroMeter});
  const quote=terms(leg,price,firm);
  if(price.amount>0&&(available===null||available<price.amount))
    return {...quote,payable:false,notice:available===null?'账户不可支付。':'游戏存款不足。'};
  return {quote,leg,price};
 }
 const tickets=Object.freeze({
  quote(request){
   try{const q=evaluate(request);return q.quote??q}
   catch{return reject('无法核对本次承运和价格。')}
  },
  authorize(request){
   const {quote,leg,price}=evaluate(request);
   if(!quote||!quote.payable||pending||clock.paused||clock.motionMs>leg.departMs)return absent();
   ensure(action===(leg.mode==='air'?'air':leg.mode==='metro'?'metro':'link'));
   const q=stage({action:'ride',leg,price,cardRevision:revision});
   const {mode,service,runId,from,to}=leg;
   return {...quote,ok:true,receipt:{id:q.event,amount:price.amount,mode,service,from,to,runId}};
  }
 });
 const desk=action==='air'?await flightDesk({db,key,epoch,version,available,firmAt,enabled,clock,
   stage,staged:()=>pending,rights,record:record?.air,ground}):null;
 const checkIn=step=>{
  if(!step.ok||step.changed===false){pending=null;return}
  if(action==='air')desk.result(step);
 };
 function attach(next){
  if(!pending)return null;
  ensure(next);
  const {event,leg}=pending;
  if(pending.action==='ride'){
   let r;
   if(action==='metro'){
    r=next.metroMeter?.receipt;
    ensure(next.transit?.saved?.proof?.runId===leg.runId&&next.transit.saved.stage==='ride');
   }else if(action==='air'){
    r=next.air?.trip?.receipt;
    ensure(whole(pending.seat)&&pending.seat===next.air?.trip?.seat);
   }else r=next.link?.trip?.receipt;
   ensure(r&&r.id===event&&r.amount===pending.price.amount&&
    ['mode','runId','service','from','to'].every(k=>r[k]===leg[k]));
  }
  next.posting=event;
  const entry=pending;
  return (statement,scope,seq)=>commitCharge(db,statement,{user,key:scope,scope:key,seq,epoch},entry);
 }
 const cardSnapshot=()=>{
  const live=pending?.price?.next??card;
  return {month:context.month,spent:live?.month===context.month?live.spent:0,
   nextTransfer:live?.connection??null,at:clock.motionMs};
 };
 async function claim(id){
  if(!record||pending||clock.paused||available===null||action!=='metro'||
    typeof id!=='string'||!/^mobility\/[0-9a-f-]{36}$/.test(id))return false;
  const q=await db.prepare(`SELECT run,role,wage,contract,earned FROM world63_transit_crews_v1
    WHERE epoch=?1 AND scope=?2 AND result=?3 AND passed=1 AND paid IS NULL`).bind(epoch,key,id).first();
  if(!q?.earned||!whole(available+q.earned))return false;
  const leg=normalize(airLeg(airRun(q.run)));
  stage({action:'claim',leg,work:{amount:q.earned},job:{employerId:leg.firm,role:q.role,wage:q.wage,contractId:q.contract}});
  return true;
 }
 const statement=(city,service)=>viewAccount({db,key,epoch,clock,firmAt,cardSnapshot,enabled},city,service);
 // Private observation only; a retry can never restage a pending charge.
 return {tickets,airServices:desk?.airServices,checkIn,attach,cardSnapshot,statement,claim,hasPendingPosting:()=>pending!==null};
}
