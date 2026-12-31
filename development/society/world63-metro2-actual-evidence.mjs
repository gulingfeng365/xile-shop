// Current formal metro2 positive receipt reader; no route, fares, seat, movement or attendance grant.
import {metro2Link,metro2Sample,metro2SampleAtMotion} from '../../site/city2d-corridors.js';
export const actualMetro2Authority=Symbol('verified own metro2 receipt read');
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,S=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x===x.trim(),R=x=>typeof x==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(x);
const parse=x=>{try{return JSON.parse(x)}catch{return null}};
const F=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
const K=x=>x&&S(x.uid)&&S(x.cid)&&N(x.generation,1)&&['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(x.epochId)&&N(x.epochAt,1);
const flags={source:'actual-original-metro2-receipts-v1',complete:false,physicalPosition:null,displayAuthority:false,authorizesMovement:false,authorizesSeat:false,authorizesAttendance:false,authorizesPay:false};
const scope=async q=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(['xile-world63-visual-return:v1',q.epochId,q.epochAt,q.uid,q.generation])))),b=>b.toString(16).padStart(2,'0')).join('');
async function head(db,q){const [e,w]=await Promise.all([F(db,epochSQL),F(db,"SELECT version,json_extract(body,'$.now') AS now,json_extract(body,'$.format') AS format FROM society_world WHERE singleton=1")]);if(e?.request_id!==q.epochId||e.world_ms!==q.epochAt||w?.format!==2||!N(w.version,1)||!N(w.now))return null;const p=await F(db,"SELECT e.body,e.revision FROM society_entities e JOIN users u ON u.id=e.entity_id WHERE e.kind='people' AND e.entity_id=? AND e.revision<=?",q.uid,w.version),v=parse(p?.body);if(!v||v.cid!==q.cid||v.generation!==q.generation||v.deceased===true||v.lifeStatus==='deceased'||v.incident?.stage==='dead')return null;return {w,p,v}}
async function receipt(db,q,id,version){if(!R(id))return null;const r=await F(db,'SELECT command,request_id,version,world_ms,delta FROM society_receipts WHERE actor=? AND request_id=? AND version<=?',q.uid,id,version);const c=parse(r?.command);return r&&r.delta===0&&r.request_id===id&&c?.request===id&&c.type==='metro2'&&N(r.world_ms)&&N(r.version,1)?{r,c}:null}
function exact(j,q,hash,clock,w){
 if(!j||j.cid!==q.cid||j.generation!==q.generation||j.worldScope!==hash||j.motionProtocol!=='world63-dual-phase-v1'||!R(j.boardRequest)||!N(j.boardedWorldMs)||j.boardedWorldMs>w.now||!N(j.boardedMotionMs)||j.boardedMotionMs>clock.motionMs||!N(j.depart,1)||!N(j.until,1)||j.depart>=j.until||!metro2Link(j.from,j.to))return false;
 const original=metro2Sample(j.depart-1),docked=metro2SampleAtMotion(j.boardedMotionMs);
 return original&&original.id===j.id&&original.depart===j.depart&&original.until===j.until&&original.from===j.from&&original.to===j.to&&docked?.id===j.id&&docked.from===j.from&&docked.to===j.to&&docked.docked===true&&docked.doors>=.8;
}
async function board(db,q,j,head,clock,hash){
 if(!exact(j,q,hash,clock,head.w))return null;
 const b=await receipt(db,q,j.boardRequest,head.w.version);
 return b&&b.c.op==='board'&&b.c.service===j.id&&b.c.from===j.from&&b.c.to===j.to&&b.r.world_ms===j.boardedWorldMs?b.r:null;
}
export function createActualMetro2Evidence({readClock}={},authority){
 if(authority!==actualMetro2Authority||typeof readClock!=='function')return null;
 return Object.freeze({async read(db,q,token){if(token!==actualMetro2Authority||!K(q))return null;try{
  const h=await head(db,q);if(!h)return null;const clock=await readClock(),hash=await scope(q);let metro=null,metroArrival=null;
  if(clock?.protocol==='world63-dual-phase-v1'&&clock.paused===false&&N(clock.worldMs)&&clock.worldMs>=h.w.now&&N(clock.motionMs)&&N(clock.motionMs*50)){
   const j=h.v.metro2Journey,b=j&&await board(db,q,j,h,clock,hash),time=clock.motionMs*50;
   if(b)metro={stage:time<j.depart?'boarded-awaiting-departure':time<j.until?'in-transit':'awaiting-actual-arrival-confirmation',service:j.id,from:j.from,to:j.to,boardReceiptVersion:b.version};
   const a=h.v.metro2History,c=a&&await board(db,q,a,h,clock,hash);
   if(c&&R(a.arrivalRequest)&&N(a.at)&&a.at>=a.boardedWorldMs&&a.at<=h.w.now&&N(a.confirmedMotion)&&a.confirmedMotion>=a.boardedMotionMs&&a.confirmedMotion<=clock.motionMs&&a.confirmedMotion*50>=a.until){
    const r=await receipt(db,q,a.arrivalRequest,h.w.version);
    if(r&&r.c.op==='arrive'&&r.c.service===a.id&&r.r.version>c.version&&r.r.world_ms===a.at)metroArrival={stage:'station-arrival-confirmed',service:a.id,station:a.to,arrivalWorldMs:a.at,receiptVersion:r.r.version,historicalReceipt:true,subsequentStationExitUnverified:true};
   }
  }
  const again=await head(db,q);if(!again||again.w.version!==h.w.version||again.w.now!==h.w.now||again.p.revision!==h.p.revision||again.p.body!==h.p.body)return null;
  return {contract:'actual-metro2-evidence-v1',metro,metroArrival,worldVersion:h.w.version,worldMs:h.w.now,...flags};
 }catch{return null}}});
}
