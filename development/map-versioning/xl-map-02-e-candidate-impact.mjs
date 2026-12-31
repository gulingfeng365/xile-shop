// Candidate-specific review, not an official area/capacity ledger. Use A's
// exact candidate reference and D's already boundary/digest-checked plan.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
import {candidateRoomInventory,evaluateCandidateCapacity} from './xl-map-02-e-candidate-capacity.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const pos=x=>Number.isFinite(x)&&x>0;
const registry=new Map(territories.map(d=>[d.id,d]));
function ancestry(d){const city=registry.get(d)?.parentId,state=registry.get(city)?.parentId;return registry.get(d)?.tier==='district'&&registry.get(city)?.tier==='city'&&registry.get(state)?.tier==='state'?[d,city,state,'YD']:null;}
export async function reviewCandidateImpact({reference,revision,verifyOwnerReference,readBuildingPlan,policy=null,evidence=[]}={}){
 const r=reference;
 if(!r||r.revision!==revision||!ancestry(r.districtId)||!hex(r.ownerReferenceDigest)||!hex(r.archiveDigest)||!['existing-envelope','unplaced-alternative'].includes(r.placement)||typeof r.buildingId!=='string'||typeof verifyOwnerReference!=='function'||typeof readBuildingPlan!=='function')return null;
 if(await verifyOwnerReference(r)!==true)return null;
 const received=await readBuildingPlan(r);
 if(received?.scope!=='isolated-plan-building-v1'||received.districtId!==r.districtId||received.revision!==revision||received.archiveDigest!==r.archiveDigest||received.buildingId!==r.buildingId||received.placement!==r.placement||received.formalWriteAuthorized!==false||received.actualWalkabilityVerified!==false)return null;
 const p=received.plan,inventory=candidateRoomInventory(p,r.placement);
 if(!inventory||p.id!==r.buildingId||p.sourceDistrictId!==r.districtId||p.originalDoorId!==r.buildingId||p.actualOperatingCapacity!==null)return null;
 const floors=r.placement==='existing-envelope'?p.existingPlateFloorPlans:p.unplacedAlternative.levelPlans;
 const rect=p.sourceFootprintRectWorld;
 if(!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isFinite)||!pos(rect[2])||!pos(rect[3])||!pos(p.existingEnvelope.widthM)||!pos(p.existingEnvelope.depthM))return null;
 const sourceFootprintM2=rect[2]*rect[3]/576;
 if(Math.abs(sourceFootprintM2-p.existingEnvelope.widthM*p.existingEnvelope.depthM)>1e-6)return null;
 const candidateFootprintM2=floors[0].widthM*floors[0].depthM;
 if(!floors.every(f=>Math.abs(f.widthM*f.depthM-candidateFootprintM2)<1e-6))return null;
 const capacity=policy?evaluateCandidateCapacity(p,r.placement,policy,evidence):null;
 if(policy&&!capacity)return null;
 const core={scope:'candidate-building-impact-v1',revision,districtId:r.districtId,buildingId:r.buildingId,ownerReferenceDigest:r.ownerReferenceDigest,archiveDigest:r.archiveDigest,geometryDigest:inventory.geometryDigest,placement:r.placement,
  before:{sourceFootprintM2,actualGrossM2:null,actualFunctionalRooms:null,formalCapacity:null},
  after:{candidateFootprintM2,candidateGrossM2:floors.reduce((n,f)=>n+f.widthM*f.depthM,0),candidateFunctionalRooms:inventory.rooms.filter(x=>x.use!=='equipment').length,capacityScenario:capacity?{policyId:capacity.policyId,unit:capacity.unit,areaScenarioUnits:capacity.areaScenarioUnits,equipmentScenarioUnits:capacity.equipmentScenarioUnits,complianceScenarioUnits:capacity.complianceScenarioUnits,fullyCheckedScenarioUnits:capacity.fullyCheckedScenarioUnits}:null},
  comparableDelta:{footprintM2:candidateFootprintM2-sourceFootprintM2,grossM2:null,functionalRooms:null,officialCapacity:null},
  conditions:['no-land-rights-approval','equipment-and-staff-not-certified','not-activated'],formalWriteAuthorized:false};
 return {...core,digest:hash(core)};
}
// Maintains only selected scenario references; never adds their quantities to
// the model or current-map numbers. Update/rollback touches just ancestor path.
export function createCandidateImpactSelection({revision}={}){
 const selected=new Map(),groups=new Map(),undo=new Map();
 const group=id=>{if(!groups.has(id))groups.set(id,new Map());return groups.get(id)};
 const write=(before,after)=>{const r=after??before,ids=ancestry(r.districtId);for(const id of ids){const g=group(id);if(after)g.set(r.buildingId,after.digest);else g.delete(r.buildingId)}if(after)selected.set(r.buildingId,after);else selected.delete(r.buildingId);return ids;};
 return Object.freeze({
  select(r,{expectedPrevious=null}={}){
   if(r?.scope!=='candidate-building-impact-v1'||r.revision!==revision||r.formalWriteAuthorized!==false||r.before?.formalCapacity!==null||r.comparableDelta?.officialCapacity!==null||!ancestry(r.districtId))throw Error('wrong impact');
   const {digest,...core}=r;if(hash(core)!==digest)throw Error('impact digest mismatch');
   const old=selected.get(r.buildingId);if((old?.digest??null)!==expectedPrevious||old&&old.districtId!==r.districtId)throw Error('stale or changed district');
   if(old?.digest===digest)return [];
   undo.set(r.buildingId,old??null);return write(old,structuredClone(r));
  },
  rollback(buildingId,expectedCurrent){const old=selected.get(buildingId);if(!old||old.digest!==expectedCurrent||!undo.has(buildingId))throw Error('stale rollback');const prior=undo.get(buildingId);undo.delete(buildingId);return write(old,prior)},
  readGroup(id){const entries=[...group(id)].sort(([a],[b])=>a.localeCompare(b));return {id,selectedScenarioCount:entries.length,digest:hash(entries),formalCapacity:null,formalWriteAuthorized:false}}
 });
}
