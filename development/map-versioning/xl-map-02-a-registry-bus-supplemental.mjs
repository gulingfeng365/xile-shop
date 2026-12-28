// Original B compiled-route-associated marker catalogue coverage only. No
// route service, boarding, fare, vehicle, rights or operating claims created.
import {createHash} from 'node:crypto';
import {createCandidateBoundaryLocator} from './xl-map-02-a-boundary.mjs';
import {createPublicMapRegistry} from './xl-map-02-a-public-registry.mjs';
const hash=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex'),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const fail=m=>{throw Error(m)};
const keys=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join('|')===[...ks].sort().join('|');
export function adaptOriginalLocalBusMarkerSource({manifest,map,currentRegistry,sourcePin,catalogueText,summaryText,verifyOwnerSource}={}){
 if(typeof map?.at!=='function'||!currentRegistry||typeof verifyOwnerSource!=='function'||typeof catalogueText!=='string'||typeof summaryText!=='string'||
    Buffer.byteLength(catalogueText)>1024*1024||Buffer.byteLength(summaryText)>2*1024*1024||
    !/^[a-f0-9]{40}$/.test(sourcePin?.ownerCommit)||sourcePin?.sourceRevision!==manifest?.sourceRevision||sourcePin?.manifestDigest!==manifest?.manifestDigest||
    !sha(sourcePin?.historicalRegistryDigest)||hash(catalogueText)!==sourcePin?.catalogueFileDigest||hash(summaryText)!==sourcePin?.summaryDigest)fail('Exact B original marker source pins required');
 const catalogue=JSON.parse(catalogueText),summary=JSON.parse(summaryText),all=catalogue.sourceCatalogue,missing=catalogue.missingMarkerCatalogue,pin=currentRegistry.pin();
 if(pin.revision!==sourcePin.sourceRevision||pin.manifestDigest!==sourcePin.manifestDigest||!sha(pin.registryDigest)||
    !keys(catalogue,['sourceCatalogue','missingMarkerCatalogue'])||!all||!missing||hash(all)!==sourcePin.sourceCatalogueDigest||hash(missing)!==sourcePin.missingCatalogueDigest||
    !same(summary.sourceCatalogue,all)||!same(summary.missingMarkerCatalogue,missing)||summary.scope!=='full-original-local-bus-source-review-v1'||
    summary.revision?.sourceRevision!==sourcePin.sourceRevision||summary.revision?.manifestDigest!==sourcePin.manifestDigest||summary.revision?.registryDigest!==sourcePin.historicalRegistryDigest||
    !Array.isArray(summary.reviews)||!Array.isArray(summary.originalARegistryGap)||!Array.isArray(all.records)||!Array.isArray(missing.records)||
    summary.reviews.length!==summary.routes||all.records.length!==summary.sourceMarkers||summary.originalARegistryGap.length!==missing.records.length||
    !Number.isSafeInteger(summary.cities)||summary.cities<1||!Number.isSafeInteger(summary.sourceMarkers)||summary.sourceMarkers<1||
    all.owner!=='B-local-bus-source'||missing.owner!==all.owner||all.scope!=='existing-original-authored-local-bus-marker-all-routes'||missing.scope!=='existing-original-authored-local-bus-marker-A-archive-gap-only'||
    all.sourceCommit!==sourcePin.sourceRevision||missing.sourceCommit!==sourcePin.sourceRevision||all.sourceRevision!==sourcePin.sourceRevision||missing.sourceRevision!==sourcePin.sourceRevision)fail('B original marker source catalogue mismatch');
 if(verifyOwnerSource({sourcePin:{...sourcePin},catalogueFileDigest:hash(catalogueText),summaryDigest:hash(summaryText)})!==true)fail('B original marker owner evidence unavailable');
 const refs=new Map(),routes=new Set(),cities=new Set(),gapRoutes=new Map(),historicalIds=new Set();let historicalPinnedRoutes=0;
 for(const r of summary.reviews){
   const {routeReviewDigest,...body}=r;
   if(!sha(routeReviewDigest)||hash(body)!==routeReviewDigest||routes.has(r.routeKey)||!same(r.revision,summary.revision)||r.sourceOnly!==true||r.formalArrival!==false||
      r.formalWriteAuthorized!==false||r.recommendationEligible!==false||r.actualOperatingTransit!==null||r.actualBoardingPermission!==null||r.actualSeatAvailability!==null||r.actualFare!==null||
      r.actualTravelTime!==null||r.actualVehicleState!==null||r.actualOperatingCapacity!==null||!Array.isArray(r.endpoints)||r.endpoints.length!==2)fail('B original source route evidence mismatch');
   routes.add(r.routeKey);cities.add(r.cityId);if(r.bothAOriginalMarkersPinned)historicalPinnedRoutes++;
   for(const e of r.endpoints){
     if(!/^stop\d+$/.test(e.id)||!Array.isArray(e.point)||e.point.length!==2||!e.point.every(Number.isFinite)||e.tileKey!==Number(e.id.slice(4))||
        typeof e.districtId!=='string'||!['original-source-marker-A-missing','original-source-marker-A-pinned'].includes(e.status))fail('B original route endpoint invalid');
     const ref={id:e.id,point:e.point,tileKey:e.tileKey,districtId:e.districtId,status:e.status,originalRegistryDigest:e.originalRegistryDigest};
     if(refs.has(e.id)&&!same(refs.get(e.id),ref))fail('B original endpoint evidence inconsistent');
     refs.set(e.id,ref);
     if(e.status==='original-source-marker-A-missing'){const list=gapRoutes.get(e.id)??new Set();list.add(r.routeKey);gapRoutes.set(e.id,list)}
     else historicalIds.add(e.id);
   }
 }
 if(cities.size!==summary.cities||routes.size!==summary.routes||refs.size!==summary.sourceMarkers||gapRoutes.size!==missing.records.length||historicalIds.size+gapRoutes.size!==refs.size||
   historicalPinnedRoutes!==summary.bothPinned)fail('Incomplete B original source route marker coverage');
 const gaps=new Map(summary.originalARegistryGap.map(g=>[g.id,g]));
 if(gaps.size!==gapRoutes.size)fail('Repeat B original marker source gap');
 for(const [id,routeSet] of gapRoutes){const g=gaps.get(id),r=refs.get(id);
   if(!g||!same(g.point,r.point)||g.tileKey!==r.tileKey||g.districtId!==r.districtId||
      !same([...g.routeKeys].sort(),[...routeSet].sort()))fail('B original gap route association mismatch')
 }
 const locator=createCandidateBoundaryLocator(manifest),seen=new Set(),missingRows=[],existing=[];
 for(const r of all.records){
   const e=refs.get(r.id);
   if(!keys(r,['id','kind','category','districtIds','geometry','districtCoverage','evidenceStatus'])||!e||seen.has(r.id)||r.kind!=='bus-stop'||r.category!=='bus'||
      !same(r.districtIds,[e.districtId])||!same(r.geometry,{type:'Point',frame:'world-units',coordinates:e.point})||r.districtCoverage!=='mapped-district'||r.evidenceStatus!=='source-map-marker')fail('B public marker source record mismatch');
   seen.add(r.id);
   const tile=map.at(...e.point),marker=tile?.stops?.[r.id],d=locator.locatePoint(e.point);
   if(tile?.key!==e.tileKey||!marker||!same(marker.slice(0,2),e.point)||d.status!=='unique-candidate-district'||d.districtId!==e.districtId)fail('Original public bus marker map source mismatch');
   const current=currentRegistry.readObject({...pin,kind:'bus-stop',id:r.id});
   if(current){
     if(e.status!=='original-source-marker-A-pinned'||current.recordDigest!==e.originalRegistryDigest||current.status!=='source-record'||current.category!==r.category||
        !same(current.geometry,r.geometry)||!same(current.districtIds,r.districtIds))fail('Existing original bus marker evidence changed; refresh B owner proof');
     existing.push({id:r.id,recordDigest:current.recordDigest});
   }else{
     if(e.status!=='original-source-marker-A-missing'||e.originalRegistryDigest!==null||currentRegistry.inspectId({...pin,id:r.id}))fail('Original bus marker directory identity conflict');
     missingRows.push(r);
   }
 }
 if(missingRows.length!==missing.records.length||!same(missingRows,missing.records)||existing.length!==historicalIds.size||!same(currentRegistry.pin(),pin))fail('B original source gap no longer matches current public source catalogue');
 // Normalize only the original absent marker set via existing A source
 // registry. The other 147 source rows must remain literally unchanged.
 const registry=createPublicMapRegistry({manifest,catalogues:[missing],verifyCatalogue:c=>c===missing});
 const records=missingRows.map(r=>registry.readObject({...registry.pin(),kind:r.kind,id:r.id}));
 const receipt={scope:'verified-B-original-local-bus-marker-source-coverage-only',sourcePin:{...sourcePin},sourceRouteCount:routes.size,sourceCityCount:cities.size,sourceMarkerCount:seen.size,
   currentBasePublicPin:pin,originalHistoricalRouteReviewPin:summary.revision,originalHistoricalBothEndpointPinnedRoutes:historicalPinnedRoutes,
   existingOriginalMarkers:existing,addedOriginalMarkers:records.map(r=>({id:r.id,recordDigest:r.recordDigest,districtId:r.districtIds[0]})),freshOwnerRouteProofRequired:true,
   actualOperatingTransit:null,actualBoardingPermission:null,actualSeatAvailability:null,actualFare:null,formalWriteAuthorized:false,activationEligible:false};
 return {records,receipt:{...receipt,receiptDigest:hash(receipt)}};
}
