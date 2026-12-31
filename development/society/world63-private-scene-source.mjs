// Service-binding-only candidate. No ordinary worker imports this file. The
// public geometry/ledger partitions never imply complete public occupancy.
import {readClock} from './worker.mjs';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';
import {readCivicObstacles} from './world63-civic-obstacles.mjs';
import {readParkedObstacles} from './world63-parked-obstacles.mjs';
import {createCommuterFootReader} from './world63-commuter-feet.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';

const main='/v1/apricot-north/snapshot',privatePath='/v1/isolated-apricot-north/snapshot';
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const id=s=>typeof s==='string'&&s.length>0&&s.length<=128&&!/\s/.test(s);
const fields=['epoch','revision','worldVersion','motionMs','worldMs','vehicleId'];
const groups=['vehicles','parked','pedestrians','closures','seats'];
const keyValid=k=>k&&Object.keys(k).length===fields.length&&fields.every(v=>Object.hasOwn(k,v))&&
 id(k.epoch)&&natural(k.revision)&&natural(k.worldVersion)&&k.worldVersion>0&&natural(k.motionMs)&&natural(k.worldMs)&&
 (k.vehicleId===null||id(k.vehicleId));
const equalKey=(a,b)=>fields.every(k=>a[k]===b[k]);
const empty=()=>({vehicles:[],parked:[],pedestrians:[],closures:[],occupiedSeats:[]});
const coverage=complete=>Object.fromEntries(groups.map(g=>[g,complete]));
const reply=(value,status)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const reject=(code,status=409)=>reply({ok:false,code},status);
async function body(req){
 if(!req.body)return null;
 const reader=req.body.getReader(),d=new TextDecoder('utf-8',{fatal:true});
 let bytes=0,raw='';
 try{for(;;){const {done,value}=await reader.read();if(done)break;
  bytes+=value.byteLength;if(bytes>1024){await reader.cancel();return null}raw+=d.decode(value,{stream:true})}
  const k=JSON.parse(raw+d.decode());return keyValid(k)?k:null;
 }catch{return null}
}
async function clockAndGround(env,k){
 try{
  if(!keyValid(k))return null;
  const clock=await readClock(env),dt=clock.motionMs-k.motionMs;
  if(clock.protocol!==dualPhaseV1||clock.paused||clock.revision!==k.revision||dt<0||dt>250||k.worldMs>clock.worldMs||
    Math.abs(clock.worldMs-k.worldMs-dt*clock.rate)>clock.rate+1)return null;
  // This single normalized ledger read verifies the epoch, version, and
  // actual formal road layer. A different map revision is not reusable.
  const ground=await readMunicipalRoadGround(env.XILE_DB,k);
  return ground?{...ground,clock}:null
 }catch{return null}
}
function worldMap(roads){
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;
 expand(w,0,()=>{});w.syncWorks(roads.records);return w
}
const eveningReaders=new WeakMap(),dayReaders=new WeakMap();
function civic28Source(db,day){
 const readers=day?dayReaders:eveningReaders,version=day?4:3;
 if(!readers.has(db))readers.set(db,createCommuterFootReader(db,version));
 return readers.get(db); // Only map geometry is memoized, never daybook or feet.
}
async function formalEvidence(env,k,roads){
 const query=createCommuterFootReader(env.XILE_DB),world=worldMap(roads);
 // The day reader supersedes only the same civic-28 evening partition.
 // Keep the existing three-person default reader and all coverage false.
 const day=env.WORLD63_COMMUTER_FULLDAY==='civic28-frontage-day-v1';
 const evening=!day&&env.WORLD63_COMMUTER_EVENING==='civic28-daybook-v1';
 const extra=day||evening?civic28Source(env.XILE_DB,day):null;
 const [civic,parking,commuters,initial]=await Promise.all([
  readCivicObstacles(env.XILE_DB,k),readParkedObstacles(env.XILE_DB,world,k),query(k),
  extra?extra(k):null]);
 const last=await clockAndGround(env,k);
 if(!last||last.signature!==roads.signature||last.clock.rate!==roads.clock.rate||
    last.clock.motionMs<roads.clock.motionMs||last.clock.worldMs<roads.clock.worldMs||
    Math.abs(last.clock.worldMs-roads.clock.worldMs-
      (last.clock.motionMs-roads.clock.motionMs)*last.clock.rate)>last.clock.rate+1)return null;
 // A plan or storefront can be withdrawn at the same version while other
 // partitions or the clock are in flight. Never publish the earlier foot.
 const confirmed=initial?await extra(k):null;
 const returning=confirmed&&JSON.stringify(confirmed)===JSON.stringify(initial)?confirmed:null;
 // Public response deliberately cannot pass #340/#343's five-way coverage
 // gate. Positive evidence remains useful for diagnosing what is wired.
 const positive={...empty(),...(civic??{}),...(parking??{}),pedestrians:[...(commuters?.pedestrians??[]),...(returning?.pedestrians??[])]};
 return {...k,...positive,coverage:coverage(false),complete:false,
  domain:'formal-public-unowned-v1',partitions:{civic:!!civic,parking:!!parking,
   commuters:!!commuters,...(day?{civic28Day:!!returning}:evening?{civic28Evening:!!returning}:{}),municipalGround:true},groundRevision:world.busGroundRevision()};
}

