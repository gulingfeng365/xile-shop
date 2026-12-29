// Authorized, read-only visual scene feed. No player movement, occupancy,
// hiring, purchase or role authority is derived from presence. The request
// has no coordinate/identity/district selector; only authenticated own
// recent server presence is a short-lived viewport hint.
import {region,simulate,width,height,offset,originY,column,row} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {across,deep,north} from '../../site/city2d-grid.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {footGait} from '../../site/city2d-journey-guide.js';
import {playerProfile} from '../../site/city2d-avatar.js';
import {inCustody} from '../../site/city2d-law.js';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {formalPopSceneAuthority,readLocalFormalPopScene,formalDistrictAtScene,formalLocalSceneTileOrigin,readFixedFormalModelOrigin,createAnonymousCurrentStreetGeometry} from './world63-pop-formal-local-scene.mjs';
import {createCommittedLocalSceneReader,committedLocalSceneAuthority} from './world63-pop-committed-local-scene.mjs';
import {world63VisualReturnScope} from './world63-visual-return.mjs';
import {staticMotionReleaseRuntime} from './world63-static-motion-release-adapter.mjs';
import {stableFormalSceneSchedule} from './world63-formal-scene-elapsed-schedule.mjs';
import {createCurrentAnonymousSceneSummary,createVerifiedNearbyPositionAggregate,attachCurrentActivitySceneReadout,prepareCurrentActivitySceneModel,attachPreparedAnonymousSceneReadout,currentActivitySceneReadAuthority} from './world63-current-anonymous-scene-readout.mjs';
import * as currentActivityMotionRuntime from './world63-formal-motion-encounter.mjs';
import {createCurrentAnonymousStreetReader,anonymousCurrentStreetAuthority,readAnonymousStreetOrdinalCandidates,filterMaterializedAnonymousStreet,ANON_STREET_CAPS} from './world63-current-anonymous-street-reader.mjs';

const api='/api/world/world63/society',feed='formal-local-scene';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const reply=(body,status=200,more={})=>Response.json(body,{status,headers:{...headers,...more}});
const absent=reason=>reply({ok:true,available:false,reason,source:'formal-npc-visual-viewport-v1',entities:[],modelPlans:[],writes:0});
const unavailable=()=>reply({ok:false,error:'登记居民场景暂不可用。'},503);
const S=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x,N=n=>Number.isSafeInteger(n)&&n>=0;
const parse=x=>{try{return JSON.parse(x)}catch{return null}};
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const cityForDistrict=new Map(populationIndexInfo().districts.map(p=>[p.district,p.city]));
const sceneTopologySQL=`json_type(w.body,'$.works') worksType,json_extract(w.body,'$.works') works,
 json_type(w.body,'$.development') developmentType,json_extract(w.body,'$.development') development,
 (SELECT json_group_array(json_object('firm',CAST(f.entity_id AS INTEGER),'city',json_extract(f.body,'$.city'),'sector',json_extract(f.body,'$.sector'),
  'name',json_extract(f.body,'$.name'),'form',json_extract(f.body,'$.form'),'open',json_extract(f.body,'$.open'),'sealed',json_extract(f.body,'$.sealed'),
  'sites',json(json_extract(f.body,'$.sites')))) FROM society_entities f WHERE f.kind='firms' AND json_type(f.body,'$.sites')='array' AND json_array_length(f.body,'$.sites')>0) fronts`;
const viewportSQL=`SELECT u.id uid,p.room,p.x,p.y,p.vehicle,p.seen,
 json_extract(e.body,'$.cid') cid,json_type(e.body,'$.cid') cidType,
 json_extract(e.body,'$.generation') generation,json_type(e.body,'$.generation') generationType,
 json_extract(e.body,'$.avatar') avatar,json_extract(o.detail,'$.avatar') seenAvatar,
 json_extract(o.detail,'$.onlineSince') onlineSince,
 json_extract(e.body,'$.armory.case') legal,json_extract(e.body,'$.incident.stage') incidentStage,
 json_extract(e.body,'$.lifeStatus') lifeStatus,json_extract(e.body,'$.deceased') deceased,json_extract(e.body,'$.suspended') suspended,
 w.version,json_extract(w.body,'$.now') processedMs,epoch.request_id epochId,epoch.world_ms epochAt,
 ${sceneTopologySQL},
 COALESCE(json_extract(w.body,'$.worldEventRelay.archivedThrough'),0) archiveCutoff,
 (SELECT max(json_extract(value,'$.worldMs')) FROM json_each(w.body,'$.worldEventRelay.events')
  WHERE json_extract(value,'$.actor')=u.id AND json_extract(value,'$.kind')='life.succeeded' AND json_extract(value,'$.data.generation')=json_extract(e.body,'$.generation')) lifeAt
 FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id
 JOIN society_presence p ON p.actor=u.id JOIN society_outfits o ON o.actor=u.id
 CROSS JOIN society_world w CROSS JOIN (${epochSQL}) epoch
 WHERE u.id=? AND w.singleton=1 AND json_extract(w.body,'$.format')=2`;
