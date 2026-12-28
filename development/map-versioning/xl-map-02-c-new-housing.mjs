// New residential/community design templates only. Original source geometry
// is a reference; a development-site stop box is NOT a cadastral allocation.
// No source address migration, new title, actual household or production write.
import {createHash} from 'node:crypto';
import {metre,blockCoords} from '../../site/city2d-grid.js';
import {width,originY} from '../../site/city2d-region.js';
import {planUrbanFamilyOrStudios,urbanFamilyGeometryAuthority,validateFamilyGeometry} from '../../site/city2d-urban-family-interiors.js';
import {validateIndependentGeometry} from '../../site/city2d-urban-independent-interiors.js';
import {ruralInteriorPlan} from '../../site/city2d-rural-interior.js';
import {ruralHousingProfiles} from '../../site/city2d-rural-housing.js';
import {makeCandidatePart as part,partitionCandidateRectangles} from './xl-map-02-c-floor-layout.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),finite=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0,inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3],area=r=>r[2]*r[3]/(metre*metre);
const authority={candidateOnly:true,mayActivate:false,mayRegister:false,mayEnter:false,formalWriteAuthorized:false,actualOwnership:null,actualTenancy:null,actualAvailable:null,actualOccupants:null,actualFireEgressVerified:null,actualVerticalRouteVerified:null};
const blocked=reason=>({status:'blocked-unplaced',reason,placement:null,...authority});
const W=8,HALL=36,CORE=[48,72];
const profiles={
 'low-density-family':{kind:'urban',program:[['family2']]},
 'multi-generational':{kind:'urban',program:[['family4'],['family2']],oneHousehold:true},
 'midrise-mixed':{kind:'urban-mixed',program:[[],['studio','studio'],['family2'],['family3']]},
 'ordinary-apartments':{kind:'urban',program:[['studio','studio','studio'],['studio','family2'],['family3','studio']]},
 'highrise-apartments':{kind:'urban',program:[[],...Array.from({length:7},(_,i)=>i%2?['studio','family2']:['studio','studio','studio'])],elevator:true},
 'rural-compact':{kind:'rural',ruralProfile:'compact'},
 'rural-family':{kind:'rural',ruralProfile:'family'},
 'rural-spacious':{kind:'rural',ruralProfile:'spacious'}
};
export const newHousingProfiles=Object.freeze(Object.keys(profiles));
function locate(map,door){const n=/^road-\d+$/.test(door??'')&&Number(door.slice(5));if(!Number.isSafeInteger(n))return null;const c=blockCoords(Math.floor(n/4));if(!c)return null;const t=map.at(c.i*width+420,originY(c.j)+220),lot=t.lots.find(l=>l.plotId===door);return lot?{t,lot}:null;}
// Native validators prove these exact source room models; old room keys are
// not transferred to templates or new IDs. Only public source building/floor
// provenance and bare geometry are exported, not a person's contract.
export function deriveNewHousingTemplates(map,records){
 const urban={},rural={};
 for(const {review} of records){
  const q=locate(map,review.door);if(!q)continue;
  if(review.kind==='urban'&&Object.keys(urban).length<4){
   for(const f of review.floors){
    const source=planUrbanFamilyOrStudios(map,q.t,q.lot,f.floor,urbanFamilyGeometryAuthority);if(!source)continue;
    const witness={door:review.door,floor:f.floor};
    if(!urban.studio&&source.studios&&validateIndependentGeometry(source.studios.layout)){
     const v=source.studios.layout.units[0].layout;urban.studio={kind:'studio',width:v.width,depth:v.height,entry:v.entry,bedPlaces:1,fixtures:v.fixtures.map(x=>({kind:x.kind,rect:x.bounds})),sourceWitness:witness,nativeValidated:true};
    }
    for(const v of source.families){const k='family'+v.bedCount;if(urban[k]||v.rotate||!validateFamilyGeometry(v))continue;
     urban[k]={kind:k,width:v.width,depth:v.depth,entry:v.entry,bedPlaces:v.bedCount,privateBedrooms:v.rooms.map(r=>r.bounds),privateHall:v.hall,sanitaryZone:v.sanitaryZone,fixtures:v.rooms.flatMap(r=>r.layout.beds.map(b=>({kind:'bed',rect:[r.bounds[0]+b.bounds[0],r.bounds[1]+b.bounds[1],b.bounds[2],b.bounds[3]]}))).concat([{kind:'private-sanitary-zone',rect:v.sanitaryZone}]),sourceWitness:witness,nativeValidated:true};
    }
   }
  }else if(review.kind==='rural'&&q.lot.ruralHousingProfile&&!rural[q.lot.ruralHousingProfile]){
   const name=q.lot.ruralHousingProfile,p=ruralHousingProfiles[name];if(!p||q.lot.w!==p.w||q.lot.footprint!==p.depth||q.lot.levels!==p.levels)continue;
   const floors=review.floors.map(f=>{const v=ruralInteriorPlan(q.lot,f.floor);if(!v)return null;const convert=r=>[(r[0]-v.box[0])*p.w/v.box[2],(r[1]-v.box[1])*p.depth/v.box[3],r[2]*p.w/v.box[2],r[3]*p.depth/v.box[3]];
    return {floor:f.floor,bedPlaces:v.sleepingCapacity,walls:v.walls.map(convert),fixtures:v.items.map(i=>({kind:i.kind,rect:convert(i.box)})),sourceWitness:{door:review.door,floor:f.floor},nativeValidated:true};});
   if(floors.every(Boolean)&&floors.length===p.levels)rural[name]={kind:'rural-'+name,width:p.w,depth:p.depth,levels:p.levels,floors};
  }
  if(Object.keys(urban).length===4&&Object.keys(rural).length===3)break;
 }
 const data={scope:'new-residential-source-template-library-v1',urban,rural,...authority};return {...data,templateDigest:hash(data)};
}
function validLibrary(l){if(!l?.templateDigest)return false;const {templateDigest,...data}=l;return hash(data)===templateDigest;}
function moduleSpan(arr,lib){return arr.reduce((n,k)=>n+lib.urban[k].width+W,0);}
export function designNewHousing(profile,library){
 const p=profiles[profile];if(!p||!validLibrary(library))return blocked('new-housing-template-unavailable');
 let floorPlans=[],footprint,households=0,bedPlaces=0;
 if(p.kind==='rural'){
  const src=library.rural[p.ruralProfile];if(!src)return blocked('rural-template-unknown');
  footprint=[0,0,src.width,src.depth];households=1;
  floorPlans=src.floors.map(f=>({floor:f.floor,grossM2:area(footprint),partitionedM2:area(footprint),sourceWitness:f.sourceWitness,parts:[part('private-rural-whole-house',footprint,{slot:'household-1'})],overlays:[...f.walls.map(r=>part('source-wall',r)),...f.fixtures.map(x=>part(x.kind,x.rect))],units:[{slot:'household-1',template:profile,bedPlaces:f.bedPlaces}],candidateCore:f.floor>1?'original-rural-stair-model':null,actualStructuralVerified:null}));
  bedPlaces=floorPlans.reduce((n,f)=>n+f.units[0].bedPlaces,0);
 }else{
  if(p.program.flat().some(k=>!library.urban[k]))return blocked('urban-template-unknown');
  const maxDepth=Math.max(...p.program.flat().map(k=>library.urban[k].depth)),maxSpan=Math.max(...p.program.map(a=>moduleSpan(a,library))),extra=CORE[0]+W+(p.elevator?48+W:0),buildingWidth=2*W+maxSpan+extra,buildingDepth=2*W+maxDepth+W+HALL;
  footprint=[0,0,buildingWidth,buildingDepth];const hall=[W,buildingDepth-W-HALL,buildingWidth-2*W,HALL],core=[buildingWidth-W-CORE[0],hall[1]-CORE[1],...CORE],elevator=p.elevator?[core[0]-W-48,hall[1]-48,48,48]:null;
  for(let i=0;i<p.program.length;i++){
   const floor=i+1,parts=[part('hall',hall),part('aligned-candidate-stairs-core',core)],overlays=[],units=[];if(floor===1)parts.push(part('candidate-ground-entrance-opening',[buildingWidth/2-16,buildingDepth-W,32,W]));if(elevator)parts.push(part('aligned-candidate-elevator-reserve',elevator));
   let x=W;for(const [slot,k] of p.program[i].entries()){
    const src=library.urban[k],r=[x,hall[1]-W-src.depth,src.width,src.depth],door=[r[0]+src.entry[0],r[1]+r[3]],portal=[door[0]-16,door[1],32,W];
    if(!inside(portal,[W,hall[1]-W,buildingWidth-2*W,W])||!inside([door[0]-16,door[1],32,0],r))return blocked('new-housing-unit-door-unverified');
    const id=p.oneHousehold?'household-1':floor+'-slot-'+(slot+1);
    const entry=[r[0]+src.entry[0],r[1]+src.entry[1]],hallDoor=[door[0],hall[1]+HALL/2],corridorEntry=[door[0],hall[1]],dist=Math.hypot(entry[0]-door[0],entry[1]-door[1]),samples=Math.max(1,Math.ceil(dist/2));
    // Candidate opening deliberately crosses only the wall margin on the
    // exact bottom-center line to the already native-validated entry.
    if(entry[0]!==door[0]||entry[1]>=door[1]||!inside([hallDoor[0],hallDoor[1],0,0],hall)||!inside([corridorEntry[0],corridorEntry[1],0,0],portal)||
      Array.from({length:samples+1},(_,j)=>[door[0]-r[0],door[1]-r[1]+(entry[1]-door[1])*j/samples]).some(q=>src.fixtures.some(f=>q[0]>=f.rect[0]-6&&q[0]<=f.rect[0]+f.rect[2]+6&&q[1]>=f.rect[1]-6&&q[1]<=f.rect[1]+f.rect[3]+6)))return blocked('new-housing-private-opening-collision');
    parts.push(part('private-dwelling',r,{slot:id,door,entry:[r[0]+src.entry[0],r[1]+src.entry[1]],hallDoor:[door[0],hall[1]+HALL/2]}),part('door-portal',portal,{slot:id}));
    for(const f of src.fixtures)overlays.push(part(f.kind,[r[0]+f.rect[0],r[1]+f.rect[1],f.rect[2],f.rect[3]],{slot:id}));
    if(src.privateBedrooms)for(const b of src.privateBedrooms)overlays.push(part('private-bedroom',[r[0]+b[0],r[1]+b[1],b[2],b[3]],{slot:id}));
    units.push({slot:id,template:k,bedPlaces:src.bedPlaces,privateEnvelopeM2:area(r),sourceWitness:src.sourceWitness,nativeTemplateValidated:true,candidateEntrancePath:[hallDoor,corridorEntry,door,entry]});x+=src.width+W;
   }
   // Empty mixed-use ground floor is an unassigned non-residential shell;
   // the actual D owner must design/approve it; no shop/jobs are invented.
   const accounted=partitionCandidateRectangles(footprint,parts,hall,p.elevator?'elevator':'stairs',overlays);
   if(!accounted)return blocked('new-housing-floor-partition-unverified');
   floorPlans.push({floor,grossM2:accounted.sourceRectangleM2,partitionedM2:accounted.partitionSumM2,parts:accounted.parts,overlays,units,candidateCore:core,elevatorReserve:elevator,nonResidentialShell:!units.length&&p.kind==='urban-mixed',commonHall:hall,candidateAccessGeometryVerified:true,actualStructuralVerified:null});
   bedPlaces+=units.reduce((n,x)=>n+x.bedPlaces,0);households+=units.length;
  }
  if(p.oneHousehold)households=1;
 }
 const result={scope:'new-housing-unplaced-design-v1',status:'unplaced-template-only',profile,kind:p.kind,templateDigest:library.templateDigest,footprint,floors:floorPlans,grossM2:floorPlans.reduce((n,f)=>n+f.grossM2,0),candidateHouseholds:households,candidateBedPlaces:bedPlaces,candidateUnitSlots:[...new Set(floorPlans.flatMap(f=>f.units.map(u=>u.slot)))],candidateGroundEntranceLocal:[footprint[2]/2,footprint[3]],actualYardM2:null,actualLandAreaM2:null,placement:null,...authority};
 return {...result,designDigest:hash(result)};
}
const validDesign=d=>{if(!d?.designDigest)return false;const {designDigest,...data}=d;return hash(data)===designDigest&&d.placement===null&&d.mayActivate===false;};
const validSource=s=>s?.kind==='development-site'&&s.scope==='source-map-development-site-only'&&/^road-\d+$/.test(s.id??'')&&typeof s.districtId==='string'&&typeof s.cityId==='string'&&typeof s.shardDigest==='string'&&s.fullFootprintVerified===false&&s.activationEligible===false&&rect(s.geometry?.stopBox)&&finite(s.geometry.entrance)&&s.geometryDigest===hash(s.geometry)&&typeof s.pin?.manifestDigest==='string';
export function prepareNewHousingSiteProposal(source,design,{requestId}={}){
 if(!validSource(source)||!validDesign(design)||typeof requestId!=='string'||!/^[-a-zA-Z0-9_.:]{1,96}$/.test(requestId))return blocked('source-site-or-design-unverified');
 const stop=source.geometry.stopBox,w=design.footprint[2],h=design.footprint[3],fits=(w<=stop[2]&&h<=stop[3])||(h<=stop[2]&&w<=stop[3]);
 const value={scope:'candidate-new-residential-site-review-v1',status:'unplaced-source-development-site-review',requestId,sourceSiteId:source.id,districtId:source.districtId,cityId:source.cityId,sourcePin:source.pin,sourceGeometryDigest:source.geometryDigest,sourceShardDigest:source.shardDigest,sourceStopBox:stop,sourceEntrance:source.geometry.entrance,stopBoxFitHint:fits,stopBoxIsCadastralParcel:false,design,placement:null,...authority};
 return {...value,proposalDigest:hash(value)};
}
function validProposal(p){if(!p?.proposalDigest)return false;const {proposalDigest,...v}=p;return hash(v)===proposalDigest&&validDesign(p.design)&&p.placement===null;}
const candidateId=s=>typeof s==='string'&&/^xl-cand-[a-zA-Z0-9_.:-]{8,100}$/.test(s);
function matchingFrame(p,f){return f?.proposalDigest===p.proposalDigest&&f.sourceSiteId===p.sourceSiteId&&f.districtId===p.districtId&&eq(f.sourcePin,p.sourcePin)&&f.sourceGeometryDigest===p.sourceGeometryDigest&&f.sourceShardDigest===p.sourceShardDigest;}
export async function reviewNewHousingPlacement(p,{readParcelApproval,checkRectangle,readRoadGeometry}={}){
 if(!validProposal(p))return blocked('new-housing-proposal-changed');
 if(typeof readParcelApproval!=='function'||typeof checkRectangle!=='function'||typeof readRoadGeometry!=='function')return blocked('new-housing-owner-readers-unavailable');
 try{const f=await readParcelApproval(p);
 if(!matchingFrame(p,f)||f.scope!=='candidate-new-residential-parcel-approval-v1'||f.candidateReviewAuthorized!==true||f.authorityVerified!==true||f.existingSourceSitePreserved!==true||f.oldRegisteredAddressesPreserved!==true||f.actualRightsGranted!==false||!rect(f.approvedParcelRect)||!rect(f.candidateFootprintRect)||!finite(f.candidateEntrance)||!candidateId(f.candidateBuildingId)||typeof f.receiptId!=='string'||typeof f.rightsRevision!=='string'||typeof f.roadRevision!=='string')return blocked('candidate-new-parcel-owner-approval-unverified');
 if(f.landUseCandidate!==(p.design.kind==='rural'?'rural-residential':'urban-residential')||!inside(f.candidateFootprintRect,f.approvedParcelRect))return blocked('new-housing-land-use-or-parcel-mismatch');
 const [x,y,w,h]=f.candidateFootprintRect,[,,dw,dh]=p.design.footprint;
 if(w!==dw||h!==dh||!eq(f.candidateEntrance,[x+p.design.candidateGroundEntranceLocal[0],y+p.design.candidateGroundEntranceLocal[1]]))return blocked('new-housing-exact-footprint-or-entrance-mismatch');
 // Candidate IDs must be separately supplied in the owner's review receipt.
 // Never derive a formal room/address from the original road site identifier.
 const ids=f.candidateUnits;
 if(!Array.isArray(ids)||ids.length!==p.design.candidateUnitSlots.length||ids.some((u,i)=>u.slot!==p.design.candidateUnitSlots[i]||!candidateId(u.candidateUnitId))||new Set(ids.map(u=>u.candidateUnitId)).size!==ids.length||ids.some(u=>u.candidateUnitId===f.candidateBuildingId)||f.candidateIdsDistinctFromRegistered!==true)return blocked('new-housing-candidate-identities-unverified');
 for(const shape of [f.approvedParcelRect,f.candidateFootprintRect]){
  const b=await checkRectangle({rectangle:shape,declaredDistricts:[p.districtId]});if(b?.strictContainmentVerified!==true)return blocked('new-housing-administrative-boundary-unverified');
 }
 const road=await readRoadGeometry({proposalDigest:p.proposalDigest,sourceSiteId:p.sourceSiteId,districtId:p.districtId,sourcePin:p.sourcePin,sourceGeometryDigest:p.sourceGeometryDigest,sourceShardDigest:p.sourceShardDigest,rightsRevision:f.rightsRevision,roadRevision:f.roadRevision,approvedParcelRect:f.approvedParcelRect,candidateFootprintRect:f.candidateFootprintRect,candidateEntrance:f.candidateEntrance,originalSourceEntrance:p.sourceEntrance});
 if(!matchingFrame(p,road)||road.scope!=='candidate-new-residential-road-geometry-v1'||road.rightsRevision!==f.rightsRevision||road.roadRevision!==f.roadRevision||!eq(road.candidateFootprintRect,f.candidateFootprintRect)||!eq(road.candidateEntrance,f.candidateEntrance)||road.existingSourceEntrancePreserved!==true||road.sourceGeometryCoverageComplete!==true||road.connectedPedestrianCandidate!==true||road.vehicleEmergencyCandidateReviewed!==true||!Array.isArray(road.blockingRects)||road.blockingRects.length||typeof road.receiptId!=='string')return blocked('new-housing-road-and-collision-review-unverified');
 const placement={candidateBuildingId:f.candidateBuildingId,candidateUnits:ids.map(u=>({slot:u.slot,candidateUnitId:u.candidateUnitId})),candidateFootprintRect:f.candidateFootprintRect,candidateEntrance:f.candidateEntrance,approvedParcelRect:f.approvedParcelRect,unallocatedParcelM2:area(f.approvedParcelRect)-area(f.candidateFootprintRect),actualYardM2:null,sourceSiteUnchanged:true,parcelReviewReceiptId:f.receiptId,roadReviewReceiptId:road.receiptId,rightsRevision:f.rightsRevision,roadRevision:f.roadRevision};
 const value={scope:p.scope,status:'candidate-placement-reviewed-only',requestId:p.requestId,proposalDigest:p.proposalDigest,placement,...authority};
 return {...value,reviewDigest:hash(value)};}catch{return blocked('new-housing-owner-read-failed');}
}
export function withdrawNewHousingPlacement(p,review,{expectedReviewDigest}={}){
 if(!validProposal(p)||review?.proposalDigest!==p.proposalDigest||review.reviewDigest!==expectedReviewDigest)return blocked('new-housing-review-changed');
 const {reviewDigest,...v}=review;if(hash(v)!==reviewDigest)return blocked('new-housing-review-tampered');
 return {scope:p.scope,status:'candidate-placement-withdrawn',proposalDigest:p.proposalDigest,withdrawnReviewDigest:reviewDigest,placement:null,sourceSiteUnchanged:true,...authority};
}
// Nationwide rows separate actual original development-site observations from
// design fit hints. A stop box is never counted as legal land or feasible
// approved placement; districts without source records remain unknown.
export async function surveyNewHousingSites(regions,sourceSites,resolveSourceSite,designs){
 const rows=new Map(regions.filter(r=>r.tier==='district').map(r=>[r.id,{district:r.id,city:r.cityId,state:r.stateId,sourceSites:0,vacantSourceDesignations:0,derelictSourceDesignations:0,fitHintsByProfile:Object.fromEntries(designs.map(d=>[d.profile,0])),approvedCandidates:0,actualResidentialCapacity:null,actualLandAvailability:null}]));
 let unresolved=0;const seen=new Set;
 for(const s of sourceSites){if(seen.has(s.id))throw Error('duplicate source site');seen.add(s.id);const o=await resolveSourceSite(s.id),r=rows.get(o?.districtId);if(!validSource(o)||!r){unresolved++;continue;}
  r.sourceSites++;r.vacantSourceDesignations+=Number(s.phase==='vacant');r.derelictSourceDesignations+=Number(s.phase==='derelict');
  for(const d of designs){const p=prepareNewHousingSiteProposal(o,d,{requestId:'survey-only'});if(p.stopBoxFitHint)r.fitHintsByProfile[d.profile]++;}
 }
 return {districts:[...rows.values()],sourceSites:seen.size,unresolved,approvedCandidates:0,actualLandAvailability:null,...authority};
}
export function renderNewHousingCandidateSvg(design,floor=1,placement=null){
 if(!validDesign(design))return null;const f=design.floors.find(q=>q.floor===floor);if(!f)return null;const [,,w,h]=design.footprint,palette={hall:'#cad8ae','private-dwelling':'#dce6f3','private-rural-whole-house':'#e5d4a8','door-portal':'#998067','aligned-candidate-stairs-core':'#f2c981','aligned-candidate-elevator-reserve':'#eaa4a4','candidate-ground-entrance-opening':'#86b5ae',bed:'#7399b3','private-sanitary-zone':'#abd0da','source-wall':'#7a6448','private-bedroom':'#eee4d0'};
 const draw=r=>'<rect x="'+r.rect[0]+'" y="'+r.rect[1]+'" width="'+r.rect[2]+'" height="'+r.rect[3]+'" fill="'+(palette[r.kind]??'#eae7e0')+'" fill-opacity="'+(r.kind==='private-bedroom'?0.25:1)+'" stroke="#555" stroke-width=".8"/>';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 -24 '+(w+10)+' '+(h+30)+'" role="img" aria-label="unplaced housing candidate"><text x="0" y="-9" font-size="10">'+design.profile+' '+floor+'F '+(placement?'candidate reviewed only':'unplaced template only')+'</text>'+f.parts.map(draw).join('')+f.overlays.map(draw).join('')+'</svg>';
}
