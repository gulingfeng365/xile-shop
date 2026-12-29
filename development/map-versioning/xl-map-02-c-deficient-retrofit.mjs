// Original severe-area-deficit floors: exact old four address IDs, new
// reference geometry only. No assumed household size, relocation, or title.
import {createHash} from 'node:crypto';
import {blockCoords,metre} from '../../site/city2d-grid.js';
import {width,originY} from '../../site/city2d-region.js';
import {planResidentialRetrofit} from './xl-map-02-c-retrofit.mjs';
import {proposeDeficientFourAddressPlans} from './xl-map-02-c-double-bank.mjs';
import {makeCandidatePart as part,partitionCandidateRectangles} from './xl-map-02-c-floor-layout.mjs';
import {reviewCandidateEnvelope,createCandidateEnvelopeReviewMemo} from './xl-map-02-c-placement.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const area=r=>r[2]*r[3]/(metre*metre),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),W=8,HALL=36;
const auth={candidateOnly:true,actualLandRights:null,actualAvailable:null,actualOccupants:null,householdFitVerified:null,mayActivate:false,mayEnter:false,formalWriteAuthorized:false};
function locate(map,door){const n=/^road-\d+$/.test(door??'')&&Number(door.slice(5));if(!Number.isSafeInteger(n))return null;const c=blockCoords(Math.floor(n/4));if(!c)return null;const t=map.at(c.i*width+420,originY(c.j)+220),lot=t.lots.find(l=>l.plotId===door);return lot?{t,lot}:null;}
function ref(library){if(!library?.templateDigest)return null;const {templateDigest,...body}=library;if(hash(body)!==templateDigest)return null;const s=library.urban?.studio;return s?.nativeValidated?{width:s.width,height:s.depth,entry:s.entry,fixtures:s.fixtures.map(f=>({kind:f.kind,bounds:f.rect}))}:null;}
function augmentElevator(plan){
 const hall=plan.parts.find(p=>p.kind==='hall').rect,vertical=hall[3]>hall[2],extension=56,bound=[0,0,plan.width+(vertical?0:extension),plan.depth+(vertical?extension:0)];
 const extended=hall.slice();extended[vertical?3:2]+=extension;
 const elevator=vertical?[hall[0]-48,plan.depth,48,48]:[plan.width,hall[1]-48,48,48];
 const parts=plan.parts.filter(p=>!['unclassified-wall-or-space','hall'].includes(p.kind)).concat([part('hall',extended),part('candidate-elevator-reserve',elevator)]);
 const built=partitionCandidateRectangles(bound,parts,extended,'stairs',plan.overlays);
 if(!built)return null;
 return {...plan,...built,core:plan.core,kind:plan.kind+'-with-elevator-reserve',elevatorReserve:elevator,verticalAccess:{...plan.verticalAccess,sourceKind:'elevator-and-stair-reserve',coreCandidate:plan.core,elevatorReserve:elevator,completeVerticalRouteVerified:false}};
}
function familyPlan(library,keys,access){
 const src=library?.urban?.family2;if(!src?.nativeValidated||keys.length!==4)return null;
 const a=src.width,b=src.depth,w=2*W+2*a+W+56,d=2*b+4*W+HALL,hall=[W,b+2*W,w-2*W,HALL],parts=[part('hall',hall)],overlays=[];
 for(let i=0;i<4;i++){const x=W+(i%2)*(a+W),mirror=i>=2,y=mirror?d-W-b:W,rr=[x,y,a,b],door=[x+src.entry[0],mirror?y:y+b],portal=[door[0]-16,mirror?door[1]-W:door[1],32,W];
  parts.push(part('private-family',rr,{homeId:keys[i],index:i+1,door,hallDoor:[door[0],hall[1]+HALL/2]}),part('door-portal',portal,{index:i+1}));
  const transform=r=>[x+r[0],mirror?y+b-r[1]-r[3]:y+r[1],r[2],r[3]];
  for(const f of src.fixtures)overlays.push(part(f.kind,transform(f.rect),{roomIndex:i+1}));for(const r of src.privateBedrooms)overlays.push(part('private-bedroom',transform(r),{roomIndex:i+1}));
 }
 const built=partitionCandidateRectangles([0,0,w,d],parts,hall,'stairs',overlays);if(!built?.core)return null;
 const p={...built,kind:'four-old-address-family2-exclusive-reference',strategy:'family2-source-template',rotate:false,representedRoomKeys:keys.slice(),unrepresentedRoomKeys:[],mappedSleepingPlaces:8,mappingComplete:true,bankSourceValidated:true,commonHallConnected:true,referenceGeometryOnly:true,physicalMapVerified:false,rightsVerified:false,mayActivate:false,verticalAccess:{sourceKind:'stairs',landing:[W+12,hall[1]+HALL/2],coreCandidate:built.core,completeVerticalRouteVerified:false}};
 return access==='elevator'?augmentElevator(p):p;
}
const templateSeeds=new Map(),seedKeys=['source-reference-slot-1','source-reference-slot-2','source-reference-slot-3','source-reference-slot-4'];
function seedPlans(library,reference,access){
 const k=library.templateDigest+':'+access;if(templateSeeds.has(k))return templateSeeds.get(k);
 const plans=proposeDeficientFourAddressPlans(reference,seedKeys,{access:'stairs'}).map(p=>access==='elevator'?augmentElevator(p):p).filter(Boolean),family=familyPlan(library,seedKeys,access);
 const deepFreeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))deepFreeze(v);Object.freeze(x);}return x;};
 const v=deepFreeze({plans,family});if(templateSeeds.size>=8)templateSeeds.clear();templateSeeds.set(k,v);return v;
}
function bindOldKeys(seed,keys,marker){
 if(!seed)return null;return {...seed,representedRoomKeys:keys.slice(),unrepresentedRoomKeys:[],sourceExteriorReference:marker?.slice()??null,parts:seed.parts.map(p=>p.homeId?{...p,homeId:keys[seedKeys.indexOf(p.homeId)]}:p)};
}
export function prepareDeficientFloorPlans(map,review,floor,library){
 const r=planResidentialRetrofit(review).floors.find(f=>f.floor===floor);
 if(r?.status!=='expand-same-floor-or-review-authoritative-remap'||r.oldKeys.length!==4)return null;
 const q=locate(map,review.door),reference=ref(library);if(!q||!reference)return null;
 const access=q.lot.tower?'elevator':'stairs',marker=q.t.stops?.[review.door]?.slice(0,2);
 const seed=seedPlans(library,reference,access),plans=seed.plans.map(p=>bindOldKeys(p,r.oldKeys,marker)),family=bindOldKeys(seed.family,r.oldKeys,marker);
 return {original:r,plans,family,sourceAccess:access,...auth};
}
const variant=p=>JSON.stringify([p.kind,p.rotate,p.width,p.depth,p.core?.rect,p.elevatorReserve??null]);
const score=a=>[a.placement.geometryConflicts?1:0,a.placement.administrativeBoundary?.strictContainmentVerified===false?1:0,area(a.placement.candidateRect),a.placement.roadSamples??Infinity];
function compare(a,b){const x=score(a),y=score(b);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];return variant(a.plan).localeCompare(variant(b.plan));}
export function reviewDeficientResidentialBuilding(map,review,library,options={}){
 const deficits=planResidentialRetrofit(review).floors.filter(f=>f.status==='expand-same-floor-or-review-authoritative-remap');
 if(!deficits.length)return null;
 const opts={...options,envelopeMemo:options.envelopeMemo??createCandidateEnvelopeReviewMemo(map)},first=prepareDeficientFloorPlans(map,review,deficits[0].floor,library);
 if(!first?.plans.length)return {door:review.door,sourceDeficitFloors:deficits.length,unknownFloors:deficits.length,examinedFloors:0,floors:[],status:'no-native-reference-plan',...auth};
 const choices=first.plans.map(plan=>({plan,placement:reviewCandidateEnvelope(map,review,deficits[0].floor,plan,opts)})).filter(x=>x.placement.candidateRect&&x.placement.floorWorld).sort(compare);
 if(!choices.length)return {door:review.door,sourceDeficitFloors:deficits.length,unknownFloors:deficits.length,examinedFloors:0,floors:[],status:'no-anchored-reference-plan',...auth};
 const chosen=choices[0],key=variant(chosen.plan),floors=[];let unknown=0;
 for(const f of deficits){
  const p=f.floor===deficits[0].floor?first:prepareDeficientFloorPlans(map,review,f.floor,library),plan=p?.plans.find(a=>variant(a)===key),placement=f.floor===deficits[0].floor?chosen.placement:plan&&reviewCandidateEnvelope(map,review,f.floor,plan,opts);
  if(!plan||!placement?.candidateFloorDigest||!eq(placement.candidateRect,chosen.placement.candidateRect)||!eq(placement.originalDoorPoint,chosen.placement.originalDoorPoint)) {unknown++;continue;}
  const core=placement.floorWorld.parts.find(a=>a.kind==='candidate-vertical-core')?.geometry,elevator=placement.floorWorld.parts.find(a=>a.kind==='candidate-elevator-reserve')?.geometry??null;
  if(!core||floors.length&&(!eq(core,floors[0].coreWorld)||!eq(elevator,floors[0].elevatorWorld))){unknown++;continue;}
  floors.push({floor:f.floor,oldKeys:f.oldKeys,plan,placement,coreWorld:core,elevatorWorld:elevator,originalRectangleM2:f.existingRectangleUpperBoundM2,candidateMinimumGrossM2:plan.sourceRectangleM2,selectedReferenceGrossM2:plan.sourceRectangleM2,minimumSupportedReferenceGrossM2:Math.min(...p.plans.map(x=>x.sourceRectangleM2)),additionalSameFloorM2:Math.max(0,plan.sourceRectangleM2-f.existingRectangleUpperBoundM2),family2ExclusiveReferenceGrossM2:p.family?.sourceRectangleM2??null,householdTypeUnknown:true});
 }
 const coverageComplete=unknown===0&&floors.length===review.floors.length;
 return {door:review.door,status:'deficient-source-address-preserved-candidate-only',sourceDeficitFloors:deficits.length,unknownFloors:unknown,examinedFloors:floors.length,sourceOtherFloors:review.floors.length-deficits.length,wholeBuildingCoverage:coverageComplete,sourceAccess:first.sourceAccess,sourceRect:chosen.placement.sourceRect,candidateRect:chosen.placement.candidateRect,originalDoorPoint:chosen.placement.originalDoorPoint,addedGroundM2:Math.max(0,area(chosen.placement.candidateRect)-area(chosen.placement.sourceRect)),floors,...auth};
}
export function surveyDeficientResidentialCandidates(map,regions,records,library,options={}){
 const districts=new Map(regions.filter(r=>r.tier==='district').map(d=>[d.id,{district:d.id,city:d.cityId,state:d.stateId,sourceBuildings:0,deficientBuildings:0,sourceDeficientFloors:0,examinedFloors:0,unverifiedFloors:0,oldAddressCount:0,observedConflictFloors:0,zeroObservedConflictFloors:0,strictBoundaryFloors:0,roadEdgeFloors:0,coreAlignedBuildings:0,wholeBuildingCandidateCoverage:0,sourceOtherFloors:0,candidateGrossM2:0,additionalSameFloorM2:0,addedGroundM2ByBuilding:0,family2ExclusiveReferenceGrossM2:0,elevatorReserveFloors:0,actualAvailable:null}]));
 const seen=new Set,memo=createCandidateEnvelopeReviewMemo(map);let witness=null,quietWitness=null;
 const batches=new Map([...districts.keys()].map(d=>[d,[]]));for(const r of records){if(!batches.has(r.district))throw Error('source district unknown');batches.get(r.district).push(r);}
 for(const [batchId,batch] of batches){for(const {district,review} of batch){if(seen.has(review.door))throw Error('duplicate source building');seen.add(review.door);const d=districts.get(district);if(!d)throw Error('source district unknown');d.sourceBuildings++;
  const count=planResidentialRetrofit(review).floors.filter(f=>f.status==='expand-same-floor-or-review-authoritative-remap').length;
  if(!count)continue;
  const b=reviewDeficientResidentialBuilding(map,review,library,{...options,envelopeMemo:memo});d.deficientBuildings++;d.sourceDeficientFloors+=count;
  if(!b){d.unverifiedFloors+=count;continue;}
  d.examinedFloors+=b.examinedFloors;d.unverifiedFloors+=b.unknownFloors;d.sourceOtherFloors+=b.sourceOtherFloors??0;
  if(b.floors.length){d.coreAlignedBuildings++;d.addedGroundM2ByBuilding+=b.addedGroundM2;d.wholeBuildingCandidateCoverage+=Number(b.wholeBuildingCoverage);}
  for(const f of b.floors){d.oldAddressCount+=f.oldKeys.length;d.observedConflictFloors+=Number(f.placement.geometryConflicts);d.zeroObservedConflictFloors+=Number(!f.placement.geometryConflicts);d.strictBoundaryFloors+=Number(f.placement.administrativeBoundary?.strictContainmentVerified===true);d.roadEdgeFloors+=Number(f.placement.originalRoadEdge?.status==='local-road-edge');d.elevatorReserveFloors+=Number(!!f.elevatorWorld);d.candidateGrossM2+=f.candidateMinimumGrossM2;d.additionalSameFloorM2+=f.additionalSameFloorM2;d.family2ExclusiveReferenceGrossM2+=f.family2ExclusiveReferenceGrossM2??0;
   witness??={district,door:b.door,group:b,floor:f};if(!f.placement.geometryConflicts)quietWitness??={district,door:b.door,group:b,floor:f};
  }
 }
 if(typeof options.onDistrict==='function')options.onDistrict({...districts.get(batchId)});}
 return {scope:'deficient-original-four-address-candidate-survey-v1',districts:[...districts.values()],witness,quietWitness,...auth};
}
export function readDeficientOriginalFloorDimensions(map,review,floor){
 const q=locate(map,review.door),r=review.floors.find(f=>f.floor===floor);if(!q||!r||!Number.isFinite(r.rectangleM2)||r.rectangleM2<=0)return null;
 const depth=q.lot.footprint,w=r.rectangleM2*metre*metre/depth;
 return Number.isFinite(w)&&w>0?{width:w,depth,rectangleM2:r.rectangleM2,actualUsableM2:null,actualRoomPartition:null}:null;
}
export function renderDeficientFloorComparison(original,plan,selectedOldId){
 if(!original||!plan?.representedRoomKeys?.includes(selectedOldId))return null;
 const gap=30,x=original.width+gap,w=x+plan.width,h=Math.max(original.depth,plan.depth),esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fill={hall:'#c4d3a5','private-studio':'#d4e0f2','private-family':'#d4e0f2','door-portal':'#8e7460','candidate-vertical-core':'#f3cd83','candidate-elevator-reserve':'#e8b1b7',bed:'#6c92b7','private-sanitary-zone':'#a7d4d4','private-bedroom':'#f4ecd7'};
 const r=(p,overlay=false)=>'<rect x="'+(p.rect[0]+x)+'" y="'+p.rect[1]+'" width="'+p.rect[2]+'" height="'+p.rect[3]+'" fill="'+(fill[p.kind]??'#eee')+'" fill-opacity="'+(p.kind==='private-bedroom'?.25:1)+'" stroke="'+(p.homeId===selectedOldId?'#bd2330':'#666')+'" stroke-width="'+(p.homeId===selectedOldId?3:.7)+'"/>'+(p.homeId?'<text x="'+(p.rect[0]+x+5)+'" y="'+(p.rect[1]+15)+'" font-size="10">'+esc(p.homeId.split('#')[1])+'</text>':'');
 return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="old rectangular envelope and unplaced candidate comparison" viewBox="-5 -35 '+(w+10)+' '+(h+45)+'"><text x="0" y="-20" font-size="11">Original outer rectangle - interior unknown</text><text x="'+x+'" y="-20" font-size="11">Unplaced candidate - old '+esc(selectedOldId.split('#')[1])+'</text><rect x="0" y="0" width="'+original.width+'" height="'+original.depth+'" fill="#ddd4c1" stroke="#555"/>'+plan.parts.map(p=>r(p)).join('')+plan.overlays.map(p=>r(p,true)).join('')+'</svg>';
}

