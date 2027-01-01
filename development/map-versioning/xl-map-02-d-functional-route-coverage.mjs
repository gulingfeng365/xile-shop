// Read-only candidate floor room reachability by room use. Geometric circular
// probes are planning sensitivity, not accessibility, evacuation or occupancy certification.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
import {readDistrictArchive} from './xl-map-02-d-plan-archive.mjs';
import {traceCandidateRoomRoute} from './xl-map-02-d-floorplan.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex'),h=v=>hash(JSON.stringify(v)),hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v),sourceDistricts=new Set(territories.filter(t=>t.tier==='district').map(t=>t.id));
const auth={actualAccessibleAreaM2:null,actualFunctionalCapacity:null,actualOperatingCapacity:null,actualEmergencyEgressVerified:null,actualVerticalAccessVerified:null,formalWriteAuthorized:false,activationEligible:false};
export function createFunctionalRouteCoverage({manifestJson,manifestDigest,readArchive}={}){
 if(!hex(manifestDigest)||typeof manifestJson!=='string'||hash(manifestJson)!==manifestDigest||typeof readArchive!=='function')throw Error('D source manifest pin mismatch');
 const manifest=JSON.parse(manifestJson),entries=new Map(manifest.districts?.map(x=>[x.districtId,x]));
 if(manifest.scope!=='isolated-architecture-archive-manifest-v1'||manifest.completeNationalScope!==true||manifest.formalWriteAuthorized!==false||manifest.districtCount!==296||entries.size!==sourceDistricts.size||[...sourceDistricts].some(id=>!entries.has(id)||!hex(entries.get(id).digest)))throw Error('D nationwide original plan source required');
 const cache=new Map(),geometryCache=new Map();
 const probe=(f,r)=>{
  const key=h([f.widthM,f.depthM,f.entry,f.corridor,f.common,f.verticalLink,r.rect,r.door,r.route]);
  if(!geometryCache.has(key)){const narrow=!!traceCandidateRoomRoute(f,r.candidateRoomId,{radiusM:.2,stepM:.1}),wide=!!traceCandidateRoomRoute(f,r.candidateRoomId,{radiusM:.4,stepM:.1});geometryCache.set(key,wide&&narrow?'both':narrow?'narrow-only':'neither')}
  return geometryCache.get(key);
 };
 const readDistrict=id=>{
  if(!entries.has(id))return null;if(cache.has(id))return structuredClone(cache.get(id));
  const e=entries.get(id),archive=readDistrictArchive(readArchive(id),e.digest);if(!archive||archive.districtId!==id||archive.mapRevision!==manifest.mapRevision||archive.plans.length!==e.buildingCount)throw Error('D district source mismatch');
  const by=new Map(),totals={sourceBuildings:archive.plans.length,originalDoorsVerified:0,existingEnvelopeCandidateBuildings:0,unplacedAlternativeBuildings:0,noCandidateBuildings:0};
  for(const p of archive.plans){if(p.originalDoorVerified)totals.originalDoorsVerified++;const variants=[['existing-envelope',p.existingPlateFloorPlans],['unplaced-alternative',p.unplacedAlternative?.levelPlans??[]]];if(variants[0][1].length)totals.existingEnvelopeCandidateBuildings++;if(variants[1][1].length)totals.unplacedAlternativeBuildings++;if(!variants.some(([,f])=>f.length))totals.noCandidateBuildings++;
   for(const [variant,fs] of variants)for(const f of fs)for(const r of f.rooms){
    const k=JSON.stringify([variant,p.programme,r.use]),v=by.get(k)??{variant,programme:p.programme,use:r.use,rooms:0,areaM2:0,bothRooms:0,bothAreaM2:0,narrowOnlyRooms:0,narrowOnlyAreaM2:0,neitherRooms:0,neitherAreaM2:0,upperLevelRooms:0};
    v.rooms++;v.areaM2+=r.areaM2;if(f.level>1)v.upperLevelRooms++;const s=probe(f,r),label=s==='both'?'both':s==='narrow-only'?'narrowOnly':'neither';v[label+'Rooms']++;v[label+'AreaM2']+=r.areaM2;by.set(k,v);
   }
  }
  const core={scope:'candidate-functional-room-route-coverage-v1',districtId:id,sourceRevision:manifest.mapRevision,sourceDistrictDigest:e.digest,probeRadiiM:[.2,.4],stepM:.1,probesAreNotAccessibilityStandards:true,variantsNeverAdditive:true,upperLevelOriginIsLocalThresholdOnly:true,totals,rows:[...by.values()].sort((a,b)=>JSON.stringify([a.variant,a.programme,a.use]).localeCompare(JSON.stringify([b.variant,b.programme,b.use]))),...auth};const report={...core,digest:h(core)};cache.set(id,report);return structuredClone(report);
 };
 return Object.freeze({readDistrict,readNational(){const rows=[...entries.keys()].map(readDistrict);const core={scope:'national-candidate-functional-route-coverage-v1',manifestDigest,sourceRevision:manifest.mapRevision,districts:rows,...auth};return {...core,digest:h(core)}}});
}
