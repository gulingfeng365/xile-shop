// New multi-building residential community candidate. Exact rectangle
// partition, separate parcels/yard/common access, owner-supplied candidate
// IDs, and no use of a source development-site stop box as cadastral land.
import {createHash} from 'node:crypto';
import {metre} from '../../site/city2d-grid.js';
import {prepareNewHousingSiteProposal} from './xl-map-02-c-new-housing.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const finite=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
const inRect=(p,r)=>p[0]>=r[0]&&p[0]<=r[0]+r[2]&&p[1]>=r[1]&&p[1]<=r[1]+r[3],inside=(a,b)=>inRect(a,b)&&inRect([a[0]+a[2],a[1]+a[3]],b);
const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const area=r=>r[2]*r[3]/(metre*metre),EPS=1e-6;
export const communityPlanningAssumptions=Object.freeze({scope:'candidate-planning-assumptions-not-code-or-operating-standard',unitsPerMetre:metre,walkReserveWidthM:2,emergencyReserveWidthM:4,parkingSpaceWidthM:2.5,parkingSpaceLengthM:5,parkingAisleWidthM:4});
const auth={candidateOnly:true,mayActivate:false,mayRegister:false,mayEnter:false,formalWriteAuthorized:false,actualOwnership:null,actualOccupants:null,actualAvailable:null,actualLandAvailability:null,actualFireEgressVerified:null};
const blocked=reason=>({status:'blocked-unplaced',reason,placement:null,...auth});
const id=s=>typeof s==='string'&&/^xl-cand-[a-zA-Z0-9_.:-]{8,100}$/.test(s);
export function prepareNewCommunityProposal(source,designs,{requestId}={}){
 if(!Array.isArray(designs)||designs.length<2||designs.length>8||typeof requestId!=='string'||!/^[-a-zA-Z0-9_.:]{1,80}$/.test(requestId))return blocked('candidate-community-design-list-invalid');
 const plans=designs.map((d,i)=>prepareNewHousingSiteProposal(source,d,{requestId:requestId+'.B'+(i+1)}));if(plans.some(p=>!p.proposalDigest))return blocked('candidate-community-source-or-design-invalid');
 const first=plans[0],buildings=plans.map((p,i)=>({slot:'B'+(i+1),design:p.design}));
 const data={scope:'candidate-new-residential-community-v1',status:'community-unplaced-design-only',requestId,sourceSiteId:first.sourceSiteId,districtId:first.districtId,cityId:first.cityId,sourcePin:first.sourcePin,sourceGeometryDigest:first.sourceGeometryDigest,sourceShardDigest:first.sourceShardDigest,originalSourceEntrance:first.sourceEntrance,sourceStopBox:first.sourceStopBox,stopBoxIsCadastralParcel:false,buildings,
  candidateHouseholds:buildings.reduce((n,b)=>n+b.design.candidateHouseholds,0),candidateBedPlaces:buildings.reduce((n,b)=>n+b.design.candidateBedPlaces,0),candidateBuildingGrossM2:buildings.reduce((n,b)=>n+b.design.grossM2,0),placement:null,...auth};
 return {...data,proposalDigest:hash(data)};
}
function validProposal(p){if(!p?.proposalDigest)return false;const {proposalDigest,...v}=p;return hash(v)===proposalDigest&&p.placement===null&&p.mayActivate===false;}
const frame=(p,f)=>f?.proposalDigest===p.proposalDigest&&f.sourceSiteId===p.sourceSiteId&&f.districtId===p.districtId&&eq(f.sourcePin,p.sourcePin)&&f.sourceGeometryDigest===p.sourceGeometryDigest&&f.sourceShardDigest===p.sourceShardDigest;
const touch=(a,b)=>{const dx=Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]),dy=Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1]);return dx>=-EPS&&dy>=-EPS&&(dx>EPS||dy>EPS);};
function pathClear(path,parcel,footprint,access){
 if(!Array.isArray(path)||path.length<2||path.length>32||!path.every(finite)||!inRect(path.at(-1),access))return false;
 for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4));if(n>1000)return false;
  for(let k=0;k<=n;k++){const q=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n];if(!inRect(q,parcel)&&!inRect(q,access))return false;
   if(q[0]>footprint[0]+EPS&&q[0]<footprint[0]+footprint[2]-EPS&&q[1]>footprint[1]+EPS&&q[1]<footprint[1]+footprint[3]-EPS)return false;
  }
 }return true;
}
export async function reviewNewCommunityPlacement(p,{readCommunityApproval,checkRectangle,readCommunityRoadGeometry}={}){
 if(!validProposal(p))return blocked('candidate-community-proposal-changed');
 if(typeof readCommunityApproval!=='function'||typeof checkRectangle!=='function'||typeof readCommunityRoadGeometry!=='function')return blocked('candidate-community-owner-readers-unavailable');
 try{
  const f=await readCommunityApproval(p);
  if(!frame(p,f)||f.scope!=='candidate-new-community-site-approval-v1'||f.authorityVerified!==true||f.candidateReviewAuthorized!==true||f.existingSourceSitePreserved!==true||f.oldRegisteredAddressesPreserved!==true||f.actualRightsGranted!==false||f.siteAllocationUnique!==true||f.otherLiveCandidateOverlap!==false||!id(f.candidateCommunityId)||!rect(f.approvedSiteRect)||typeof f.receiptId!=='string'||typeof f.rightsRevision!=='string'||typeof f.roadRevision!=='string'||!Array.isArray(f.parcels)||!Array.isArray(f.commonAreas)||!Array.isArray(f.buildings)||f.parcels.length!==p.buildings.length||f.buildings.length!==p.buildings.length||f.commonAreas.length<2||f.commonAreas.length>32)return blocked('candidate-community-owner-approval-unverified');
  const ids=new Set([f.candidateCommunityId]),take=x=>id(x)&&!ids.has(x)&&(ids.add(x),true);
  const allRects=[];
  for(const parcel of f.parcels){if(!take(parcel.candidateParcelId)||!rect(parcel.rect)||!inside(parcel.rect,f.approvedSiteRect)||!['urban-residential','rural-residential'].includes(parcel.landUseCandidate))return blocked('candidate-community-parcel-invalid');allRects.push(parcel.rect);}
  for(const common of f.commonAreas){
   if(!take(common.candidateAreaId)||!rect(common.rect)||!inside(common.rect,f.approvedSiteRect)||!['public-walk','emergency-lane','courtyard','green','parking','unallocated'].includes(common.kind))return blocked('candidate-community-common-area-invalid');
   if(common.kind==='public-walk'&&Math.min(common.rect[2],common.rect[3])<communityPlanningAssumptions.walkReserveWidthM*metre||common.kind==='emergency-lane'&&Math.min(common.rect[2],common.rect[3])<communityPlanningAssumptions.emergencyReserveWidthM*metre)return blocked('candidate-community-access-reserve-too-small');
   allRects.push(common.rect);
  }
  if(allRects.some((r,i)=>allRects.slice(0,i).some(q=>overlap(q,r)))||Math.abs(allRects.reduce((n,r)=>n+area(r),0)-area(f.approvedSiteRect))>EPS)return blocked('candidate-community-site-area-not-conserved');
  const access=f.commonAreas.filter(a=>['public-walk','emergency-lane'].includes(a.kind)),emergency=access.filter(a=>a.kind==='emergency-lane');
  if(!emergency.length||!access.some(a=>a.kind==='public-walk'))return blocked('candidate-community-access-reservation-missing');
  for(const parking of f.commonAreas.filter(a=>a.kind==='parking')){
   const aisle=parking.aisleRect,spaces=parking.spaces;
   if(!rect(aisle)||!inside(aisle,parking.rect)||Math.min(aisle[2],aisle[3])<communityPlanningAssumptions.parkingAisleWidthM*metre||!emergency.some(a=>touch(a.rect,aisle))||!Array.isArray(spaces)||!spaces.length||spaces.length>100)return blocked('candidate-community-parking-aisle-unverified');
   for(const [i,s] of spaces.entries()){const r=s.rect,w=communityPlanningAssumptions.parkingSpaceWidthM*metre,h=communityPlanningAssumptions.parkingSpaceLengthM*metre;
    if(!take(s.candidateSpaceId)||!rect(r)||!inside(r,parking.rect)||!((r[2]===w&&r[3]===h)||(r[2]===h&&r[3]===w))||overlap(r,aisle)||!touch(r,aisle)||spaces.slice(0,i).some(q=>overlap(r,q.rect)))return blocked('candidate-community-parking-space-unverified');
   }
  }
  const connected=new Set(emergency.map(a=>a.candidateAreaId));for(let pass=0;pass<access.length;pass++)for(const a of access)if(access.some(b=>connected.has(b.candidateAreaId)&&touch(a.rect,b.rect)))connected.add(a.candidateAreaId);
  let footprintM2=0,yardM2=0,unallocatedParcelM2=0;const buildings=[],usedParcels=new Set;
  for(const d of p.buildings){const b=f.buildings.find(x=>x.slot===d.slot),parcel=b&&f.parcels.find(x=>x.candidateParcelId===b.candidateParcelId);
   if(!b||!parcel||usedParcels.has(parcel.candidateParcelId)||!take(b.candidateBuildingId)||!rect(b.footprintRect)||!inside(b.footprintRect,parcel.rect)||parcel.landUseCandidate!==(d.design.kind==='rural'?'rural-residential':'urban-residential'))return blocked('candidate-community-building-parcel-mismatch');
   usedParcels.add(parcel.candidateParcelId);
   const [x,y,w,h]=b.footprintRect,[,,dw,dh]=d.design.footprint;
   if(w!==dw||h!==dh||!eq(b.entrance,[x+d.design.candidateGroundEntranceLocal[0],y+d.design.candidateGroundEntranceLocal[1]])||inRect(p.originalSourceEntrance,b.footprintRect))return blocked('candidate-community-exact-building-or-original-entrance-conflict');
   if(!Array.isArray(b.candidateUnits)||b.candidateUnits.length!==d.design.candidateUnitSlots.length||b.candidateUnits.some((u,i)=>u.slot!==d.design.candidateUnitSlots[i]||!take(u.candidateUnitId))||b.candidateIdsDistinctFromRegistered!==true)return blocked('candidate-community-unit-identities-invalid');
   const a=access.find(q=>q.candidateAreaId===b.accessAreaId&&q.kind==='public-walk');
   if(!a||!connected.has(a.candidateAreaId)||!eq(b.entryPath?.[0],b.entrance)||!pathClear(b.entryPath,parcel.rect,b.footprintRect,a.rect))return blocked('candidate-community-building-access-path-unverified');
   const yard=b.yardRects??[];if(!Array.isArray(yard)||yard.length>4||yard.some((r,i)=>!rect(r)||!inside(r,parcel.rect)||overlap(r,b.footprintRect)||yard.slice(0,i).some(q=>overlap(q,r))))return blocked('candidate-community-yard-overlap');
   const yardArea=yard.reduce((n,r)=>n+area(r),0),fp=area(b.footprintRect),remaining=area(parcel.rect)-fp-yardArea;
   if(remaining< -EPS)return blocked('candidate-community-parcel-area-not-conserved');
   footprintM2+=fp;yardM2+=yardArea;unallocatedParcelM2+=remaining;
   buildings.push({slot:d.slot,candidateBuildingId:b.candidateBuildingId,candidateParcelId:b.candidateParcelId,candidateUnits:b.candidateUnits,footprintRect:b.footprintRect,entrance:b.entrance,entryPath:b.entryPath,accessAreaId:b.accessAreaId,yardRects:yard,parcelAreaM2:area(parcel.rect),footprintM2:fp,yardCandidateM2:yardArea,unallocatedParcelM2:remaining,candidateGrossM2:d.design.grossM2,candidateHouseholds:d.design.candidateHouseholds,candidateBedPlaces:d.design.candidateBedPlaces});
  }
  if(usedParcels.size!==f.parcels.length)return blocked('candidate-community-duplicate-parcel');
  for(const r of [f.approvedSiteRect,...allRects,...buildings.flatMap(b=>[b.footprintRect,...b.yardRects])]){const a=await checkRectangle({rectangle:r,declaredDistricts:[p.districtId]});if(a?.strictContainmentVerified!==true)return blocked('candidate-community-administrative-boundary-unverified');}
  const siteGeometry={siteRect:f.approvedSiteRect,parcels:f.parcels,commonAreas:f.commonAreas,buildings,originalSourceEntrance:p.originalSourceEntrance},geometryDigest=hash(siteGeometry);
  const road=await readCommunityRoadGeometry({proposalDigest:p.proposalDigest,sourceSiteId:p.sourceSiteId,districtId:p.districtId,sourcePin:p.sourcePin,sourceGeometryDigest:p.sourceGeometryDigest,sourceShardDigest:p.sourceShardDigest,rightsRevision:f.rightsRevision,roadRevision:f.roadRevision,geometryDigest,siteGeometry});
  if(!frame(p,road)||road.scope!=='candidate-new-community-road-geometry-v1'||road.geometryDigest!==geometryDigest||road.rightsRevision!==f.rightsRevision||road.roadRevision!==f.roadRevision||road.originalSourceEntrancePreserved!==true||road.sourceGeometryCoverageComplete!==true||road.allBuildingAccessReviewed!==true||road.emergencyReserveReviewed!==true||road.otherLiveCandidateOverlap!==false||!Array.isArray(road.blockingRects)||road.blockingRects.length||typeof road.receiptId!=='string')return blocked('candidate-community-road-collision-review-unverified');
  const commonM2=f.commonAreas.reduce((n,a)=>n+area(a.rect),0),siteM2=area(f.approvedSiteRect);
  if(Math.abs(siteM2-footprintM2-yardM2-unallocatedParcelM2-commonM2)>EPS)return blocked('candidate-community-final-area-conservation');
  const placement={candidateCommunityId:f.candidateCommunityId,siteGeometry,geometryDigest,siteM2,footprintM2,yardCandidateM2:yardM2,unallocatedParcelM2,commonM2,actualYardM2:null,planningAssumptions:communityPlanningAssumptions,sourceSiteUnchanged:true,parcelReviewReceiptId:f.receiptId,roadReviewReceiptId:road.receiptId,rightsRevision:f.rightsRevision,roadRevision:f.roadRevision};
  const v={scope:p.scope,status:'candidate-community-placement-reviewed-only',proposalDigest:p.proposalDigest,placement,...auth};return {...v,reviewDigest:hash(v)};
 }catch{return blocked('candidate-community-owner-read-failed');}
}
export function withdrawNewCommunityPlacement(p,r,{expectedReviewDigest}={}){
 if(!validProposal(p)||r?.status!=='candidate-community-placement-reviewed-only'||!r.placement||r.proposalDigest!==p.proposalDigest||r.reviewDigest!==expectedReviewDigest)return blocked('candidate-community-review-changed');
 const {reviewDigest,...v}=r;if(hash(v)!==reviewDigest)return blocked('candidate-community-review-tampered');
 return {scope:p.scope,status:'candidate-community-withdrawn',proposalDigest:p.proposalDigest,withdrawnReviewDigest:reviewDigest,placement:null,sourceSiteUnchanged:true,...auth};
}
export function renderNewCommunitySvg(proposal,review=null){
 if(!validProposal(proposal))return null;
 const palette={'public-walk':'#a9cfbd','emergency-lane':'#888b96',courtyard:'#d6d5a7',green:'#a8c688',parking:'#b7b8bb','parking-space':'#ded9ce','parking-aisle':'#8e91a0',unallocated:'#eee','parcel':'#f4dfb7','yard':'#bfd5a3','building':'#94b6d6'};
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let w,h,rects=[],paths=[];
 if(review?.status==='candidate-community-placement-reviewed-only'&&review.proposalDigest===proposal.proposalDigest){
  const {reviewDigest,...body}=review;if(hash(body)!==reviewDigest)return null;const g=review.placement.siteGeometry,[x,y,W,H]=g.siteRect;w=W;h=H;
  const add=(r,kind,label)=>rects.push({r:[r[0]-x,r[1]-y,r[2],r[3]],kind,label});
  for(const p of g.parcels)add(p.rect,'parcel','候选地块');
  for(const c of g.commonAreas){add(c.rect,c.kind,c.kind);if(c.kind==='parking'){add(c.aisleRect,'parking-aisle','候选车道');for(const s of c.spaces)add(s.rect,'parking-space','候选车位');}}
  for(const b of g.buildings){for(const y0 of b.yardRects)add(y0,'yard','候选院落');add(b.footprintRect,'building',b.slot);paths.push(b.entryPath.map(q=>[q[0]-x,q[1]-y]));}
 }else{
  w=proposal.buildings.reduce((n,b)=>n+b.design.footprint[2]+24,24);h=Math.max(...proposal.buildings.map(b=>b.design.footprint[3]))+48;let x=24;
  for(const b of proposal.buildings){const [,,bw,bh]=b.design.footprint;rects.push({r:[x,24,bw,bh],kind:'building',label:b.slot+' '+b.design.profile});x+=bw+24;}
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="community candidate" viewBox="-10 -35 '+(w+20)+' '+(h+45)+'"><text x="0" y="-12" font-size="14">'+(review?'candidate placement only':'unplaced building outlines, not a site layout')+'</text>'+rects.map(({r,kind,label})=>'<rect x="'+r[0]+'" y="'+r[1]+'" width="'+r[2]+'" height="'+r[3]+'" fill="'+palette[kind]+'" stroke="#555"/><text x="'+(r[0]+5)+'" y="'+(r[1]+16)+'" font-size="12">'+esc(label)+'</text>').join('')+paths.map(p=>'<polyline points="'+p.map(x=>x.join(',')).join(' ')+'" fill="none" stroke="#8c3730" stroke-width="3"/>').join('')+'</svg>';
}
