// R1260 actual original registered parked source preparation.
// Never publishes a watermark/lease, never proves historical emptiness.
// Reuse exact original positive owner geometry from #2429/#2401.
import {parkedReadSQL,originalParkedCandidates,verifyOriginalParked} from './regional-registered-parked-observation-r1255.mjs';
import {originalShortRegionRect,originalRegionalCells,nativeManifest} from './regional-registered-short-prefix-readiness-r1260.mjs';
const N=(x,l=0)=>Number.isSafeInteger(x)&&x>=l,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200;
const same=(a,b,keys)=>keys.every(k=>a?.[k]===b?.[k]);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const blocked=(code)=>Object.freeze({source:'registered-parked-original-source-review-v1',code,complete:false,committable:false,writes:0});
const invalidPlayer="(json_type(body,'$.caravan') NOT IN ('object','null') OR (json_type(body,'$.caravan.vehicleParking')<>'null' AND (COALESCE(typeof(json_extract(body,'$.caravan.vehicleParking.pose.x')),'null') NOT IN ('integer','real') OR COALESCE(typeof(json_extract(body,'$.caravan.vehicleParking.pose.y')),'null') NOT IN ('integer','real') OR abs(CAST(json_extract(body,'$.caravan.vehicleParking.pose.x') AS REAL))>9007199254740991 OR abs(CAST(json_extract(body,'$.caravan.vehicleParking.pose.y') AS REAL))>9007199254740991)))";
const invalidNpc=invalidPlayer.replaceAll("body,","actor_json,");
const missingPlayer="json_type(body,'$.caravan')='object' AND COALESCE(json_type(body,'$.caravan.vehicleParking'),'null')='null'";
const missingNpc=missingPlayer.replaceAll("body,","actor_json,");
const playerGrid="json_extract(body,'$.caravan.vehicleParking.pose.x') IS NOT NULL AND json_extract(body,'$.caravan.vehicleParking.pose.y') IS NOT NULL AND CAST(json_extract(body,'$.caravan.vehicleParking.pose.x') AS INTEGER)/256 IN (SELECT value FROM json_each(?)) AND CAST(json_extract(body,'$.caravan.vehicleParking.pose.y') AS INTEGER)/256 BETWEEN ? AND ? AND json_extract(body,'$.caravan.vehicleParking.pose.x') BETWEEN ? AND ? AND json_extract(body,'$.caravan.vehicleParking.pose.y') BETWEEN ? AND ? AND json_extract(body,'$.caravan.vehicleParking.status')='parked'";
const npcGrid=playerGrid.replaceAll("body,","actor_json,");
// Shadow includes every numeric coordinate candidate, including real-valued
// or legacy UUID-less titles that the original positive source cannot use.
// Invalid/unlocated global sentinels stay indexed, not broad private scans.
export const originalParkedReviewSQL=Object.freeze({
 playerAll:"SELECT count(*) n FROM (SELECT 1 FROM society_entities INDEXED BY world63_family_vehicle_grid_v1 WHERE kind='people' AND "+playerGrid+" LIMIT 129)",
 npcAll:"SELECT count(*) n FROM (SELECT 1 FROM society_npc_economic_principals INDEXED BY world63_family_vehicle_npc_grid_v1 WHERE epoch_id=? AND epoch_at=? AND "+npcGrid+" LIMIT 129)",
 playerInvalid:"SELECT 1 unknown FROM society_entities INDEXED BY world63_family_vehicle_invalid_v1 WHERE kind='people' AND "+invalidPlayer+" LIMIT 1",
 npcInvalid:"SELECT 1 unknown FROM society_npc_economic_principals INDEXED BY world63_family_vehicle_npc_invalid_v1 WHERE epoch_id=? AND epoch_at=? AND "+invalidNpc+" LIMIT 1",
 playerMissing:"SELECT 1 unknown FROM society_entities INDEXED BY world63_family_vehicle_missing_v1 WHERE kind='people' AND "+missingPlayer+" LIMIT 1",
 npcMissing:"SELECT 1 unknown FROM society_npc_economic_principals INDEXED BY world63_family_vehicle_npc_missing_v1 WHERE epoch_id=? AND epoch_at=? AND "+missingNpc+" LIMIT 1",
 priorWatermark:"SELECT epoch_id,epoch_at,cell_key,category,source_owner,source_revision,receipt_id,source_digest,valid,min_x,max_x,min_y,max_y,city,topology_hash,world_version,world_ms,clock_revision,from_real_ms,through_real_ms,from_motion_ms,motion_ms FROM world63_region_source_watermark_v1 WHERE epoch_id=? AND epoch_at=? AND cell_key=? AND category='registered-parked'",
 world:"SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2"
});
const validBounds=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isSafeInteger)&&b[2]-b[0]===840&&[560,720].includes(b[3]-b[1]);
const intersects=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
// Actual old source limited 720u arbitrary collision rect; this adapter
// only accepts one exact original signed native cell (840 x 560/720).
// +/-1024 original installed parked invalidation bound; actual 2-axis
// index equality X + ranged Y. Never truncate an actual local row set.
export function originalParkedCellGrid(cell){
 const b=cell?.bounds;if(!K(cell?.cellKey)||!validBounds(b))return null;
 const coords=[b[0]-1024,b[2]+1024,b[1]-1024,b[3]+1024];
 if(!coords.every(Number.isSafeInteger))return null;
 const [gx0,gx1,gy0,gy1]=coords.map(n=>Math.trunc(n/256));
 if(gx1-gx0>12||gy1-gy0>12)return null;
 return Object.freeze([JSON.stringify(Array.from({length:gx1-gx0+1},(_,i)=>gx0+i)),gy0,gy1,...coords]);
}
export function exactOriginalSignedParkedCell(map,cell){
 const b=cell?.bounds;if(!map?.world?.at||!validBounds(b))return false;
 const t=map.world.at((b[0]+b[2])/2,(b[1]+b[3])/2);
 return !!t&&N(t.key)&&[0,160].includes(t.dy)&&String(t.key)===cell.cellKey&&t.x===b[0]&&t.y===b[1]&&t.x+840===b[2]&&t.y+560+t.dy===b[3]&&N(t.urbanCity)&&t.urbanCity===cell.city;
}
function cellStatements(db,scope,cell){
 const a=originalParkedCellGrid(cell);if(!a)throw Error('original signed parked cell scope');
 const ep=[scope.epochId,scope.epochAt];
 return [db.prepare(originalParkedReviewSQL.world),
  db.prepare(parkedReadSQL.player).bind(...a),db.prepare(parkedReadSQL.npc).bind(...ep,...a),
  db.prepare(originalParkedReviewSQL.playerAll).bind(...a),db.prepare(originalParkedReviewSQL.npcAll).bind(...ep,...a),
  db.prepare(originalParkedReviewSQL.playerInvalid),db.prepare(originalParkedReviewSQL.npcInvalid).bind(...ep),
  db.prepare(originalParkedReviewSQL.playerMissing),db.prepare(originalParkedReviewSQL.npcMissing).bind(...ep),
  db.prepare(originalParkedReviewSQL.priorWatermark).bind(...ep,cell.cellKey)];
}
export function originalParkedReadUnknowns(parts,scope){
 if(!Array.isArray(parts)||parts.length!==10||parts.some(p=>!Array.isArray(p)))return ['read-unavailable'];
 const [world,players,npcs,playerAll,npcAll,playerInvalid,npcInvalid,playerMissing,npcMissing,prior]=parts,unknown=[];
 if(world.length!==1||!same(world[0],scope,['epochId','epochAt','worldVersion','worldMs']))unknown.push('original-processed-world-changed');
 if(players.length>128||npcs.length>128||playerAll.length!==1||npcAll.length!==1||!N(playerAll[0]?.n)||!N(npcAll[0]?.n)||playerAll[0].n>128||npcAll[0].n>128)unknown.push('original-parked-window-saturated');
 else if(playerAll[0].n!==players.length||npcAll[0].n!==npcs.length)unknown.push('original-parked-filtered-title-or-pose');
 if(playerInvalid.length||npcInvalid.length)unknown.push('original-unknown-parking-geometry');
 if(playerMissing.length||npcMissing.length)unknown.push('original-unlocated-title');
 if(prior.length>1)unknown.push('original-watermark-ambiguous');
 return unknown;
}
const clockScope=c=>c?.source==='formal-committed-processed-clock-v1'&&c.ok===true&&c.paused===false&&c.readyForActualActivities===true&&K(c.epochId)&&N(c.epochAt,1)&&N(c.worldVersion,1)&&N(c.processedWorldMs,c.epochAt)&&N(c.authoritativeWorldMs,c.processedWorldMs)&&N(c.clockRevision);
const matchesClock=(c,s)=>clockScope(c)&&same(c,s,['epochId','epochAt','worldVersion','clockRevision'])&&c.processedWorldMs===s.worldMs;
function privateTitleShape(c,proof){
 return Object.freeze({kind:c.row.kind,actor:c.row.actor,cid:c.row.cid,generation:c.row.generation,vehicleId:c.car.vehicleInstanceId,
  revision:c.park.revision,kindAtPark:c.park.kind,key:c.park.key,model:c.car.model,plate:c.car.plate,purchased:c.car.purchased,
  pose:Object.freeze({...c.pose}),bounds:Object.freeze([...proof.bounds])});
}
// Read-only predicates for the future ORIGINAL producer transaction. No
// claim that these suffice for a complete source, no source receipt/write.
// The concurrent source-generation fence is still absent; keep false.
export function parkedWatermarkComparisonFence(scope,cell,prior){
 if(!K(scope?.epochId)||!N(scope.epochAt,1)||!N(scope.worldVersion,1)||!N(scope.worldMs,scope.epochAt)||!K(cell?.cellKey)||!validBounds(cell.bounds))return null;
 const base="EXISTS(SELECT 1 FROM society_world w WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=?) AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)e WHERE e.request_id=? AND e.world_ms=?) AND NOT EXISTS(SELECT 1 FROM world63_region_lease_cell_v1 c JOIN world63_region_lease_v1 l USING(lease_id) LEFT JOIN world63_region_lease_outcome_v1 o USING(lease_id) WHERE c.epoch_id=? AND c.epoch_at=? AND c.cell_key=? AND o.lease_id IS NULL AND l.expires_real_ms>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER))";
 const id="w.epoch_id=? AND w.epoch_at=? AND w.cell_key=? AND w.category='registered-parked'";
 const bind=[scope.worldVersion,scope.worldMs,scope.epochId,scope.epochAt,scope.epochId,scope.epochAt,cell.cellKey,scope.epochId,scope.epochAt,cell.cellKey];
 if(prior==null)return Object.freeze({sql:base+" AND NOT EXISTS(SELECT 1 FROM world63_region_source_watermark_v1 w WHERE "+id+")",bind:Object.freeze(bind),committable:false});
 const fields=['source_owner','source_revision','receipt_id','source_digest','valid','min_x','max_x','min_y','max_y','city','topology_hash','world_version','world_ms','clock_revision','from_real_ms','through_real_ms','from_motion_ms','motion_ms'];
 if(prior.epoch_id!==scope.epochId||prior.epoch_at!==scope.epochAt||prior.cell_key!==cell.cellKey||prior.category!=='registered-parked'||!K(prior.source_owner)||!N(prior.source_revision,1)||!K(prior.receipt_id)||!H(prior.source_digest)||fields.some(k=>prior[k]==null))return null;
 return Object.freeze({sql:base+" AND EXISTS(SELECT 1 FROM world63_region_source_watermark_v1 w WHERE "+id+" AND "+fields.map(k=>'w.'+k+' IS ?').join(' AND ')+")",
  bind:Object.freeze([...bind,...fields.map(k=>prior[k])]),committable:false});
}

