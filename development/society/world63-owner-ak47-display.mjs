// A private fantasy cosmetic with a finite budget for harmless local footlights.
import {authorizeWorld63,ownerAk47DisplayPath} from './world63-auth-entry.mjs';
import {allowsOwnerAk47Config,readWorld63OwnerCollection} from './world63-owner-cosmetic.mjs';
import {readAuthority} from './authority-read.mjs';
import {readState} from './storage.mjs';
import {readWorld63Epoch,world63VisualReturnScope} from './world63-visual-return.mjs';
import {validWorld63} from './world63-boundary.mjs';
import {blocker,lakeFooting} from '../../site/city2d-geometry.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {inCustody} from '../../site/city2d-law.js';
import {coastSea} from '../../site/city2d-coast-ferry.js';

const total=24,type='owner-ak47-display:v1',ops=new Set(['equip','stow','cue']);
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(s);
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
const json=(data,status=200,extra)=>Response.json(data,{status,headers:{...headers,...extra}});
const absent=()=>json({error:'未开放。'},404);
const unavailable=()=>json({error:'当前无法核对正式光效状态。'},503);
const reject=error=>json({error},409);
const scopeOK=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
let world;
export function ak47FootlightSurface(snapshot,at){
 if(at?.room!=='street'||!safe(at.x)||!Number.isSafeInteger(at.y)||coastSea(at.x,at.y))return false;
 world??=expand(region(simulate(0)),0,()=>{});
 world.syncFronts(snapshot.firms);
 const tile=world.at(at.x,at.y);
 return Boolean(tile&&!lakeFooting(tile,at.x,at.y)&&!blocker('street',at.x,at.y,world,true));
}
const living=p=>p&&typeof p==='object'&&!p.suspended&&!p.incident&&p.health!==0&&
 p.lifeStatus!=='deceased'&&p.deceased!==true&&!inCustody(p.armory?.case);
const travelling=p=>p.ride||p.tram||p.railJourney||p.metro2Journey||p.busRide||p.coastRide;
const finishTravel='请先结束当前交通行程，再到干燥地面显示光效。';
const initial=(uid,cid,scope)=>({uid,cid,scope,remaining:total,used:0,equipped:false});
const same=(r,{uid,cid,scope})=>uid===r?.uid&&cid===r.cid&&scope===r.scope&&
 safe(r.remaining)&&safe(r.used)&&r.remaining+r.used===total&&typeof r.equipped==='boolean';
const response=(r,available,replay=false,cue=false)=>json({source:type,scope:r.scope,
 remaining:r.remaining,equipped:r.equipped,available,replay,cue});

async function input(request){
 try{
  if(request.headers.get('Content-Type')!=='application/json'||!request.body)return null;
  const reader=request.body.getReader(),d=new TextDecoder('utf-8',{fatal:true});
  let bytes=0,s='';
  for(;;){
   const {value,done}=await reader.read();
   if(done)break;
   bytes+=value.byteLength;
   if(bytes>250){void reader.cancel().catch(()=>{});return null}
   s+=d.decode(value,{stream:true})
  }
  const p=JSON.parse(s+d.decode());
  return p&&Object.keys(p).length===3&&ops.has(p.op)&&uuid(p.requestId)&&scopeOK(p.scope)?p:null
 }catch{return null}
}

export function ownerAk47Display({surface=ak47FootlightSurface,now=()=>Date.now()}={}){
 return async (request,env)=>{
  try{
   const url=new URL(request.url);
   if(url.pathname!==ownerAk47DisplayPath||url.search||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1')return absent();
   if(request.headers.get('X-Xile-Map-Mode')!=='national-63')return absent();
   const uid=await authorizeWorld63(request,env);
   if(typeof uid!=='string')return uid;
   if(!allowsOwnerAk47Config(env,uid))return absent();
   if(!['GET','POST'].includes(request.method))return json({error:'请求方法不支持。'},405,{Allow:'GET, POST'});
   const writing=request.method==='POST';
   if(writing&&request.headers.get('Origin')!==url.origin)return absent();
   const p=writing?await input(request):null;
   if(writing&&!p)return json({error:'光效请求无效。'},400);
   const db=env.XILE_DB,q=(stmt,...args)=>db.prepare(stmt).bind(...args);
   for(let tryAgain=0;tryAgain<3;tryAgain++){
    const entitlement=await readWorld63OwnerCollection(env,uid);
    if(!entitlement)return absent();
    const scope=entitlement.scope,a=await readAuthority(env,uid);
    if(!a.ok)return unavailable();
    const {state,version}=await readState(db);
    if(version!==a.world.version)continue;
    if(state?.now!==a.world.processedMs||state.format!==2||!validWorld63(state))return unavailable();
    const actor=Object.hasOwn(state.people??{},uid)?state.people[uid]:null;
    if(!living(actor))return absent();
    const native=Object.hasOwn(actor,'cid'),cid=native?actor.cid:null;
    if(native&&(typeof cid!=='string'||!cid||cid!==env.WORLD63_OWNER_AK47_CID)||
       !native&&(env.WORLD63_OWNER_AK47_CID!==undefined||(actor.generation??1)!==1))return absent();
    const epoch=await readWorld63Epoch(db);
    if(scope!==await world63VisualReturnScope(db,uid,actor,epoch))return absent();
    const first=initial(uid,cid,scope),old=state.ownerAk47Display;
    if(old!==undefined&&!same(old,first))return absent();
    const record=old??first,available=a.clock.paused===false;
    if(!p)return response(record,available);
    if(p.scope!==scope||!available)return reject('请先核对当前角色与世界状态。');
    const receiptKey=type+':'+p.requestId,command=JSON.stringify({type,op:p.op,scope});
    const receipt=await q('SELECT command,delta,version FROM society_receipts WHERE actor=? AND request_id=?',uid,receiptKey).first();
    if(receipt){
     if(receipt.command!==command||receipt.delta!==0||!safe(receipt.version)||receipt.version>version)
      return reject('此请求编号不能再用于该操作。');
     return response(record,true,true,false);
    }
    const next={...record},cue=p.op==='cue';
    if(cue){
     if(!record.equipped||!record.remaining)return reject('尚未装备或光效次数已用完。');
     if(travelling(actor))return reject(finishTravel);
     if(actor.assignment||actor.swimming?.active===true)return reject('只能在人物脚下的干燥地面显示光效。');
     const stamp=now();
     const at=await q('SELECT room,x,y,vehicle FROM society_presence WHERE actor=? AND seen>? AND seen<=?',
      uid,stamp-3000,stamp).first();
     if(at?.vehicle===1)return reject(finishTravel);
     if(at?.vehicle!==0||!surface(state,at))return reject('请到已同步的干燥地面再试。');
     next.remaining--;next.used++;
    }else next.equipped=p.op==='equip';
    // Atomic receipt+single-column update uses the existing society_guard CAS.
    // No entity or wallet rewrite and no reset of this item's durable budget.
    try{
     await db.batch([
      q('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)',uid,receiptKey,command,0,version+1,a.clock.worldMs),
      q("UPDATE society_world SET version=?,body=json_set(body,'$.ownerAk47Display',json(?)) WHERE singleton=1",
       version+1,JSON.stringify(next))
     ]);
     return response(next,true,false,cue)
    }catch(e){
     if(!/society_conflict|UNIQUE constraint/.test(e.message))throw e
    }
   }
   return reject('同步状态已变化，请重试以核对，不会重复扣次。');
  }catch{return unavailable()}
 }
}