// Candidate deficit-specific area export, not a supply or old fit-branch
// count. District summaries have no old unit IDs or household data.
export function deriveDeficientSupportedMinima(library){
 const reference=ref(library);if(!reference)return null;
 const stairs=seedPlans(library,reference,'stairs').plans,elevator=seedPlans(library,reference,'elevator').plans;
 if(!stairs.length||!elevator.length)return null;
 const data={scope:'validated-reference-bank-minima-not-global-optimum',templateDigest:library.templateDigest,stairsM2:Math.min(...stairs.map(p=>p.sourceRectangleM2)),stairsAndElevatorM2:Math.min(...elevator.map(p=>p.sourceRectangleM2))};return {...data,minimaDigest:hash(data)};
}
export function createDeficientAreaExport(rows,sourcePins,{supportedMinima=null}={}){
 if(!Array.isArray(rows)||typeof sourcePins?.mapRevision!=='string'||new Set(rows.map(r=>r.district)).size!==rows.length)throw Error('deficient candidate source pins required');
 if(supportedMinima){const {minimaDigest,...v}=supportedMinima;if(hash(v)!==minimaDigest||!Number.isFinite(v.stairsM2)||!Number.isFinite(v.stairsAndElevatorM2))throw Error('candidate minimum reference unverified');}
 const projected=rows.map(r=>{
  if(r.sourceDeficientFloors!==r.examinedFloors+r.unverifiedFloors||r.oldAddressCount!==4*r.examinedFloors||r.examinedFloors!==r.observedConflictFloors+r.zeroObservedConflictFloors||r.actualAvailable!==null)throw Error('deficit district reconciliation failed');
  const supported=supportedMinima&&Number.isFinite(r.elevatorReserveFloors)?(r.examinedFloors-r.elevatorReserveFloors)*supportedMinima.stairsM2+r.elevatorReserveFloors*supportedMinima.stairsAndElevatorM2:null;
  const summary={...r,selectedReferenceGrossM2:r.candidateGrossM2??null,minimumSupportedReferenceGrossM2:supported,minimumIsGlobalOptimum:false,familyReferenceMutuallyExclusive:true,addedGroundM2IsPerBuildingSumNotParcelUnion:true,actualAvailable:null,actualLandRights:null,actualOccupants:null,mayActivate:false};
  return {districtId:r.district,summary,summaryDigest:hash(summary)};
 });
 const value={scope:'deficient-original-address-area-export-v1',sourcePins,supportedMinima,rows:projected,actualAvailable:null,actualLandRights:null,formalWriteAuthorized:false,mayActivate:false};
 return {...value,exportDigest:hash(value)};
}
export function verifyDeficientAreaExport(data){
 if(data?.scope!=='deficient-original-address-area-export-v1'||!Array.isArray(data.rows)||new Set(data.rows.map(r=>r.districtId)).size!==data.rows.length||data.actualAvailable!==null||data.actualLandRights!==null||data.formalWriteAuthorized!==false||data.mayActivate!==false)return false;
 const {exportDigest,...v}=data;return hash(v)===exportDigest&&data.rows.every(r=>r.summary?.district===r.districtId&&hash(r.summary)===r.summaryDigest&&r.summary.actualAvailable===null&&r.summary.actualLandRights===null&&r.summary.sourceDeficientFloors===r.summary.examinedFloors+r.summary.unverifiedFloors&&r.summary.oldAddressCount===4*r.summary.examinedFloors&&r.summary.examinedFloors===r.summary.observedConflictFloors+r.summary.zeroObservedConflictFloors);
}
