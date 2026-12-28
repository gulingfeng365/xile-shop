// Separate clear-area qualification for C20/C21 reference templates.
// Historical design and site proposal digests are not modified. This is a
// conservative candidate policy, not law or proof of existing occupancy.
import {createHash} from 'node:crypto';
import {reviewNewCommunityPlacement} from './xl-map-02-c-new-community.mjs';
import {designNewHousing,newHousingProfiles,reviewNewHousingPlacement} from './xl-map-02-c-new-housing.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0,inside=(a,b)=>a[0]>=b[0]-1e-7&&a[1]>=b[1]-1e-7&&a[0]+a[2]<=b[0]+b[2]+1e-7&&a[1]+a[3]<=b[1]+b[3]+1e-7;
const intersect=(a,b)=>{const x=Math.max(a[0],b[0]),y=Math.max(a[1],b[1]),w=Math.min(a[0]+a[2],b[0]+b[2])-x,h=Math.min(a[1]+a[3],b[1]+b[3])-y;return w>0&&h>0?[x,y,w,h]:null;};
const overlap=(a,b)=>!!intersect(a,b),inset=(r,m)=>[r[0]+m,r[1]+m,r[2]-2*m,r[3]-2*m],polygon=([x,y,w,h])=>({type:'Polygon',coordinates:[[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]]});
const auth={candidateOnly:true,actualUsableM2:null,actualAvailable:null,actualOccupants:null,actualTenure:null,mayActivate:false,mayRegister:false,formalWriteAuthorized:false};
const deny=reason=>({status:'blocked',reason,...auth});
export const newHousingClearPlanningPolicy=Object.freeze({scope:'candidate-new-housing-clear-area-planning-policy-v1',singleHouseholdMinimumClearM2:94*124/576,additionalBedClearM2:10,wallReserveWorld:8,policyIsLegalStandard:false});
function policyValid(p){return p?.scope===newHousingClearPlanningPolicy.scope&&Number.isFinite(p.singleHouseholdMinimumClearM2)&&p.singleHouseholdMinimumClearM2>=newHousingClearPlanningPolicy.singleHouseholdMinimumClearM2&&Number.isFinite(p.additionalBedClearM2)&&p.additionalBedClearM2>=newHousingClearPlanningPolicy.additionalBedClearM2&&p.wallReserveWorld===8&&p.policyIsLegalStandard===false;}
// Exact union of clipped internal walls/open stair area using disjoint cells;
// A owns polygon measurement. No double subtraction where native walls meet.
function unionClippedArea(rects,clip,measure){const r=rects.map(x=>intersect(x,clip)).filter(Boolean),xs=[...new Set(r.flatMap(v=>[v[0],v[0]+v[2]]))].sort((a,b)=>a-b),ys=[...new Set(r.flatMap(v=>[v[1],v[1]+v[3]]))].sort((a,b)=>a-b);let sum=0;for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++){const c=[xs[i],ys[j],xs[i+1]-xs[i],ys[j+1]-ys[j]];if(r.some(v=>inside(c,v)))sum+=measure(polygon(c));}return sum;}
function urbanClear(src,measure,m){
 if(!src?.nativeValidated||!Number.isFinite(src.width)||!Number.isFinite(src.depth))return null;const outer=[0,0,src.width,src.depth],inner=inset(outer,m);if(!rect(inner))return null;
 if(src.kind==='studio')return {envelopeM2:measure(polygon(outer)),clearReferenceM2:measure(polygon(inner)),excludedWallOrUnassignedM2:measure(polygon(outer))-measure(polygon(inner)),sourceGeometryScope:'native-studio-inner-clear-reference'};
 if(!Array.isArray(src.privateBedrooms)||!rect(src.privateHall)||!rect(src.sanitaryZone))return null;
 const rooms=src.privateBedrooms.map(r=>inset(r,m)),hall=inset(src.privateHall,m),parts=[...rooms,hall];if(parts.some((r,i)=>!rect(r)||!inside(r,inner)||parts.slice(0,i).some(v=>overlap(r,v)))||!inside(src.sanitaryZone,src.privateHall))return null;
 const clear=parts.reduce((n,r)=>n+measure(polygon(r)),0),envelope=measure(polygon(outer));
 return {envelopeM2:envelope,clearReferenceM2:clear,excludedWallOrUnassignedM2:envelope-clear,sourceGeometryScope:'native-family-private-bedroom-and-hall-clear-reference',sanitaryCountedOnceInsidePrivateHall:true};
}
function ruralClear(src,f,measure,m){
 if(!src||!f?.nativeValidated||!Array.isArray(f.walls)||!Array.isArray(f.fixtures))return null;
 const outer=[0,0,src.width,src.depth],inner=inset(outer,m),excluded=[...f.walls,...f.fixtures.filter(x=>x.kind==='stairs').map(x=>x.rect)];
 if(!rect(inner)||excluded.some(r=>!rect(r)||!inside(r,outer)))return null;
 const envelope=measure(polygon(outer)),within=measure(polygon(inner)),internal=unionClippedArea(excluded,inner,measure),clear=within-internal;if(clear<=0)return null;
 return {envelopeM2:envelope,clearReferenceM2:clear,excludedWallOrUnassignedM2:envelope-clear,internalWallAndStairUnionM2:internal,sourceGeometryScope:'native-rural-wall-and-stair-cleared-reference'};
}
export function qualifyNewHousingClearReference(design,library,{measurePolygon,policy=newHousingClearPlanningPolicy}={}){
 if(!design?.designDigest||!library?.templateDigest||typeof measurePolygon!=='function'||!policyValid(policy))return deny('clear-reference-source-or-policy-unverified');
 const {designDigest,...dv}=design,{templateDigest,...lv}=library;if(hash(dv)!==designDigest||hash(lv)!==templateDigest||design.templateDigest!==templateDigest||design.mayActivate!==false||!eq(design,designNewHousing(design.profile,library)))return deny('current-reference-design-or-library-changed');
 const bySlot=new Map();for(const f of design.floors){for(const u of f.units){
  const state=bySlot.get(u.slot)??{slot:u.slot,referenceBeds:0,floors:[],clearReferenceM2:0,unknownReferenceFloorCount:0};state.referenceBeds+=u.bedPlaces;
  let c=null;if(design.kind==='rural'){const key=design.profile.slice('rural-'.length),src=library.rural[key],floor=src?.floors?.find(r=>r.floor===f.floor);if(src&&floor&&eq(design.footprint,[0,0,src.width,src.depth]))c=ruralClear(src,floor,measurePolygon,policy.wallReserveWorld);}
  else {const src=library.urban[u.template],part=f.parts.find(p=>p.kind==='private-dwelling'&&p.slot===u.slot);if(src&&part&&eq(part.rect.slice(2),[src.width,src.depth])){c=urbanClear(src,measurePolygon,policy.wallReserveWorld);if(c&&Math.abs(c.envelopeM2-u.privateEnvelopeM2)>1e-7)c=null;}}
  if(c)state.clearReferenceM2+=c.clearReferenceM2;else state.unknownReferenceFloorCount++;
  state.floors.push({floor:f.floor,referenceBeds:u.bedPlaces,clearReference:c,actualUsableM2:null});bySlot.set(u.slot,state);
 }}
 const slots=[...bySlot.values()].map(s=>{
  const min=policy.singleHouseholdMinimumClearM2+Math.max(0,s.referenceBeds-1)*policy.additionalBedClearM2,known=s.unknownReferenceFloorCount===0,adequate=known&&s.clearReferenceM2+1e-8>=min,areaSupportedBeds=known&&s.clearReferenceM2>=policy.singleHouseholdMinimumClearM2?Math.min(s.referenceBeds,1+Math.floor((s.clearReferenceM2-policy.singleHouseholdMinimumClearM2+1e-8)/policy.additionalBedClearM2)):known?0:null;
  return {...s,clearReferenceM2:known?s.clearReferenceM2:null,minimumClearReferenceM2:min,status:!known?'clear-reference-unknown':adequate?'dimensionally-qualified-reference':'clear-reference-shortfall',qualifiedConfiguredBedPlaces:adequate?s.referenceBeds:known?0:null,qualifiedConfiguredHousehold:adequate?1:known?0:null,areaSupportedBedsHint:areaSupportedBeds,actualUsableM2:null};
 });
 if(slots.length!==design.candidateUnitSlots.length||!eq(slots.map(s=>s.slot),design.candidateUnitSlots)||slots.reduce((n,s)=>n+s.referenceBeds,0)!==design.candidateBedPlaces)return deny('reference-slot-or-bed-count-mismatch');
 const unknown=slots.filter(s=>s.status==='clear-reference-unknown').length,shortfall=slots.filter(s=>s.status==='clear-reference-shortfall').length;
 const value={scope:'new-housing-separate-clear-reference-qualification-v1',profile:design.profile,designDigest,templateDigest,policy,policyDigest:hash(policy),historicalReferenceHouseholds:design.candidateHouseholds,historicalReferenceBedPlaces:design.candidateBedPlaces,qualifiedReferenceHouseholds:slots.reduce((n,s)=>n+(s.qualifiedConfiguredHousehold??0),0),qualifiedReferenceBedPlaces:slots.reduce((n,s)=>n+(s.qualifiedConfiguredBedPlaces??0),0),unknownReferenceHouseholds:unknown,shortfallReferenceHouseholds:shortfall,completeReferenceQualification:unknown===0,allConfiguredReferenceHouseholdsQualified:unknown===0&&shortfall===0,slots,...auth};
 return {...value,qualificationDigest:hash(value)};
}
export async function reviewQualifiedNewHousingPlacement(proposal,qualification,library,{measurePolygon,policy=newHousingClearPlanningPolicy,readUsableAreaReview,readParcelApproval,checkRectangle,readRoadGeometry}={}){
 const calculated=qualifyNewHousingClearReference(proposal?.design,library,{measurePolygon,policy});
 if(!qualification?.qualificationDigest||!eq(calculated,qualification))return deny('exact-clear-reference-qualification-required');
 if(!qualification.completeReferenceQualification||!qualification.allConfiguredReferenceHouseholdsQualified)return deny('configured-reference-households-clear-area-shortfall-or-unknown');
 if(typeof readUsableAreaReview!=='function')return deny('actual-candidate-usable-area-owner-reader-required');
 let r;try{r=await readUsableAreaReview({proposalDigest:proposal.proposalDigest,qualificationDigest:qualification.qualificationDigest,sourceSiteId:proposal.sourceSiteId,districtId:proposal.districtId,sourcePin:proposal.sourcePin,policyDigest:qualification.policyDigest,slots:qualification.slots.map(s=>({slot:s.slot,referenceBeds:s.referenceBeds,minimumClearReferenceM2:s.minimumClearReferenceM2,clearReferenceM2:s.clearReferenceM2}))});}catch{return deny('candidate-usable-area-owner-reader-failed');}
 if(r?.scope!=='candidate-new-housing-usable-area-owner-review-v1'||r.proposalDigest!==proposal.proposalDigest||r.qualificationDigest!==qualification.qualificationDigest||r.policyDigest!==qualification.policyDigest||r.sourceSiteId!==proposal.sourceSiteId||r.districtId!==proposal.districtId||!eq(r.sourcePin,proposal.sourcePin)||r.formalWriteAuthorized!==false||r.actualRightsGranted!==false||r.candidatePolicyApproved!==true||typeof r.receiptId!=='string'||!Array.isArray(r.slots)||r.slots.length!==qualification.slots.length||r.slots.some((u,i)=>u.slot!==qualification.slots[i].slot||!Number.isFinite(u.candidateUsableM2)||u.candidateUsableM2<qualification.slots[i].minimumClearReferenceM2||u.candidateUsableM2>qualification.slots[i].clearReferenceM2+1e-8))return deny('candidate-usable-area-owner-review-unverified');
 const placement=await reviewNewHousingPlacement(proposal,{readParcelApproval,checkRectangle,readRoadGeometry});if(placement.status!=='candidate-placement-reviewed-only')return placement;
 return {scope:'qualified-new-housing-candidate-placement-review-v1',status:'qualified-candidate-placement-reviewed-only',proposalDigest:proposal.proposalDigest,qualificationDigest:qualification.qualificationDigest,usableAreaReceiptId:r.receiptId,originalReferencePlacement:placement,qualifiedReferenceHouseholds:qualification.qualifiedReferenceHouseholds,qualifiedReferenceBedPlaces:qualification.qualifiedReferenceBedPlaces,...auth};
}
export function qualifyAllNewHousingReferenceProfiles(library,options){
 const profiles=newHousingProfiles.map(profile=>qualifyNewHousingClearReference(designNewHousing(profile,library),library,options));if(profiles.some(p=>!p.qualificationDigest))throw Error('new-housing profile reference qualification unavailable');
 const value={scope:'all-new-housing-reference-profile-clear-qualifications-v1',templateDigest:library.templateDigest,profiles,...auth};return {...value,summaryDigest:hash(value)};
}

