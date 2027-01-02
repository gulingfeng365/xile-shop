// Source-only cross-owner reservations. These are unsigned planning holds,
// not actual fire access, permitted construction, vehicle sweep, or land title.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {streetRect} from '../../../site/city2d-rebuild-block.js';
import {expectedSchoolSourcePin} from './school-campus-site-review.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sha=b=>createHash('sha256').update(b).digest('hex');
const matchesPin=p=>Object.entries(expectedSchoolSourcePin).every(([k,v])=>p?.[k]===v);
export const planningDeltaDigests=Object.freeze({fireLock:'270f5359502e81ff3bd13769dd037a73219a59188bba4321504cd206a5eb4963',fireRefit:'181975f50aacb22c03408dc350fe70d23237f76b24ccfb320ad12e3bbe985a90',fireSummaryV3:'318318b96b77b1ce661f9d0a415982435fa701848eb8be25c7d94eb8b62702d8',fireFullV3:'8503e225a5ceab5f6dff3150de4b34e8cdead681d94c7144bddb7ce50b8ebe31',designatedFactory:'455159fdfc98a1f57be7e36992f0f909dbe83515245bee1c838fb8202277aa68'});
export function loadAdditionalPlanningReservations(ctx,{
 fireLockFile=join(root,'development/map-versioning/rebuild/evidence/fire-annex-v1-provisional-q-lock.json'),fireLockRaw,
 fireSummaryV3File=join(root,'development/map-versioning/rebuild/evidence/fire-rescue-annex-site-review-summary-v3.json'),fireSummaryV3Raw,
 fireFullV3File=join(root,'development/map-versioning/rebuild/evidence/fire-rescue-annex-site-review-v3.json.gzip.b64'),fireFullV3Raw,
 fireRefitFile=join(root,'development/map-versioning/rebuild/evidence/fire-rescue-native-vehicle-refit-v1.json.gzip.b64'),fireRefitRaw,
 designatedFactoryFile=join(root,'development/map-versioning/rebuild/evidence/industrial-designated-expansion-current-v1.json'),designatedFactoryRaw}={}){
 const exact=(raw,file,key)=>{const b=Buffer.from(raw??readFileSync(file));check(sha(b)===planningDeltaDigests[key],'wrong exact planning reservation proof '+key);return JSON.parse(b);};
 const fire=exact(fireLockRaw,fireLockFile,'fireLock'),factory=exact(designatedFactoryRaw,designatedFactoryFile,'designatedFactory');
 const fireB64=fireRefitRaw??readFileSync(fireRefitFile,'utf8'),fireDecoded=gunzipSync(Buffer.from(fireB64.trim(),'base64'),{maxOutputLength:2*1024*1024});
 check(sha(fireDecoded)===planningDeltaDigests.fireRefit,'wrong exact original fire facility proof');
 const refit=JSON.parse(fireDecoded),fireSummary=exact(fireSummaryV3Raw,fireSummaryV3File,'fireSummaryV3');
 const fireFullEncoded=fireFullV3Raw??readFileSync(fireFullV3File,'utf8'),fireFullDecoded=gunzipSync(Buffer.from(fireFullEncoded.trim(),'base64'),{maxOutputLength:2*1024*1024});
 check(sha(fireFullDecoded)===planningDeltaDigests.fireFullV3&&fireSummary.fullProof.rawSHA256===planningDeltaDigests.fireFullV3&&fireSummary.sourceOnly===true&&fireSummary.mayActivate===false&&fireSummary.actualLandRights===null,'wrong full latest fire proposal receipt');
 const fireFull=JSON.parse(fireFullDecoded);
 check(matchesPin(fireFull.pin)&&fireFull.sourceOnly===true&&fireFull.signedMapChanged===false&&fireFull.authorizesWrite===false&&fireFull.mayActivate===false&&fireFull.actualLandRights===null&&fireFull.selected===60&&fireFull.rows.length===63&&same(fire.priorLock??fire.rows,fireFull.priorLock)&&same(fireSummary.union,fireFull.conservativeProtectionUnion),'latest fire planning proof differs');
 check(matchesPin(refit.pin)&&refit.sourceOnly===true&&refit.signedMapChanged===false&&refit.authorizesWrite===false&&refit.mayActivate===false&&refit.originalStations===63&&refit.rows.length===63,'invalid original fire facility provenance');
 check(fire.sourceOnly===true&&fire.mayActivate===false&&fire.actualLandRights===null&&fire.rows.length===62&&fire.sourceReportSHA==='3faa39afa009f2aa352ddedc4e8b03636264e2642fe879437710a698471e6434','invalid provisional fire geometry hold');
 check(matchesPin(factory.sourcePin)&&factory.sourceOnly===true&&factory.mayActivate===false&&factory.actualLandRights===null&&factory.actualNewQGlobalOverlapCount===0&&factory.newGroups.length===3,'invalid designated industrial proposal provenance');
 const manifest=new Map(ctx.artifact.manifest.districts.map(d=>[d.id,d])),stations=new Map(refit.rows.map(r=>[r.district,r])),fullStations=new Map(fireFull.rows.map(r=>[r.district,r]));
 check(stations.size===63&&fullStations.size===63,'original fire district identities duplicated');
 const key=r=>r.district+':'+r.q.join(','),expected=new Set([...fire.rows,...fireFull.rows.filter(r=>r.selected).map(r=>({district:r.district,q:r.selected.q}))].map(key));
 check(expected.size===118&&fireSummary.union.length===118&&new Set(fireSummary.union.map(key)).size===118&&fireSummary.union.every(r=>expected.has(key(r))),'latest fire conservative union differs from original62 + current60');
 const fireRows=fireSummary.union.map(r=>{
  const station=stations.get(r.district),full=fullStations.get(r.district),ref=manifest.get(r.district);
  check(station&&full&&ref&&station.id===full.id&&station.sourceDigest===ref.digest&&full.sourceDigest===ref.digest&&full.adminDigest===ref.adminDigest&&same(station.oldDoor,full.originalDoor)&&same(station.oldFootprint,full.originalFootprint)&&same(station.oldParking,full.originalParking)&&station.mayActivate===false&&full.mayActivate===false&&station.actualConstructionRights===null&&full.actualLandRights===null&&r.q.length===4&&r.q.every(Number.isSafeInteger)&&r.q.slice(2).every(x=>x>0&&x<=4),'fire provisional district/geometry does not match exact native owner');
  return {id:'fire-provisional:'+station.id+':'+r.q.join(','),district:r.district,q:r.q,rect:streetRect(...r.q),protectWhole:true,sourceDigest:ref.digest,adminDigest:ref.adminDigest,originalOwnerId:station.id,oldDoor:station.oldDoor,oldFootprint:station.oldFootprint,oldParking:station.oldParking,proofSha256:planningDeltaDigests.fireSummaryV3,geometryOnly:true,actualLandRights:null,mayActivate:false};
 });
 const factoryRows=factory.newGroups.map(r=>{
  const ref=manifest.get(r.district),d=ctx.districtFor(r.district),owner=d.view.locate(r.originalFactoryId);
  check(ref&&owner?.spec?.type==='manufacturing-workshop'&&d.adminDigest===ref.adminDigest&&Array.isArray(owner.point)&&d.districtSurface.contains(streetRect(...r.q))&&r.q.length===4&&r.q.every(Number.isSafeInteger)&&r.q[2]>0&&r.q[3]>0,'designated industrial reservation does not match original signed owner');
  return {id:'factory:'+r.district+':'+r.q.join(','),category:'factory',district:r.district,q:r.q,rect:streetRect(...r.q),sourceDigest:ref.digest,proofSha256:planningDeltaDigests.designatedFactory,ownerIdentity:r.originalFactoryId,ownerLookupKey:null,ownerOverlaySHA:planningDeltaDigests.designatedFactory,originalOwnerDoor:owner.point,actualLandRights:null,mayActivate:false};
 });
 check(new Set(factoryRows.map(r=>r.id)).size===3,'duplicate designated factory hold');
 return {fireRows,factoryRows,digests:planningDeltaDigests,actualLandRights:null,mayActivate:false,formalWriteAuthorized:false};
}

