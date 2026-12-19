// Local managed simulator only. Browser input cannot authorize an actor or
// submit position/time. Samples arrive from the trusted parent process.
import {hash} from '../development/society/worker.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {openIsolatedPublicStreetCleanup} from './cleaner-public-street-trial.mjs';

export const streetCleanupPath='/api/world/society/street-cleanup-preview';
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const actionNames=new Set(['start','claim','complete']);
export function openManagedStreetCleanup(env,config,hasIPC,{clock=()=>performance.now()}={}){
 if(config.TRIAL_PUBLIC_STREET_CLEANUP!=='managed-memory-v1')return null;
 if(config.CITY_NATIONAL!=='1'||config.TRIAL_MANAGED!=='1'||config.TRIAL_DB!==':memory:'||
    hasIPC!==true||env.SOCIETY!=='sandbox'||typeof env.db?.location!=='function'||env.db.location()!==null)
  throw Error('Expected parent-controlled memory-only street cleanup preview');
 const world=expand(region(simulate(0)),0,()=>{},true),cap=Object.freeze({});
 const model=openIsolatedPublicStreetCleanup({SOCIETY:env.SOCIETY,TRIAL_DB:config.TRIAL_DB,
  TRIAL_MANAGED:config.TRIAL_MANAGED,TRIAL_PUBLIC_STREET_CLEANUP:config.TRIAL_PUBLIC_STREET_CLEANUP},
  {world,supervisedActor:cap,managed:true});
 if(!model)throw Error('No confirmed public Works footpoint');
 const maxUnobserved=5000;
 let selected=null,issued=null,loc=null,sampledAt=-Infinity;
 const session=env.db.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?');
 const fresh=()=>{
  const wall=clock();
  return loc&&Number.isFinite(wall)&&wall>=sampledAt&&wall-sampledAt<=maxUnobserved?loc:null
 };
 const view=()=>{
  const sample=fresh(),p=sample?model.state(sample):null;
  return p?{location:'喜乐城营造社 · 原正门侧人行落脚点',phase:p.phase,shift:p.shift,
   paused:sample.paused,objectId:p.target.id,visible:p.visible}:
   {location:'喜乐城营造社 · 原正门侧人行落脚点',phase:'not-at-footpoint'};
 };
 function registerGuest(actor){
  if(typeof actor!=='string'||!actor||issued)return false;
  issued=actor;return true
 }
 function drive(message){
  if(message?.type!=='street-cleanup-supervision')return null;
  if(message.op==='authorize'){
   if(!issued||selected||message.actor!==issued)return {ok:false};
   selected=issued;return {ok:true}
  }
  if(message.op!=='sample'||!selected||message.actor!==selected)return {ok:false};
  const p=message.position;
  if(!p||!Number.isSafeInteger(p.worldMs)||p.worldMs<0||typeof p.paused!=='boolean'||
     typeof p.room!=='string'||!Number.isFinite(p.x)||!Number.isFinite(p.y)||![0,1].includes(p.vehicle)||
     loc&&p.worldMs<loc.worldMs)return {ok:false};
  const wall=clock();
  if(!Number.isFinite(wall)||wall<sampledAt)return {ok:false};
  const result=model.sample(cap,p,{interrupted:!!loc&&wall-sampledAt>maxUnobserved});
  if(!result.ok&&result.code!=='no-isolated-shift')return result;
  loc={...p};sampledAt=wall;
  return {ok:true}
 }
 return Object.freeze({registerGuest,drive,async fetch(req){
  const url=new URL(req.url);
  if(url.pathname!==streetCleanupPath||url.search)return reply({},404);
  if(!['GET','POST'].includes(req.method))return reply({},405);
  const token=req.headers.get('cookie')?.split(/; */).find(s=>s.startsWith('trial_id='))?.slice(9);
  const actor=token&&session.get(await hash(token),new Date().toISOString())?.user_id;
  if(!actor)return reply({},401);
  if(actor!==selected)return reply({phase:'not-supervised'},403);
  if(req.method==='GET')return reply(view());
  if(req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json')return reply({},403);
  const raw=await req.text();if(raw.length>80)return reply({},413);
  let op;try{const body=JSON.parse(raw);if(Object.keys(body).length===1)op=body.op}catch{}
  if(!actionNames.has(op))return reply({},400);
  const position=fresh(),current=view();
  if(!position||!current.objectId||current.paused)return reply(current,409);
  const result=op==='start'?model.start(cap,position):model.step(cap,current.objectId,op);
  return reply({...view(),...(result.code?{error:result.code}:{})},result.ok?200:409)
 }})
}
