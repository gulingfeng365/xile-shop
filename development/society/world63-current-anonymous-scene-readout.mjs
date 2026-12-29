// Read-only latest coherent anonymous #1642 seal, for the existing
// authenticated scene owner. No queue/host activation and no actor/coordinates.
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
export const currentActivitySceneReadAuthority=Symbol('authenticated current activity map readout');
export const CURRENT_PHASE_MANIFEST_HASH='14a52b8fcea05c90ed7c5f77304d81d873c48381b4f79e1aab7601a84435dcfd';
export const CURRENT_PHASE_OPENING=Object.freeze({epochId:'national-initial-world.formal.v2',epochAt:1802479753842,worldMs:1805043030409});
export const CURRENT_SCENE_PHASES=Object.freeze(['home','plannedOutbound','plannedWork','plannedReturn','rest','plannedStudy','seeking','retired','inactive','unreachable','plannedShopping','plannedLeisure']);
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=(x,m=0)=>Number.isSafeInteger(x)&&x>=m,S=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const eq=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]),sum=a=>a.reduce((n,x)=>n+x,0),dec=new TextDecoder('utf-8',{fatal:true});
const districts=new Map(populationIndexInfo().districts.map(x=>[x.district,x]));
const format=(counts,population)=>({population,counts:Object.fromEntries(CURRENT_SCENE_PHASES.map((k,i)=>[k,counts[i]])),commutePlanResidents:counts[1]+counts[3],commutePlanPer1000:Math.round(1000*(counts[1]+counts[3])/population)});
const validCounts=(a,n)=>Array.isArray(a)&&a.length===CURRENT_SCENE_PHASES.length&&a.every(x=>N(x)&&x<=n)&&sum(a)===n;
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
const read=async(bucket,key,max)=>{const o=await bucket.get(key);if(!o)return null;if(!N(o.size,1)||o.size>max)throw Error('bounded object');const bytes=new Uint8Array(await o.arrayBuffer());if(bytes.length!==o.size)throw Error('truncated object');return {bytes,data:JSON.parse(dec.decode(bytes))}};
const no=(reason)=>({source:'anonymous-current-activity-scene-summary-v1',available:false,reason,modelOnly:true,formalPresence:false,actualMotionAuthority:false});
const headKeys=['kind','manifestHash','target','sequence','digest','modelOnly'];
const validHead=(h,scope)=>h?.kind==='anonymous-current-national-head-v3'&&h.manifestHash===CURRENT_PHASE_MANIFEST_HASH&&N(h.target,CURRENT_PHASE_OPENING.worldMs+1)&&h.target<=scope.worldMs&&N(h.sequence,1)&&H(h.digest)&&h.modelOnly===true;
const validScope=s=>s&&eq(s,CURRENT_PHASE_OPENING,['epochId','epochAt'])&&N(s.worldMs,CURRENT_PHASE_OPENING.worldMs)&&N(s.worldVersion,1)&&S(s.district)&&districts.has(s.district);
export function createCurrentAnonymousSceneSummary({archive,layout,enabled=()=>false}={}){
 const layoutInfo=layout==='narrow-v3'?{sub:'',lane:16384}:layout==='wide-v1'?{sub:'wide-v1/',lane:65536}:null;
 const prefix='current-phase-v3/'+CURRENT_PHASE_MANIFEST_HASH+'/'+(layoutInfo?.sub??'invalid/')+'seals/';
 const headKey=prefix+'national-head.json';
 return Object.freeze({async read(scope,authority){
  if(authority!==currentActivitySceneReadAuthority||!layoutInfo||typeof archive?.get!=='function'||enabled()!==true||!validScope(scope))return no('read-not-authorized-or-context-invalid');
  try{
   const first=await read(archive,headKey,16384);if(!first)return no('national-current-model-not-yet-sealed');
   const h=first.data;if(!validHead(h,scope))return no('national-current-seal-not-matching-world');
   const nation=await read(archive,prefix+h.target+'/national/'+h.digest+'.json',131072);
   if(!nation||await sha(nation.bytes)!==h.digest)return no('national-current-seal-checksum-unverified');
   const n=nation.data;
   if(n.kind!=='anonymous-current-national-seal-v3'||n.manifestHash!==h.manifestHash||!eq(n,h,['target','sequence'])||!H(n.parent)||n.population!==25000000||!validCounts(n.counts,n.population)||n.modelOnly!==true||n.formalWrites!==0||n.financialEvents!==0||!Array.isArray(n.districts)||n.districts.length!==296)return no('national-current-seal-shape-unverified');
   const map=new Map();for(const r of n.districts){if(!Array.isArray(r)||r.length!==2||!districts.has(r[0])||map.has(r[0])||!H(r[1]))return no('national-district-coverage-unverified');map.set(r[0],r[1]);}
   if(map.size!==districts.size)return no('national-district-coverage-unverified');
   const id=scope.district,expected=districts.get(id),hash=map.get(id),dobj=await read(archive,prefix+h.target+'/'+id+'/'+hash+'.json',1048576);
   if(!dobj||await sha(dobj.bytes)!==hash)return no('district-current-seal-checksum-unverified');
   const d=dobj.data;
   if(d.kind!=='anonymous-current-district-seal-v3'||d.manifestHash!==h.manifestHash||d.district!==id||d.target!==h.target||d.population!==expected.population||d.modelOnly!==true||d.formalWrites!==0||d.financialEvents!==0||!validCounts(d.counts,d.population)||!Array.isArray(d.lanes)||d.lanes.length!==Math.ceil(d.population/layoutInfo.lane)||!d.lanes.every((r,i)=>Array.isArray(r)&&r.length===4&&r[0]===layoutInfo.lane*i&&r[1]===Math.min(layoutInfo.lane,d.population-r[0])&&N(r[2],1)&&H(r[3]))||d.counts.some((x,i)=>x>n.counts[i]))return no('district-current-seal-shape-unverified');
   const last=await read(archive,headKey,16384);
   if(!last||!eq(last.data,h,headKeys)||enabled()!==true)return no('national-current-seal-changed-during-read');
   return {source:'anonymous-current-activity-scene-summary-v1',available:true,sealLayout:layout,modelOnly:true,formalPresence:false,actualMotionAuthority:false,asOfWorldMs:h.target,elapsedWorldMs:h.target-CURRENT_PHASE_OPENING.worldMs,lagWorldMs:scope.worldMs-h.target,sequence:h.sequence,district:id,national:format(n.counts,n.population),districtActivity:format(d.counts,d.population)};
  }catch{return no('current-activity-seal-unavailable')}
 }});
}
// A registered civil identity with a recent authenticated presence heartbeat
// is NOT a verified street position. Count distinct live formal player CIDs,
// without serializing the identities, timestamps, locations or avatar data.
const identitySQL=`WITH recent AS (
 SELECT p.actor FROM society_presence p WHERE p.seen BETWEEN ?1 AND ?2
), registered AS(
 SELECT m.cid,p.actor FROM recent p JOIN users u ON u.id=p.actor
 JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id JOIN society_outfits o ON o.actor=u.id JOIN society_world w ON w.singleton=1 AND w.version=?5
 JOIN society_pop_members m ON m.epoch_id=?3 AND m.epoch_at=?4 AND m.source_kind='player' AND m.source_key=u.id
 AND json_type(e.body,'$.cid')='text' AND json_extract(e.body,'$.cid')=m.cid AND json_type(e.body,'$.generation')='integer' AND json_extract(e.body,'$.generation')=m.generation
 WHERE m.generation>=1 AND json_type(o.detail,'$.onlineSince')='integer' AND json_extract(o.detail,'$.onlineSince') BETWEEN ?4 AND ?6
 AND (m.generation=1 OR COALESCE((SELECT MAX(json_extract(value,'$.worldMs')) FROM json_each(w.body,'$.worldEventRelay.events') WHERE json_extract(value,'$.actor')=u.id AND json_extract(value,'$.kind')='life.succeeded' AND json_extract(value,'$.data.generation')=m.generation), (SELECT json_extract(a.body,'$.worldMs') FROM freedom_event_archive a WHERE a.actor=u.id AND a.sequence<=COALESCE(json_extract(w.body,'$.worldEventRelay.archivedThrough'),0) AND json_extract(a.body,'$.kind')='life.succeeded' AND json_extract(a.body,'$.data.generation')=m.generation ORDER BY a.sequence DESC LIMIT 1))<=json_extract(o.detail,'$.onlineSince'))
 AND COALESCE(json_extract(e.body,'$.deceased'),0)<>1 AND COALESCE(json_extract(e.body,'$.suspended'),0)<>1 AND COALESCE(json_extract(e.body,'$.lifeStatus'),'')<>'deceased'
), unique_registered AS(SELECT cid FROM registered GROUP BY cid HAVING COUNT(DISTINCT actor)=1)
 SELECT CASE WHEN EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=?5 AND json_extract(w.body,'$.format')=2)
 AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)e WHERE e.request_id=?3 AND e.world_ms=?4) THEN (SELECT COUNT(*) FROM unique_registered) ELSE NULL END AS registered_online`;