// Exact metric lower-bound exclusion. Every point of either original path
// is within its path length from the same confirmed source door; every
// connector point is within that length plus connector length. Inflated
// rectangle distance > this upper bound proves no 8u path clip can occur.
export function filterPlanningDeltaReach(ctx,components,delta,affectedPairs){
 check(Array.isArray(components)&&Array.isArray(affectedPairs),'missing exact planning delta path inputs');
 const all=[...delta.fireRows,...delta.factoryRows],byDistrict=Object.groupBy(components,c=>c.district),eligible=[],excluded=[],pairs=[];
 for(const [district,list] of Object.entries(byDistrict)){
  const {view,districtSurface}=ctx.districtFor(district);
  const rects=all.filter(r=>{const b=r.rect;return districtSurface.intersects([b[0]-8,b[1]-8,b[2]+16,b[3]+16]);});
  // Caller-provided affected pairs can never make an actual signed contact
  // disappear. Recompute and compare the exact set for this input scope.
  const keys=rects.map(r=>r.district+':'+r.q.join(',')).sort(),expected=affectedPairs.filter(r=>r.district===district).map(r=>r.ownerDistrict+':'+r.q.join(',')).sort();
  check(same(keys,expected),'planning delta signed affected-pair proof differs');
  for(const e of list){
   const origin=view.locate(e.sourceId)?.point;
   check(origin&&[e.forward,e.reverse,e.connector].every(x=>Number.isFinite(x)&&x>=0),'missing exact prior original metric/door');
   const upper=24*(Math.max(e.forward,e.reverse)+e.connector)+1e-6;
   const distance=r=>{const [x,y,w,h]=r.rect,dx=Math.max(x-8-origin[0],0,origin[0]-(x+w+8)),dy=Math.max(y-8-origin[1],0,origin[1]-(y+h+8));return Math.hypot(dx,dy);};
   const relevant=rects.filter(r=>distance(r)<=upper);
   if(relevant.length){eligible.push(e);pairs.push({district,sourceId:e.sourceId,kind:e.kind,owners:relevant.map(r=>r.id)});}else excluded.push({district,sourceId:e.sourceId,kind:e.kind,upperBoundU:upper,minimumRectangleDistanceU:rects.length?Math.min(...rects.map(distance)):null,exactOrigin:origin});
  }
 }
 return {observed:components.length,eligible,excluded,pairs,sourceOnly:true,mayActivate:false,actualLandRights:null};
}
