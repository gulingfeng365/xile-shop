// One private, serial scene owner per trial. The host owns waitUntil and
// readSurface. No client-selected identity, map, clock, scheduler or proof.
import {createLakePatrol} from './world63-lake-patrol.mjs';
import {hash,processWorld} from './worker.mjs';
import {existingWorld63} from './world63-boundary.mjs';
import {sceneCondition} from './player-scene-condition.mjs';
import {waterClockRunning} from './world63-water-hazard.mjs';
import {lakeFooting} from '../../site/city2d-geometry.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {occupiedLanding,pedestrianVehicleBlocked} from '../../site/city2d-traffic.js';

const natural=n=>Number.isSafeInteger(n)&&n>=0;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const response=(obj,status=200)=>Response.json(obj,{status,headers:{
 'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});
const reject=(code,status=409)=>response({ok:false,code},status);
const directions=new Set(['west','east','north','south','hold']);
const bodyOk=b=>b&&[b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&
 Math.abs(b.c*b.c+b.s*b.s-1)<.0001&&b.halfLength>0&&b.halfWidth>0;
async function readIntent(req){
 if(!req.body)return null;
 const r=req.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let n=0,s='';
 try{
  for(;;){
   const {done,value}=await r.read();
   if(done)break;
   n+=value.byteLength;
   if(n>256){await r.cancel();return null}
   s+=decoder.decode(value,{stream:true});
  }
  const m=JSON.parse(s+decoder.decode());
  if(!m||!natural(m.sequence)||Array.isArray(m))return null;
  if(m.op==='steer'&&directions.has(m.direction)&&Object.keys(m).length===3)return m;
  if(['help','disconnect'].includes(m.op)&&Object.keys(m).length===2)return m;
 }catch{}
 return null;
}

export async function createPrivateLakeService({world,db,trial,sessionActor,readSurface,sleep=pause}={}){
 if(!world?.at||!db?.prepare||typeof sessionActor!=='function'||typeof readSurface!=='function'||!trial)return null;
 const revision=world.busGroundRevision?.()??0;
 const sameGround=()=>(world.busGroundRevision?.()??0)===revision;
 const geometry=JSON.stringify(['apricot-city-v2/verified-frame/1',revision,apricotLines,apricotTiming]);
 const digest=await hash(geometry);
 const {uid,cid,generation}=trial;
 const trusted=a=>a?.ok&&a.uid===uid&&a.cid===cid&&a.generation===generation&&
  waterClockRunning(a.clock)&&natural(a.clock.motionMs)&&sameGround();
 let active=null,lastReason=null;
 const pose=async a=>db.prepare(`SELECT m.seq,m.motion_ms,m.x,m.y,m.receipt,e.body FROM world63_bus_motion m
  JOIN society_entities e ON e.entity_id=m.uid AND e.kind='people'
  JOIN society_world w ON w.singleton=1 AND e.revision<=w.version
  WHERE m.uid=? AND m.cid=? AND m.generation=? AND m.world_epoch=? AND m.topology=? AND m.revision=?
   AND m.lease IS NULL AND w.version=?`).bind(uid,cid,generation,a.worldEpoch,digest,a.clock.revision,a.expectedVersion).first();
 const path=async(a,from,to)=>{
  const f={actor:{uid,cid,generation},epoch:a.epoch,clock:a.clock,expectedVersion:a.expectedVersion};
  const s=await readSurface(f,null);
  if(!sameGround()||s?.complete!==true||s.epoch!==a.worldEpoch||s.revision!==a.clock.revision||
     s.motionMs!==a.clock.motionMs||s.worldVersion!==a.expectedVersion||!natural(s.version)||
     !Array.isArray(s.bodies)||!s.bodies.every(bodyOk))return false;
  return !occupiedLanding(s.bodies,to.x,to.y)&&!pedestrianVehicleBlocked(s.bodies,from.x,from.y,to.x,to.y);
 };
 // A physical tick samples a real processWorld evaluation. If that evaluation
 // made no persistent changes, keep the older head for the SQL comparison.
 async function frame(owner){
  const {req,env,epoch}=owner;
  const first=await sessionActor(req,env);
  if(!trusted(first)||first.worldEpoch!==epoch||active!==owner)return null;
  const clock=(await processWorld({...env,[existingWorld63]:true},uid)).trafficClock;
  const fresh=await sessionActor(req,env);
  if(!trusted(fresh)||fresh.worldEpoch!==epoch||active!==owner||!waterClockRunning(clock)||
     !natural(clock.motionMs)||[first.clock,fresh.clock].some(c=>c.revision!==clock.revision||c.rate!==clock.rate)||
     clock.motionMs<first.clock.motionMs||clock.motionMs>fresh.clock.motionMs||
     clock.worldMs<first.clock.worldMs||clock.worldMs>fresh.clock.worldMs)return null;
  const head=await db.prepare("SELECT json_extract(body,'$.now') AS at FROM society_world WHERE singleton=1 AND version=?")
   .bind(fresh.expectedVersion).first();
  if(!natural(head?.at)||head.at>clock.worldMs)return null;
  return {...fresh,clock,lakeTick:{persistedAt:head.at,evaluatedAt:clock.worldMs,session:owner.session,
   current:()=>active===owner&&sameGround()}};
 }
 const advance=createLakePatrol({world,db,trial,digest,clearPath:path,sessionActor:async ticket=>ticket});
 if(!advance)return null;
 async function run(owner){
  let reason='window-ended';
  try{
   // Bound each host task. A later request reuses the committed cursor.
   for(let n=0;n<100&&active===owner;n++){
    await sleep(150);
    if(active!==owner)return;
    const a=await frame(owner);
    if(!a){reason='scene-changed';break}
    const delta=a.clock.motionMs-owner.motion;
    if(delta<100){if(delta<0){reason='clock-regressed';break}continue}
    const input=owner.input;
    const movement=owner.help?'help':a.clock.motionMs-input.at<=1000?input.direction:'hold';
    const direction=delta>250?'resume':movement;
    const result=await advance(a,owner.env,{direction,sequence:owner.seq+1});
    if(!result.ok){reason=result.code;break}
    owner.motion=a.clock.motionMs;owner.seq=result.sequence;
    if(result.assist==='returning')owner.help=true;
    if(result.assist==='ashore'||result.zone==='dry'&&owner.wet){reason='ashore';break}
    if(result.zone!=='dry')owner.wet=true;
   }
  }catch{reason='tick-unavailable'}
  finally{if(active===owner){active=null;lastReason=reason}}
 }
 return async function handle(req,env,ctx){
  try{
   const url=new URL(req.url);
   if(env?.XILE_DB!==db||url.search||url.pathname!=='/api/world/world63/lake')return reject('unavailable',404);
   if(!['GET','POST'].includes(req.method))return reject('method',405);
   if(req.method==='POST'&&(req.headers.get('origin')!==url.origin||
     req.headers.get('content-type')?.split(';')[0].trim()!=='application/json'))return reject('origin',403);
   const m=req.method==='POST'?await readIntent(req):null;
   if(req.method==='POST'&&!m)return reject('intent',400);
   const token=req.headers.get('cookie')?.split(/;\s*/).find(x=>x.startsWith('__Host-xile_session='))?.slice(20);
   if(!token)return reject('session',401);
   const session=await hash(token);
   const a=await sessionActor(req,env);
   if(!trusted(a))return reject('trial-inactive',403);
   const row=await pose(a);
   if(!row||!natural(row.x)||!natural(row.y)||!natural(row.seq)||!natural(row.motion_ms))return reject('missing-foot');
   const tile=world.at(row.x,row.y);
   if(!tile?.lake)return reject('outside-park');
   const water=lakeFooting(tile,row.x,row.y);
   if(!m){
    const p=JSON.parse(row.body);
    return response({ok:true,sequence:row.seq,x:row.x,y:row.y,zone:water?.kind??'dry',
     condition:sceneCondition(p,a.clock.worldMs,true),running:!!active,reason:active?null:lastReason,
     assisting:!!active?.help||p.sceneHazard?.lakeAssist?.receipt===row.receipt});
   }
   if(m.sequence!==row.seq)return reject('stale-control');
   if(m.op==='disconnect'){
    if(active&&active.session!==session)return reject('different-session');
    active=null;lastReason='disconnected';return response({ok:true,running:false});
   }
   if(m.op==='help'&&!water)return reject('not-in-water');
   if(active&&(active.session!==session||active.epoch!==a.worldEpoch||active.seq!==row.seq))return reject('scene-in-use');
   const input={direction:m.direction??'hold',at:a.clock.motionMs};
   if(active){
    active.input=input;
    if(m.op==='help')active.help=true;
   }else{
    if(typeof ctx?.waitUntil!=='function')return reject('no-scheduler',503);
    const auth=new Request(url,{headers:{cookie:'__Host-xile_session='+token}});
    const owner={req:auth,env,seq:row.seq,motion:row.motion_ms,epoch:a.worldEpoch,session,
     input,help:m.op==='help',wet:!!water};
    active=owner;
    try{ctx.waitUntil(run(owner))}catch{active=null;return reject('no-scheduler',503)}
   }
   return response({ok:true,running:true,sequence:row.seq},202);
  }catch{return reject('unavailable',503)}
 };
}