const recheckSQL=`SELECT p.seen,p.room,p.x,p.y,p.vehicle,json_extract(e.body,'$.cid') cid,json_extract(e.body,'$.generation') generation,
 json_extract(e.body,'$.deceased') deceased,json_extract(e.body,'$.incident.stage') incidentStage,json_extract(e.body,'$.lifeStatus') lifeStatus,json_extract(e.body,'$.suspended') suspended,json_extract(e.body,'$.armory.case') legal,
 w.version,epoch.request_id epochId,epoch.world_ms epochAt FROM society_presence p JOIN society_entities e ON e.kind='people' AND e.entity_id=p.actor
 JOIN users u ON u.id=p.actor CROSS JOIN society_world w CROSS JOIN (${epochSQL}) epoch WHERE p.actor=? AND w.singleton=1 AND json_extract(w.body,'$.format')=2`;
function fresh(row,now){return row&&row.room==='street'&&row.vehicle===0&&Number.isSafeInteger(row.x)&&row.x>=0&&row.x<width*across&&Number.isSafeInteger(row.y)&&row.y>=-north*height&&row.y<deep*height-offset&&N(row.seen)&&row.seen>0&&row.seen<=now+1000&&now-row.seen<=8000&&row.deceased!==1&&row.incidentStage!=='dead'&&row.lifeStatus!=='deceased'}
function actorReady(row,user,authority,now){
 if(!fresh(row,now)||row.uid!==user||row.cidType!=='text'||!S(row.cid)||row.generationType!=='integer'||!N(row.generation)||row.generation<1||row.suspended||inCustody(parse(row.legal))||row.version!==authority.world.version||row.processedMs!==authority.world.processedMs||!S(row.epochId)||!N(row.epochAt)||authority.clock.worldMs<row.epochAt||!N(row.onlineSince)||row.onlineSince<row.epochAt||row.onlineSince>authority.clock.worldMs)return false;
 const seen=parse(row.seenAvatar);if(!seen)return false;
 // Stored visual avatar is itself generated by the presence server, not a
 // client authentication claim. Do not carry a stale sample across a life
 // transition; current CID/generation are always read from the actual actor.
 const avatar=parse(row.avatar),expected=playerProfile(user,avatar,row.generation,authority.clock.worldMs);
 if(JSON.stringify(seen)!==JSON.stringify(expected))return false;
 return true;
}
async function lifeViewportValid(db,row,user){
 if(row.generation===1)return true;
 // For inherited lives, require the latest confirmed generation receipt
 // before the current presence interval. No guessed inheritance time.
 let lifeAt=row.lifeAt;
 if(!N(lifeAt)&&N(row.archiveCutoff)&&row.archiveCutoff>0){
  const r=await db.prepare(`SELECT json_extract(body,'$.worldMs') lifeAt FROM freedom_event_archive WHERE actor=? AND sequence<=?
   AND json_extract(body,'$.kind')='life.succeeded' AND json_extract(body,'$.data.generation')=? ORDER BY sequence DESC LIMIT 1`).bind(user,row.archiveCutoff,row.generation).first();
  lifeAt=r?.lifeAt;
 }
 return N(lifeAt)&&lifeAt<=row.onlineSince;
}
let mapCache;
async function sceneMap(row,staticMapRevision=null){
 if(![null,'object','array'].includes(row.worksType)||![null,'object'].includes(row.developmentType))return null;
 const works=row.works?parse(row.works):{},development=row.development?parse(row.development):{},fronts=parse(row.fronts);
 if(row.works&&!works||row.development&&!development||!Array.isArray(fronts)||fronts.length>1200)return null;
 // Only public geometry fields; a second cache can never cross an epoch.
 const raw=JSON.stringify([row.epochId,row.epochAt,works,development,fronts]);
 if(raw.length>800000)return null;
 const cacheKey=staticMapRevision?staticMapRevision+'|'+raw:raw;
 if(mapCache?.cacheKey===cacheKey)return mapCache;
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(cacheKey))),b=>b.toString(16).padStart(2,'0')).join('');
 const topologyRevision=parseInt(digest.slice(0,12),16),map=expand(region(simulate(0)),0,()=>{});
 map.syncWorks(works);map.syncSites(development);
 if(fronts.length){
  const max=Math.max(...fronts.map(f=>f.firm));if(!N(max)||max>5000)return null;
  const list=Array.from({length:max+1},()=>({sites:[]}));
  for(const f of fronts){
   if(!N(f.firm)||!N(f.city)||f.city>=63||!S(f.name)||!Array.isArray(f.sites)||f.sites.length>200||f.sites.some(i=>!N(i)||i>50000))return null;
   list[f.firm]={...f,sites:f.sites}
  }map.syncFronts(list);
 }
 return mapCache={raw,cacheKey,staticMapRevision,digest,topologyRevision,map};
}
function viewport(map,position){
 const i=column(position.x),j=row(position.y),tiles=[];
 for(const [u,v] of [[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
  const tile=map.at((i+u)*width+width/2,originY(j+v)+220);
  if(tile&&!tiles.some(t=>t.key===tile.key))tiles.push(tile)
 }
 return tiles;
}
// Internal server-only motion/spawn candidate adapter. The symbol and actual
// context are not serialized by any HTTP endpoint. A genuine motion owner
// MUST supply independently verified position receipts; ordinary presence
// is not read here and never establishes an actual player/NPC location.
export const formalMotionContextAuthority=Symbol('formal local-scene motion owner');
const activeMotionContexts=new WeakMap();
const motionContextSQL=`SELECT u.id uid,
 json_extract(e.body,'$.cid') cid,json_type(e.body,'$.cid') cidType,
 json_extract(e.body,'$.generation') generation,json_type(e.body,'$.generation') generationType,
 json_extract(e.body,'$.armory.case') legal,json_extract(e.body,'$.incident.stage') incidentStage,
 json_extract(e.body,'$.lifeStatus') lifeStatus,json_extract(e.body,'$.deceased') deceased,json_extract(e.body,'$.suspended') suspended,
 w.version,json_extract(w.body,'$.now') processedMs,epoch.request_id epochId,epoch.world_ms epochAt,
 ${sceneTopologySQL}
 FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id
 CROSS JOIN society_world w CROSS JOIN (${epochSQL}) epoch WHERE u.id=? AND w.singleton=1 AND json_extract(w.body,'$.format')=2`;
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const sha=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('');
async function canonicalMapHash(mapped){
 const [epochId,epochAt,works,development,fronts]=JSON.parse(mapped.raw);
 if(mapped.staticMapRevision)return (await staticMotionReleaseRuntime.topology({staticMapRevision:mapped.staticMapRevision,epochId,epochAt,works,development,fronts}))?.topologyHash??null;
 return sha(JSON.stringify(stable(['formal-motion-topology-v1',epochId,epochAt,works,development,[...fronts].sort((a,b)=>a.firm-b.firm)])))
}
function motionActorReady(row,user,snapshot){
 return !!row&&row.uid===user&&row.cidType==='text'&&S(row.cid)&&row.generationType==='integer'&&N(row.generation)&&row.generation>=1&&
  row.deceased!==1&&row.incidentStage!=='dead'&&row.lifeStatus!=='deceased'&&!row.suspended&&!inCustody(parse(row.legal))&&
  snapshot?.ok===true&&snapshot.uid===user&&N(snapshot.clock?.worldMs)&&snapshot.clock.worldMs>=row.processedMs&&
  row.version===snapshot.world?.version&&row.processedMs===snapshot.world?.processedMs&&S(row.epochId)&&N(row.epochAt)&&snapshot.clock.worldMs>=row.epochAt
}
const sameMotionRow=(a,b)=>!!a&&!!b&&a.uid===b.uid&&a.cid===b.cid&&a.generation===b.generation&&a.version===b.version&&a.processedMs===b.processedMs&&a.epochId===b.epochId&&a.epochAt===b.epochAt;
export async function readFormalMotionContext(env,user,authority,capability){
 if(capability!==formalMotionContextAuthority||!S(user)||!env?.XILE_DB?.prepare)return null;
 try{
  const db=env.XILE_DB,row=await db.prepare(motionContextSQL).bind(user).first();
  if(!motionActorReady(row,user,authority))return null;
  const release=await staticMotionReleaseRuntime.resolve(env,row),fields=staticMotionReleaseRuntime.contextFields(release);if(!fields)return null;
  const mapped=await sceneMap(row,fields.staticMapRevision??null);if(!mapped)return null;
  const topologyHash=await canonicalMapHash(mapped);if(!topologyHash||release.phase==='active'&&release.topologyHash!==topologyHash)return null;
  const next=await db.prepare(motionContextSQL).bind(user).first();
  if(!motionActorReady(next,user,authority)||!sameMotionRow(row,next))return null;
  const nextRelease=await staticMotionReleaseRuntime.resolve(env,next);if(!staticMotionReleaseRuntime.equal(release,nextRelease))return null;
  const nextMap=await sceneMap(next,fields.staticMapRevision??null);if(!nextMap||await canonicalMapHash(nextMap)!==topologyHash)return null;
  const context=Object.freeze({...fields,uid:user,actorCid:row.cid,actorGeneration:row.generation,
   epochId:row.epochId,epochAt:row.epochAt,worldVersion:row.version,processedMs:row.processedMs,worldMs:authority.clock.worldMs,nowMs:Date.now(),clockRunning:authority.clock.paused===false,
   topologyHash,topologyRevision:mapped.topologyRevision,map:mapped.map,
   resolveDistrict:point=>Array.isArray(point)&&point.length===2&&point.every(Number.isFinite)?formalDistrictAtScene(...point):null,
   resolveCity:point=>Array.isArray(point)&&point.length===2&&point.every(Number.isFinite)?cityForDistrict.get(formalDistrictAtScene(...point))??null:null});
  activeMotionContexts.set(context,db);return context;
 }catch{return null}
}
const saneXY=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger);
const scenePoint=(map,point)=>{if(!saneXY(point))return null;const t=map.at(...point),district=formalDistrictAtScene(...point);
 if(!district||!t||t.lake||t.water||t.network?.tunnel||blocker('street',...point,map,true)||pedestrianRoadPlace(t,...point)!==null)return null;
 return {district,city:cityForDistrict.get(district),tile:t}
};
export async function listInitialSceneCandidates(env,context,{observer}={},capability){
 if(capability!==formalMotionContextAuthority||activeMotionContexts.get(context)!==env?.XILE_DB||!context.clockRunning||Date.now()-context.nowMs>8000||
   observer?.source!=='server-owned-motion-receipt'||observer.uid!==context.uid||observer.actorCid!==context.actorCid||observer.actorGeneration!==context.actorGeneration||
   observer.epochId!==context.epochId||observer.epochAt!==context.epochAt||observer.worldVersion!==context.worldVersion||observer.topologyHash!==context.topologyHash||
   observer.room!=='street'||!saneXY(observer.position)||!N(observer.receiptRevision)||!S(observer.receiptId))return [];
 try{
  const db=env.XILE_DB,observed=scenePoint(context.map,observer.position);
  if(!observed||!N(observed.city)||observed.city!==observer.city)return [];
  const current=await db.prepare(motionContextSQL).bind(context.uid).first();
  const authority={ok:true,uid:context.uid,world:{version:context.worldVersion,processedMs:context.processedMs},clock:{worldMs:context.worldMs}};
  if(!motionActorReady(current,context.uid,authority)||current.cid!==context.actorCid||current.generation!==context.actorGeneration||current.epochId!==context.epochId||current.epochAt!==context.epochAt)return [];
  const release=await staticMotionReleaseRuntime.resolve(env,current);if(!staticMotionReleaseRuntime.matches(release,context))return [];
  const mapped=await sceneMap(current,context.staticMapRevision??null);if(!mapped||await canonicalMapHash(mapped)!==context.topologyHash)return [];
  const scope={epochId:context.epochId,epochAt:context.epochAt,worldVersion:context.worldVersion,worldMs:context.worldMs,sceneRevision:observer.receiptRevision,topologyRevision:context.topologyRevision};
  const scene=await readLocalFormalPopScene(db,{map:context.map,observer:{room:'street',city:observed.city,position:observer.position,worldVersion:scope.worldVersion,worldMs:scope.worldMs,sceneRevision:scope.sceneRevision},visibleTiles:viewport(context.map,{x:observer.position[0],y:observer.position[1]}),scope},formalPopSceneAuthority);
  if(!scene.ok)return [];
  const result=[],candidates=new Map();
  // A visible model sample is preferred. Outside that modeled time window,
  // an already admitted, still-unmaterialized plan may propose a *new*
  // spawn at its verified public origin. This is neither proof of a prior
  // location nor a real household address; owner commits/observes separately.
  for(const p of scene.entities){
   if(p.positionAuthority==='model-visual-only'&&p.formalPresence===false&&p.formalState?.materialized===false)
    candidates.set(p.ordinal,{p,position:[p.x,p.y],anchorBasis:'public-current-model-plan-point'})
  }
  for(const p of scene.modelPlans){
   if(p.source!=='admitted-npc-model-scene-v1'||p.formalPresence!==false||p.formalResidence!==false||
    p.formalAssignment!==false||p.formalPurchase!==false||p.originAnchor?.confirmedHome!==false||
    !Array.isArray(p.originAnchor?.position)||p.originAnchor.position.length!==2||!p.originAnchor.position.every(Number.isFinite))continue;
   if(!candidates.has(p.ordinal))candidates.set(p.ordinal,{p,position:p.originAnchor.position,anchorBasis:'public-model-origin-new-spawn'})
  }
  for(const {p,position:proposal,anchorBasis} of candidates.values()){
   if(!S(p.registeredCid)||p.registeredGeneration!==1||!N(p.ordinal)||p.ordinal<1)continue;
   const position=proposal.map(Math.round),target=scenePoint(context.map,position);
   if(!target||target.district!==p.originDistrict||target.city!==observed.city||Math.hypot(position[0]-observer.position[0],position[1]-observer.position[1])>420)continue;
   const candidateKey=await sha(JSON.stringify(['explicit-new-generated-scene-spawn-candidate-v1',context.epochId,context.epochAt,context.worldVersion,context.topologyHash,context.uid,context.actorCid,context.actorGeneration,observer.receiptId,observer.receiptRevision,p.ordinal,p.registeredCid,p.registeredGeneration,position]));
   result.push(Object.freeze({source:'explicit-new-generated-scene-spawn-candidate-v1',ordinal:p.ordinal,cid:p.registeredCid,generation:p.registeredGeneration,epochId:context.epochId,epochAt:context.epochAt,worldVersion:context.worldVersion,worldMs:context.worldMs,topologyHash:context.topologyHash,position:Object.freeze(position),originDistrict:target.district,city:target.city,anchorBasis,
    candidateKey,receiptId:'candidate:'+candidateKey,receiptIssued:false,actualPresence:false,formalMotionPersisted:false,writes:0}));
   if(result.length>=12)break
  }
  const after=await db.prepare(motionContextSQL).bind(context.uid).first();if(!sameMotionRow(current,after)||!motionActorReady(after,context.uid,authority))return [];
  return result
 }catch{return []}
}
// Same fixed ordinal only. Preview uses a durable, verified own motion
// receipt but is explicitly not fresh; the write owner always calls with a
// fresh actual observer and re-computes the same map origin and scope.
export async function readFixedInitialSceneCandidate(env,context,{ordinal,observer,previewOnly=false}={},capability){
 if(capability!==formalMotionContextAuthority||activeMotionContexts.get(context)!==env?.XILE_DB||!context.clockRunning||Date.now()-context.nowMs>8000||
 observer?.source!==(previewOnly?'server-owned-motion-preview':'server-owned-motion-receipt')||
 observer.uid!==context.uid||observer.actorCid!==context.actorCid||observer.actorGeneration!==context.actorGeneration||
 observer.epochId!==context.epochId||observer.epochAt!==context.epochAt||observer.worldVersion!==context.worldVersion||observer.topologyHash!==context.topologyHash||
 observer.room!=='street'||!saneXY(observer.position)||!N(observer.receiptRevision)||!S(observer.receiptId)||!N(ordinal)||ordinal<1)return null;
 try{
  const db=env.XILE_DB,observed=scenePoint(context.map,observer.position);if(!observed||!N(observed.city)||observed.city!==observer.city)return null;
  const current=await db.prepare(motionContextSQL).bind(context.uid).first();
  const authority={ok:true,uid:context.uid,world:{version:context.worldVersion,processedMs:context.processedMs},clock:{worldMs:context.worldMs}};
  if(!motionActorReady(current,context.uid,authority)||current.cid!==context.actorCid||current.generation!==context.actorGeneration||current.epochId!==context.epochId||current.epochAt!==context.epochAt)return null;
  const release=await staticMotionReleaseRuntime.resolve(env,current);if(!staticMotionReleaseRuntime.matches(release,context))return null;
  const mapped=await sceneMap(current,context.staticMapRevision??null);if(!mapped||await canonicalMapHash(mapped)!==context.topologyHash)return null;
  const scope={epochId:context.epochId,epochAt:context.epochAt,worldVersion:context.worldVersion,worldMs:context.worldMs,sceneRevision:observer.receiptRevision,topologyRevision:context.topologyRevision};
  const p=await readFixedFormalModelOrigin(db,{map:context.map,observer:{room:'street',city:observed.city,position:observer.position},visibleTiles:viewport(context.map,{x:observer.position[0],y:observer.position[1]}),scope,ordinal},formalPopSceneAuthority);
  if(!p||p.ordinal!==ordinal||p.originDistrict!==observed.district||p.city!==observed.city||!scenePoint(context.map,p.position)||Math.hypot(p.position[0]-observer.position[0],p.position[1]-observer.position[1])>420)return null;
  const after=await db.prepare(motionContextSQL).bind(context.uid).first();if(!sameMotionRow(current,after)||!motionActorReady(after,context.uid,authority))return null;
  const candidateKey=await sha(JSON.stringify(['explicit-new-generated-scene-spawn-candidate-v1',context.epochId,context.epochAt,context.worldVersion,context.topologyHash,context.uid,context.actorCid,context.actorGeneration,observer.receiptId,observer.receiptRevision,p.ordinal,p.cid,p.generation,p.position]));
  return Object.freeze({...p,source:'explicit-new-generated-scene-spawn-candidate-v1',epochId:context.epochId,epochAt:context.epochAt,worldVersion:context.worldVersion,worldMs:context.worldMs,topologyHash:context.topologyHash,anchorBasis:'fixed-approved-public-model-origin',candidateKey,receiptId:'candidate:'+candidateKey,receiptIssued:false,actualPresence:false,formalMotionPersisted:false,previewOnly,writes:0});
 }catch{return null}
}
export async function readInitialSceneCandidate(env,context,{ordinal,observer}={},capability){
 if(!N(ordinal)||ordinal<1)return null;
 return readFixedInitialSceneCandidate(env,context,{ordinal,observer},capability);
}
export {blocker,pedestrianRoadPlace,footGait,readLocalFormalPopScene,formalPopSceneAuthority};
export function createFormalLocalSceneRuntime(){
 return Object.freeze({readAuthorizedFormalLocalScene,formalMotionContextAuthority,readFormalMotionContext,listInitialSceneCandidates,readInitialSceneCandidate,readFixedInitialSceneCandidate,blocker,pedestrianRoadPlace,footGait,staticMotionReleaseRuntime});
}

export async function readAuthorizedFormalLocalScene(env,user,authority,url,appendScene,refreshAuthority,committedC38){
 const readoutDeadline=Date.now()+6500;
 const requestedLayer=url.searchParams.get('layer'),committedOnly=requestedLayer==='committed-v1',requestedReadout=url.searchParams.get('activity-readout'),requestedStreet=url.searchParams.get('anonymous-street');
 if(url.pathname!==api||url.searchParams.getAll('feed').length!==1||url.searchParams.get('feed')!==feed||url.searchParams.getAll('layer').length>1||requestedLayer!==null&&!committedOnly||url.searchParams.getAll('activity-readout').length>1||requestedReadout!==null&&(!['model-v1','identity-v1'].includes(requestedReadout)||committedOnly)||url.searchParams.getAll('anonymous-street').length>1||requestedStreet!==null&&(!['live-v1','historical-v1'].includes(requestedStreet)||requestedLayer!==null||requestedReadout!==null)||[...url.searchParams.keys()].some(k=>!['feed','layer','activity-readout','anonymous-street'].includes(k)))return reply({error:'场景查询不接受坐标、角色或地区参数。'},400);
 if(committedOnly&&env.WORLD63_COMMITTED_LOCAL_SCENE_LAYER!=='committed')return absent('committed-layer-unavailable');
 if(!authority?.ok||authority.uid!==user||!N(authority.clock?.worldMs)||!N(authority.world?.version)||authority.world.version===0)return unavailable();
 if(authority.clock.paused)return absent('clock-paused');
 const db=env.XILE_DB;
 try{
  // A legitimate heartbeat may start a fresh online interval while this
  // read is running. Refresh the server's real clock/authority once when
  // the existing authoritative timestamp would otherwise be older than it.
  // Never extend the 8s real-time presence check or invent game time.
  const readViewport=async base=>{
   let current=base,record;
   for(let attempt=0;attempt<2;attempt++){
    record=await db.prepare(viewportSQL).bind(user).first();
    if(!record||record.version<current.world.version||record.processedMs<current.world.processedMs)return {code:'world-snapshot-changed'};
    const view={...current,world:{...current.world,version:record.version,processedMs:record.processedMs},clock:{...current.clock,worldMs:Math.max(current.clock.worldMs,record.processedMs)}};
    if(!N(record.onlineSince)||record.onlineSince<=view.clock.worldMs)return {record,view,authority:current};
    if(attempt||typeof refreshAuthority!=='function')return {code:'presence-clock-ahead'};
    const latest=await refreshAuthority(env,user);
    if(!latest?.ok||latest.uid!==user||latest.clock.paused||!N(latest.clock.worldMs)||latest.clock.worldMs<current.clock.worldMs||!N(latest.world?.version)||!N(latest.world?.processedMs)||latest.world.version<record.version||latest.world.processedMs<record.processedMs)return {code:'presence-clock-ahead'};
    current=latest;
   }return {code:'presence-clock-ahead'};
  };
  const initial=await readViewport(authority);if(initial.code)return absent(initial.code);
  const {record:row,view:first}=initial;if(!actorReady(row,user,first,Date.now())||!await lifeViewportValid(db,row,user))return absent('own-recent-viewport-unavailable');
  const mapped=await sceneMap(row,staticMotionReleaseRuntime.compiledStaticMapRevision);if(!mapped)return absent('map-topology-unavailable');
  const {map,topologyRevision}=mapped,district=formalDistrictAtScene(row.x,row.y),city=cityForDistrict.get(district),tile=map.at(row.x,row.y);
  // An authenticated fresh ordinary street viewport may be centered on a
  // road. It is never a movement/spawn proof; every model route still uses
  // verified sidewalk/public lot frontages independently.
  if(!N(city)||city>=63||!tile||tile.lake||tile.water||tile.network?.tunnel||blocker('street',row.x,row.y,map,true))return absent('verified-map-viewport-unavailable');
  // Scene plans follow the fixed simulation schedule anchored at the formal
  // epoch. A display-calendar rebase is not an elapsed-time or identity change.
  const schedule=stableFormalSceneSchedule({epochId:row.epochId,epochAt:row.epochAt,worldMs:first.clock.worldMs});
  if(!schedule)return absent('schedule-clock-unavailable');
  const {scheduleOffsetMs}=schedule;
  const scope={epochId:row.epochId,epochAt:row.epochAt,worldVersion:row.version,worldMs:first.clock.worldMs,sceneRevision:row.seen,topologyRevision,scheduleOffsetMs};
  if(requestedStreet!==null){
   if(env.WORLD63_ANONYMOUS_STREET_PROJECTION!=='owner-approved-read-v1'||env.WORLD63_CURRENT_ACTIVITY_SCENE_READ!=='owner-approved-read-v1'||env.WORLD63_CURRENT_ACTIVITY_SCENE_LAYOUT!=='wide-v1')return reply({error:'匿名街景投影未获启用。'},403);
   const sceneScope={...scope,district},observer={room:'street',city,position:[row.x,row.y]};
   const geometry=createAnonymousCurrentStreetGeometry({map,observer,visibleTiles:viewport(map,row),scope:sceneScope},formalPopSceneAuthority);
   if(!geometry)return absent('verified-map-viewport-unavailable');
   const enabled=()=>env.WORLD63_ANONYMOUS_STREET_PROJECTION==='owner-approved-read-v1'&&env.WORLD63_CURRENT_ACTIVITY_SCENE_READ==='owner-approved-read-v1'&&env.WORLD63_CURRENT_ACTIVITY_SCENE_LAYOUT==='wide-v1';
   const reader=createCurrentAnonymousStreetReader({archive:env.XILE_CURRENT_LIFE_R2,input:env.WORLD63_NATIONAL_LIFE_INPUTS,enabled});
   let timer;const projected=await Promise.race([reader.read({scope:sceneScope,mode:requestedStreet,observer,geometry,deadline:readoutDeadline-500},anonymousCurrentStreetAuthority),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),Math.max(0,readoutDeadline-Date.now()-500))})]).finally(()=>clearTimeout(timer));
   // The same original final viewport/role/map fence as the registered layer.
   // No query parameters name a district, actor, or location.
   const final=await readViewport(initial.authority);if(final.code)return absent(final.code);const {record:next,view:last}=final;
   if(!next||next.version<row.version||next.processedMs<row.processedMs||next.cid!==row.cid||next.generation!==row.generation||next.epochId!==row.epochId||next.epochAt!==row.epochAt||next.seen<row.seen||Math.hypot(next.x-row.x,next.y-row.y)>420||formalDistrictAtScene(next.x,next.y,city)!==district)return absent('viewport-changed');
   if(!actorReady(next,user,last,Date.now())||!await lifeViewportValid(db,next,user))return absent('own-recent-viewport-unavailable');
   const nextMap=await sceneMap(next,staticMotionReleaseRuntime.compiledStaticMapRevision);if(!nextMap||nextMap.digest!==mapped.digest)return absent('map-topology-changed');
   const finalScope={...scope,worldVersion:next.version,worldMs:last.clock.worldMs};
   const viewerScope=await world63VisualReturnScope(db,user,{generation:row.generation},{request_id:row.epochId,world_ms:row.epochAt});if(!S(viewerScope)||!enabled())return unavailable();
   if(!projected)return reply({ok:true,available:false,source:'anonymous-current-street-scene-v1',reason:'projection-timeout',mode:requestedStreet,plans:[],formalWrites:0,formalPresence:false,modelOnly:true});
   const ordinals=readAnonymousStreetOrdinalCandidates(projected,anonymousCurrentStreetAuthority);if(!ordinals)return unavailable();
   let occupied=[];if(ordinals.length){const r=await db.prepare('SELECT ordinal FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal IN ('+ordinals.map(()=>'?').join(',')+')').bind(scope.epochId,scope.epochAt,...ordinals).all();occupied=r.results.map(v=>v.ordinal)}
   let publicScene=filterMaterializedAnonymousStreet(projected,occupied,anonymousCurrentStreetAuthority);if(!publicScene)return unavailable();
   if(requestedStreet==='live-v1'&&publicScene.available&&finalScope.worldMs-publicScene.sealAsOfWorldMs>ANON_STREET_CAPS.liveLagMs)publicScene={...publicScene,available:false,reason:'sealed-model-stale',plans:[]};
   if(publicScene.available)publicScene={...publicScene,lagWorldMs:finalScope.worldMs-publicScene.sealAsOfWorldMs,plans:publicScene.plans.filter(p=>requestedStreet==='historical-v1'||finalScope.worldMs>=p.startWorldMs&&finalScope.worldMs<p.endWorldMs)};
   return reply({...publicScene,ok:true,viewerScope,viewerCid:row.cid,viewerGeneration:row.generation,viewport:{city,district,x:row.x,y:row.y,seen:row.seen,radius:1500},scope:finalScope});
  }
  const preparedModel=requestedReadout==='model-v1'?prepareCurrentActivitySceneModel(createCurrentAnonymousSceneSummary({archive:env.XILE_CURRENT_LIFE_R2,layout:env.WORLD63_CURRENT_ACTIVITY_SCENE_LAYOUT,enabled:()=>env.WORLD63_CURRENT_ACTIVITY_SCENE_READ==='owner-approved-read-v1'}),{...scope,district},currentActivitySceneReadAuthority):null;
  const committedScene=env.WORLD63_COMMITTED_LOCAL_SCENE==='read-only-v1'&&committedC38?createCommittedLocalSceneReader({c38:committedC38}).open(env,scope,committedLocalSceneAuthority):null;
  const scene=await readLocalFormalPopScene(db,{map,observer:{room:'street',city,position:[row.x,row.y],worldVersion:scope.worldVersion,worldMs:scope.worldMs,sceneRevision:scope.sceneRevision},visibleTiles:viewport(map,row),scope,appendScene,committedScene,publicVisual:true,committedOnly},formalPopSceneAuthority);
  if(!scene.ok)return absent(scene.code);
  const earlyModelReady=preparedModel?.isSettled()===true;
  const final=await readViewport(initial.authority);if(final.code)return absent(final.code);const {record:next,view:last}=final;
  if(!next||next.version<row.version||next.processedMs<row.processedMs||next.cid!==row.cid||next.generation!==row.generation||next.epochId!==row.epochId||next.epochAt!==row.epochAt||next.seen<row.seen||Math.hypot(next.x-row.x,next.y-row.y)>420||formalDistrictAtScene(next.x,next.y,city)!==district)return absent('viewport-changed');
  if(!actorReady(next,user,last,Date.now())||!await lifeViewportValid(db,next,user))return absent('own-recent-viewport-unavailable');
  const nextMap=await sceneMap(next,staticMotionReleaseRuntime.compiledStaticMapRevision);if(!nextMap||nextMap.digest!==mapped.digest)return absent('map-topology-changed');
  const finalScope={...scope,worldVersion:next.version,worldMs:last.clock.worldMs};
  if(Math.floor((scope.worldMs+scheduleOffsetMs+28800000)/86400000)!==Math.floor((finalScope.worldMs+scheduleOffsetMs+28800000)/86400000))return absent('scene-day-changed');
  // An unrelated world version advancement is benign for a model, but a
  // resident who became materialized in the interim must be removed. The
  // bounded indexed proof never invents real movement or assigned state.
  let plans=scene.modelPlans;
  if(plans.length){const ordinals=[...new Set(plans.map(x=>x.ordinal))];const occupied=await db.prepare('SELECT ordinal FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal IN ('+ordinals.map(()=>'?').join(',')+')').bind(scope.epochId,scope.epochAt,...ordinals).all();const ids=new Set(occupied.results.map(q=>q.ordinal));plans=plans.filter(q=>!ids.has(q.ordinal));}
  if(plans.some(p=>p.admissionRange==='append')){const active=await db.prepare("SELECT 1 ok FROM society_pop_append_tranche_scope t JOIN society_pop_append_tranche_activations v USING(tranche_id) JOIN world63_c38_allocation_manifest m ON m.manifest_id=t.c38_manifest_id AND m.epoch_id=t.epoch_id AND m.epoch_at=t.epoch_at WHERE t.epoch_id=? AND t.epoch_at=? AND t.scope_kind='all-complement' AND NOT EXISTS(SELECT 1 FROM society_pop_append_tranche_revocations r WHERE r.approval_id=v.approval_id) AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=m.manifest_id)").bind(scope.epochId,scope.epochAt).first();if(active?.ok!==1)plans=plans.filter(q=>q.admissionRange!=='append')}
  const viewerScope=await world63VisualReturnScope(db,user,{generation:row.generation},{request_id:row.epochId,world_ms:row.epochAt});if(!S(viewerScope))return unavailable();
  const allowedIds=new Set(plans.map(p=>p.ordinal));
  const finalDto={ok:true,available:true,source:'formal-npc-visual-viewport-v1',viewportBasis:'authenticated-recent-presence-visual-hint',formalPresence:false,
   viewerScope,viewerCid:row.cid,viewerGeneration:row.generation,viewport:{city,district,x:row.x,y:row.y,seen:row.seen,radius:1500},
   scope:finalScope,...(committedOnly?{sceneLayer:'committed'}:{sceneLayer:'base',committedLayerAvailable:env.WORLD63_COMMITTED_LOCAL_SCENE_READ_EXTENSIONS==='verified-v1'}),...(scene.sceneDensityMode?{sceneDensityMode:scene.sceneDensityMode}:{}),checkedIdentities:scene.checkedIdentities,districtReads:scene.districtReads,modelPlans:plans.map(({modelHouseholdReference:_discardG10HouseholdReference,...publicPlan})=>publicPlan),entities:scope.worldMs===finalScope.worldMs?scene.entities.filter(q=>allowedIds.has(q.ordinal)&&q.positionAuthority==='model-visual-only'&&!q.formalPresence):[],writes:0,addedPopulation:0,actualAttendanceAdded:0};
  if(requestedReadout!==null&&Date.now()+50<readoutDeadline){
   const reader=preparedModel;
   const readPositions=async(ev,uid,view,cap)=>{
    try{const has=await db.prepare("SELECT 1 AS ok FROM world63_formal_motion_heads WHERE epoch_id=? AND epoch_at=? AND subject_kind='player' AND subject_key=?").bind(view.scope.epochId,view.scope.epochAt,uid).first();if(has?.ok!==1)return null;
     const read=createVerifiedNearbyPositionAggregate({motionRuntime:currentActivityMotionRuntime,readMotionContext:(x,u)=>readFormalMotionContext(x,u,last,formalMotionContextAuthority)});return read(ev,uid,view,cap)
    }catch{return null}
   };
   const withReadout=await attachCurrentActivitySceneReadout(env,user,finalDto,{modelReader:reader,readPositions,includeModel:requestedReadout==='model-v1',timeoutMs:Math.min(700,readoutDeadline-Date.now()),modelTimeoutMs:Math.min(1800,readoutDeadline-Date.now())},currentActivitySceneReadAuthority);
   if(withReadout!==finalDto){
    let timer;const checked=await Promise.race([db.prepare(recheckSQL).bind(user).first().then(value=>({value})).catch(()=>null),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),Math.max(0,readoutDeadline-Date.now()))})]).finally(()=>clearTimeout(timer));
    if(checked){const own=checked.value;if(!own||!fresh(own,Date.now())||own.cid!==next.cid||own.generation!==next.generation||own.epochId!==next.epochId||own.epochAt!==next.epochAt||own.version<next.version||own.suspended||inCustody(parse(own.legal))||own.seen<next.seen||Math.hypot(own.x-next.x,own.y-next.y)>420||formalDistrictAtScene(own.x,own.y,city)!==district)return absent('viewport-changed');if(own.version===next.version)return reply(withReadout);
     if(requestedReadout==='model-v1'&&own.version>next.version)return reply(attachPreparedAnonymousSceneReadout(finalDto,preparedModel,true,currentActivitySceneReadAuthority));
    }
   }
  }
  if(requestedReadout==='model-v1')return reply(attachPreparedAnonymousSceneReadout(finalDto,preparedModel,earlyModelReady,currentActivitySceneReadAuthority));
  return reply(finalDto);
 }catch{return unavailable()}
}