export async function readRegisteredOnlineIdentityAggregate(env,scope,authority,now=Date.now()){
 if(authority!==currentActivitySceneReadAuthority||!validScope(scope)||!N(now,1)||!env?.XILE_DB?.prepare)return null;
 try{const r=await env.XILE_DB.prepare(identitySQL).bind(now-18000,now,scope.epochId,scope.epochAt,scope.worldVersion,scope.worldMs).first();return N(r?.registered_online)?{count:r.registered_online,source:'recent-authenticated-registered-identity-heartbeat-v1',windowRealMs:18000,positionVerified:false}:null}catch{return null}
}
// Original motion owner is optional; if the viewer lacks a genuine own
// motion receipt the verified formal position count is unknown, not zero.
export function createVerifiedNearbyPositionAggregate({motionRuntime,readMotionContext}={}){
 return async function read(env,uid,scene,authority){
  if(authority!==currentActivitySceneReadAuthority||!motionRuntime?.readVerifiedFormalObserver||!motionRuntime?.readNearbyFormalNpcPositions||!motionRuntime?.readFormalScenePosition||typeof motionRuntime.formalMotionEncounterAuthority!=='symbol'||typeof readMotionContext!=='function')return null;
  try{const ctx=await readMotionContext(env,uid),a=motionRuntime.formalMotionEncounterAuthority,db=env.XILE_DB;
   if(!ctx||ctx.uid!==uid||ctx.actorCid!==scene.viewerCid||ctx.actorGeneration!==scene.viewerGeneration||!eq(ctx,scene.scope,['epochId','epochAt','worldVersion','topologyRevision'])||!ctx.clockRunning)return null;
   const observer=await motionRuntime.readVerifiedFormalObserver(db,uid,ctx,a,false);
   if(observer?.source!=='server-owned-motion-receipt'||observer.room!=='street'||observer.actorCid!==scene.viewerCid||observer.actorGeneration!==scene.viewerGeneration||!Array.isArray(observer.position)||Math.hypot(observer.position[0]-scene.viewport.x,observer.position[1]-scene.viewport.y)>420)return null;
   const list=await motionRuntime.readNearbyFormalNpcPositions(db,uid,ctx,a);if(!Array.isArray(list)||list.length>12)return null;
   const seen=new Set();let count=0;
   for(const p of list){if(p?.source!=='formal-motion-owner'||p.formalPresence!==true||!N(p.ordinal,1)||!S(p.cid)||!N(p.generation,1)||seen.has(p.ordinal))return null;seen.add(p.ordinal);
    const r=await motionRuntime.readFormalScenePosition(db,ctx,'generated-npc',String(p.ordinal),a);
    if(r?.formalPresence===true&&r.positionAuthority==='formal-motion-owner'&&r.cid===p.cid&&r.generation===p.generation&&r.topologyHash===ctx.topologyHash&&Array.isArray(r.position)&&r.position[0]===p.position?.[0]&&r.position[1]===p.position?.[1])count++;
   }
   const final=await readMotionContext(env,uid),o2=await motionRuntime.readVerifiedFormalObserver(db,uid,final,a,false);
   if(!eq(final,ctx,['epochId','epochAt','worldVersion','topologyHash','topologyRevision'])||o2?.receiptId!==observer.receiptId||o2?.receiptRevision!==observer.receiptRevision)return null;
   return {count,cap:12,limitReached:list.length===12,source:'verified-formal-nearby-position-receipt-v1',provesTravel:false,provesActualRendering:false};
  }catch{return null}
 }
}
// Begin only after the original authenticated viewport, real district and
// formal epoch are validated. The promise is anonymous; never bind a player
// identity or movement receipt to it. Final scope remains authoritative.
export function prepareCurrentActivitySceneModel(reader,scope,authority){
 if(authority!==currentActivitySceneReadAuthority||!validScope(scope)||typeof reader?.read!=='function')return null;
 const initial={epochId:scope.epochId,epochAt:scope.epochAt,district:scope.district,worldMs:scope.worldMs};
 let value=null,settled=false;
 const done=Promise.resolve().then(()=>reader.read(scope,authority)).then(v=>{value=v;settled=true;return v},()=>{settled=true;return null});
 function use(v,final,a){
  if(a!==currentActivitySceneReadAuthority||!validScope(final)||!eq(final,initial,['epochId','epochAt','district'])||final.worldMs<initial.worldMs||!v)return null;
  if(v.available===true){
   if(v.source!=='anonymous-current-activity-scene-summary-v1'||v.modelOnly!==true||v.formalPresence!==false||v.actualMotionAuthority!==false||v.district!==final.district||!N(v.asOfWorldMs,CURRENT_PHASE_OPENING.worldMs)||v.asOfWorldMs>final.worldMs)return null;
   return {...v,lagWorldMs:final.worldMs-v.asOfWorldMs}
  }
  return v.source==='anonymous-current-activity-scene-summary-v1'&&v.modelOnly===true&&v.formalPresence===false&&v.actualMotionAuthority===false?v:null;
 }
 return Object.freeze({async read(final,a){return use(await done,final,a)},peek(final,a){return settled?use(value,final,a):null},isSettled(){return settled}});
}
function allowedFinalScene(scene,authority){
 return authority===currentActivitySceneReadAuthority&&scene&&scene.ok===true&&scene.available===true&&scene.source==='formal-npc-visual-viewport-v1'&&scene.sceneLayer!=='committed'&&scene.formalPresence===false&&scene.writes===0&&S(scene.viewerScope)&&S(scene.viewerCid)&&N(scene.viewerGeneration,1)&&Array.isArray(scene.modelPlans)&&scene.modelPlans.length<=24&&scene.modelPlans.every(p=>p?.source==='admitted-npc-model-scene-v1'&&p.formalPresence===false&&S(p.registeredCid)&&N(p.registeredGeneration,1)&&N(p.ordinal,1))&&scene.viewport&&validScope({...scene.scope,district:scene.viewport.district});
}
function readoutDto(scene,q,model,online,positions,includeModel){
 return {...scene,currentActivityReadout:{source:'current-activity-scene-readout-v1',district:q.district,epochId:q.epochId,epochAt:q.epochAt,worldVersion:q.worldVersion,modelRequested:includeModel===true,model,modelPlanCount:new Set(scene.modelPlans.map(p=>p.registeredCid)).size,registeredOnline:online,verifiedNearbyPositions:positions,actualRendering:null,actualAttendance:null,formalWrites:0}};
}
// Only used after the final authenticated scene check. A missing/advanced
// optional private-lane recheck cannot turn anonymous evidence into formal
// online/location counts. If the prepared model was not already ready at
// the original final check, return explicit unknown unless a fresh check held.
export function attachPreparedAnonymousSceneReadout(scene,prepared,allowVerifiedModel,authority){
 if(!allowedFinalScene(scene,authority))return scene;
 const q={...scene.scope,district:scene.viewport.district};
 const model=allowVerifiedModel===true&&typeof prepared?.peek==='function'?prepared.peek(q,authority):null;
 return readoutDto(scene,q,model??no('current-activity-read-timed-out'),null,null,true);
}
// Attach only to the existing authenticated final base scene DTO. This
// private wrapper does not authorize the DTO itself or expose any raw seal.
export async function attachCurrentActivitySceneReadout(env,uid,scene,{modelReader,readPositions,now=()=>Date.now(),timeoutMs=1000,modelTimeoutMs=timeoutMs,includeModel=true}={},authority){
 if(!allowedFinalScene(scene,authority))return scene;
 const q={...scene.scope,district:scene.viewport.district};
 try{
  const ms=N(timeoutMs,1)?Math.min(timeoutMs,2000):1000;
  const modelMs=N(modelTimeoutMs,1)?Math.min(modelTimeoutMs,2000):ms;
  const bound=async (task,budget=ms)=>{let timer;try{return await Promise.race([Promise.resolve().then(task).catch(()=>null),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),budget)})])}finally{clearTimeout(timer)}};
  let [model,online,positions]=await Promise.all([
   includeModel!==true?null:bound(()=>modelReader?.read?modelReader.read(q,authority):no('current-activity-read-not-configured'),modelMs),
   bound(()=>readRegisteredOnlineIdentityAggregate(env,q,authority,now())),
   typeof readPositions==='function'?bound(()=>readPositions(env,uid,scene,authority)):null
  ]);
  if(includeModel!==true&&!model&&!online&&!positions)return scene;
  if(includeModel===true&&!model)model=no('current-activity-read-timed-out');
  return readoutDto(scene,q,model,online,positions,includeModel);
 }catch{return scene}
}