// Tokens come only from #2641's private actual stage and #2647's exact
// native cell derivation. No browser cell ID, arbitrary rect or synthetic map.
export function createOriginalSignedParkedCellSelector({readPrivateStage}={}){
 const issued=new WeakMap();
 async function derive(env,uid,stageToken){
  if(!env?.XILE_DB||typeof readPrivateStage!=='function'||stageToken?.source!=='world63-registered-drive-short-raw-prefix-review-v1'||stageToken.committable!==false)return null;
  const v=readPrivateStage(stageToken),s=v?.s,head=s?.head;
  if(v?.env!==env||v.uid!==uid||!head||head.geometryPin!==nativeManifest||v.map?.pin!==nativeManifest||!H(v.map.releaseDigest)||v.envelope?.binding?.anchorRef!==head.anchorRef||!await v.map.check())return null;
  const geo=s.parking.nativePositionGeometry(v.map.world),rect=originalShortRegionRect(v.envelope.steps,geo.models[s.style]),grid=rect&&originalRegionalCells(v.map.world,rect);
  if(!grid)return null;
  return {v,cells:grid.cells.map(c=>Object.freeze({...c,city:grid.city,geometryPin:head.geometryPin,releaseDigest:v.map.releaseDigest,
   epochId:head.epochId,epochAt:head.epochWorldMs,clockRevision:s.clock.revision,anchorRef:head.anchorRef}))};
 }
 async function select(env,uid,stageToken){
  const d=await derive(env,uid,stageToken);if(!d)return null;
  return Object.freeze(d.cells.map(cell=>{const t=Object.freeze({source:'original-private-signed-parked-cell-v1'});issued.set(t,{env,uid,stageToken,cell});return t}));
 }
 async function read(env,uid,token){
  const a=issued.get(token);if(!a||a.env!==env||a.uid!==uid)return null;
  const d=await derive(env,uid,a.stageToken),current=d?.cells.find(c=>c.cellKey===a.cell.cellKey);
  return current&&JSON.stringify(current)===JSON.stringify(a.cell)?current:null;
 }
 return Object.freeze({select,read});
}
// Original private approved owner must supply the genuine processed clock,
// signed map, and existing park runtime. No public input or map replacement.
export function createOriginalRegisteredParkedSourceReview({readProcessedClock,readSignedMap,readParking,readOriginalSignedCells}={}){
 const staged=new WeakMap();
 async function read(env,uid,originalPrivateCellToken){
  try{
   if(!env?.XILE_DB?.batch||!K(uid)||typeof readProcessedClock!=='function'||typeof readSignedMap!=='function'||typeof readParking!=='function'||typeof readOriginalSignedCells!=='function')return blocked('original-private-source-owners-unavailable');
   const db=env.XILE_DB,firstAt=Date.now(),clock=await readProcessedClock(env),cell=await readOriginalSignedCells(env,uid,originalPrivateCellToken);
   if(!clockScope(clock)||!cell||!validBounds(cell.bounds)||!N(cell.city)||cell.city>=63||cell.geometryPin!==nativeManifest||!H(cell.releaseDigest)||cell.epochId!==clock.epochId||cell.epochAt!==clock.epochAt||cell.clockRevision!==clock.clockRevision)return blocked('original-signed-cell-or-clock-unavailable');
   const scope=Object.freeze({epochId:clock.epochId,epochAt:clock.epochAt,worldVersion:clock.worldVersion,worldMs:clock.processedWorldMs,clockRevision:clock.clockRevision,city:cell.city,topologyHash:cell.geometryPin});
   const [x0,y0,x1,y1]=cell.bounds,focus=[{x:Math.floor((x0+x1)/2),y:Math.floor((y0+y1)/2)},{x:x0-1024,y:y0-1024},{x:x1+1024,y:y1+1024}];
   const [map,parking]=await Promise.all([readSignedMap(db,focus),readParking()]);
   if(!map||map.pin!==cell.geometryPin||map.releaseDigest!==cell.releaseDigest||!await map.check()||!exactOriginalSignedParkedCell(map,cell)||!parking)return blocked('original-signed-parked-geometry-unavailable');
   const get=async()=>{const b=await db.batch(cellStatements(db,scope,cell));return Array.isArray(b)&&b.length===10&&b.every(x=>x.success===true&&Array.isArray(x.results))?b.map(x=>x.results):null};
   const first=await get();if(!first)return blocked('original-parked-read-unavailable');
   const unknown=originalParkedReadUnknowns(first,scope),positive=[];
   if(unknown.includes('original-processed-world-changed'))return blocked('original-processed-world-changed');
   const c=originalParkedCandidates(first[1],first[2],scope);
   if(c.saturated||c.rows.length!==first[1].length+first[2].length)unknown.push('original-title-or-member-proof-incomplete');
   for(const row of c.rows){
    const proof=verifyOriginalParked(row,scope,parking,map.world);
    if(!proof||!Array.isArray(proof.bounds)||proof.bounds.length!==4||!proof.bounds.every(Number.isSafeInteger)||
      proof.bounds[0]<row.pose.x-1024||proof.bounds[2]>row.pose.x+1024||proof.bounds[1]<row.pose.y-1024||proof.bounds[3]>row.pose.y+1024){unknown.push('original-parked-hull-unverified');continue}
    if(intersects(proof.bounds,cell.bounds))positive.push(privateTitleShape(row,proof));
   }
   const second=await get(),latest=await readProcessedClock(env),cellAgain=await readOriginalSignedCells(env,uid,originalPrivateCellToken),throughAt=Date.now();
   if(env.XILE_DB!==db||!second||JSON.stringify(first)!==JSON.stringify(second)||!matchesClock(latest,scope)||!cellAgain||
    JSON.stringify(cellAgain)!==JSON.stringify(cell)||!await map.check()||throughAt<firstAt||throughAt-firstAt>2000)return blocked('original-parked-read-changed-or-expired');
   // This digest is from actual current original source rows, not a source
   // owner receipt or permission. Repeated reads cannot rule out ABA/unknown
   // writer races in the interval; never claim historical completeness.
   const prior=first[9][0]??null;
   if(prior&&(!N(prior.source_revision,1)||!K(prior.source_owner)||!K(prior.receipt_id)||!H(prior.source_digest)))unknown.push('original-watermark-shape-unverified');
   const sourceDigest=await sha(['registered-parked-current-comparison-v1',scope,cell,map.pin,map.releaseDigest,first.slice(0,9),positive]);
   const watermarkFence=parkedWatermarkComparisonFence(scope,cell,prior);if(!watermarkFence)unknown.push('original-watermark-comparison-fence-unavailable');
   const reasons=Object.freeze([...new Set([...unknown,'original-complete-writer-and-source-generation-proof-missing','original-coordinator-npc-projection-and-watermark-owner-missing'])].sort());
   const out=Object.freeze({source:'registered-parked-original-source-review-v1',code:'real-current-positive-only',positiveCount:positive.length,unknownCount:reasons.length,complete:false,committable:false,writes:0});
   staged.set(out,{db,uid,scope,cell:Object.freeze({...cell}),positive:Object.freeze(positive),reasons,
    watermark:Object.freeze({category:'registered-parked',sourceDigest,expectedPriorRevision:prior&&N(prior.source_revision,1)?prior.source_revision:prior?null:0,
     existingSourceOwner:prior?.source_owner??null,existingReceipt:prior?.receipt_id??null,watermarkFence,
     observedFromRealMs:firstAt,observedThroughRealMs:throughAt,sourceReceipt:null,complete:false,committable:false})});
   return out;
  }catch{return blocked('original-parked-source-review-unavailable')}
 }
 function takePrivateSource(token){const value=staged.get(token);staged.delete(token);return value??null}
 return Object.freeze({read,takePrivateSource});
}