export function verifyNewHousingClearQualificationSummary(summary,expectedDigest){
 if(!summary||summary.summaryDigest!==expectedDigest||!/^[0-9a-f]{64}$/.test(expectedDigest??''))return false;const {summaryDigest,...body}=summary;
 if(hash(body)!==summaryDigest||summary.scope!=='all-new-housing-reference-profile-clear-qualifications-v1'||!Array.isArray(summary.profiles)||!eq(summary.profiles.map(p=>p.profile),newHousingProfiles)||summary.actualUsableM2!==null||summary.actualAvailable!==null||summary.mayActivate!==false||summary.formalWriteAuthorized!==false)return false;
 for(const p of summary.profiles){const {qualificationDigest,...v}=p;if(hash(v)!==qualificationDigest||p.templateDigest!==summary.templateDigest||!policyValid(p.policy)||hash(p.policy)!==p.policyDigest||!Array.isArray(p.slots)||new Set(p.slots.map(s=>s.slot)).size!==p.slots.length||p.historicalReferenceHouseholds!==p.slots.length||p.historicalReferenceBedPlaces!==p.slots.reduce((n,s)=>n+s.referenceBeds,0)||p.qualifiedReferenceHouseholds!==p.slots.reduce((n,s)=>n+(s.qualifiedConfiguredHousehold??0),0)||p.qualifiedReferenceBedPlaces!==p.slots.reduce((n,s)=>n+(s.qualifiedConfiguredBedPlaces??0),0)||p.actualUsableM2!==null||p.actualAvailable!==null||p.mayActivate!==false)return false;}
 return true;
}
export function qualifyNewCommunityClearReference(proposal,library,options){
 if(!proposal?.proposalDigest||!Array.isArray(proposal.buildings)||!proposal.buildings.length)return deny('community-reference-proposal-required');const {proposalDigest,...body}=proposal;if(hash(body)!==proposalDigest)return deny('community-reference-proposal-changed');
 const buildings=proposal.buildings.map(b=>({slot:b.slot,qualification:qualifyNewHousingClearReference(b.design,library,options)}));if(buildings.some(b=>!b.qualification.qualificationDigest))return deny('community-building-clear-reference-unverified');
 const value={scope:'community-separate-clear-reference-qualification-v1',proposalDigest,buildings,allConfiguredReferenceHouseholdsQualified:buildings.every(b=>b.qualification.completeReferenceQualification&&b.qualification.allConfiguredReferenceHouseholdsQualified),qualifiedReferenceHouseholds:buildings.reduce((n,b)=>n+b.qualification.qualifiedReferenceHouseholds,0),qualifiedReferenceBedPlaces:buildings.reduce((n,b)=>n+b.qualification.qualifiedReferenceBedPlaces,0),...auth};return {...value,qualificationDigest:hash(value)};
}
export async function reviewQualifiedNewCommunityPlacement(proposal,qualification,library,{measurePolygon,policy=newHousingClearPlanningPolicy,readCommunityUsableAreaReview,readCommunityApproval,checkRectangle,readCommunityRoadGeometry}={}){
 const exact=qualifyNewCommunityClearReference(proposal,library,{measurePolygon,policy});if(!qualification?.qualificationDigest||!eq(exact,qualification))return deny('exact-community-clear-reference-required');
 if(!qualification.allConfiguredReferenceHouseholdsQualified)return deny('community-configured-households-clear-area-shortfall-or-unknown');if(typeof readCommunityUsableAreaReview!=='function')return deny('community-usable-area-owner-reader-required');
 let r;try{r=await readCommunityUsableAreaReview({proposalDigest:proposal.proposalDigest,qualificationDigest:qualification.qualificationDigest,sourceSiteId:proposal.sourceSiteId,districtId:proposal.districtId,sourcePin:proposal.sourcePin,buildings:qualification.buildings.map(b=>({slot:b.slot,policyDigest:b.qualification.policyDigest,slots:b.qualification.slots.map(s=>({slot:s.slot,minimumClearReferenceM2:s.minimumClearReferenceM2,clearReferenceM2:s.clearReferenceM2}))}))});}catch{return deny('community-usable-area-owner-reader-failed');}
 if(r?.scope!=='candidate-community-usable-area-owner-review-v1'||r.proposalDigest!==proposal.proposalDigest||r.qualificationDigest!==qualification.qualificationDigest||r.sourceSiteId!==proposal.sourceSiteId||r.districtId!==proposal.districtId||!eq(r.sourcePin,proposal.sourcePin)||r.formalWriteAuthorized!==false||r.actualRightsGranted!==false||r.candidatePolicyApproved!==true||typeof r.receiptId!=='string'||!Array.isArray(r.buildings)||r.buildings.length!==qualification.buildings.length||r.buildings.some((b,i)=>b.slot!==qualification.buildings[i].slot||b.policyDigest!==qualification.buildings[i].qualification.policyDigest||!Array.isArray(b.slots)||b.slots.length!==qualification.buildings[i].qualification.slots.length||b.slots.some((u,j)=>{const s=qualification.buildings[i].qualification.slots[j];return u.slot!==s.slot||!Number.isFinite(u.candidateUsableM2)||u.candidateUsableM2<s.minimumClearReferenceM2||u.candidateUsableM2>s.clearReferenceM2+1e-8;})))return deny('candidate-community-usable-area-owner-review-unverified');
 const placement=await reviewNewCommunityPlacement(proposal,{readCommunityApproval,checkRectangle,readCommunityRoadGeometry});if(placement.status!=='candidate-community-placement-reviewed-only')return placement;
 return {scope:'qualified-new-community-candidate-placement-review-v1',status:'qualified-community-candidate-placement-reviewed-only',proposalDigest:proposal.proposalDigest,qualificationDigest:qualification.qualificationDigest,usableAreaReceiptId:r.receiptId,originalReferencePlacement:placement,qualifiedReferenceHouseholds:qualification.qualifiedReferenceHouseholds,qualifiedReferenceBedPlaces:qualification.qualifiedReferenceBedPlaces,...auth};
}
// Reuse the exact rural clear-reference geometry model for already-known
// source houses and verified historical candidate receipts. Not legal area.
export function measureRuralNativeClearFloorReference(profileGeometry,floorEvidence,{measurePolygon,policy=newHousingClearPlanningPolicy}={}){
 if(typeof measurePolygon!=='function'||!policyValid(policy))return null;return ruralClear(profileGeometry,floorEvidence,measurePolygon,policy.wallReserveWorld);
}
