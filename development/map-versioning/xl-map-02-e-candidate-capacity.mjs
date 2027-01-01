// Capacity scenarios from explicitly bounded architectural room geometry.
// Formal capacity, staffing, queue, grants, employment, money and bookings
// remain with original owners; this module has no authority or write entry.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
const pos=x=>Number.isFinite(x)&&x>0;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const nonempty=x=>typeof x==='string'&&x.length>0;
const sum=rows=>rows.every(nat)?rows.reduce((a,b)=>a+b,0):null;
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const EPS=1e-7;
const bounded=(r,W,H)=>r&&[r.x,r.y,r.w,r.h].every(Number.isFinite)&&r.w>0&&r.h>0&&r.x>=-EPS&&r.y>=-EPS&&r.x+r.w<=W+EPS&&r.y+r.h<=H+EPS;
const overlap=(a,b)=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>EPS&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>EPS;
// Verify geometry independently at the interface: a plan summary's claimed
// area must not silently become an area source or double count overlaps.
export function candidateRoomInventory(plan,placement){
 if(plan?.scope!=='isolated-architectural-candidate-only'||!nonempty(plan.id)||!nonempty(plan.programme)||
    plan.actualOperatingCapacity!==null||plan.actualFunctionalFit!==null||plan.constructionEligible!==false)return null;
 if(placement==='existing-envelope'&&plan.existingEnvelopeGeometryFits!==true)return null;
 if(placement==='unplaced-alternative'&&(!plan.unplacedAlternative||plan.unplacedAlternative.placement!==null||plan.unplacedAlternative.rightsVerified!==false))return null;
 const floors=placement==='existing-envelope'?plan.existingPlateFloorPlans:placement==='unplaced-alternative'?plan.unplacedAlternative.levelPlans:null;
 if(!Array.isArray(floors)||!floors.length)return null;
 const roomIds=new Set(),floorIds=new Set(),rooms=[];
 for(const f of floors){
  if(!Number.isSafeInteger(f?.level)||floorIds.has(f.level)||!pos(f.widthM)||!pos(f.depthM)||!Array.isArray(f.rooms)||!Array.isArray(f.common))return null;
  floorIds.add(f.level);
  const pieces=[...f.rooms.map(r=>r.rect),...f.common];
  if(pieces.some(r=>!bounded(r,f.widthM,f.depthM)))return null;
  for(let i=0;i<pieces.length;i++)for(let j=i+1;j<pieces.length;j++)if(overlap(pieces[i],pieces[j]))return null;
  if(Math.abs(pieces.reduce((n,r)=>n+r.w*r.h,0)-f.widthM*f.depthM)>EPS)return null;
  for(const r of f.rooms){
   if(!nonempty(r.candidateRoomId)||roomIds.has(r.candidateRoomId)||!nonempty(r.use)||
      !pos(r.areaM2)||Math.abs(r.areaM2-r.rect.w*r.rect.h)>EPS)return null;
   roomIds.add(r.candidateRoomId);
   rooms.push({id:r.candidateRoomId,use:r.use,level:f.level,rect:r.rect,areaM2:r.areaM2,door:r.door});
  }
 }
 const geometryDigest=digest({id:plan.id,programme:plan.programme,placement,originalDoorId:plan.originalDoorId,
   floors:floors.map(f=>({level:f.level,widthM:f.widthM,depthM:f.depthM,corridor:f.corridor,entry:f.entry,common:f.common,verticalLink:f.verticalLink})),rooms});
 return {id:plan.id,programme:plan.programme,placement,geometryDigest,rooms,scope:'candidate-room-inventory-only'};
}
// No default standards or legal approval. Owner/model policy must state its
// reference and explicitly select one room use and one metric; units cannot
// accidentally combine pupils, treatment rooms, workers, or daily visits.
function validPolicy(p){
 return p?.scope==='candidate-capacity-policy-v1'&&nonempty(p.policyId)&&nonempty(p.source)&&nonempty(p.programme)&&
   nonempty(p.roomUse)&&nonempty(p.unit)&&pos(p.minimumAreaM2PerUnit)&&nat(p.maxUnitsPerRoom)&&p.maxUnitsPerRoom>0&&
   Array.isArray(p.requiredEquipmentKinds)&&p.requiredEquipmentKinds.length>0&&
   p.requiredEquipmentKinds.every(nonempty)&&new Set(p.requiredEquipmentKinds).size===p.requiredEquipmentKinds.length;
}
const evidenceScope=(r,i,p)=>r?.scope==='candidate-room-evidence-v1'&&r.geometryDigest===i.geometryDigest&&r.policyId===p.policyId&&
 r.placement===i.placement&&r.buildingId===i.id&&nonempty(r.source)&&nonempty(r.evidenceId)&&r.claimsFormalApproval===false;
