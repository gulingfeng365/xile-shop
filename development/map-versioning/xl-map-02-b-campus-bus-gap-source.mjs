// Original D campus door -> existing original B route-associated bus marker
// where the older A public archive lacks the marker. Preserve as raw source
// evidence only until that registry gap is independently reconciled.
import {createHash} from 'node:crypto';
import {proveOriginalDoorToMappedStation} from './xl-map-02-b-door-bus-composition.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function reviewCampusGapMarkerSources(world,{busService,reviews,registry,registryPin,dManifest,expectedDManifestDigest,readD}={}){
 const {digest,...body}=dManifest??{};
 if(typeof busService?.missingMarkerCatalogue!=='function'||!Array.isArray(reviews)||!registry?.summary(registryPin)||!eq(registryPin.registryDigest,busService.revision.registryDigest)||digest!==expectedDManifestDigest||hash(body)!==digest||dManifest.districts?.length!==296||dManifest.revision!==busService.revision.sourceRevision||dManifest.boundaryManifestDigest!==busService.revision.manifestDigest||typeof readD!=='function')throw Error('exact original B bus and D campus source pins required');
 const gapCatalogue=busService.missingMarkerCatalogue(reviews,{sourceCommit:busService.revision.sourceRevision}),byDistrict=new Map(),rows=[];
 for(const m of gapCatalogue.records){const id=m.districtIds[0],list=byDistrict.get(id)??[];list.push(m);byDistrict.set(id,list)}
 let candidatesScanned=0,nearby=0;
 for(const ref of dManifest.districts){
  const d=readD(ref.districtId,{expectedManifestDigest:digest,expectedDistrictDigest:ref.digest});
  if(!d||d.digest!==ref.digest||d.candidates.length!==ref.candidateCount)throw Error('unverified original D district source');
  candidatesScanned+=d.candidates.length;for(const c of d.candidates)for(const m of byDistrict.get(ref.districtId)??[]){
   const p=c.sourceContext.originalDoorWorld,s=m.geometry.coordinates;if(!p||dist(p,s)>720||dist(p,s)===0)continue;nearby++;
   const id=c.sourceBuildingId,b=registry.readObject({...registryPin,id,kind:'building'}),e=registry.readObject({...registryPin,id,kind:'public-entrance'}),stationA=registry.readObject({...registryPin,id:m.id,kind:'bus-stop'});
   const base={sourceBuildingId:id,districtId:ref.districtId,campusType:c.campusType,oldSourceCampusDigest:c.digest,dDistrictDigest:ref.digest,originalDoor:p,markerId:m.id,originalMarker:s,markerCatalogueDigest:hash(gapCatalogue),originalAStationPinMissing:stationA===null,actualBoardingPermission:null,actualTransitOperation:null,actualTravelTime:null,actualCampusPlacement:null,formalArrival:false,recommendationEligible:false,formalWriteAuthorized:false};
   const t=world.at(...p),lot=t?.lots?.find(l=>l.plotId===id),st=world.at(...s),refs=reviews.filter(r=>r.endpoints.some(x=>x.id===m.id&&x.status==='original-source-marker-A-missing'&&eq(x.point,s)));
   if(stationA||b?.status!=='source-record'||e?.status!=='source-record'||!b.claims.some(v=>v.owner==='D-nonresidential')||!e.claims.some(v=>v.owner==='D-nonresidential')||!eq(e.geometry.coordinates,p)||!eq(b.geometry.coordinates,c.sourceContext.originalFootprintRectWorld)||!b.districtIds.includes(ref.districtId)||!e.districtIds.includes(ref.districtId)||!lot||t.key!==c.sourceContext.sourceTileKey||!eq(t.stops[id]?.slice(0,2),p)||!eq([t.x+lot.u-lot.w/2,t.y+lot.v-lot.footprint,lot.w,lot.footprint],b.geometry.coordinates)||!refs.length){rows.push({...base,status:'original-door-or-gap-marker-source-unverified',walk:null});continue}
   const routePins=refs.map(r=>({routeKey:r.routeKey,routeSourceDigest:r.routeSourceDigest,routeReviewDigest:r.routeReviewDigest,originalStaticCircuitObserved:r.bothOriginalStaticLegs})),walk=proveOriginalDoorToMappedStation(world,{station:{id:m.id,point:s,tileKey:st.key},door:{id,point:p,tileKey:t.key,districtId:ref.districtId},cityId:ref.cityId,maxNodes:1600,allowAdjacent:true});
   const value={...base,status:walk?'original-static-door-marker-source-only-A-gap':'original-bounded-door-marker-path-unverified',originalBuildingRecordDigest:b.recordDigest,originalEntranceRecordDigest:e.recordDigest,originalRoutePins:routePins,walk:walk??null};
   rows.push({...value,sourceEvidenceDigest:hash(value)});
  }
 }
 const result={scope:'original-campus-gap-marker-source-only-v1',revision:busService.revision,dManifestDigest:digest,missingMarkerCatalogueDigest:hash(gapCatalogue),districts:dManifest.districts.length,candidatesScanned,nearbyGapMarkerPairs:nearby,originalSourceWalkCount:rows.filter(r=>r.walk).length,currentARegistryPinnedWalkCount:0,rows,formalWriteAuthorized:false,actualOperatingTransit:null};
 return {...result,reviewDigest:hash(result)};
}
