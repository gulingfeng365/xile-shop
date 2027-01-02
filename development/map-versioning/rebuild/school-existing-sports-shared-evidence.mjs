// Verify the complete immutable source-evidence manifest without rerunning routes.
// Exact pack and district raw hashes are checked, never accepted as access grant.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {routeMetres} from '../../../site/city2d-map-contract.js';
const sha=b=>createHash('sha256').update(b).digest('hex'),blob=text=>{const b=Buffer.from(text,'utf8');return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),add=(obj,k,n=1)=>obj[k]=(obj[k]??0)+n;
const coverageSHA='e6c9ecdd3a0601177ed9c2a7b8ca063e539d469a4f150de83cdd8de370f4834f',coverageBlob='1b27fd82a43ca9b685acc7a82baaaaba8b33c7b0';
export function verifyOriginalSchoolSportsEvidence(coverageText,manifestText,readPack){
 assert.equal(sha(Buffer.from(coverageText)),coverageSHA);assert.equal(blob(coverageText),coverageBlob);
 const coverage=JSON.parse(coverageText),manifest=JSON.parse(manifestText);
 assert.ok(manifest.schema==='actual-original-school-sports-shared-access-national-evidence-v1'&&manifest.sourceCoverageRawSHA256===coverageSHA&&manifest.sourceCoverageGitBlob===coverageBlob&&manifest.formalWriteAuthorized===false&&manifest.mayActivate===false);
 const scope=new Map(coverage.districts.filter(d=>d.priorityNoComplete.length+d.fullyOccupiedWholeCampusNoComplete.length).map(d=>[d.district,new Set([...d.priorityNoComplete,...d.fullyOccupiedWholeCampusNoComplete])]));
 assert.equal(scope.size,125);const expectedDistricts=new Map(manifest.districts.map(d=>[d.district,d]));
 assert.equal(expectedDistricts.size,125);
 const seenDistrict=new Set(),seenSchools=new Set(),facility=new Map(),links=new Map(),tiers={},states={};
 let originalLots=0,originalSports=0,indoorVerified=0,outdoor=0,selected=0;
 for(const p of manifest.packs){
  const content=readPack(p.path);assert.equal(blob(content),p.blob);const pack=JSON.parse(content);
  assert.equal(pack.scope,'actual-original-sports-shared-access-district-pack-v1');assert.deepEqual(pack.rows.map(r=>r.district),p.districts);
  for(const row of pack.rows){
   const {gzipBase64,...meta}=row,expected=expectedDistricts.get(row.district);assert.ok(expected);assert.deepEqual(meta,Object.fromEntries(Object.entries(expected).filter(([k])=>k!=='packPath')));assert.equal(expected.packPath,p.path);
   const gz=Buffer.from(gzipBase64,'base64'),raw=gunzipSync(gz);
   assert.equal(gz.length,row.gzipSize);assert.equal(sha(gz),row.gzipSHA);assert.equal(raw.length,row.rawSize);assert.equal(sha(raw),row.rawSHA);
   const d=JSON.parse(raw),wanted=scope.get(d.district);assert.ok(wanted&&!seenDistrict.has(d.district)&&d.district===row.district&&d.originalSchools===wanted.size&&d.rows.length===wanted.size&&d.formalWriteAuthorized===false&&d.mayActivate===false);
   seenDistrict.add(d.district);originalLots+=d.originalLots;originalSports+=d.originalTypedSportsFacilities.length;outdoor+=d.actualTypedOutdoorLots.length;
   const local=new Map();
   for(const f of d.originalTypedSportsFacilities){const k=d.district+'/'+f.sourceId;assert.ok(!facility.has(k)&&f.type==='sports'&&f.use==='civic'&&f.mayActivate===false&&f.actualAvailableTrainingPlaces===null&&f.actualFacilityOpening===null);
    facility.set(k,f);local.set(f.sourceId,f);if(f.state==='original-ground-gym-planar-access-verified')indoorVerified++;}
   let count=0;const perState={};
   for(const s of d.rows){const id=d.district+'/'+s.sourceId;assert.ok(wanted.has(s.sourceId)&&!seenSchools.has(id)&&s.originalAcademicSeats===850&&s.mayActivate===false&&s.actualLandRights===null);seenSchools.add(id);add(states,s.state);add(perState,s.state);
    if(!s.selected)continue;const q=s.selected,f=local.get(q.sourceId);assert.ok(f&&f.settlementId===s.settlementId&&q.mayActivate===false&&q.actualSharedSchoolAccess===null&&q.actualBooking===null&&same(q.originalFacilityDoor,f.originalDoor)&&same(q.originalForward[0],s.originalSchoolDoor)&&same(q.originalForward.at(-1),f.originalDoor)&&same(q.originalReverse[0],f.originalDoor)&&same(q.originalReverse.at(-1),s.originalSchoolDoor)&&Math.abs(routeMetres(q.originalForward)-q.originalForwardM)<1e-6&&Math.abs(routeMetres(q.originalReverse)-q.originalReverseM)<1e-6&&q.originalForwardM<=1200&&q.originalReverseM<=1200);
    const k=d.district+'/'+f.sourceId;links.set(k,(links.get(k)??0)+1);add(tiers,q.planningDistanceTier);count++;selected++;
   }
   assert.equal(count,row.selected);assert.equal(count,d.selectedSchoolCount);assert.equal(d.originalLots,row.originalLots);assert.equal(d.originalTypedSportsFacilities.length,row.sports);assert.deepEqual(perState,row.states);
  }
 }
 assert.equal(seenDistrict.size,125);assert.equal(seenSchools.size,3009);assert.equal(facility.size,originalSports);
 const histogram={},selectedFacilities=[...links.keys()];for(const n of links.values())add(histogram,String(n));
 const result={packs:manifest.packs.length,districts:seenDistrict.size,schools:seenSchools.size,originalLots,originalSports,indoorVerified,outdoor,selected,states,tiers,uniqueSelectedFacilities:selectedFacilities.length,maxPotentialSchoolLinksToOneOriginalFacility:Math.max(...links.values()),potentialLinksHistogram:histogram,originalDesignTrainingPlacesAtUniqueSelectedFacilities:selectedFacilities.reduce((n,k)=>n+(facility.get(k).originalDesignTrainingPlaces??0),0),actualCapacityOrOpening:null,actualSharedBooking:null,actualUseGrant:null,mayActivate:false,formalWriteAuthorized:false};
 assert.deepEqual(result,manifest.aggregate);return result;
}
