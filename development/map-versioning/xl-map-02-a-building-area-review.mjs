// Shared public owner-area evidence. No room IDs, private layouts, occupancy,
// legal usable area, economic capacity or official activation. Original source
// footprints + owner candidate floor references are always distinct.
import {createHash} from 'node:crypto';
import {measurePolygon} from './xl-map-02-a-manifest.mjs';
import {metre} from '../../site/city2d-grid.js';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join('|')===[...ks].sort().join('|');
const fail=m=>{throw Error(m)};
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const eps=1e-8;
const near=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=Math.max(1e-6,Math.abs(a)*1e-9,Math.abs(b)*1e-9);
const on=(a,b,p)=>Math.abs(cross(a,b,p))<=eps&&p[0]>=Math.min(a[0],b[0])-eps&&p[0]<=Math.max(a[0],b[0])+eps&&p[1]>=Math.min(a[1],b[1])-eps&&p[1]<=Math.max(a[1],b[1])+eps;
function touches(a,b,c,d){
 if(Math.max(a[0],b[0])<Math.min(c[0],d[0])-eps||Math.max(c[0],d[0])<Math.min(a[0],b[0])-eps||
    Math.max(a[1],b[1])<Math.min(c[1],d[1])-eps||Math.max(c[1],d[1])<Math.min(a[1],b[1])-eps)return false;
 const x=cross(a,b,c),y=cross(a,b,d),u=cross(c,d,a),v=cross(c,d,b);
 return x*y<0&&u*v<0||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
}
function intersects(a,b){
 for(let i=1;i<a.length;i++)for(let j=1;j<b.length;j++)if(touches(a[i-1],a[i],b[j-1],b[j]))return true;
 return false;
}
function inside(r,p){
 let result=false;
 for(let i=1;i<r.length;i++){const a=r[i-1],b=r[i];if(on(a,b,p))return false;if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])result=!result}
 return result;
}
function simple(r){
 if(!Array.isArray(r)||r.length<4||!r.every(point)||!same(r[0],r.at(-1))||new Set(r.slice(0,-1).map(p=>JSON.stringify(p))).size!==r.length-1)fail('Invalid floor outline ring');
 const n=r.length-1;
 for(let i=0;i<n;i++){
   const a=r[i],b=r[i+1],c=r[(i+2)%n];
   if(same(a,b)||on(a,b,c)||on(b,c,a))fail('Backtracking floor outline edge');
   for(let j=i+2;j<n;j++){if(i===0&&j===n-1)continue;if(touches(a,b,r[j],r[j+1]))fail('Self-intersecting floor outline')}
 }
}
// Bounded independent geometry arithmetic guard only, not building/structure
// approval. Shared-edge component sets must remain A's existing separate
// component evidence, not be mislabelled as a single floor union.
export function measurePublicFloorOutline(g){
 if(!exact(g,['type','frame','coordinates'])||!['world-units','local-metres'].includes(g.frame))fail('Unknown floor outline frame');
 const units=g.frame==='world-units'?metre:1;
 if(g.type==='Rectangle'){
   const v=g.coordinates;if(!Array.isArray(v)||v.length!==4||!v.every(Number.isFinite)||v[2]<=0||v[3]<=0)fail('Invalid floor rectangle');
   const grossM2=v[2]*v[3]/(units*units);if(!Number.isFinite(grossM2)||grossM2<=0)fail('Invalid floor rectangle area');return {grossM2,exteriorM2:grossM2,voidM2:0};
 }
 const parts=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:null;
 if(!Array.isArray(parts)||!parts.length||parts.length>128||parts.some(p=>!Array.isArray(p)||!p.length||p.some(r=>!Array.isArray(r)))||parts.flat().reduce((n,r)=>n+r.length,0)>2048)fail('Unsupported/bounded floor polygon');
 for(const p of parts){
   for(const r of p)simple(r);
   const [outer,...holes]=p;
   for(let i=0;i<holes.length;i++){
     const r=holes[i];if(!inside(outer,r[0])||intersects(outer,r))fail('Floor void not strictly inside outline');
     for(let j=i+1;j<holes.length;j++)if(intersects(r,holes[j])||inside(r,holes[j][0])||inside(holes[j],r[0]))fail('Overlapping floor voids');
   }
 }
 for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){
   const a=parts[i][0],b=parts[j][0];
   if(intersects(a,b)||inside(a,b[0])||inside(b,a[0]))fail('Floor parts overlap or share boundary; separate component topology required');
 }
 const grossM2=measurePolygon({type:g.type,coordinates:g.coordinates},{unitsPerMetre:units}),exteriorM2=measurePolygon({type:'MultiPolygon',coordinates:parts.map(p=>[p[0]])},{unitsPerMetre:units});
 return {grossM2,exteriorM2,voidM2:exteriorM2-grossM2};
}
export const publicFloorMetrics=Object.freeze(['grossM2','exteriorM2','voidM2','privateEnvelopeM2','privateClearM2','functionalRoomM2','commonM2','equipmentM2','trafficSubsetM2','verticalCoreSubsetM2','unassignedM2','rectangleUpperBoundM2']);
const variantScopes=['original-floor-classification','existing-envelope-reference','unplaced-alternative','unplaced-roof-addition'];
const campusScopes=['unplaced-low-rise-campus','unplaced-stacked-campus'];
const coverageStatuses=['complete-candidate-reference','partial-candidate-reference','unknown-actual-floor-coverage'];
const ownerScopes=['national-district-candidate-archive','single-building-source-proof'];
const area=x=>x===null||Number.isFinite(x)&&x>=0;
function metrics(m){
 if(!exact(m,publicFloorMetrics)||publicFloorMetrics.some(k=>!area(m[k])))fail('Invalid public floor area metrics');
 const {grossM2:g,exteriorM2:e,voidM2:v,privateEnvelopeM2:p,privateClearM2:n,functionalRoomM2:f,commonM2:c,equipmentM2:q,trafficSubsetM2:t,verticalCoreSubsetM2:k,unassignedM2:u}=m;
 const le=(x,y)=>x===null||y===null||x<y||near(x,y);
 if(!le(g,e)||!le(n,p)||!le(n,g)||!le(p,g)||!le(f,g)||!le(c,g)||!le(q,g)||!le(t,c)||!le(k,c)||!le(u,g)||
    g!==null&&e!==null&&v!==null&&!near(g+v,e)||f!==null&&p!==null||
    g!==null&&[p??f??n,c,q,u].filter(x=>x!==null).reduce((s,x)=>s+x,0)>g+Math.max(1e-6,g*1e-9))fail('Inconsistent exclusive/subset public floor area metrics');
 return Object.fromEntries(publicFloorMetrics.map(k=>[k,m[k]]));
}
const sourcePinValid=(p,sourceRevision)=>exact(p,['ownerCommit','sourceRevision','archiveDigest','ownerDistrictDigest','ownerBuildingDigest','scope'])&&
 /^[a-f0-9]{40}$/.test(p.ownerCommit)&&p.sourceRevision===sourceRevision&&sha(p.archiveDigest)&&sha(p.ownerDistrictDigest)&&sha(p.ownerBuildingDigest)&&ownerScopes.includes(p.scope);
