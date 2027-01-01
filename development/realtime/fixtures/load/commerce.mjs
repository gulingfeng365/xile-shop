// Isolated clients submit actual R849 commands via the original HTTP
// adapter. The simulation cannot edit the world between requests.
import {parentPort,workerData} from 'node:worker_threads';
import {ownerFixture} from '../owner.mjs';
import {societyReceipt} from '../../src/receipts.mjs';
import {quote} from '../../../society/model.mjs';
import {code,slots,now,metrics,buyer} from './scenarios.mjs';

function countReads(env){
 const db=env.XILE_DB;
 const totals={statements:0,batches:0,rowsReturned:0,reads:0};
 const wrap=p=>new Proxy(p,{get(target,key){
  if(key==='bind')return (...a)=>wrap(target.bind(...a));
  if(!['first','all','run'].includes(key))return target[key];
  return (...args)=>{
   totals.statements++;
   const result=target[key](...args);
   if(key==='first'){totals.reads++;totals.rowsReturned+=Number(result!=null)}
   if(key==='all'){totals.reads++;totals.rowsReturned+=result.results.length}
   return result;
  };
 }});
 env.XILE_DB={prepare:sql=>wrap(db.prepare(sql)),batch:s=>{totals.batches++;return db.batch(s)}};
 return totals;
}
export async function shopTrial(scenario,n,duration){
 const roster=slots(scenario,n);
 const ids=roster.flatMap((role,i)=>buyer(role,i)?[i]:[]);
 if(!ids.length)throw Error('missing customers');
 const indices=new Map(ids.map((slot,i)=>[slot,i]));
 const shop=slot=>roster[slot]==='control'?18:6,merchants=[...new Set(ids.map(shop))];
 const supply=256+Math.ceil(duration/1000),deposit=2000;
 const w=await ownerFixture(ids.length,{balance:deposit,configure:s=>{
  for(const k of merchants){
   const f=s.firms[k];f.stock=supply;f.cash=7000;
  }
 }});
 const initial=await w.read(),reads=countReads(w.env);
 const changes=()=>w.db.prepare('SELECT total_changes() n').get().n;
 const init=changes();
 const stats={...metrics(['http','lookups']),accepted:0,replayed:0,rejected:0,verified:0};
 const command=(slot,request)=>{
  if(!indices.has(slot)||typeof request!=='string'||!request.startsWith('basket-'+slot+'-')||
    !/^basket-\d{1,4}-[1-9]\d{0,6}$/.test(request))return null;
  const firm=shop(slot);
  return {type:'shop',firm,price:quote(initial.state.firms[firm]),request};
 };
 const lookup=societyReceipt({db:w.env.XILE_DB,
   authorize:c=>w.users[indices.get(c.actor.slot)]?.id,
   belongs:({actor,uid,id})=>actor.world==='world63'&&actor.epoch==='trial'&&actor.life===1&&
    actor.alias===code(actor.slot)&&uid===w.users[indices.get(actor.slot)]?.id&&!!command(actor.slot,id)});
 async function perform({kind,slot,request}){
  const body=command(slot,request);
  if(!body)return {state:'denied'};
  const start=now();
  if(kind==='check'){
   const result=await lookup({actor:{world:'world63',epoch:'trial',life:1,alias:code(slot),slot}},body);
   stats.lookups.add(now()-start);if(result.state==='settled')stats.verified++;
   return result;
  }
  if(kind!=='order')return {state:'denied'};
  const response=await w.send(indices.get(slot),body);
  stats.http.add(now()-start);
  if(!response.ok){stats.rejected++;return {state:'denied',status:response.status}}
  const r=await response.json();
  if(r.replay)stats.replayed++;else stats.accepted++;
  return {state:'received',replay:!!r.replay};
 }
 async function report(){
  const writes=changes()-init,after=await w.read();
  const receipts=w.db.prepare("SELECT actor, COUNT(*) n, SUM(-delta) amount FROM society_receipts WHERE request_id LIKE 'basket-%' GROUP BY actor").all();
  const bank=w.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?');
  const byUser=new Map(receipts.map(q=>[q.actor,q]));
  const shops=merchants.map(firm=>({firm,sold:initial.state.firms[firm].stock-after.state.firms[firm].stock,
   credited:after.state.firms[firm].cash-initial.state.firms[firm].cash,receipts:0,debited:0}));
  let bought=0,paid=0;
  for(const [slot,index] of indices){
   const {id}=w.users[index],r=byUser.get(id)??{n:0,amount:0},f=shops.find(s=>s.firm===shop(slot));
   if(bank.get(id).deposit!==deposit-r.amount||
    (after.state.people[id].bag[6]||0)!==(initial.state.people[id].bag[6]||0)+r.n)
    throw Error('payment or bag mismatch');
   f.receipts+=r.n;f.debited+=r.amount;bought+=r.n;paid+=r.amount;
  }
  if(bought!==stats.accepted||after.version!==initial.version+bought||
     shops.some(s=>s.sold!==s.receipts||s.credited!==s.debited))throw Error('receipt imbalance');
  return JSON.parse(JSON.stringify({...stats,shops,bought,paid,users:ids.length,customers:receipts.length,
    db:{...reads,writes},cpuUs:process.threadCpuUsage()}));
 }
 return {perform,report,close:()=>w.close()};
}

if(workerData?.commerce===true){
 const {scenario,n,duration}=workerData;
 const owner=await shopTrial(scenario,n,duration);
 let queue=Promise.resolve();
 parentPort.on('message',q=>{
  queue=queue.then(async()=>{
   if(q.kind==='end'){owner.close();parentPort.close();return}
   const result=q.kind==='summary'?await owner.report():await owner.perform(q);
   parentPort.postMessage({id:q.id,result});
  }).catch(e=>{throw e});
 });
 parentPort.postMessage({id:0,result:true});
}
