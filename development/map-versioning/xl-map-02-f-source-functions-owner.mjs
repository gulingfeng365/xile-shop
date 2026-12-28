// F39 exact original-A object identity/geometry matches to existing public C,
// D and E owner reads. No floor template, allocation, capacity or ledger.
import {createHash} from 'node:crypto';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),commit=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x),num=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const unavailable=reason=>({status:'unavailable',reason,actualCapacity:null,formalRights:null,activationEligible:false});
const add=(rows,keys)=>Object.fromEntries(keys.map(k=>[k,Math.round(rows.reduce((n,r)=>n+r[k],0)*1000)/1000]));
const floorKeys=['grossM2','roomM2','equipmentM2','commonM2'];
function sizes(floors){
 if(!Array.isArray(floors)||!floors.length||floors.some(f=>!Number.isSafeInteger(f.level)||!num(f.widthM)||!num(f.depthM)||floorKeys.some(k=>!num(f[k]))||Math.abs(f.widthM*f.depthM-f.grossM2)>1e-5||Math.abs(f.roomM2+f.equipmentM2+f.commonM2-f.grossM2)>1e-5))return null;
 const sum=add(floors,floorKeys);return {floors:floors.length,...sum,netRoomM2:sum.roomM2,actualFloorM2:null,actualCapacity:null};
}
export function createFSourceFunctionOwnerReader({registry,getCurrentRegistry=()=>registry,readC=null,dOwners=[],readE=null}={}){
 if(!registry||!Array.isArray(dOwners)||dOwners.some(o=>!commit(o.sourceCommit)||!sha(o.archiveManifestDigest)||typeof o.readDistrictIndex!=='function'||typeof o.readBuildingPlan!=='function'))throw Error('explicit public owner readers required');
 const pin=registry.pin();let cache=null;
 function current(districtId){const r=getCurrentRegistry();if(!same(r?.pin(),pin)){cache=null;throw Error('current public owner source registry changed');}const d=r.readDistrictPin({...pin,districtId});if(!d)throw Error('original A district pin unavailable');return {r,d};}
 const record=(r,district,kind,id)=>{const v=r.readObject({...pin,kind,id});return v?.status==='source-record'&&same(v.districtIds,[district])&&sha(v.recordDigest)&&v.geometry?.frame==='world-units'?v:null;};
 const match=(r,district,id,rect,door,expectedUse=null)=>{const a=record(r,district,'building',id),e=record(r,district,'public-entrance',id);return a&&e&&a.category===e.category&&(!expectedUse||a.category===expectedUse)&&same(a.geometry.coordinates,rect)&&same(e.geometry.coordinates,door)?{id,sourceUse:a.category,buildingRecordDigest:a.recordDigest,entranceRecordDigest:e.recordDigest}:null;};
 return async function read(authority,{page}={}){
  const district=page?.districtId,{r,d}=current(district),aPin=page.aPin;
  if(!same(page.registryPin,pin)||!same(page.districtPin,d)||aPin.sourceRevision!==pin.revision||aPin.manifestDigest!==pin.manifestDigest||page.activationEligible!==false)throw Error('A original district owner join mismatch');
  let cView=null;
  if(typeof readC==='function')try{const v=await readC(authority,{districtId:district,aPin}),{projectionDigest,...body}=v??{};if(v?.scope==='public-residential-candidate-envelope-summary-v1'&&v.district===district&&v.sourcePins?.mapRevision===aPin.sourceRevision&&commit(v.sourcePins.C)&&sha(v.archiveDigest)&&sha(v.districtDigest)&&hash(body)===projectionDigest&&v.actualAvailable===null&&v.mayActivate===false&&Array.isArray(v.rows)&&new Set(v.rows.map(x=>x.id)).size===v.rows.length&&v.rows.every(x=>x.district===district&&x.actualAvailable===null&&x.mayActivate===false))cView=v;}catch{}
  const dInputs=[];for(const owner of dOwners){const q={world:'YD',revision:aPin.sourceRevision,manifestDigest:aPin.manifestDigest,mapShardDigest:page.shardDigest,districtId:district,archiveManifestDigest:owner.archiveManifestDigest};let idx=null;try{idx=await owner.readDistrictIndex(authority,q);}catch{}
   if(idx?.scope==='isolated-plan-index-v1'&&idx.districtId===district&&idx.revision===aPin.sourceRevision&&sha(idx.archiveDigest)&&idx.formalWriteAuthorized===false&&Array.isArray(idx.buildings)&&new Set(idx.buildings.map(b=>b.buildingId)).size===idx.buildings.length)dInputs.push({owner,q,idx});}
  const ownerKey=hash({district,districtDigest:d.districtDigest,C:cView?.projectionDigest??null,D:dInputs.map(x=>[x.owner.sourceCommit,x.q.archiveManifestDigest,x.idx.archiveDigest,hash(x.idx)])});
  let result=cache?.key===ownerKey?cache.result:null;
  const currentDPlans=async checks=>{for(const ck of checks){let v=null;try{v=await ck.owner.readBuildingPlan(authority,ck.query);}catch{}if((v?hash(v):null)!==ck.resultDigest)return false;}return true;};
  if(result&&!await currentDPlans(result.Dchecks)){cache=null;result=null;}
  if(!result){
   const Crows=[];
   if(cView)for(const x of cView.rows){const source=match(r,district,x.id,x.sourceRect,x.sourceEntrance,'residential');if(!source)continue;
    if(!Number.isSafeInteger(x.sourceFloorCount)||!Number.isSafeInteger(x.candidateFloorCount)||x.candidateFloorCount<0||x.observedConflictFloors!==null&&(!Number.isSafeInteger(x.observedConflictFloors)||x.observedConflictFloors>x.candidateFloorCount)||x.candidateRect!==null&&x.candidateGeometryStatus!=='review-only-candidate-envelope')continue;
    Crows.push({...source,sourceModelFloors:x.sourceFloorCount,candidateFloors:x.candidateFloorCount,candidateConflictFloors:x.observedConflictFloors,candidateEnvelopeReviewed:!!x.candidateRect,actualAvailable:null,formalRights:null});}
   const C=cView?{status:'current-public-C-source-projection-only',sourcePins:cView.sourcePins,archiveDigest:cView.archiveDigest,districtDigest:cView.districtDigest,projectionDigest:cView.projectionDigest,ownerPublicRows:cView.rows.length,exactOriginalSourceMatches:Crows.length,unmatchedOwnerRows:cView.rows.length-Crows.length,originalModelFloors:Crows.reduce((n,x)=>n+x.sourceModelFloors,0),candidateEnvelopeCount:Crows.filter(x=>x.candidateEnvelopeReviewed).length,candidateFloorCount:Crows.reduce((n,x)=>n+x.candidateFloors,0),candidateConflictFloors:Crows.reduce((n,x)=>n+(x.candidateConflictFloors??0),0),actualAvailable:null,formalRights:null,activationEligible:false}:unavailable('current-public-C-owner-projection-unavailable');
   const Drows=[],D=[],Dchecks=[];for(const {owner,q,idx} of dInputs){
    const matchesById=new Map(),placements=[];
    for(const building of idx.buildings){
     for(const placement of ['existing-envelope','unplaced-alternative']){
      const levels=placement==='existing-envelope'?building.existingLevels:building.unplacedLevels;if(!levels?.length)continue;
      let v=null;const planQuery={...q,buildingId:building.buildingId,placement};try{v=await owner.readBuildingPlan(authority,planQuery);}catch{}Dchecks.push({owner,query:planQuery,resultDigest:v?hash(v):null});
      const p=v?.plan;
      if(v?.scope!=='isolated-plan-building-v1'||v.districtId!==district||v.revision!==q.revision||v.archiveDigest!==idx.archiveDigest||v.buildingId!==building.buildingId||v.formalWriteAuthorized!==false||v.actualWalkabilityVerified!==false||p?.id!==building.buildingId||p.originalDoorId!==building.buildingId||p.actualOperatingCapacity!==null||p.actualFunctionalFit!==null||p.constructionEligible!==false)continue;
      const source=match(r,district,p.id,p.sourceFootprintRectWorld,p.existingEnvelope?.originalMarkerWorld??p.originalMarkerWorld);if(!source)continue;
      const f=placement==='existing-envelope'&&p.existingEnvelopeGeometryFits?p.existingPlateFloorPlans:placement==='unplaced-alternative'?p.unplacedAlternative?.levelPlans:null,area=sizes(f);
      if(!area||!same(f.map(x=>x.level),levels))continue;matchesById.set(p.id,source);
      placements.push({...source,programme:p.programme,placement,area,sourceCommit:owner.sourceCommit,archiveManifestDigest:owner.archiveManifestDigest,archiveDigest:idx.archiveDigest,formalConstructionEligible:false});
     }
    }
    Drows.push(...placements);
    const summary={status:'current-D-owner-exact-original-source-candidate-areas-only',sourceCommit:owner.sourceCommit,archiveKind:idx.archiveKind,archiveManifestDigest:owner.archiveManifestDigest,archiveDigest:idx.archiveDigest,ownerIndexBuildings:idx.buildings.length,excludedBoundaryBuildings:idx.excludedBoundaryBuildings,legacyInteractionCount:idx.legacyInteractions?.length??0,exactOriginalPlanMatches:matchesById.size,unknownPlanMatches:idx.buildings.length-matchesById.size,placementsSeparate:true,
     groups:['existing-envelope','unplaced-alternative'].map(placement=>{const rows=placements.filter(p=>p.placement===placement);return {placement,sourceBuildingCount:new Set(rows.map(x=>x.id)).size,candidateFloorCount:rows.reduce((n,p)=>n+p.area.floors,0),...add(rows.map(x=>x.area),floorKeys),actualFloorM2:null,actualCapacity:null,formalConstructionEligible:false};}),actualCapacity:null,formalRights:null,activationEligible:false};
    D.push(summary);
   }
   const union=new Set(Drows.map(r=>r.id));result={C,D:D.length?D:[],unavailableDOwners:dOwners.length-D.length,distinctDExactOriginalBuildings:union.size,DAlternativesNotAdditive:true,CAndDExactOverlapCount:Crows.filter(r=>union.has(r.id)).length,Crows,Drows,Dchecks};cache={key:ownerKey,result};
  }
  let E=unavailable('current-public-E-district-source-unavailable');
  if(typeof readE==='function')try{const e=await readE(authority,{districtId:district,aPin});if(e?.status==='source-district-planning-context'&&e.districtId===district&&e.pin.revision===aPin.sourceRevision&&e.pin.mapManifestDigest===aPin.manifestDigest&&sha(e.sourceBindings?.baseAndSpecialized)&&sha(e.sourceBindings?.residential)&&sha(e.sourceDigest)&&e.activationEligible===false&&Object.values(e.sections.formal).every(v=>v===null))E=e;}catch{}
  // Recheck current original source owner pins, not stale cached source
  // output. E reader verifies its bound source before/after own response.
  const final=current(district);if(!same(final.d,d))throw Error('A original district owner join advanced');
  if(cView){const fresh=await readC(authority,{districtId:district,aPin});if(fresh?.projectionDigest!==cView.projectionDigest||hash((({projectionDigest,...x})=>x)(fresh))!==cView.projectionDigest)throw Error('current C source advanced');}
  for(const {owner,q,idx} of dInputs){const fresh=await owner.readDistrictIndex(authority,q);if(!same(fresh,idx))throw Error('current D source advanced');}if(!await currentDPlans(result.Dchecks)){cache=null;throw Error('current D candidate owner read advanced');}
  if(E.status!=='unavailable'){const e=await readE(authority,{districtId:district,aPin});if(!same(e,E))throw Error('current E source advanced');}
  current(district);
  const body={schema:'xl-map-02-f-current-public-function-owner-context-v1',scope:'original-A-exact-source-joins-C-D-E-public-owner-only-not-capacity-or-formal',districtId:district,aPin,registryPin:pin,districtPin:d,sourceFunctionDigest:page.functionSourceDigest,sourceBuildingTotal:page.totals.building,C:result.C,D:result.D,unavailableDOwners:result.unavailableDOwners,distinctDExactOriginalBuildings:result.distinctDExactOriginalBuildings,DAlternativesNotAdditive:true,CAndDExactOverlapCount:result.CAndDExactOverlapCount,E,
   currentPage:page.rows.map(x=>({id:x.id,sourceKind:x.kind,sourceRecordDigest:x.recordDigest,C:result.Crows.find(r=>r.id===x.id&&[r.buildingRecordDigest,r.entranceRecordDigest].includes(x.recordDigest))??null,D:result.Drows.filter(r=>r.id===x.id&&[r.buildingRecordDigest,r.entranceRecordDigest].includes(x.recordDigest)),actualUsePermission:null,actualCapacity:null})),actualCapacity:null,formalRights:null,activationEligible:false};
  return {...body,ownerContextDigest:hash(body)};
 };
}
