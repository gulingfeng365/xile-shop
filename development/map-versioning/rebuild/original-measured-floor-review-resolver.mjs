// Source-only review adapter for original measured-floor proposals. This is not a runtime scene reader.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const sha=b=>createHash('sha256').update(b).digest('hex'),close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-7;
const validRect=a=>Array.isArray(a)&&a.length===4&&a.every(Number.isFinite)&&a[2]>0&&a[3]>0;
const sameRect=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===4&&b.length===4&&a.every((v,i)=>close(v,b[i]));
export const inputs=Object.freeze({legacy:'b88252e6067304cdc58f05024ba562ceea38a97bdba2b333c99b260570c269a7',explicit:'007fb79704b3d1cdb1611ee1c03b7257d65116d93f1b065f5d62f5bd5387e9e0',explicitBody:'58d78e0f36a51c7b98f5a2305838ccc429c104c168fb3759eafdfcb1c35de320',composition:'d140d3975d4291840c9dd73b256f2774e3eddceb102c3ae8d7090c4170b02af3'});
const pin={world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,revision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'};
const auth=()=>({actualMapSigning:null,actualBuildingRegistration:null,actualRoomRights:null,actualOperations:null,actualPublisherCAS:null,formalWriteAuthorized:false,mayActivate:false,sourceOnly:true});
const raw=(name,b)=>{assert.ok(Buffer.isBuffer(b));assert.equal(sha(b),inputs[name],name+' exact original reviewed raw bytes');return JSON.parse(b);};
const key=(district,id)=>JSON.stringify([district,id]);
const frozen=Object.freeze;
const safeKey=(v)=>typeof v==='string'&&v.length>0&&v.length<200&&!v.includes('\0');
const checkedAuthority=x=>{assert.equal(x.formalWriteAuthorized,false);assert.equal(x.mayActivate,false);};
const actualProofSHA=(x,h)=>assert.equal(sha(JSON.stringify(x)),h);
export function openOriginalMeasuredFloorReview({legacyBytes,explicitBytes,compositionBytes}){
 const legacy=raw('legacy',legacyBytes),explicit=raw('explicit',explicitBytes),composition=raw('composition',compositionBytes);
 assert.deepEqual(legacy.sourcePin,pin);assert.deepEqual(explicit.body.sourcePin,pin);assert.deepEqual(composition.sourcePin,pin);
 assert.equal(explicit.bodySHA256,inputs.explicitBody);actualProofSHA(explicit.body,inputs.explicitBody);checkedAuthority(explicit);checkedAuthority(explicit.body);checkedAuthority(composition);
 const selected=new Map(composition.rows.filter(r=>r.mode==='spatially-compatible-with-specified-unsigned-base-and-source-union').map(r=>[key(r.district,r.id),r]));assert.equal(selected.size,252);
 const oldCases=new Map(legacy.geometry.map(c=>[c.specDigest,c]));assert.equal(oldCases.size,legacy.geometry.length);
 const newCases=new Map(explicit.body.cases.map(c=>[c.originalSpecDigest,c]));assert.equal(newCases.size,explicit.body.cases.length);assert.equal(legacy.rows.length,184);assert.equal(explicit.body.rows.length,68);
 const rows=new Map(),scopes={legacy:0,lodging:0,telecom:0},physicalFloorCount={legacy:0,lodging:0,telecom:0};let oldPlanCases=0,newPlanCases=0;
 // Each geometry pattern is already a fully revalidated source proof; retain exact originals and candidate plan digests.
 for(const c of oldCases.values()){
  actualProofSHA(c.spec,c.specDigest);assert.equal(c.spec.kind,'service');assert.equal(c.spec.type,'shop');assert.equal(c.floors.length,c.spec.levels);
  for(const [i,f] of c.floors.entries()){
   assert.equal(f.level,i+1);actualProofSHA(f.oldPlan,f.oldPlanDigest);actualProofSHA(f.proposedPlan,f.candidatePlanDigest);checkedAuthority(f);assert.equal(f.geometryReadSpec.frontage,c.spec.frontage);assert.equal(f.geometryReadSpec.depth,c.spec.depth+120);
   assert.deepEqual(f.oldRoomIds,f.oldPlan.rooms.map(r=>r.id));assert.ok(f.newRooms.every(r=>r.id.startsWith('draft-')&&f.oldRoomIds.includes(r.inheritsExistingParentRoomId)));assert.equal(new Set(f.proposedPlan.rooms.map(r=>r.id)).size,f.proposedPlan.rooms.length);assert.equal(f.proposedPlan.rooms.length,f.oldPlan.rooms.length+2);oldPlanCases++;
  }
 }
 for(const c of newCases.values()){const {recordSHA256,...body}=c;actualProofSHA(body,recordSHA256);actualProofSHA(c.originalSpec,c.originalSpecDigest);checkedAuthority(c);assert.equal(c.levels.length,c.originalSpec.levels);for(const [i,f] of c.levels.entries()){assert.equal(f.level,i+1);checkedAuthority(f);assert.ok(f.prospectivePlan.rooms.slice(f.originalPlan.rooms.length).every(r=>r.id.startsWith('draft-')));assert.equal(new Set(f.prospectivePlan.rooms.map(r=>r.id)).size,f.prospectivePlan.rooms.length);newPlanCases++;}}
 const totals={footprintM2:0,grossM2:0,usableM2:0};const owner=(r,kind,pattern,levels,parts,area)=>{
  const k=key(r.district,r.id);assert.ok(!rows.has(k));const c=selected.get(k);assert.ok(c,'exact composed original ID must exist');assert.equal(c.errors.length,0);assert.equal(c.proposedPhysicalParts.length,parts.length);assert.ok(parts.every((p,i)=>sameRect(p,c.proposedPhysicalParts[i])));
  for(const a of Object.keys(totals)){assert.ok(close(area[a],c.proposedCountedOnce[a]),'composed '+a+' not a second area commitment');totals[a]+=area[a];}
  rows.set(k,{r,kind,pattern,c});scopes[kind]++;physicalFloorCount[kind]+=levels;
 };
 for(const r of legacy.rows){checkedAuthority(r);const c=oldCases.get(r.specDigest);assert.ok(c);assert.equal(r.levels,c.spec.levels);assert.deepEqual(r.retainedFloorLocalOffset,[0,120]);assert.equal(r.addedPhysicalSupportRoomDrafts,r.levels*2);assert.ok(validRect(r.oldFootprint)&&validRect(r.proposedRearStrip)&&validRect(r.proposedFootprint));const a=r.oldFootprint,b=r.proposedRearStrip,box=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0]+a[2],b[0]+b[2])-Math.min(a[0],b[0]),Math.max(a[1]+a[3],b[1]+b[3])-Math.min(a[1],b[1])];assert.ok(sameRect(box,r.proposedFootprint));assert.ok(close(a[2]*a[3]+b[2]*b[3],box[2]*box[3]));assert.ok(sameRect(r.oldFootprint,selected.get(key(r.district,r.id))?.oldFootprint));const parts=[r.oldFootprint,r.proposedRearStrip];const area={footprintM2:r.proposedFootprint[2]*r.proposedFootprint[3]/576,grossM2:c.floors.reduce((n,f)=>n+f.proposedArea.grossM2,0),usableM2:c.floors.reduce((n,f)=>n+f.proposedArea.usableM2,0)};owner(r,'legacy',c,c.floors.length,parts,area);}
 for(const r of explicit.body.rows){const {recordSHA256,...body}=r;actualProofSHA(body,recordSHA256);checkedAuthority(r);const c=newCases.get(r.originalSpecDigest);assert.ok(c);assert.equal(r.caseSHA256,c.recordSHA256);assert.equal(r.world.length,c.levels.length);assert.ok(sameRect(r.originalRect,selected.get(key(r.district,r.id))?.oldFootprint));const area={footprintM2:r.physicalFootprintM2,grossM2:r.physicalGrossM2,usableM2:c.levels.reduce((n,f)=>n+f.actualPhysicalArea.usableM2,0)};owner(r,r.kind,c,c.levels.length,r.world[0].worldPhysicalFootprintParts,area);}
 assert.equal(rows.size,selected.size);assert.deepEqual(scopes,{legacy:184,lodging:48,telecom:20});assert.deepEqual(physicalFloorCount,{legacy:3862,lodging:120,telecom:20});
 function reviewFloor({district,buildingId,level,originalSpecDigest}){
  if(!safeKey(district)||!safeKey(buildingId)||!Number.isSafeInteger(level)||level<1||!safeKey(originalSpecDigest))return null;
  const x=rows.get(key(district,buildingId));if(!x)return null;
  const {r,kind,pattern,c}=x;const specDigest=kind==='legacy'?r.specDigest:r.originalSpecDigest;if(originalSpecDigest!==specDigest)return null;
  const f=kind==='legacy'?pattern.floors[level-1]:pattern.levels[level-1];if(!f)return null;
  const legacyMode=kind==='legacy',oldPlan=legacyMode?f.oldPlan:f.originalPlan,prospectivePlan=legacyMode?f.proposedPlan:f.prospectivePlan,offset=legacyMode?r.retainedFloorLocalOffset:f.oldLocalOffset;
  const area=legacyMode?f.proposedArea:f.actualPhysicalArea;const parts=legacyMode?c.proposedPhysicalParts:r.world[level-1].worldPhysicalFootprintParts;
  const originalLocalPhysicalParts=legacyMode?[[0,0,pattern.spec.frontage,pattern.spec.depth],[0,-120,pattern.spec.frontage,120]]:f.physicalPartsInOriginalLocalFrame;
  const payload={district,buildingId,level,kind,originalSpecDigest:specDigest,originalLocalPhysicalParts,worldPhysicalParts:parts,oldLocalOffset:offset,outsideCollisionMasks:legacyMode?[]:f.outsideCollisionMasks,originalPlan:oldPlan,prospectivePlan,physicalArea:area,oldDoor:legacyMode?r.oldDoor:r.originalDoor,oldThreshold:legacyMode?r.oldThreshold:r.originalThreshold,oldParking:legacyMode?r.oldParking:r.originalBays,oldParcel:legacyMode?r.oldParcel:r.originalParcel,originalBuildingRetained:true,coordinateTranslationOnlyForReview:true,actualNewRoomIds:null,separateAreaContribution:false,...auth()};
  return structuredClone(payload);
 }
 const summarise=()=>({originalBuildingCount:rows.size,scopes:{...scopes},physicalFloorCount:{...physicalFloorCount},allPhysicalFloors:Object.values(physicalFloorCount).reduce((a,b)=>a+b,0),originalPatternFloorPlans:{legacy:oldPlanCases,explicit:newPlanCases},totalSelectedBuildingScopeArea:{...totals},separateAreaContribution:false,sourcePin:structuredClone(pin),...auth()});
 // Do not expose internal maps or a generic candidate admission hook. Caller must use the exact original identity and spec.
 return frozen({reviewFloor,summarise});
}
