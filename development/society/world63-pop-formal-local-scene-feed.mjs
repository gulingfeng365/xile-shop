// Authorized, read-only visual scene feed. No player movement, occupancy,
// hiring, purchase or role authority is derived from presence. The request
// has no coordinate/identity/district selector; only authenticated own
// recent server presence is a short-lived viewport hint.
import {region,simulate,width,height,offset,originY,column,row} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {across,deep,north} from '../../site/city2d-grid.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {playerProfile} from '../../site/city2d-avatar.js';
import {inCustody} from '../../site/city2d-law.js';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {formalPopSceneAuthority,readLocalFormalPopScene,formalDistrictAtScene,formalLocalSceneTileOrigin,chooseFormalLocalSceneBudget} from './world63-pop-formal-local-scene.mjs';
import {world63VisualReturnScope} from './world63-visual-return.mjs';

const api='/api/world/world63/society',feed='formal-local-scene';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const reply=(body,status=200,more={})=>Response.json(body,{status,headers:{...headers,...more}});
const absent=reason=>reply({ok:true,available:false,reason,source:'formal-npc-visual-viewport-v1',entities:[],modelPlans:[],writes:0});
const unavailable=()=>reply({ok:false,error:'登记居民场景暂不可用。'},503);
const S=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x,N=n=>Number.isSafeInteger(n)&&n>=0;
const parse=x=>{try{return JSON.parse(x)}catch{return null}};
const epochSQL=`SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`;
const cityForDistrict=new Map(populationIndexInfo().districts.map(p=>[p.district,p.city]));
const viewportSQL=`SELECT u.id uid,p.room,p.x,p.y,p.vehicle,p.seen,
 json_extract(e.body,'$.cid') cid,json_type(e.body,'$.cid') cidType,
 json_extract(e.body,'$.generation') generation,json_type(e.body,'$.generation') generationType,
 json_extract(e.body,'$.avatar') avatar,json_extract(o.detail,'$.avatar') seenAvatar,
 json_extract(o.detail,'$.onlineSince') onlineSince,
 json_extract(e.body,'$.armory.case') legal,json_extract(e.body,'$.incident.stage') incidentStage,
 json_extract(e.body,'$.lifeStatus') lifeStatus,json_extract(e.body,'$.deceased') deceased,json_extract(e.body,'$.suspended') suspended,
 w.version,json_extract(w.body,'$.now') processedMs,epoch.request_id epochId,epoch.world_ms epochAt,
 json_type(w.body,'$.works') worksType,json_extract(w.body,'$.works') works,
 json_type(w.body,'$.development') developmentType,json_extract(w.body,'$.development') development,
 (SELECT json_group_array(json_object('firm',CAST(f.entity_id AS INTEGER),'city',json_extract(f.body,'$.city'),'sector',json_extract(f.body,'$.sector'),
  'name',json_extract(f.body,'$.name'),'form',json_extract(f.body,'$.form'),'open',json_extract(f.body,'$.open'),'sealed',json_extract(f.body,'$.sealed'),
  'sites',json(json_extract(f.body,'$.sites')))) FROM society_entities f WHERE f.kind='firms' AND json_type(f.body,'$.sites')='array' AND json_array_length(f.body,'$.sites')>0) fronts,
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
async function sceneMap(row){
 if(![null,'object','array'].includes(row.worksType)||![null,'object'].includes(row.developmentType))return null;
 const works=row.works?parse(row.works):{},development=row.development?parse(row.development):{},fronts=parse(row.fronts);
 if(row.works&&!works||row.development&&!development||!Array.isArray(fronts)||fronts.length>1200)return null;
 // Only public geometry fields; a second cache can never cross an epoch.
 const raw=JSON.stringify([row.epochId,row.epochAt,works,development,fronts]);
 if(raw.length>800000)return null;
 if(mapCache?.raw===raw)return mapCache;
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),b=>b.toString(16).padStart(2,'0')).join('');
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
 return mapCache={raw,digest,topologyRevision,map};
}
function viewport(map,position){
 const i=column(position.x),j=row(position.y),tiles=[];
 for(const [u,v] of [[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
  const tile=map.at((i+u)*width+width/2,originY(j+v)+220);
  if(tile&&!tiles.some(t=>t.key===tile.key))tiles.push(tile)
 }
 return tiles;
}
export async function readAuthorizedFormalLocalScene(env,user,authority,url){
 if(url.pathname!==api||url.searchParams.getAll('feed').length!==1||url.searchParams.get('feed')!==feed||[...url.searchParams.keys()].some(k=>k!=='feed'))return reply({error:'场景查询不接受坐标、角色或地区参数。'},400);
 if(!authority?.ok||authority.uid!==user||!N(authority.clock?.worldMs)||!N(authority.world?.version)||authority.world.version===0)return unavailable();
 if(authority.clock.paused)return absent('clock-paused');
 const db=env.XILE_DB;
 try{
  const row=await db.prepare(viewportSQL).bind(user).first();
  if(row&&(row.version!==authority.world.version||row.processedMs!==authority.world.processedMs))return absent('world-snapshot-changed');
  if(!actorReady(row,user,authority,Date.now())||!await lifeViewportValid(db,row,user))return absent('own-recent-viewport-unavailable');
  const mapped=await sceneMap(row);if(!mapped)return absent('map-topology-unavailable');
  const {map,topologyRevision}=mapped,district=formalDistrictAtScene(row.x,row.y),city=cityForDistrict.get(district),tile=map.at(row.x,row.y);
  if(!N(city)||city>=63||!tile||tile.lake||tile.water||tile.network?.tunnel||formalLocalSceneTileOrigin(tile)?.city!==city||
   blocker('street',row.x,row.y,map,true)||pedestrianRoadPlace(tile,row.x,row.y)==='road')return absent('verified-map-viewport-unavailable');
  const scope={epochId:row.epochId,epochAt:row.epochAt,worldVersion:row.version,worldMs:authority.clock.worldMs,sceneRevision:row.seen,topologyRevision};
  const visibleTiles=viewport(map,row),budget=chooseFormalLocalSceneBudget(map,[row.x,row.y],visibleTiles);
  const scene=await readLocalFormalPopScene(db,{map,observer:{room:'street',city,position:[row.x,row.y],worldVersion:scope.worldVersion,worldMs:scope.worldMs,sceneRevision:scope.sceneRevision},visibleTiles,scope,budget},formalPopSceneAuthority);
  if(!scene.ok)return absent(scene.code);
  // Position is only a visual hint. Reject changed life, world, mode or a
  // moved-out viewport rather than returning a stale/remote location.
  const next=await db.prepare(recheckSQL).bind(user).first();
  if(!fresh(next,Date.now())||next.suspended||inCustody(parse(next.legal))||next.seen<row.seen||next.cid!==row.cid||next.generation!==row.generation||next.version!==row.version||next.epochId!==row.epochId||next.epochAt!==row.epochAt||Math.hypot(next.x-row.x,next.y-row.y)>420||formalDistrictAtScene(next.x,next.y,city)!==district)return absent('viewport-changed');
  const viewerScope=await world63VisualReturnScope(db,user,{generation:row.generation},{request_id:row.epochId,world_ms:row.epochAt});
  if(!S(viewerScope))return unavailable();
  // No full player/source/position-authority/private data leaves this feed.
  return reply({ok:true,available:true,source:'formal-npc-visual-viewport-v1',viewportBasis:'authenticated-recent-presence-visual-hint',formalPresence:false,
   viewerScope,viewerCid:row.cid,viewerGeneration:row.generation,viewport:{city,district,x:row.x,y:row.y,seen:row.seen,radius:1500},
   scope,identityBudget:scene.identityBudget,selection:scene.selection,checkedIdentities:scene.checkedIdentities,districtReads:scene.districtReads,modelPlans:scene.modelPlans,entities:scene.entities.filter(q=>q.positionAuthority==='model-visual-only'&&!q.formalPresence),writes:0,addedPopulation:0,actualAttendanceAdded:0});
 }catch{return unavailable()}
}