const floorRefsTotal=(floors,coverage)=>{
 return Object.fromEntries(publicFloorMetrics.map(k=>{
   const known=floors.filter(f=>f.metrics[k]!==null),subtotal=known.length?known.reduce((s,f)=>s+f.metrics[k],0):null;
   // Unknown is not zero and original floor classification cannot establish
   // actually measured full storey coverage. Completeness is reference-only.
   return [k,{knownFloorCount:known.length,suppliedSubtotalM2:subtotal,completeCandidateReferenceTotalM2:coverage==='complete-candidate-reference'&&floors.length&&known.length===floors.length?subtotal:null}];
 }));
};
function validFlatVariant(v){
 if(!exact(v,['variantId','scope','coverage','expectedFloorIds','floorRefs'])||!id(v.variantId)||!variantScopes.includes(v.scope)||!coverageStatuses.includes(v.coverage)||
    !Array.isArray(v.floorRefs)||v.floorRefs.length>200||!(v.expectedFloorIds===null||Array.isArray(v.expectedFloorIds)&&v.expectedFloorIds.every(id)&&new Set(v.expectedFloorIds).size===v.expectedFloorIds.length)||
    v.scope==='original-floor-classification'&&v.coverage!=='unknown-actual-floor-coverage'||v.scope!=='original-floor-classification'&&v.coverage==='unknown-actual-floor-coverage')fail('Invalid owner floor reference variant');
 const refs=v.floorRefs.map(f=>{
   if(!exact(f,['floorId','ordinal','metrics','floorDigest'])||!id(f.floorId)||!Number.isSafeInteger(f.ordinal)||!sha(f.floorDigest))fail('Invalid public stable floor reference');
   const m=metrics(f.metrics);if(v.scope==='original-floor-classification'&&publicFloorMetrics.some(k=>k!=='rectangleUpperBoundM2'&&m[k]!==null))fail('Original classification cannot invent measured floor area');
   return {...f,metrics:m};
 });
 if(new Set(refs.map(r=>r.floorId)).size!==refs.length||new Set(refs.map(r=>r.ordinal)).size!==refs.length||
    v.expectedFloorIds!==null&&refs.some(r=>!v.expectedFloorIds.includes(r.floorId))||
    v.coverage==='complete-candidate-reference'&&(!v.expectedFloorIds||!v.expectedFloorIds.length||!same([...v.expectedFloorIds].sort(),refs.map(r=>r.floorId).sort())))fail('Unverified candidate floor-reference inventory');
 return {variantId:v.variantId,scope:v.scope,coverage:v.coverage,expectedFloorCount:v.expectedFloorIds?.length??null,floorRefs:refs,referenceTotals:floorRefsTotal(refs,v.coverage),actualGrossM2:null,actualUsableM2:null};
}
function validCampusVariant(v){
 if(!exact(v,['variantId','scope','coverage','expectedBuildingIds','buildings','campusReference','mutuallyExclusive','linkedAlternative'])||!id(v.variantId)||!campusScopes.includes(v.scope)||
   !['complete-candidate-reference','partial-candidate-reference'].includes(v.coverage)||v.mutuallyExclusive!==true||!Array.isArray(v.buildings)||!v.buildings.length||v.buildings.length>32||
   !(v.expectedBuildingIds===null||Array.isArray(v.expectedBuildingIds)&&v.expectedBuildingIds.every(id)&&new Set(v.expectedBuildingIds).size===v.expectedBuildingIds.length))fail('Invalid public campus candidate reference variant');
 const linked=v.linkedAlternative;
 if(v.scope==='unplaced-low-rise-campus'?linked!==null:
   !exact(linked,['scope','ownerArchiveDigest','ownerBuildingDigest','grossM2','buildingGroundM2','envelopeM2','grossDeltaM2','buildingGroundDeltaM2','envelopeDeltaM2'])||
   linked.scope!=='unplaced-low-rise-campus'||!sha(linked.ownerArchiveDigest)||!sha(linked.ownerBuildingDigest)||
   ['grossM2','buildingGroundM2','envelopeM2'].some(k=>!Number.isFinite(linked[k])||linked[k]<0)||
   ['grossDeltaM2','buildingGroundDeltaM2','envelopeDeltaM2'].some(k=>!Number.isFinite(linked[k])))fail('Invalid linked low-rise owner alternative reference');
 const buildings=v.buildings.map(b=>{
   if(!exact(b,['candidateBuildingId','localGroundRectM','roofReference','coverage','expectedFloorIds','floorRefs'])||!id(b.candidateBuildingId)||!['complete-candidate-reference','partial-candidate-reference'].includes(b.coverage))fail('Invalid public campus candidate building');
   const ground=measurePublicFloorOutline({type:'Rectangle',frame:'local-metres',coordinates:b.localGroundRectM}).grossM2;
   let roofReference=null;
   if(b.roofReference!==null){
     const r=b.roofReference;
     if(!exact(r,['localRoofRectM','areaM2','notAdditionalFloor','actualRoofStructure','actualRoofAccess','actualRoofEquipment'])||r.notAdditionalFloor!==true||r.actualRoofStructure!==null||r.actualRoofAccess!==null||r.actualRoofEquipment!==null||
        !near(measurePublicFloorOutline({type:'Rectangle',frame:'local-metres',coordinates:r.localRoofRectM}).grossM2,r.areaM2))fail('Candidate roof reference is not a storey');
     const [x,y,w,h]=b.localGroundRectM,[a,c,p,q]=r.localRoofRectM;if(a<x||c<y||a+p>x+w||c+q>y+h)fail('Candidate roof reference outside candidate block plate');
     roofReference=structuredClone(r);
   }
   const ref=validFlatVariant({variantId:b.candidateBuildingId,scope:'unplaced-alternative',coverage:b.coverage,expectedFloorIds:b.expectedFloorIds,floorRefs:b.floorRefs});
   return {candidateBuildingId:b.candidateBuildingId,localGroundRectM:b.localGroundRectM,groundReferenceM2:ground,roofReference,coverage:b.coverage,expectedFloorCount:ref.expectedFloorCount,
     floorRefs:ref.floorRefs,referenceTotals:ref.referenceTotals,actualPlacement:null,actualVerticalTransport:null,activationEligible:false};
 });
 if(new Set(buildings.map(b=>b.candidateBuildingId)).size!==buildings.length||
    v.expectedBuildingIds!==null&&buildings.some(b=>!v.expectedBuildingIds.includes(b.candidateBuildingId))||
    v.coverage==='complete-candidate-reference'&&(!v.expectedBuildingIds||!same([...v.expectedBuildingIds].sort(),buildings.map(b=>b.candidateBuildingId).sort())||buildings.some(b=>b.coverage!=='complete-candidate-reference')))fail('Incomplete public candidate campus building inventory');
 const floors=buildings.flatMap(b=>b.floorRefs.map(f=>({...f,candidateBuildingId:b.candidateBuildingId})));
 if(new Set(floors.map(f=>f.floorId)).size!==floors.length)fail('Campus floor ID reused across candidate buildings');
 const c=v.campusReference;
 if(!exact(c,['localEnvelopeRectM','envelopeM2','buildingGroundM2','internalAccessM2','unallocatedLocalReserveM2','candidateGrossM2','candidateFunctionalM2','candidateEquipmentM2','candidateCommonM2'])||
    Object.entries(c).some(([k,x])=>k!=='localEnvelopeRectM'&&!area(x))||
    !near(measurePublicFloorOutline({type:'Rectangle',frame:'local-metres',coordinates:c.localEnvelopeRectM}).grossM2,c.envelopeM2))fail('Invalid public campus local reference geometry');
 const [x,y,w,h]=c.localEnvelopeRectM;
 for(let i=0;i<buildings.length;i++){
   const [a,b,p,q]=buildings[i].localGroundRectM;
   if(a<x||b<y||a+p>x+w||b+q>y+h)fail('Candidate local block outside campus reference envelope');
   for(let j=i+1;j<buildings.length;j++){const [g,l,s,n]=buildings[j].localGroundRectM;if(a<g+s&&a+p>g&&b<l+n&&b+q>l)fail('Overlapping candidate campus ground area')}
 }
 const totals=floorRefsTotal(floors,v.coverage);
 if(!near(buildings.reduce((s,b)=>s+b.groundReferenceM2,0),c.buildingGroundM2)||
    c.internalAccessM2!==null&&c.unallocatedLocalReserveM2!==null&&!near(c.buildingGroundM2+c.internalAccessM2+c.unallocatedLocalReserveM2,c.envelopeM2)||
    v.coverage==='complete-candidate-reference'&&[['grossM2','candidateGrossM2'],['functionalRoomM2','candidateFunctionalM2'],['equipmentM2','candidateEquipmentM2'],['commonM2','candidateCommonM2']].some(([m,k])=>!near(totals[m].completeCandidateReferenceTotalM2,c[k])))fail('Candidate campus area references do not reconcile');
 return {variantId:v.variantId,scope:v.scope,coverage:v.coverage,expectedBuildingCount:v.expectedBuildingIds?.length??null,
   expectedFloorCount:buildings.every(b=>b.expectedFloorCount!==null)?buildings.reduce((s,b)=>s+b.expectedFloorCount,0):null,buildings,floorRefs:floors,referenceTotals:totals,
   campusReference:{...c,localGroundAndAccessNotFloorArea:true,roofReferenceNotExtraStorey:true,actualAvailableLand:null},mutuallyExclusive:true,linkedAlternative:linked,actualGrossM2:null,actualUsableM2:null};
}
function validVariant(v){return campusScopes.includes(v?.scope)?validCampusVariant(v):validFlatVariant(v)}
export function createPublicBuildingAreaReview({manifest,readRegistry,authorize,readOwnerIndex=()=>[],verifyOwnerIndex=()=>false,
 readOwnerBuilding,verifyOwnerBuilding,readOwnerFloor,verifyOwnerFloor}={}){
 if(!manifest||manifest.shards?.length!==296||[readRegistry,authorize,readOwnerIndex,verifyOwnerIndex,readOwnerBuilding,verifyOwnerBuilding,readOwnerFloor,verifyOwnerFloor].some(f=>typeof f!=='function'))fail('Explicit original public area and owner readers required');
 const districtIds=new Set(manifest.shards.map(s=>s.districtId));
 const permitted=async(scope,action,extra={})=>{if(await authorize({version:scope.version,pin:scope.pin,districtId:scope.districtId??null,action,...extra})!==true)fail('Public area review permission denied')};
 async function registry(scope){
   if(!scope?.pin||scope.pin.world!==manifest.world||scope.pin.revision!==manifest.sourceRevision||scope.pin.manifestDigest!==manifest.manifestDigest||!sha(scope.pin.registryDigest))fail('Exact public area registry pin required');
   const r=await readRegistry(scope);if(!r||!same(r.pin(),scope.pin)||r.summary(scope.pin)?.districtCount!==296)fail('Stale public area registry');
   return r;
 }
 function sourceGeometry(g){
   if(!g)return null;
   return measurePublicFloorOutline(g).grossM2;
 }
 async function building(scope,{buildingId}={}){
   if(!id(buildingId)||!districtIds.has(scope?.districtId))fail('Exact public source building and district required');
   await permitted(scope,'building',{buildingId,phase:'before-read'});const reg=await registry(scope);
   const original=reg.readObject({...scope.pin,kind:'building',id:buildingId}),entrance=reg.readObject({...scope.pin,kind:'public-entrance',id:buildingId});
   if(!original||original.status!=='source-record'||!original.districtIds.includes(scope.districtId)||!original.geometry||hash(original.geometry)!==original.geometryRevision||
      original.claims?.some(c=>c.evidenceStatus==='candidate-owner-component-geometry'))fail('Exact original public building geometry unavailable');
   if(!entrance||entrance.status!=='source-record'||entrance.geometry?.type!=='Point'||!entrance.districtIds.includes(scope.districtId))fail('Exact original public building entrance unavailable');
   const ownerQuery={...scope,buildingId,sourceRecordDigest:original.recordDigest,sourceEntranceRecordDigest:entrance.recordDigest};
   const raw=await readOwnerBuilding(ownerQuery);if(!Array.isArray(raw)||raw.length>8||new Set(raw.map(r=>r.owner+'|'+r.sourcePin?.archiveDigest+'|'+r.sourcePin?.ownerBuildingDigest)).size!==raw.length)fail('Invalid owner area evidence set');
   const owners=[];
   for(const r of raw){
     const {evidenceDigest,...body}=r;
     if(!exact(r,['schema','owner','buildingId','districtId','sourcePin','sourceRecordDigest','sourceEntranceRecordDigest','sourceFootprint','originalDoor','variants',
       'actualGrossM2','actualUsableM2','actualLandRights','actualAvailable','activationEligible','evidenceDigest',...(Object.hasOwn(r,'referenceAvailability')?['referenceAvailability']:[])])||r.schema!=='owner-public-building-area-reference-v1'||!['C','D'].includes(r.owner)||
       r.buildingId!==buildingId||r.districtId!==scope.districtId||!sourcePinValid(r.sourcePin,scope.pin.revision)||r.sourceRecordDigest!==original.recordDigest||r.sourceEntranceRecordDigest!==entrance.recordDigest||
       !same(r.sourceFootprint,original.geometry)||!same(r.originalDoor,entrance.geometry.coordinates)||r.actualGrossM2!==null||r.actualUsableM2!==null||r.actualLandRights!==null||r.actualAvailable!==null||
       r.activationEligible!==false||hash(body)!==evidenceDigest||!Array.isArray(r.variants)||r.variants.length>16||new Set(r.variants.map(v=>v.variantId)).size!==r.variants.length||
       await verifyOwnerBuilding(r,ownerQuery)!==true)fail('Exact original owner area reference rejected');
     const av=r.referenceAvailability;
     if(Object.hasOwn(r,'referenceAvailability')&&(r.owner!=='D'||r.variants.length!==0||!exact(av,['status','alternativeScope','reason','lowRiseOwnerArchiveDigest','lowRiseOwnerBuildingDigest','actualAvailable'])||
       av.status!=='not-applicable-owner-candidate-reference'||av.alternativeScope!=='unplaced-stacked-campus'||av.reason!=='no-original-functional-group-spans-multiple-levels'||
       !sha(av.lowRiseOwnerArchiveDigest)||!sha(av.lowRiseOwnerBuildingDigest)||av.actualAvailable!==null))fail('Invalid owner stacked applicability evidence');
     owners.push({owner:r.owner,sourcePin:r.sourcePin,evidenceDigest,variants:r.variants.map(validVariant),...(av?{referenceAvailability:{...av}}:{})});
   }
   const variantKeys=owners.flatMap(o=>o.variants.map(v=>o.owner+'|'+v.variantId));if(new Set(variantKeys).size!==variantKeys.length)fail('Duplicate owner building area variant');
   for(const o of owners.filter(x=>x.referenceAvailability)){
     const av=o.referenceAvailability;
     if(owners.some(x=>x.owner===o.owner&&x.variants.some(v=>v.scope==='unplaced-stacked-campus')))fail('Conflicting stacked applicability and candidate references');
     const low=owners.find(x=>x.owner===o.owner&&x.variants.some(v=>v.scope==='unplaced-low-rise-campus'));
     if(low&&(low.sourcePin.archiveDigest!==av.lowRiseOwnerArchiveDigest||low.sourcePin.ownerBuildingDigest!==av.lowRiseOwnerBuildingDigest))fail('Original stacked applicability low-rise link changed');
     av.lowRiseLinkStatus=low?'exact-original-owner-alternative-link-verified':'original-low-rise-reference-unavailable';
   }
   for(const o of owners)for(const v of o.variants.filter(v=>v.scope==='unplaced-stacked-campus')){
     const link=v.linkedAlternative,lowOwner=owners.find(r=>r.owner===o.owner&&r.variants.some(a=>a.scope==='unplaced-low-rise-campus'));
     if(!lowOwner){v.linkedAlternativeStatus='original-low-rise-reference-unavailable';v.pairedReferenceDelta=null;continue}
     const low=lowOwner.variants.find(a=>a.scope==='unplaced-low-rise-campus');
     if(lowOwner.sourcePin.archiveDigest!==link.ownerArchiveDigest||lowOwner.sourcePin.ownerBuildingDigest!==link.ownerBuildingDigest||
       !near(low.campusReference.candidateGrossM2,link.grossM2)||!near(low.campusReference.buildingGroundM2,link.buildingGroundM2)||!near(low.campusReference.envelopeM2,link.envelopeM2)||
       !near(v.campusReference.candidateGrossM2-low.campusReference.candidateGrossM2,link.grossDeltaM2)||!near(v.campusReference.buildingGroundM2-low.campusReference.buildingGroundM2,link.buildingGroundDeltaM2)||
       !near(v.campusReference.envelopeM2-low.campusReference.envelopeM2,link.envelopeDeltaM2))fail('Exact linked low-rise owner area references do not match stacked variant');
     v.linkedAlternativeStatus='exact-original-owner-alternative-link-verified';
     v.pairedReferenceDelta={grossM2:link.grossDeltaM2,buildingGroundM2:link.buildingGroundDeltaM2,envelopeM2:link.envelopeDeltaM2,actualLandAvailability:null,mutuallyExclusive:true};
   }

   await permitted(scope,'building',{buildingId,phase:'after-read'});await registry(scope);
   const body={scope:'public-original-building-area-review-only',buildingId,districtId:scope.districtId,publicPin:scope.pin,sourceRecordDigest:original.recordDigest,sourceEntranceRecordDigest:entrance.recordDigest,
     originalFootprintM2:sourceGeometry(original.geometry),originalFootprintScope:'source-map-geometry-only-not-cadastral-or-floor-area',ownerStatus:owners.length?'owner-reference-evidence-only':'owner-floor-reference-unavailable',owners,
     actualGrossM2:null,actualUsableM2:null,actualLandRights:null,actualAvailable:null,activationEligible:false};
   return {...body,summaryDigest:hash(body)};
 }
 return Object.freeze({
   async index(scope){
     await permitted(scope,'index',{phase:'before-read'});const reg=await registry(scope),raw=await readOwnerIndex(scope);
     if(!Array.isArray(raw)||raw.length>6||new Set(raw.map(r=>r.owner+'|'+r.archiveDigest)).size!==raw.length)fail('Invalid owner area index evidence');
     const layers=[];
     for(const r of raw){
       const {indexDigest,...body}=r;
       if(!exact(r,['owner','ownerCommit','sourceRevision','archiveDigest','scope','districts','indexDigest',...(Object.hasOwn(r,'artifactKind')?['artifactKind']:[])])||
          Object.hasOwn(r,'artifactKind')&&!['original-roof-reference','specialized-programme-reference','low-rise-campus-reference','stacked-campus-reference'].includes(r.artifactKind)||!['C','D'].includes(r.owner)||!/^[a-f0-9]{40}$/.test(r.ownerCommit)||
          r.sourceRevision!==scope.pin.revision||!sha(r.archiveDigest)||!ownerScopes.includes(r.scope)||hash(body)!==indexDigest||!Array.isArray(r.districts)||r.districts.length>296||
          new Set(r.districts.map(d=>d.districtId)).size!==r.districts.length||r.scope==='national-district-candidate-archive'&&r.districts.length!==296||
          r.districts.some(d=>!exact(d,['districtId','ownerDistrictDigest','archiveReferenceCount',...(Object.hasOwn(d,'notApplicableReferenceCount')?['notApplicableReferenceCount']:[])])||!districtIds.has(d.districtId)||!sha(d.ownerDistrictDigest)||!Number.isSafeInteger(d.archiveReferenceCount)||d.archiveReferenceCount<0||
            Object.hasOwn(d,'notApplicableReferenceCount')&&(r.artifactKind!=='stacked-campus-reference'||!Number.isSafeInteger(d.notApplicableReferenceCount)||d.notApplicableReferenceCount<0))||
          await verifyOwnerIndex(r,scope)!==true)fail('Original owner area index unavailable');
       layers.push({meta:{owner:r.owner,sourceRevision:r.sourceRevision,ownerCommit:r.ownerCommit,archiveDigest:r.archiveDigest,scope:r.scope,...(r.artifactKind?{artifactKind:r.artifactKind}:{})},districts:new Map(r.districts.map(d=>[d.districtId,d]))});
     }
     const rows=[];
     for(const s of manifest.shards){
       const q={...scope.pin,districtId:s.districtId,kind:'building'},p=reg.readDistrictPin(q),kind=reg.readDistrictKindPin?.(q)??reg.readDistrict({...q,limit:1,offset:0});
       if(!p||!kind||kind.districtDigest!==p.districtDigest||kind.registryDigest!==scope.pin.registryDigest||!Number.isSafeInteger(kind.total))fail('Incomplete original public building district index');
       const ownerArtifacts=['C','D'].flatMap(owner=>{const matches=layers.filter(l=>l.meta.owner===owner&&l.districts.has(s.districtId)).map(l=>({...l.meta,...l.districts.get(s.districtId),referenceCountScope:'owner-artifact-candidate-reference-not-current-formal-count'}));return matches.length?matches:[{owner,archiveReferenceCount:null,scope:'owner-artifact-coverage-unknown'}]});
       rows.push({districtId:s.districtId,cityId:s.cityId,stateId:s.stateId,districtDigest:p.districtDigest,publicBuildingRefs:kind.total,ownerArtifacts,actualFloorCoverage:null});
     }
     await permitted(scope,'index',{phase:'after-read'});await registry(scope);
     return {scope:'national-public-building-area-reference-index',publicPin:scope.pin,districtCount:296,stateCount:12,cityCount:63,uniquePublicSourceBuildings:reg.summary(scope.pin).counts.building,
       publicBuildingDistrictRefs:rows.reduce((s,d)=>s+d.publicBuildingRefs,0),districts:rows,actualGrossM2:null,actualUsableM2:null,activationEligible:false};
   },
   readBuilding:building,
   async readFloor(scope,{buildingId,owner,variantId,floorId,expectedSummaryDigest,expectedFloorDigest}={}){
     if(!['C','D'].includes(owner)||!id(variantId)||!id(floorId)||!sha(expectedSummaryDigest)||!sha(expectedFloorDigest))fail('Exact public owner floor reference required');
     const summary=await building(scope,{buildingId});if(summary.summaryDigest!==expectedSummaryDigest)fail('Building area reference changed');
     const o=summary.owners.find(x=>x.owner===owner&&x.variants.some(v=>v.variantId===variantId)),v=o?.variants.find(x=>x.variantId===variantId),ref=v?.floorRefs.find(x=>x.floorId===floorId);
     if(!ref||ref.floorDigest!==expectedFloorDigest)fail('Unknown/stale exact public floor reference');
     const query={...scope,buildingId,owner,variantId,floorId,...(ref.candidateBuildingId?{candidateBuildingId:ref.candidateBuildingId}:{}),expectedFloorDigest,sourcePin:o.sourcePin,sourceRecordDigest:summary.sourceRecordDigest,sourceEntranceRecordDigest:summary.sourceEntranceRecordDigest};
     await permitted(scope,'floor',{buildingId,owner,floorId,phase:'before-read'});
     const r=await readOwnerFloor(query);if(!r)fail('Original owner floor area unavailable');
     const {floorDigest,...body}=r;
     if(!exact(r,['schema','owner','buildingId','variantId','floorId','ordinal','sourcePin','geometry','metrics','actualGrossM2','actualUsableM2','actualLandRights','actualAvailable','activationEligible','floorDigest',...(ref.candidateBuildingId?['candidateBuildingId']:[])])||
       r.schema!=='owner-public-floor-area-reference-v1'||r.owner!==owner||r.buildingId!==buildingId||r.variantId!==variantId||r.floorId!==floorId||r.ordinal!==ref.ordinal||r.candidateBuildingId!==ref.candidateBuildingId||!same(r.sourcePin,o.sourcePin)||
       r.actualGrossM2!==null||r.actualUsableM2!==null||r.actualLandRights!==null||r.actualAvailable!==null||r.activationEligible!==false||floorDigest!==expectedFloorDigest||hash(body)!==floorDigest||
       !same(metrics(r.metrics),ref.metrics)||await verifyOwnerFloor(r,query)!==true)fail('Unverified original owner floor area');
     const measured=r.geometry===null?null:measurePublicFloorOutline(r.geometry);
     if(!measured?r.metrics.grossM2!==null||r.metrics.voidM2!==null||r.metrics.exteriorM2!==null:
       !near(measured.grossM2,r.metrics.grossM2??-1)||!near(measured.exteriorM2,r.metrics.exteriorM2??-1)||!near(measured.voidM2,r.metrics.voidM2??-1))fail('Owner floor polygon area/reference mismatch');
     await permitted(scope,'floor',{buildingId,owner,floorId,phase:'after-read'});await registry(scope);
     return {scope:'public-owner-floor-area-review-only',publicPin:scope.pin,summaryDigest:summary.summaryDigest,owner,buildingId,variantId,floorId,...(r.candidateBuildingId?{candidateBuildingId:r.candidateBuildingId}:{}),ordinal:r.ordinal,sourcePin:r.sourcePin,
       coverage:v.coverage,variantScope:v.scope,floorDigest,publicGrossOutline:r.geometry,metrics:ref.metrics,measuredGeometry:measured,actualGrossM2:null,actualUsableM2:null,actualLandRights:null,actualAvailable:null,activationEligible:false};
   }
 });
}
