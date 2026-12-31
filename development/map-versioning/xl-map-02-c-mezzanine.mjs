// A private loft inside an existing physical story is not a new public floor
// or old-address migration. Geometry is a candidate only; source rendered h
// is explicitly NOT verified interior height/contact with original structure.
import {createHash} from 'node:crypto';
import {metre,blockCoords} from '../../site/city2d-grid.js';
import {width,originY} from '../../site/city2d-region.js';
import {reviewResidentialLot} from './xl-map-02-c-residential.mjs';
import {readDeficientOriginalFloorDimensions} from './xl-map-02-c-deficient-retrofit.mjs';
import {readDeficientApprovalQueuePage} from './xl-map-02-c-deficient-approval-queue.mjs';
import {planResidentialRetrofit} from './xl-map-02-c-retrofit.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const area=r=>r[2]*r[3]/(metre*metre),rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3];
const pointIn=(p,r)=>p[0]>=r[0]&&p[0]<=r[0]+r[2]&&p[1]>=r[1]&&p[1]<=r[1]+r[3];
const auth={candidateOnly:true,mayActivate:false,mayEnter:false,formalWriteAuthorized:false,actualTenure:null,actualAvailable:null,actualOccupants:null,actualStoryClearHeightM:null,actualStructureVerified:null,actualFireEgressVerified:null,actualElevatorVerified:null};
const deny=(reason,extra={})=>({scope:'original-private-loft-candidate-v1',status:'blocked',reason,...extra,...auth});
const parameters=Object.freeze({wallWorld:8,privateWallMarginWorld:4,publicHallWorld:36,bodyClearanceWorld:6,minimumPrivateUsableM2:94*124/(metre*metre),clearLowerM:2.4,clearUpperM:2.4,slabReserveM:.25,stairRiseM:2.65,stairRisers:15,stairGoingM:.25,stairFlightWidthM:.9,stairLandingM:.9,stairGroundWorld:[46,64],stairUpperVoidWorld:[22,64],sourceBathWorld:[36,44],sourceBedWorld:[52,68]});
function locate(map,id){const n=/^road-\d+$/.test(id??'')&&Number(id.slice(5));if(!Number.isSafeInteger(n))return null;const c=blockCoords(Math.floor(n/4)),tile=c&&map.at(c.i*width+420,originY(c.j)+220),lot=tile?.lots?.find(l=>l.plotId===id);return lot?{tile,lot}:null;}
export function readOriginalLoftFloorSource(map,review,floor){
 const q=locate(map,review?.door),actual=reviewResidentialLot(q?.lot);if(!q||!actual||!eq(actual,review)||actual.kind!=='urban')return null;
 const f=review.floors.find(x=>x.floor===floor),d=readDeficientOriginalFloorDimensions(map,review,floor),marker=q.tile.stops?.[review.door]?.slice(0,2);
 if(!f||!d||f.legacyRoomKeys.length!==4||!marker?.every(Number.isFinite))return null;
 const publicCoreNeeded=q.lot.tower?'stairs-and-elevator':'stairs',value={scope:'original-urban-story-rectangle-loft-source-v1',door:review.door,floor,floorKey:f.floorKey,oldRoomKeys:f.legacyRoomKeys,width:d.width,depth:d.depth,originalExteriorDoorPoint:marker,sourceBuildingStoreys:review.floors.length,sourceMapLevels:Number.isSafeInteger(q.lot.levels)?q.lot.levels:null,sourceRenderedHeightWorldUnits:Number.isFinite(q.lot.h)?q.lot.h:null,sourceTower:!!q.lot.tower,publicCoreNeeded,actualCoreRectangle:null,actualInteriorPartition:null,...auth};
 return {...value,sourceDigest:hash(value)};
}
function validSource(s){if(!s?.sourceDigest)return false;const {sourceDigest,...v}=s;return hash(v)===sourceDigest&&s.oldRoomKeys?.length===4&&new Set(s.oldRoomKeys).size===4&&s.floorKey===s.door+':'+s.floor&&s.oldRoomKeys.every((x,i)=>x===s.door+'#'+s.floor+'0'+(i+1))&&Number.isFinite(s.width)&&s.width>0&&Number.isFinite(s.depth)&&s.depth>0&&['stairs','stairs-and-elevator'].includes(s.publicCoreNeeded)&&s.actualStoryClearHeightM===null&&s.mayActivate===false;}
function route(points,outline,obstacles){
 const clear=p=>pointIn(p,[outline[0]+6,outline[1]+6,outline[2]-12,outline[3]-12])&&!obstacles.some(r=>pointIn(p,[r[0]-6,r[1]-6,r[2]+12,r[3]+12]));
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/2));for(let j=0;j<=n;j++)if(!clear([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]))return false;}return true;
}
function privateTemplate(w,d){
 if(w<90||d<92)return null;
 const outline=[0,0,w,d],interior=[4,4,w-8,d-8],bath=[4,4,36,44],stairs=[w-50,4,46,64],voidRect=[w-26,4,22,64],bed=[4,4,52,68],entry=[Math.floor(w/2),d-6],base=[w-16,78],bathStop=[22,58],upperLanding=[w-16,78],bedStop=[30,82];
 if(![bath,stairs,voidRect,bed].every(r=>inside(r,interior))||overlap(bath,stairs)||overlap(bed,voidRect))return null;
 const rear=d-10,groundPaths=[[entry,[entry[0],rear],[base[0],rear],base],[entry,[entry[0],rear],[bathStop[0],rear],bathStop]],upperPath=[upperLanding,[upperLanding[0],rear],[bedStop[0],rear],bedStop];
 if(groundPaths.some(p=>!route(p,outline,[bath,stairs]))||!route(upperPath,outline,[bed,voidRect]))return null;
 const groundUsableM2=area(interior)-area(stairs),upperSlabM2=area(interior)-area(voidRect),upperUsableM2=upperSlabM2,privateUsableM2=groundUsableM2+upperUsableM2;
 if(privateUsableM2+1e-8<parameters.minimumPrivateUsableM2)return null;
 return {outline,interior,bath,stairs,voidRect,bed,entry,base,bathStop,upperLanding,bedStop,groundPaths,upperPath,groundUsableM2,upperSlabM2,upperUsableM2,privateUsableM2};
}
function transformed(template,zone,mirror,rotate){
 const rp=p=>{const a=[zone[0]+p[0],zone[1]+(mirror?zone[3]-p[1]:p[1])];return rotate?[a[1],a[0]]:a;},rr=r=>{const a=[zone[0]+r[0],zone[1]+(mirror?zone[3]-r[1]-r[3]:r[1]),r[2],r[3]];return rotate?[a[1],a[0],a[3],a[2]]:a;};
 return {groundZone:rr(template.outline),groundInterior:rr(template.interior),bath:rr(template.bath),internalStairs:rr(template.stairs),upperVoid:rr(template.voidRect),upperBed:rr(template.bed),groundEntry:rp(template.entry),groundStairBase:rp(template.base),bathStop:rp(template.bathStop),upperLanding:rp(template.upperLanding),upperBedStop:rp(template.bedStop),groundPaths:template.groundPaths.map(p=>p.map(rp)),upperPath:template.upperPath.map(rp),groundUsableM2:template.groundUsableM2,upperSlabM2:template.upperSlabM2,upperUsableM2:template.upperUsableM2,privateUsableM2:template.privateUsableM2};
}
export function prepareOriginalPrivateLoft(source){
 if(!validSource(source))return deny('original-four-address-floor-source-unverified');
 const alternatives=[];for(const rotate of [false,true]){
  const W=rotate?source.depth:source.width,D=rotate?source.width:source.depth,coreWidth=source.publicCoreNeeded==='stairs-and-elevator'?112:56,unitW=Math.floor((W-16-coreWidth-8)/2),unitD=Math.floor((D-16-36-16)/2),template=privateTemplate(unitW,unitD);
  const requirement={rotate,originalW:W,originalD:D,unitW,unitD,commonCoreWidth:coreWidth,minimumBoundingWorldBeforeUsableAreaGate:[90,92],fit:!!template};if(!template){alternatives.push(requirement);continue;}
  const R=r=>rotate?[r[1],r[0],r[3],r[2]]:r,P=p=>rotate?[p[1],p[0]]:p;
  const hall=[8,8+unitD+8,W-16,36],coreX=8+2*unitW+16,core=[coreX,hall[1]-56,48,48],elevator=source.publicCoreNeeded==='stairs-and-elevator'?[coreX+56,hall[1]-56,48,48]:null;
  const zones=[[8,8,unitW,unitD],[8+unitW+8,8,unitW,unitD],[8,D-8-unitD,unitW,unitD],[8+unitW+8,D-8-unitD,unitW,unitD]];
  const rooms=zones.map((z,i)=>{const r=transformed(template,z,i>=2,rotate),door=P([z[0]+template.entry[0],i>=2?z[1]:z[1]+z[3]]),hallPoint=P([z[0]+template.entry[0],hall[1]+hall[3]/2]);const portal=[z[0]+template.entry[0]-16,i>=2?hall[1]+hall[3]:z[1]+z[3],32,i>=2?z[1]-hall[1]-hall[3]:hall[1]-(z[1]+z[3])];return {oldHomeId:source.oldRoomKeys[i],oldFloorKey:source.floorKey,entryDoorOnOriginalFloor:door,doorPortal:R(portal),commonHallPoint:hallPoint,privateUpperSublevel:'loft-of-'+source.floorKey,additionalPublicAddressCount:0,...r};});
  const corePortals=[R([core[0]+8,core[1]+core[3],32,8]),...(elevator?[R([elevator[0]+8,elevator[1]+elevator[3],32,8])]:[])],bound=[0,0,source.width,source.depth],parts=[R(hall),R(core),...(elevator?[R(elevator)]:[]),...corePortals,...rooms.flatMap(r=>[r.groundZone,r.doorPortal])];if(parts.some((r,i)=>!inside(r,bound)||parts.slice(0,i).some(v=>overlap(r,v)))){alternatives.push({...requirement,fit:false,reason:'original-footprint-partition-conflict'});continue;}
  const groundGrossM2=area(bound),groundAllocatedM2=parts.reduce((n,r)=>n+area(r),0),upperSlabM2=rooms.reduce((n,r)=>n+r.upperSlabM2,0),privateUsableM2=rooms.reduce((n,r)=>n+r.privateUsableM2,0);
  const candidate={scope:'original-private-loft-candidate-v1',status:'mathematical-original-story-loft-only',sourceDigest:source.sourceDigest,door:source.door,floor:source.floor,oldFloorKey:source.floorKey,originalExteriorDoorPoint:source.originalExteriorDoorPoint,originalFootprint:[source.width,source.depth],rotate,rooms,proposedPublicHall:R(hall),proposedPublicStairCore:R(core),proposedPublicCorePortals:corePortals,proposedElevatorReserve:elevator?R(elevator):null,originalPhysicalCoreVerified:false,originalPrivateDoorPositionsVerified:false,groundGrossM2,groundAllocatedM2,groundUnallocatedM2:groundGrossM2-groundAllocatedM2,upperPrivateSlabM2:upperSlabM2,upperUnbuiltOrOpenM2:groundGrossM2-upperSlabM2,privateUsableGroundAndLoftM2:privateUsableM2,publicNewAddressCount:0,sourcePublicAddressCount:4,sourceFloorNumberUnchanged:true,requiredInteriorStoryClearM:parameters.clearLowerM+parameters.slabReserveM+parameters.clearUpperM,parameters,ownerBlockers:['actual-original-core-and-geometry','actual-story-height-and-structure','actual-private-and-common-fire-egress','actual-rights-and-old-unit-mapping'],...auth};
  alternatives.push({...requirement,fit:true,candidate:{...candidate,planDigest:hash(candidate)}});
 }
 const fit=alternatives.filter(a=>a.fit).sort((a,b)=>b.candidate.privateUsableGroundAndLoftM2-a.candidate.privateUsableGroundAndLoftM2);
 return fit[0]?.candidate??deny('checked-private-loft-template-does-not-fit-original-rectangle',{sourceDigest:source.sourceDigest,door:source.door,floor:source.floor,checkedOrientations:alternatives,requiredInteriorStoryClearM:parameters.clearLowerM+parameters.slabReserveM+parameters.clearUpperM,physicalMigrationAuthorized:false});
}
export async function reviewOriginalPrivateLoft(plan,{readOriginalCore,readStructure,readFireAndAccess,readOriginalRights}={}){
 if(!plan?.planDigest)return deny('original-loft-plan-unavailable');const {planDigest,...value}=plan;
 if(hash(value)!==planDigest||plan.scope!=='original-private-loft-candidate-v1'||plan.publicNewAddressCount!==0||!plan.sourceFloorNumberUnchanged||plan.mayActivate!==false)return deny('original-loft-plan-changed');
 if(![readOriginalCore,readStructure,readFireAndAccess,readOriginalRights].every(f=>typeof f==='function'))return deny('original-core-structure-fire-rights-owners-required');
 const matches=r=>r?.planDigest===planDigest&&r.sourceDigest===plan.sourceDigest&&r.formalWriteAuthorized===false&&typeof r.receiptId==='string'&&r.receiptId;
 const core=await readOriginalCore(plan);if(!matches(core)||core.scope!=='candidate-original-core-retention-v1'||!eq(core.existingPublicCore,plan.proposedPublicStairCore)||!eq(core.existingElevatorReserve,plan.proposedElevatorReserve)||!eq(core.originalExteriorDoorPoint,plan.originalExteriorDoorPoint)||!eq(core.existingPublicHall,plan.proposedPublicHall)||!eq(core.existingOldRoomDoors,plan.rooms.map(r=>({oldHomeId:r.oldHomeId,door:r.entryDoorOnOriginalFloor})))||core.existingFloorGeometryPreserved!==true)return deny('actual-original-core-retention-unverified');
 const structure=await readStructure(plan);if(!matches(structure)||structure.scope!=='candidate-original-loft-structural-review-v1'||!Number.isFinite(structure.measuredStoryClearM)||structure.measuredStoryClearM<plan.requiredInteriorStoryClearM||structure.loadBearingAndOpeningReviewed!==true||structure.privateStairHeadroomVerified!==true)return deny('original-story-height-structure-or-stair-headroom-unverified');
 const fire=await readFireAndAccess(plan);if(!matches(fire)||fire.scope!=='candidate-original-loft-fire-and-access-review-v1'||fire.commonEgressPreserved!==true||fire.privateStairEgressVerified!==true||fire.accessibilityReviewed!==true)return deny('original-fire-or-access-review-unverified');
 const rights=await readOriginalRights(plan);if(!matches(rights)||rights.scope!=='candidate-original-loft-address-rights-review-v1'||rights.oldFloorAndAddressMappingPreserved!==true||rights.noActualRightsChange!==true)return deny('original-private-rights-owner-review-unverified');
 const r={scope:'reviewed-original-private-loft-candidate-v1',status:'candidate-owner-reviewed-unplaced-loft-only',planDigest,receiptIds:[core.receiptId,structure.receiptId,fire.receiptId,rights.receiptId],placement:null,...auth};return {...r,reviewDigest:hash(r)};
}
export function classifyOriginalLoftBuilding(map,review){
 const q=locate(map,review?.door),actual=reviewResidentialLot(q?.lot);if(!q||!actual||!eq(actual,review))return null;
 const deficit=planResidentialRetrofit(review).floors.filter(f=>f.status==='expand-same-floor-or-review-authoritative-remap'),counts={sourceDeficientFloors:deficit.length,sourceAddressCount:0,sourceTower:!!q.lot.tower,sourceBuildingStoreys:review.floors.length,sourceMapLevels:Number.isSafeInteger(q.lot.levels)?q.lot.levels:null,sourceRenderedHeightWorldUnits:Number.isFinite(q.lot.h)?q.lot.h:null,actualInteriorHeightVerified:false,mathematicalFitFloors:0,checkedTemplateDoesNotFitFloors:0,unknownSourceFloors:0};
 for(const f of deficit){const s=readOriginalLoftFloorSource(map,review,f.floor);counts.sourceAddressCount+=f.oldKeys.length;if(!s){counts.unknownSourceFloors++;continue;}const p=prepareOriginalPrivateLoft(s);if(p.planDigest)counts.mathematicalFitFloors++;else counts.checkedTemplateDoesNotFitFloors++;}
 return {...counts,...auth};
}
export function renderOriginalPrivateLoftSvg(plan,selectedOldHomeId){
 if(!plan?.planDigest||!plan.rooms?.some(r=>r.oldHomeId===selectedOldHomeId))return null;
 const [w,d]=plan.originalFootprint,gap=20,shift=w+gap,rectSvg=(r,offset,fill)=>'<rect x="'+(r[0]+offset)+'" y="'+r[1]+'" width="'+r[2]+'" height="'+r[3]+'" fill="'+fill+'" stroke="#333" stroke-width="1"/>';
 const line=(p,o)=>'<polyline points="'+p.map(v=>(v[0]+o)+','+v[1]).join(' ')+'" fill="none" stroke="#147d72" stroke-width="2"/>';
 const a=[rectSvg([0,0,w,d],0,'#e8e2da'),rectSvg([0,0,w,d],shift,'#f5f5f5'),rectSvg(plan.proposedPublicHall,0,'#d7e7cd'),rectSvg(plan.proposedPublicStairCore,0,'#f1cf86')];
 if(plan.proposedElevatorReserve)a.push(rectSvg(plan.proposedElevatorReserve,0,'#dabcc8'));for(const p of plan.proposedPublicCorePortals)a.push(rectSvg(p,0,'#9ea884'));
 for(const r of plan.rooms){const selected=r.oldHomeId===selectedOldHomeId;a.push(rectSvg(r.groundZone,0,selected?'#c5dcf0':'#e3e6e8'),rectSvg(r.doorPortal,0,'#91836d'),rectSvg(r.bath,0,'#a5d5e1'),rectSvg(r.internalStairs,0,'#f1cf86'),rectSvg(r.groundInterior,shift,selected?'#c5dcf0':'#e3e6e8'),rectSvg(r.upperVoid,shift,'#fff'),rectSvg(r.upperBed,shift,'#9dbee4'));if(selected){for(const p of r.groundPaths)a.push(line(p,0));a.push(line(r.upperPath,shift));}}
 return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="original numbered floor and private internal loft candidate" viewBox="-5 -25 '+(2*w+gap+10)+' '+(d+35)+'"><text x="0" y="-6" font-size="11">Original numbered floor - private loft proposal</text><text x="'+shift+'" y="-6" font-size="11">Internal upper slab, not a new address</text>'+a.join('')+'</svg>';
}
// Independent added stories must not be used to erase deficits in existing
// old physical floors. This is only an area envelope requirement.
export function prepareSeparateAddedStoryRequirement(source,additionalStories){
 if(!validSource(source)||!Number.isSafeInteger(additionalStories)||additionalStories<1||additionalStories>4)return deny('additional-story-candidate-input-invalid');
 const body={scope:'separate-new-story-demand-only-v1',sourceDigest:source.sourceDigest,sourceBuildingId:source.door,sourceOldFloorKey:source.floorKey,additionalStories,additionalRectangleM2:source.width*source.depth/(metre*metre)*additionalStories,oldDeficitResolvedFloors:0,oldAddressMovementCount:0,additionalCandidateAddressCount:null,actualRoofStructureVerified:null,actualElevatorExtensionVerified:null,actualFireEgressVerified:null,...auth};
 return {...body,proposalDigest:hash(body)};
}
export function surveyOriginalLoftSources(map,regions,historyQueue,{onDistrict}={}){
 const m=historyQueue?.manifest,ids=regions.filter(r=>r.tier==='district').map(r=>r.id),refs=new Map(m?.districts?.map(r=>[r.district,r])??[]);
 if(ids.length!==296||refs.size!==296||ids.some(id=>!refs.has(id)))throw Error('exact history district source required');
 const output=[],seen=new Set();
 for(const id of ids){
  const ref=refs.get(id),counts={district:id,historicalDeficientBuildings:ref.counts.publicCandidates,sourceBuildingsVerified:0,sourceBuildingsUnknown:0,sourceDeficientFloors:0,sourceAddressCount:0,towerSourceBuildings:0,lowDwellingStoreyBuildings:0,midDwellingStoreyBuildings:0,highDwellingStoreyBuildings:0,sourceMapLevelFieldDiffersFromDwellingCount:0,sourceRenderedHeightMinWorld:null,sourceRenderedHeightMaxWorld:null,actualStoryClearHeightVerifiedBuildings:0,mathematicalFitFloors:0,checkedTemplateDoesNotFitFloors:0,unknownSourceFloors:0,additionalStoryOldDeficitResolvedFloors:0,actualAvailable:null},pins=[];
  let offset=0;do{const page=readDeficientApprovalQueuePage(historyQueue,id,{manifestDigest:m.manifestDigest,queueDigest:ref.queueDigest,offset,limit:200});if(!page)throw Error('historical district readback failed');
   for(const h of page.rows){if(seen.has(h.id))throw Error('duplicate historical source');seen.add(h.id);
    const q=locate(map,h.id),r=reviewResidentialLot(q?.lot);counts.sourceDeficientFloors+=h.sourceDeficientFloors;counts.sourceAddressCount+=h.oldAddressCount;
    if(!q||!r||!eq([q.tile.x+q.lot.u-q.lot.w/2,q.tile.y+q.lot.v-q.lot.footprint,q.lot.w,q.lot.footprint],h.originalRect)||!eq(q.tile.stops[h.id]?.slice(0,2),h.originalDoorPoint)){counts.sourceBuildingsUnknown++;counts.unknownSourceFloors+=h.sourceDeficientFloors;continue;}
    const p=classifyOriginalLoftBuilding(map,r);if(!p||p.sourceDeficientFloors!==h.sourceDeficientFloors||p.sourceAddressCount!==h.oldAddressCount){counts.sourceBuildingsUnknown++;counts.unknownSourceFloors+=h.sourceDeficientFloors;continue;}
    counts.sourceBuildingsVerified++;counts.towerSourceBuildings+=Number(p.sourceTower);counts[p.sourceBuildingStoreys<=3?'lowDwellingStoreyBuildings':p.sourceBuildingStoreys<=6?'midDwellingStoreyBuildings':'highDwellingStoreyBuildings']++;
    counts.sourceMapLevelFieldDiffersFromDwellingCount+=Number(p.sourceMapLevels!==null&&p.sourceMapLevels!==p.sourceBuildingStoreys);
    if(p.sourceRenderedHeightWorldUnits!==null){counts.sourceRenderedHeightMinWorld=counts.sourceRenderedHeightMinWorld===null?p.sourceRenderedHeightWorldUnits:Math.min(counts.sourceRenderedHeightMinWorld,p.sourceRenderedHeightWorldUnits);counts.sourceRenderedHeightMaxWorld=counts.sourceRenderedHeightMaxWorld===null?p.sourceRenderedHeightWorldUnits:Math.max(counts.sourceRenderedHeightMaxWorld,p.sourceRenderedHeightWorldUnits);}
    counts.mathematicalFitFloors+=p.mathematicalFitFloors;counts.checkedTemplateDoesNotFitFloors+=p.checkedTemplateDoesNotFitFloors;counts.unknownSourceFloors+=p.unknownSourceFloors;
    pins.push([h.id,p.sourceBuildingStoreys,p.sourceMapLevels,p.sourceTower,p.sourceRenderedHeightWorldUnits,p.mathematicalFitFloors,p.checkedTemplateDoesNotFitFloors,p.unknownSourceFloors]);
   }offset=page.nextOffset;
  }while(offset!==null);
  const value={...counts,sourceHistoryQueueDigest:ref.queueDigest,sourceBuildingClassesDigest:hash(pins)};output.push({...value,districtDigest:hash(value)});if(typeof onDistrict==='function')onDistrict(value);
 }
 const value={scope:'original-deficit-loft-source-classification-v1',sourceHistoryManifestDigest:m.manifestDigest,sourcePins:m.sourcePins,districts:output,actualAvailable:null,...auth};return {...value,classificationDigest:hash(value)};
}
export function verifyOriginalLoftClassification(report,expectedDigest){
 if(!report||report.classificationDigest!==expectedDigest||!/^[0-9a-f]{64}$/.test(expectedDigest??''))return false;const {classificationDigest,...body}=report;if(hash(body)!==classificationDigest||report.scope!=='original-deficit-loft-source-classification-v1'||!Array.isArray(report.districts)||report.districts.length!==296||new Set(report.districts.map(d=>d.district)).size!==296||report.actualAvailable!==null||report.mayActivate!==false||report.formalWriteAuthorized!==false)return false;
 return report.districts.every(d=>{const {districtDigest,...v}=d;return hash(v)===districtDigest&&d.actualAvailable===null&&d.historicalDeficientBuildings===d.sourceBuildingsVerified+d.sourceBuildingsUnknown&&d.sourceDeficientFloors===d.mathematicalFitFloors+d.checkedTemplateDoesNotFitFloors+d.unknownSourceFloors&&d.sourceBuildingsVerified===d.lowDwellingStoreyBuildings+d.midDwellingStoreyBuildings+d.highDwellingStoreyBuildings&&d.additionalStoryOldDeficitResolvedFloors===0&&d.actualStoryClearHeightVerifiedBuildings===0;});
}