// The independent private registry MUST have its own database, not a
// production D1 alias. A formal world table and registry may never coexist.
// It owns the external obstacles of this *isolated* scene only. Ambient lane
// cars and line-7 buses are already simulated by the upstream regional owner.
async function registry(env){
 const db=env.WORLD63_ISOLATED_SCENE_DB,domain=env.WORLD63_ISOLATED_SCENE_DOMAIN;
 if(env.WORLD63_SCENE_SOURCE_MODE!=='isolated-owner-v1'||db===env.XILE_DB||!db?.prepare||!id(domain))return null;
 const disallowed=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('society_world','society_entities','world63_bus_motion','sessions') LIMIT 1").first();
 if(disallowed)return null;
 const triggers=await db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='trigger' AND name IN ('isolated_scene_manifest_update','isolated_scene_manifest_delete')").first();
 if(triggers?.n!==2)return null;
 const r=await db.prepare("SELECT domain,owner_id,roster FROM isolated_scene_manifest WHERE singleton=1").first();
 if(r?.domain!==domain||r.owner_id!=='apricot-north-exclusive-v1')return null;
 const roster=JSON.parse(r.roster);
 if(!Array.isArray(roster)||!roster.length||roster.length>512||new Set(roster.map(x=>x.id)).size!==roster.length||
  !roster.every(e=>id(e.id)&&['vehicle','person','closure','seat'].includes(e.kind)))return null;
 return {db,domain,roster,manifest:r.roster}
}
function validGeometry(b){
 return b&&[b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&
  Math.abs(b.c*b.c+b.s*b.s-1)<.0001&&b.halfLength>0&&b.halfWidth>0&&
  ['surface','underpass'].includes(b.level)
}
function project(roster,states,k){
 if(!Array.isArray(states)||states.length!==roster.length)return null;
 const names=new Map(roster.map(x=>[x.id,x.kind])),seen=new Set(),seats=new Set(),result=empty();
 let targetSeat=false;
 // Unowned vehicle IDs (including real buses not yet enrolled in this
 // private scene) have no verified seat inventory. Never return an empty
 // occupied list as evidence for an unknown service vehicle.
 if(k.vehicleId!==null&&names.get(k.vehicleId)!=='vehicle')return null;
 for(const s of states){
  if(!s||!names.has(s.id)||seen.has(s.id)||s.kind!==names.get(s.id))return null;
  seen.add(s.id);
  // Every registered entity must be explicitly located or withheld by its
  // own exclusive authority; unknown/missing cannot be interpreted as absent.
  if(s.state==='offstage'){
   if(s.kind==='seat'||Object.keys(s).length!==3)return null;continue
  }
  if(s.kind==='seat'){
   if(!['free','occupied'].includes(s.state)||!id(s.vehicleId)||!id(s.seatId)||
      Object.keys(s).length!==5||names.get(s.vehicleId)!=='vehicle')return null;
   const unique=JSON.stringify([s.vehicleId,s.seatId]);
   if(seats.has(unique))return null;seats.add(unique);
   if(s.vehicleId===k.vehicleId){targetSeat=true;if(s.state==='occupied')result.occupiedSeats.push(s.seatId)}
   continue
  }
  const allowed=s.kind==='vehicle'?['moving','parked']:['present'];
  if(!allowed.includes(s.state)||!validGeometry(s.body)||Object.keys(s).length!==4)return null;
  const {x,y,c,s:sn,halfLength,halfWidth,level}=s.body;
  const group=s.kind==='vehicle'?(s.state==='parked'?'parked':'vehicles'):s.kind==='person'?'pedestrians':'closures';
  result[group].push({id:'isolate:'+s.id,x,y,c,s:sn,halfLength,halfWidth,level});
 }
 return k.vehicleId===null||targetSeat?result:null
}

// Internal exclusive owner API. Not an HTTP handler; only a separately
// provisioned closed-world owner can call it, with the isolated registry
// manifest and a clock/ground frame already accepted by its simulation.
// Registry setup/enrollment and isolated route cutover remain explicit;
// this service cannot grant an owner role, enroll users, or persist a
// production actor. One compare-and-swap receipt and one published frame.
export async function commitIsolatedScene(env,{key,version,states,groundSignature,ownerEvidence}={}){
 try{
  const r=await registry(env),ground=await clockAndGround(env,key);
  if(!r||!ground||ground.signature!==groundSignature||!natural(version)||key.vehicleId!==null||
     !project(r.roster,states,key))return false;
  const prior=await r.db.prepare("SELECT version,frame FROM isolated_scene_head WHERE singleton=1").first();
  if(!prior||prior.version!==version)return false;
  if(prior.frame){
   const old=JSON.parse(prior.frame);
   if(old.key.epoch!==key.epoch||old.key.revision>key.revision||
      old.key.worldVersion>key.worldVersion||old.key.motionMs>=key.motionMs||old.key.worldMs>key.worldMs)return false
  }
  const current=await clockAndGround(env,key);
  if(!current||current.signature!==groundSignature)return false;
  const frame=JSON.stringify({key,domain:r.domain,manifest:r.manifest,groundSignature,states,...(ownerEvidence===undefined?{}:{ownerEvidence})});
  const saved=await r.db.prepare(`UPDATE isolated_scene_head SET version=version+1,frame=? WHERE singleton=1
    AND version=? AND EXISTS(SELECT 1 FROM isolated_scene_manifest WHERE singleton=1 AND domain=? AND roster=?)
    RETURNING version`).bind(frame,version,r.domain,r.manifest).first();
  return saved?.version===version+1
 }catch{return false}
}
async function privateEvidence(env,k,ground){
 const r=await registry(env);if(!r)return null;
 const row=await r.db.prepare("SELECT version,frame FROM isolated_scene_head WHERE singleton=1").first();
 if(!natural(row?.version)||!row.frame)return null;
 const f=JSON.parse(row.frame);
 if(f.domain!==r.domain||f.manifest!==r.manifest||!equalKey(f.key,{...k,vehicleId:null})||
    f.groundSignature!==ground.signature)return null;
 const data=project(r.roster,f.states,k);
 const last=await clockAndGround(env,k);
 const after=await r.db.prepare("SELECT version,frame FROM isolated_scene_head WHERE singleton=1").first();
 if(!data||!last||last.signature!==ground.signature||after?.version!==row.version||after.frame!==row.frame)return null;
 return {...k,...data,domain:r.domain,version:row.version,coverage:coverage(true),complete:true};
}

export default {async fetch(req,env){
 try{
  const u=new URL(req.url);
  if(env.WORLD63_SCENE_SOURCE_MODE!=='formal-evidence-v1'&&env.WORLD63_SCENE_SOURCE_MODE!=='isolated-owner-v1')return reject('not-open',404);
  if(u.origin!=='https://scene.internal'||u.search||![main,privatePath].includes(u.pathname)||
    req.method!=='POST'||req.headers.has('cookie')||req.headers.has('authorization')||
    req.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return reject('invalid-request',400);
  const k=await body(req);if(!k)return reject('invalid-key',400);
  const ground=await clockAndGround(env,k);if(!ground)return reject('unverified-head-clock');
  // A production owner using the old path can never receive private
  // coverage, even if this service has been configured for private tests.
  if(u.pathname===main){
   const data=await formalEvidence(env,k,ground);return data?reply(data,409):reject('unverified-evidence')
  }
  const domain=req.headers.get('X-Xile-Isolated-Scene');
  if(domain!==env.WORLD63_ISOLATED_SCENE_DOMAIN)return reject('wrong-domain',403);
  const data=await privateEvidence(env,k,ground);
  return data?reply(data,200):reject('unverified-isolated-frame')
 }catch{return reject('source-unavailable',503)}
}};