function equipmentUnits(e,p,areaUnits){
 if(!Array.isArray(e?.equipment)||e.equipment.some(x=>!p.requiredEquipmentKinds.includes(x?.kind)||!nat(x.units)))return null;
 const by=new Map();
 for(const row of e.equipment){if(by.has(row.kind))return null;by.set(row.kind,row.units)}
 if(by.size!==p.requiredEquipmentKinds.length)return null;
 return Math.min(areaUnits,...by.values());
}
export function evaluateCandidateCapacity(plan,placement,policy,evidence=[]){
 const i=candidateRoomInventory(plan,placement);
 if(!i||!validPolicy(policy)||policy.programme!==i.programme||!Array.isArray(evidence))return null;
 const target=i.rooms.filter(r=>r.use===policy.roomUse),known=new Map(target.map(r=>[r.id,r]));
 const byRoom=new Map(),eventIds=new Set();
 for(const e of evidence){
  if(!evidenceScope(e,i,policy)||!known.has(e.roomId)||byRoom.has(e.roomId)||eventIds.has(e.evidenceId))return null;
  byRoom.set(e.roomId,e);eventIds.add(e.evidenceId);
 }
 const rows=target.map(r=>{
  const areaUnits=Math.min(policy.maxUnitsPerRoom,Math.floor((r.areaM2+EPS)/policy.minimumAreaM2PerUnit));
  const e=byRoom.get(r.id);
  const eq=e?equipmentUnits(e,policy,areaUnits):null;
  const compliance=e?.complianceStatus==='candidate-check-passed'?areaUnits:e?.complianceStatus==='candidate-check-failed'?0:null;
  return {roomId:r.id,level:r.level,roomUse:r.use,areaM2:r.areaM2,areaScenarioUnits:areaUnits,
   equipmentScenarioUnits:eq,complianceScenarioUnits:compliance,
   fullyCheckedScenarioUnits:eq===null||compliance===null?null:Math.min(eq,compliance)};
 });
 return {scope:'candidate-space-capacity-v1',buildingId:i.id,programme:i.programme,placement,geometryDigest:i.geometryDigest,
  policyId:policy.policyId,unit:policy.unit,rows,areaScenarioUnits:sum(rows.map(r=>r.areaScenarioUnits)),
  equipmentScenarioUnits:sum(rows.map(r=>r.equipmentScenarioUnits)),complianceScenarioUnits:sum(rows.map(r=>r.complianceScenarioUnits)),
  fullyCheckedScenarioUnits:sum(rows.map(r=>r.fullyCheckedScenarioUnits)),
  formalCapacity:null,staffedCapacity:null,availableCapacity:null,authorizesMutation:false};
}
export function aggregateCandidateCapacity(districtRecords,policy){
 if(!validPolicy(policy)||!Array.isArray(districtRecords)||districtRecords.length!==296)return null;
 const official=territories.filter(t=>t.tier==='district'),by=new Map(districtRecords.map(r=>[r.districtId,r]));
 if(by.size!==296)return null;
 const buildingIds=new Set(),districts=[];
 for(const d of official){
  const r=by.get(d.id);if(!r||r.cityId!==d.parentId||!Array.isArray(r.results))return null;
  for(const e of r.results){
   if(e?.scope!=='candidate-space-capacity-v1'||e.policyId!==policy.policyId||e.programme!==policy.programme||e.unit!==policy.unit||!nonempty(e.buildingId)||buildingIds.has(e.buildingId)||
       e.formalCapacity!==null||e.staffedCapacity!==null||e.availableCapacity!==null||e.authorizesMutation!==false||!nat(e.areaScenarioUnits)||
       ['equipmentScenarioUnits','complianceScenarioUnits','fullyCheckedScenarioUnits'].some(k=>e[k]!==null&&(!nat(e[k])||e[k]>e.areaScenarioUnits)))return null;
   buildingIds.add(e.buildingId);
  }
  districts.push({districtId:d.id,cityId:d.parentId,results:r.results});
 }
 const aggregate=(id,rs)=>{
  const results=rs.flatMap(r=>r.results);
  return {id,candidateBuildings:results.length,areaScenarioUnits:sum(results.map(r=>r.areaScenarioUnits)),
   equipmentScenarioUnits:sum(results.map(r=>r.equipmentScenarioUnits)),complianceScenarioUnits:sum(results.map(r=>r.complianceScenarioUnits)),
   fullyCheckedScenarioUnits:sum(results.map(r=>r.fullyCheckedScenarioUnits)),formalCapacity:null};
 };
 return {scope:'candidate-capacity-aggregate-v1',policyId:policy.policyId,unit:policy.unit,
  districts:districts.map(d=>aggregate(d.districtId,[d])),
  cities:territories.filter(t=>t.tier==='city').map(c=>aggregate(c.id,districts.filter(d=>d.cityId===c.id))),
  states:territories.filter(t=>t.tier==='state').map(s=>aggregate(s.id,districts.filter(d=>territories.find(t=>t.id===d.cityId)?.parentId===s.id))),
  national:aggregate('YD',districts),formalWriteAuthorized:false};
}
