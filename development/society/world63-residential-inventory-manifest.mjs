// Deterministic inventory manifest for address-only owner review.
// No approval/signature/registration/assignment, no production mutation.
export const catalogueSha='5feb0d523d20f50414f9137eacd07460efa5a23f9b994fa8260e771e53eba1e4';
export const groupedInventoryRightsSQL="WITH head AS (SELECT w.version,json_extract(w.body,'$.now') ms,w.body,e.request_id epoch_id,e.world_ms epoch_at FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND w.version=?1 AND e.request_id=?2 AND e.world_ms=?3), candidates AS (SELECT h.epoch_id,h.epoch_at,h.body, json_extract(a.value,'$[0]') home_id,json_extract(a.value,'$[1]') floor_key,json_extract(a.value,'$[2]') door_id,json_extract(a.value,'$[4]') legacy_market_unit,json_extract(a.value,'$[5]') floor FROM head h,json_each(?4) a), legacyRights AS MATERIALIZED(SELECT j.value FROM society_entities e JOIN json_each(json_array(json_extract(e.body,'$.birthHome'),json_extract(e.body,'$.lease'),json_extract(e.body,'$.homeTitle'))) j WHERE e.kind IN('people','npcs') AND j.type='object'), typedRights AS MATERIALIZED(SELECT j.value FROM society_npc_economic_principals e JOIN json_each(json_array(json_extract(e.actor_json,'$.birthHome'),json_extract(e.actor_json,'$.lease'),json_extract(e.actor_json,'$.homeTitle'))) j WHERE j.type='object')\n SELECT c.home_id,EXISTS(SELECT 1 FROM world63_residential_unit_registration_v1 r WHERE r.epoch_id=c.epoch_id AND r.epoch_at=c.epoch_at AND (r.home_id=c.home_id OR r.floor_key=c.floor_key)) registered,\n EXISTS(SELECT 1 FROM world63_residential_family_assignment_v1 r WHERE r.epoch_id=c.epoch_id AND r.epoch_at=c.epoch_at AND r.home_id=c.home_id) assigned,\n EXISTS(SELECT 1 FROM json_each(c.body,'$.development') d WHERE d.key=c.door_id) OR EXISTS(SELECT 1 FROM json_each(c.body,'$.works') d WHERE d.key=c.door_id) changed,\n EXISTS(SELECT 1 FROM legacyRights j WHERE (\n (json_extract(j.value,'$.home')=c.door_id OR json_extract(j.value,'$.home')=c.floor_key OR json_extract(j.value,'$.home')=c.home_id)\n OR (substr(json_extract(j.value,'$.home'),1,length(c.door_id)+1)=c.door_id||'#' AND\n  (CAST(substr(json_extract(j.value,'$.home'),length(c.door_id)+2) AS INTEGER)/100=c.floor OR (substr(json_extract(j.value,'$.home'),length(c.door_id)+2) NOT GLOB '[0-9]*' OR substr(json_extract(j.value,'$.home'),length(c.door_id)+2) GLOB '*[^0-9]*')))\n OR ((json_extract(j.value,'$.door')=c.door_id OR json_extract(j.value,'$.unit')=c.legacy_market_unit) AND\n (json_type(j.value,'$.floor') IS NOT 'integer' OR json_extract(j.value,'$.floor')=c.floor))\n  )) legacy,\n EXISTS(SELECT 1 FROM typedRights j WHERE (\n (json_extract(j.value,'$.home')=c.door_id OR json_extract(j.value,'$.home')=c.floor_key OR json_extract(j.value,'$.home')=c.home_id)\n OR (substr(json_extract(j.value,'$.home'),1,length(c.door_id)+1)=c.door_id||'#' AND\n  (CAST(substr(json_extract(j.value,'$.home'),length(c.door_id)+2) AS INTEGER)/100=c.floor OR (substr(json_extract(j.value,'$.home'),length(c.door_id)+2) NOT GLOB '[0-9]*' OR substr(json_extract(j.value,'$.home'),length(c.door_id)+2) GLOB '*[^0-9]*')))\n OR ((json_extract(j.value,'$.door')=c.door_id OR json_extract(j.value,'$.unit')=c.legacy_market_unit) AND\n (json_type(j.value,'$.floor') IS NOT 'integer' OR json_extract(j.value,'$.floor')=c.floor))\n  )) typed,\n EXISTS(SELECT 1 FROM society_pop_members p WHERE p.epoch_id=c.epoch_id AND p.epoch_at=c.epoch_at AND (\n json_extract(p.current_json,'$.homeId') IN (c.home_id,c.floor_key,c.door_id)\n OR (substr(json_extract(p.current_json,'$.homeId'),1,length(c.door_id)+1)=c.door_id||'#' AND\n (CAST(substr(json_extract(p.current_json,'$.homeId'),length(c.door_id)+2) AS INTEGER)/100=c.floor OR (substr(json_extract(p.current_json,'$.homeId'),length(c.door_id)+2) NOT GLOB '[0-9]*' OR substr(json_extract(p.current_json,'$.homeId'),length(c.door_id)+2) GLOB '*[^0-9]*'))))) pop\n FROM candidates c ORDER BY c.home_id";
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(typeof x==='string'?x:canonical(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const pos=x=>nat(x)&&x>0;
function contiguous(groups,total,max){
 if(!Array.isArray(groups)||!groups.length)return false;
 let offset=0;
 for(const g of groups){if(g.offset!==offset||!pos(g.count)||g.count>max)return false;offset+=g.count}
 return offset===total;
}
const flags=['registered','assigned','changed','legacy','typed','pop'];
export async function buildAddressOnlyInventoryManifest({rawCatalogue,pin,geometryProof,rightsProof}={}){
 try{
 if(typeof rawCatalogue!=='string'||await sha(rawCatalogue)!==catalogueSha||!pin||!pos(pin.worldVersion)||!nat(pin.epochAt)||!nat(pin.worldMs)||typeof pin.epochId!=='string'||
  geometryProof?.catalogueSha!==catalogueSha||geometryProof.worldVersion!==pin.worldVersion||!hex(geometryProof.packedSha)||!hex(geometryProof.geometryDigest)||
  rightsProof?.worldVersion!==pin.worldVersion||rightsProof.epochId!==pin.epochId||rightsProof.epochAt!==pin.epochAt||rightsProof.rowsWritten!==0)return null;
 const list=JSON.parse(rawCatalogue).rows.map(([door,legacyMarketUnit,city,district,floor,entrance,shoulder,access,layoutSha,legacyMarketFloor])=>{
  let room=floor+'01',homeId=door+'#'+room,floorKey=door+':'+floor;
  return {door,legacyMarketUnit,city,district,floor,room,homeId,floorKey,entrance,shoulder,access,layoutSha,legacyMarketFloor};
 }).sort((a,b)=>a.city-b.city||a.door.localeCompare(b.door)||a.floor-b.floor);
 const total=list.length;if(total!==5746||geometryProof.catalogueRows!==total||!contiguous(geometryProof.groups,total,64)||!contiguous(rightsProof.groups,total,512))return null;
 const index=new Map(list.map((r,i)=>[r.homeId,i]));if(index.size!==total)return null;
 const bad=new Map(),extra=new Map(),blocked=new Map();
 for(const b of geometryProof.bad??[]){if(!Array.isArray(b)||!index.has(b[0])||list[index.get(b[0])].city!==b[1]||bad.has(b[0]))return null;bad.set(b[0],b[1])}
 for(const b of geometryProof.nonSingle??[]){if(!Array.isArray(b)||!index.has(b[0])||list[index.get(b[0])].city!==b[1]||bad.has(b[0])||extra.has(b[0])||!pos(b[2])||b[2]<2||b[2]>4)return null;extra.set(b[0],b[2])}
 for(const g of geometryProof.groups){
  let geom=0,sleep=0;for(const r of list.slice(g.offset,g.offset+g.count)){if(!bad.has(r.homeId)){geom++;sleep+=extra.get(r.homeId)??1;}}
  if(geom!==g.verified||sleep!==g.sleep)return null;
 }
 const observed=Object.fromEntries(flags.map(k=>[k,0]));
 for(const g of rightsProof.groups){
  if(!Array.isArray(g.blocked)||g.rowsWritten!==0)return null;
  const count=Object.fromEntries(flags.map(k=>[k,0]));
  for(const b of g.blocked){let i=index.get(b?.[0]);if(!nat(i)||i<g.offset||i>=g.offset+g.count||blocked.has(b[0])||b.length!==flags.length+1||!b.slice(1).every(x=>x===0||x===1)||!b.slice(1).some(Boolean))return null;
   blocked.set(b[0],b.slice(1));flags.forEach((k,n)=>{count[k]+=b[n+1];observed[k]+=b[n+1]});}
  if(!flags.every(k=>count[k]===g.flags?.[k]))return null;
 }
 const groups=[],byCity=Object.create(null);let geometryVerified=0,sleeping=0,clearCount=0,clearSleeping=0;
 for(let offset=0;offset<total;offset+=64){
  const group=list.slice(offset,offset+64),candidateTuples=[];
  for(const r of group){
   const city=byCity[r.city]??={catalogueUnits:0,geometryVerified:0,sleepingPlaces:0,observedConflict:0,clearCandidates:0,clearSleepingPlaces:0};
   city.catalogueUnits++;if(blocked.has(r.homeId))city.observedConflict++;if(bad.has(r.homeId))continue;
   const sleep=extra.get(r.homeId)??1;geometryVerified++;sleeping+=sleep;city.geometryVerified++;city.sleepingPlaces+=sleep;
   if(blocked.has(r.homeId))continue;
   clearCount++;clearSleeping+=sleep;city.clearCandidates++;city.clearSleepingPlaces+=sleep;
   candidateTuples.push([r.homeId,await sha(r),sleep]);
  }
  groups.push({offset,count:group.length,candidateCount:candidateTuples.length,candidateDigest:await sha(candidateTuples),sleepingPlaces:candidateTuples.reduce((n,r)=>n+r[2],0)});
 }
 const manifest={domain:'world63-physical-unit-registration-v1',basis:'formal-address-registration-only',scope:'address-only-owner-review-not-grant',pin:{epochId:pin.epochId,epochAt:pin.epochAt,worldVersion:pin.worldVersion,worldMs:pin.worldMs},catalogueSha,packedSha:geometryProof.packedSha,geometryDigest:geometryProof.geometryDigest,
  catalogueUnits:total,geometryVerified,geometrySleepingPlaces:sleeping,observedConflictCount:blocked.size,observedConflictBySource:observed,clearCandidates:clearCount,clearSleepingPlaces:clearSleeping,byCity,groups,
  legalVacancyVerified:0,grantReady:0,registrationWrites:0,assignmentWrites:0,approvalPresent:false};
 return {...manifest,manifestSha:await sha(manifest)};
 }catch{return null}
}
// Current live bounded preflight must exactly match the approved review manifest.
// This is a preparation identity check, not approval or a signed grant.
// If pin/geometry/rights changes, no stale request is emitted.
export async function verifyAddressOnlyGroupReview(manifest,offset,current){
 try{
 const {manifestSha,...body}=manifest??{};
 if(!hex(manifestSha)||await sha(body)!==manifestSha||body.domain!=='world63-physical-unit-registration-v1'||body.approvalPresent!==false||current?.readOnly!==true||
  current.offset!==offset||current.scope!=='bounded-existing-physical-floor-preflight'||current.geometryDigest!==body.geometryDigest||
  !['epochId','epochAt','worldVersion','worldMs'].every(k=>current.pin?.[k]===body.pin[k])||current.registrationOrAssignmentWrites!==0)return null;
 const group=body.groups.find(g=>g.offset===offset);
 if(!group||!Array.isArray(current.clearCandidates)||current.stats?.scanned!==group.count||current.clearCandidates.length!==group.candidateCount)return null;
 const tuples=current.clearCandidates.map(r=>[r.homeId,r.geometrySha,r.sleepingPlacesVerified]);
 if(await sha(tuples)!==group.candidateDigest||tuples.reduce((n,r)=>n+r[2],0)!==group.sleepingPlaces)return null;
 if(current.clearCandidates.some(r=>r.approved!==false||r.legalVacancy!==null||r.request?.domain!==body.domain||r.request?.basis!==body.basis||
  r.request?.homeId!==r.homeId||r.request?.geometrySha!==r.geometrySha||r.request?.catalogueProofSha!==catalogueSha||
  !['epochId','epochAt','worldVersion'].every(k=>r.request?.[k]===body.pin[k])||Object.keys(r.request).length!==8||!['domain','basis','epochId','epochAt','worldVersion','homeId','geometrySha','catalogueProofSha'].every(k=>Object.hasOwn(r.request,k))))return null;
 return {manifestSha,offset,groupDigest:group.candidateDigest,requests:current.clearCandidates.map(r=>r.request),unsigned:true,approvalPresent:false,registrationWrites:0};
 }catch{return null}
}
