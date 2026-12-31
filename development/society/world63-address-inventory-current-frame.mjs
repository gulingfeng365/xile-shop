// Read-only current-frame witness; source-only pending dedicated migration.
export const addressInventoryCurrentFrameAuthority=Symbol('address inventory current frame owner');
const H=/^[a-f0-9]{64}$/,N=v=>Number.isSafeInteger(v)&&v>=0;
const same=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]);
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(typeof x==='string'?x:canonical(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const parse=x=>{try{return JSON.parse(x)}catch{return null}};
export const addressFramePinFields=['epochId','epochAt','worldVersion','worldMs'];
export function addressFramePin(scope,row){
 if(!row||!same(scope,row,['epochId','epochAt'])||!N(row.worldVersion)||!N(row.worldMs)||row.worldVersion<scope.worldVersion||row.worldMs<scope.worldMs)return null;
 return Object.fromEntries(addressFramePinFields.map(k=>[k,row[k]]));
}
// Exact same public geometry projection as residentialWorldGeometry fence;
// the candidate SQL view is shared by atomic child trigger and this read.
export async function readAddressInventoryFrameWitness(db,scope,authority){
 if(authority!==addressInventoryCurrentFrameAuthority||!db?.prepare||scope?.domain!=='world63-address-only-inventory-approval-v2'||scope.framePolicy!=='same-epoch-geometry-monotone-v1')return null;
 try{
  const r=await db.prepare(`SELECT v.*,
 (SELECT world_version FROM world63_address_inventory_frame_v1 WHERE epoch_id=?1 AND epoch_at=?2 AND approval_id=?3 ORDER BY world_version DESC LIMIT 1) latestVersion,
 (SELECT world_ms FROM world63_address_inventory_frame_v1 WHERE epoch_id=?1 AND epoch_at=?2 AND approval_id=?3 ORDER BY world_version DESC LIMIT 1) latestMs
 FROM world63_address_inventory_current_geometry_v1 v`).bind(scope.epochId,scope.epochAt,scope.approvalId).first();
  const pin=addressFramePin(scope,r&&{epochId:r.epochId,epochAt:r.epochAt,worldVersion:r.version,worldMs:r.processedMs});
  if(!pin||![null,'object','array'].includes(r.worksType)||![null,'object'].includes(r.developmentType))return null;
  const works=r.works?parse(r.works):{},development=r.development?parse(r.development):{},fronts=parse(r.fronts);
  if(r.works&&!works||r.development&&!development||!Array.isArray(fronts)||fronts.length>1200||fronts.some(f=>!N(f.firm)||f.firm>5000||!N(f.city)||f.city>=63||typeof f.name!=='string'||!f.name||!Array.isArray(f.sites)||f.sites.length>200||f.sites.some(i=>!N(i)||i>50000)))return null;
  const raw=JSON.stringify([pin.epochId,pin.epochAt,works,development,fronts]);if(raw.length>800000)return null;
  const geometryDigest=await sha(raw);
  if(geometryDigest!==scope.geometryDigest)return null;
  return {...pin,geometryDigest,worksType:r.worksType,works:r.works,developmentType:r.developmentType,development:r.development,fronts:r.fronts,latestVersion:r.latestVersion,latestMs:r.latestMs};
 }catch{return null}
}
export function addressFrameMatchesRow(w,row,s){
 return !!row&&row.epoch_id===s.epochId&&row.epoch_at===s.epochAt&&row.approval_id===s.approvalId&&row.world_version===w.worldVersion&&row.world_ms===w.worldMs&&
 row.geometry_digest===s.geometryDigest&&row.works_type===w.worksType&&row.works_json===w.works&&row.development_type===w.developmentType&&row.development_json===w.development&&row.fronts_json===w.fronts&&N(row.verified_at)&&row.verified_at>=s.issuedAt&&row.verified_at<s.expiresAt;
}
// Manifest approval pin is never rewritten. Only verify a current set of
// physical candidates against the exact original per-group digest and the
// current read-only request pin.
export async function verifyCurrentAddressOnlyGroup(manifest,offset,current,pin){
 const g=manifest.groups.find(g=>g.offset===offset);
 if(!g||!addressFramePin(manifest.pin,pin)||!same(current?.pin,pin,addressFramePinFields)||current.geometryDigest!==manifest.geometryDigest||
    current.readOnly!==true||current.scope!=='bounded-existing-physical-floor-preflight'||current.offset!==offset||current.stats?.scanned!==g.count||
    current.registrationOrAssignmentWrites!==0||!Array.isArray(current.clearCandidates)||current.clearCandidates.length!==g.candidateCount)return false;
 const rows=current.clearCandidates;
 if(rows.some(r=>!r||typeof r.homeId!=='string'||!H.test(r.geometrySha)||!N(r.sleepingPlacesVerified)||r.sleepingPlacesVerified<1||r.sleepingPlacesVerified>4||
   r.approved!==false||r.legalVacancy!==null||!same(r.request,pin,['epochId','epochAt','worldVersion'])||r.request?.domain!=='world63-physical-unit-registration-v1'||r.request.basis!=='formal-address-registration-only'||
   r.request.homeId!==r.homeId||r.request.geometrySha!==r.geometrySha||r.request.catalogueProofSha!==manifest.catalogueSha||Object.keys(r.request).length!==8))return false;
 const tuples=rows.map(r=>[r.homeId,r.geometrySha,r.sleepingPlacesVerified]);
 return new Set(tuples.map(t=>t[0])).size===tuples.length&&await sha(tuples)===g.candidateDigest&&tuples.reduce((a,t)=>a+t[2],0)===g.sleepingPlaces;
}
