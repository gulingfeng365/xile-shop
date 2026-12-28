// Rural building, yard and agricultural land are separate domains. An original
// house source never proves a surrounding yard or a cadastral farm boundary.
import {createHash} from 'node:crypto';
import {blockCoords,metre} from '../../site/city2d-grid.js';
import {width,originY} from '../../site/city2d-region.js';
import {ruralInteriorPlan} from '../../site/city2d-rural-interior.js';
import {reviewResidentialLot} from './xl-map-02-c-residential.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const auth={candidateOnly:true,formalWriteAuthorized:false,mayActivate:false,actualTenure:null,actualAvailable:null,actualOccupants:null};
const rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0,area=r=>r[2]*r[3]/(metre*metre);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),inside=(a,b)=>a[0]>=b[0]&&a[1]>=b[1]&&a[0]+a[2]<=b[0]+b[2]&&a[1]+a[3]<=b[1]+b[3];
const overlap=(a,b)=>Math.min(a[0]+a[2],b[0]+b[2])>Math.max(a[0],b[0])&&Math.min(a[1]+a[3],b[1]+b[3])>Math.max(a[1],b[1]);
const covers=(p,r)=>p[0]>=r[0]&&p[0]<=r[0]+r[2]&&p[1]>=r[1]&&p[1]<=r[1]+r[3];
const deny=reason=>({status:'blocked',reason,...auth});
function locate(map,id){const m=/^road-(\d+)$/.exec(id??''),k=m&&Number(m[1]);if(!Number.isSafeInteger(k))return null;const c=blockCoords(Math.floor(k/4)),tile=c&&map.at(c.i*width+420,originY(c.j)+220),lot=tile?.lots?.find(l=>l.plotId===id);return lot?{tile,lot}:null;}
export function readRuralMainBuilding(map,district,review){
 const a=locate(map,review?.door),lot=a?.lot,t=a?.tile,actual=reviewResidentialLot(lot);
 if(actual?.kind!=='rural'||!eq(actual,review))return null;
 const footprint=[t.x+lot.u-lot.w/2,t.y+lot.v-lot.footprint,lot.w,lot.footprint],door=t.stops?.[lot.plotId]?.slice(0,2),collision=t.stops?.[lot.plotId]?.[4],landing=lot.verifiedApproach??null;
 if(!rect(footprint)||!point(door))return null;
 const floors=actual.floors.map(f=>({floor:f.floor,geometry:footprint,rectangleM2:f.rectangleM2,layoutVerified:!!ruralInteriorPlan(lot,f.floor),mappedBeds:f.mappedSleepingPlaces}));
 const body={district,id:actual.door,sourceSettlement:lot.ruralSettlement??lot.ruralExistingResidential?.source??null,sourceKind:lot.ruralExistingResidential?'existing-rural-residence':'physical-source-candidate',sourceTerrainLabel:lot.terrain??null,sourceProfile:lot.ruralHousingProfile??null,sourceAddressCount:actual.legacyRoomKeys.length,sourceIndependentWholeHouse:actual.legacyRoomKeys.length===1&&actual.legacyRoomKeys[0]===actual.door+'#101',sourceAddressDigest:hash(actual.legacyRoomKeys),mainFootprint:footprint,mainFootprintM2:area(footprint),mainFloorRectangleSumM2:actual.dwellingFloorRectangleSumM2,mainUsableM2:null,floors,sourceCollisionEnvelope:rect(collision)?collision:null,originalDoor:door,originalLanding:point(landing)?landing:null,actualYardM2:null,actualAuxiliaryFarmBuildingM2:null,actualAgriculturalParcelM2:null,...auth};
 return {...body,sourceDigest:hash(body)};
}
export function surveyRuralCompounds(map,regions,records,landUse,shardDescriptors=[]){
 const land=new Map(landUse.map(r=>[r.id,r])),shards=new Map(shardDescriptors.map(r=>[r.district,r]));
 if(land.size!==landUse.length||shards.size!==shardDescriptors.length)throw Error('duplicate land/shard source');
 const districts=new Map(regions.filter(r=>r.tier==='district').map(r=>{const l=land.get(r.id);if(!Number.isFinite(l?.landKm2?.agriculture)||l.landKm2.agriculture<0)throw Error('district agriculture model unavailable');return [r.id,{district:r.id,city:r.cityId,state:r.stateId,mainHouses:0,sourceIndependentWholeHouses:0,sourceMultiAddressBuildings:0,sourceAddressCount:0,mainFloors:0,mainFootprintM2:0,mainFloorRectangleSumM2:0,mainLayoutFloors:0,unknownMainFloors:0,sourceTerrainFarmlandLabels:0,sourceHousesMissingGeometry:0,sourceYardEvidence:0,sourceAuxiliaryFarmBuildingEvidence:0,sourceCadastralAgricultureEvidence:0,districtModelAgriculturalKm2:l.landKm2.agriculture,districtModelAgricultureScope:'district aggregate only, not household parcel',lazyShardCandidateHomes:shards.get(r.id)?.homes??null,actualYardM2:null,actualAuxiliaryFarmBuildingM2:null,actualAgriculturalParcelM2:null,actualAvailable:null,rows:[]}];}));
 const seen=new Set();for(const {district,review} of records){if(review.kind!=='rural')continue;const d=districts.get(district);if(!d||seen.has(review.door))throw Error('duplicate rural source');seen.add(review.door);d.mainHouses++;d.mainFloors+=review.floors.length;const a=readRuralMainBuilding(map,district,review);if(!a){d.sourceHousesMissingGeometry++;d.unknownMainFloors+=review.floors.length;continue;}
 d.rows.push(a);d.sourceIndependentWholeHouses+=Number(a.sourceIndependentWholeHouse);d.sourceMultiAddressBuildings+=Number(!a.sourceIndependentWholeHouse);d.sourceAddressCount+=a.sourceAddressCount;d.mainFootprintM2+=a.mainFootprintM2;d.mainFloorRectangleSumM2+=a.mainFloorRectangleSumM2??0;d.mainLayoutFloors+=a.floors.filter(f=>f.layoutVerified).length;d.unknownMainFloors+=a.floors.filter(f=>!f.layoutVerified).length;d.sourceTerrainFarmlandLabels+=Number(a.sourceTerrainLabel==='farmland');}
 return {scope:'original-rural-main-compound-source-gap-v1',districts:[...districts.values()].map(d=>({...d,districtDigest:hash(d)})),...auth};
}
// One explicit review parcel, source main/door unchanged. Yard is open space,
// sheds/barns are never residential units, agriculture remains land only.
export function prepareRuralCompoundCandidate(source,{parcel,components,sourceDigest,parcelId,mapRevision}={}){
 if(!source?.sourceDigest||source.sourceDigest!==sourceDigest)return deny('source-pin-mismatch');const {sourceDigest:s,...body}=source;if(hash(body)!==s)return deny('source-changed');if(!source.sourceIndependentWholeHouse)return deny('multi-address-original-building-requires-existing-address-owner');
 if(!rect(parcel)||!inside(source.mainFootprint,parcel)||source.sourceCollisionEnvelope&&!inside(source.sourceCollisionEnvelope,parcel)||!covers(source.originalDoor,parcel)||source.originalLanding&&!covers(source.originalLanding,parcel)||typeof parcelId!=='string'||!parcelId||typeof mapRevision!=='string'||!mapRevision||!Array.isArray(components)||components.length>32)return deny('owner-parcel-geometry-required');
 const ids=new Set(),parts=[],main=source.sourceCollisionEnvelope??source.mainFootprint;
 for(const c of components){
  if(!c||typeof c.id!=='string'||!c.id||ids.has(c.id)||c.id===source.id||!['yard','agricultural-land','nonresidential-farm-shed'].includes(c.kind)||!rect(c.geometry)||!inside(c.geometry,parcel)||overlap(c.geometry,main)||covers(source.originalDoor,c.geometry)||source.originalLanding&&covers(source.originalLanding,c.geometry)||parts.some(p=>overlap(p.geometry,c.geometry))||c.kind==='nonresidential-farm-shed'&&(!Number.isSafeInteger(c.levels)||c.levels!==1)||c.kind!=='nonresidential-farm-shed'&&c.levels!=null)return deny('component-overlap-or-domain-invalid');
  ids.add(c.id);parts.push({id:c.id,kind:c.kind,geometry:c.geometry,levels:c.kind==='nonresidential-farm-shed'?1:null,groundM2:area(c.geometry),residentialUnits:0,residentialBeds:0});
 }
 if(source.originalLanding){
  const a=source.originalDoor,b=source.originalLanding,n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));for(let i=0;i<=n;i++){const p=[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n];if(parts.some(c=>covers(p,c.geometry)))return deny('original-marker-landing-path-covered');}
 }
 const sum=k=>parts.filter(c=>c.kind===k).reduce((n,c)=>n+c.groundM2,0),mainSourceM2=area(main),parcelM2=area(parcel),yardM2=sum('yard'),agriculturalLandM2=sum('agricultural-land'),auxiliaryFarmBuildingM2=sum('nonresidential-farm-shed'),bufferM2=mainSourceM2-source.mainFootprintM2;
 const p={scope:'rural-unplaced-compound-plan-v1',sourceId:source.id,district:source.district,sourceDigest,mapRevision,parcelId,parcel,parts,mainFootprint:source.mainFootprint,mainFloorRectangleSumM2:source.mainFloorRectangleSumM2,mainFootprintM2:source.mainFootprintM2,originalDoor:source.originalDoor,originalLanding:source.originalLanding,sourceWholeHouseAddressCount:1,proposedAdditionalResidentialUnits:0,parcelM2,yardM2,agriculturalLandM2,auxiliaryFarmBuildingM2,bufferM2,unassignedM2:parcelM2-mainSourceM2-yardM2-agriculturalLandM2-auxiliaryFarmBuildingM2,...auth};
 return {...p,proposalDigest:hash(p)};
}
export async function reviewRuralCompoundCandidate(proposal,{readOwnerParcel,readOwnerMapGeometry}={}){
 if(!proposal?.proposalDigest)return deny('candidate-required');const {proposalDigest,...body}=proposal;if(hash(body)!==proposalDigest||proposal.unassignedM2< -1e-8||proposal.mayActivate!==false||proposal.formalWriteAuthorized!==false)return deny('candidate-changed');
 if(typeof readOwnerParcel!=='function'||typeof readOwnerMapGeometry!=='function')return deny('parcel-and-road-owner-readers-unavailable');
 const frame={proposalDigest,sourceDigest:proposal.sourceDigest,mapRevision:proposal.mapRevision,parcelId:proposal.parcelId,parcel:proposal.parcel,components:proposal.parts,originalDoor:proposal.originalDoor,originalLanding:proposal.originalLanding},matches=x=>x&&x.proposalDigest===proposalDigest&&x.sourceDigest===proposal.sourceDigest&&x.mapRevision===proposal.mapRevision&&x.parcelId===proposal.parcelId&&typeof x.receiptId==='string'&&x.receiptId&&x.formalWriteAuthorized===false;
 const rights=await readOwnerParcel(frame);if(!matches(rights)||rights.scope!=='candidate-rural-compound-parcel-v1'||rights.explicitParcelPermission!==true||rights.domainSeparationVerified!==true||rights.conflictingRights!==false)return deny('parcel-domain-owner-review-unverified');
 const geometry=await readOwnerMapGeometry(frame);if(!matches(geometry)||geometry.scope!=='candidate-rural-compound-geometry-v1'||geometry.fullGeometryCoverage!==true||geometry.roadAndNeighborClear!==true||geometry.originalDoorAndLandingPreserved!==true||geometry.administrativeBoundaryVerified!==true)return deny('candidate-map-owner-review-unverified');
 const report={status:'owner-reviewed-unplaced-compound-candidate',proposalDigest,rightsReceiptId:rights.receiptId,geometryReceiptId:geometry.receiptId,placement:null,...auth};return {...report,reviewDigest:hash(report)};
}
// Historical shard receipts contain house collision envelopes, not cadastral
// parcels. Verify compact/noncompact source geometry without mounting or writing.
export async function censusRuralCompoundShardGeometry(loader,descriptors,existingPublicIds=[]){
 const {censusRuralShardCandidates}=await import('./xl-map-02-c-rural-shards.mjs'),{ruralHousingProfiles}=await import('../../site/city2d-rural-housing.js');
 const known=new Set(existingPublicIds),districts=new Map(descriptors.map(d=>[d.district,{district:d.district,sourceDigest:d.sha256,sourceCandidateHouses:0,sourceCandidateFloors:0,sourceCandidateGroundM2:0,sourceCandidateFloorRectangleSumM2:0,sourceCollisionEnvelopeM2:0,sourceOverlappingExistingPublicIds:0,sourceVerifiedEnvelopeCount:0,sourceYardEvidence:0,sourceAuxiliaryFarmBuildingEvidence:0,sourceAgriculturalParcelEvidence:0,actualYardM2:null,actualAgriculturalParcelM2:null,actualAuxiliaryFarmBuildingM2:null,currentMapVerified:false,actualAvailable:null}]));
 const census=await censusRuralShardCandidates(loader,descriptors,{onCandidate({id,key,profile,proof:r,format,district,gross,levels}){
  const p=ruralHousingProfiles[profile],d=districts.get(district),c=blockCoords(key),ox=c.i*width,oy=originY(c.j);
  const pts=format===2?Array.from({length:4},(_,i)=>[r[5+i*2]+ox,r[6+i*2]+oy]):r[3],marker=format===2?[r[1]+ox,r[2]+oy]:r[1],landing=format===2?[r[3]+ox,r[4]+oy]:r[2];
  if(!Array.isArray(pts)||pts.length!==4||!pts.every(point)||!point(marker)||!point(landing))throw Error('candidate collision envelope invalid');
  const x=pts[0][0],y=pts[0][1],rct=[x,y,p.w+18,p.depth+7];if(!eq(pts,[[x,y],[x+rct[2],y],[x+rct[2],y+rct[3]],[x,y+rct[3]]])||covers(marker,rct)||covers(landing,rct))throw Error('candidate collision/source profile mismatch');
  d.sourceCandidateHouses++;d.sourceCandidateFloors+=levels;d.sourceCandidateGroundM2+=p.w*p.depth/(metre*metre);d.sourceCandidateFloorRectangleSumM2+=gross;d.sourceCollisionEnvelopeM2+=area(rct);d.sourceOverlappingExistingPublicIds+=Number(known.has(id));d.sourceVerifiedEnvelopeCount++;
 }});
 return {scope:'historical-rural-compound-shard-source-v1',districts:[...districts.values()].map(d=>({...d,districtDigest:hash(d)})),distinctCandidateAddresses:census.distinctCandidateAddresses,currentMapVerified:false,...auth};
}
// Compact E owner projection: original physical main geometry and historical
// lazy shard candidate fields remain separate; no per-house keys or rights.
export function exportRuralCompoundDistrictSummary(original,historical,sourcePins){
 if(original?.scope!=='original-rural-main-compound-source-gap-v1'||historical?.scope!=='historical-rural-compound-shard-source-v1'||original.districts?.length!==296||historical.districts?.length!==44||typeof sourcePins?.mapRevision!=='string'||typeof sourcePins?.cCommit!=='string')throw Error('exact rural source evidence required');
 const hm=new Map(historical.districts.map(d=>[d.district,d]));if(hm.size!==44||new Set(original.districts.map(d=>d.district)).size!==296)throw Error('rural district coverage mismatch');
 const rows=original.districts.map(d=>{const {districtDigest,rows:houses,...rest}=d;if(hash({...rest,rows:houses})!==districtDigest)throw Error('original district digest mismatch');const h=hm.get(d.district);if(h){const {districtDigest:hd,...hb}=h;if(hash(hb)!==hd||h.sourceCandidateHouses!==d.lazyShardCandidateHomes||h.sourceOverlappingExistingPublicIds!==0)throw Error('historical candidate district digest mismatch');}
  return {...rest,originalDistrictDigest:districtDigest,historicalShard:h??null,...auth};});
 const value={scope:'rural-compound-district-capacity-evidence-v1',sourcePins,rows,actualAvailable:null,actualYardM2:null,actualAgriculturalParcelM2:null,actualAuxiliaryFarmBuildingM2:null,...auth};return {...value,exportDigest:hash(value)};
}
export function verifyRuralCompoundDistrictSummary(exported,expectedDigest){
 const d=exported?.exportDigest;if(typeof expectedDigest!=='string'||d!==expectedDigest||!/^[0-9a-f]{64}$/.test(d))return false;
 const {exportDigest,...value}=exported;if(hash(value)!==d||value.scope!=='rural-compound-district-capacity-evidence-v1'||!Array.isArray(value.rows)||value.rows.length!==296||value.formalWriteAuthorized!==false||value.mayActivate!==false||value.actualAvailable!==null||value.actualYardM2!==null||value.actualAgriculturalParcelM2!==null||value.actualAuxiliaryFarmBuildingM2!==null||!/^[0-9a-f]{40}$/.test(value.sourcePins?.mapRevision??'')||!/^[0-9a-f]{40}$/.test(value.sourcePins?.cCommit??''))return false;
 const seen=new Set(),count=x=>Number.isSafeInteger(x)&&x>=0,number=x=>Number.isFinite(x)&&x>=0,allowed=new Set(['district','city','state','mainHouses','sourceIndependentWholeHouses','sourceMultiAddressBuildings','sourceAddressCount','mainFloors','mainFootprintM2','mainFloorRectangleSumM2','mainLayoutFloors','unknownMainFloors','sourceTerrainFarmlandLabels','sourceHousesMissingGeometry','sourceYardEvidence','sourceAuxiliaryFarmBuildingEvidence','sourceCadastralAgricultureEvidence','districtModelAgriculturalKm2','districtModelAgricultureScope','lazyShardCandidateHomes','actualYardM2','actualAuxiliaryFarmBuildingM2','actualAgriculturalParcelM2','actualAvailable','originalDistrictDigest','historicalShard','candidateOnly','formalWriteAuthorized','mayActivate','actualTenure','actualOccupants']);
 const historicalKeys=new Set(['district','sourceDigest','sourceCandidateHouses','sourceCandidateFloors','sourceCandidateGroundM2','sourceCandidateFloorRectangleSumM2','sourceCollisionEnvelopeM2','sourceOverlappingExistingPublicIds','sourceVerifiedEnvelopeCount','sourceYardEvidence','sourceAuxiliaryFarmBuildingEvidence','sourceAgriculturalParcelEvidence','actualYardM2','actualAgriculturalParcelM2','actualAuxiliaryFarmBuildingM2','currentMapVerified','actualAvailable','districtDigest']);
 let shardCount=0;
 for(const r of value.rows){
  if(!r||typeof r.district!=='string'||seen.has(r.district)||Object.keys(r).some(k=>!allowed.has(k))||!/^[0-9a-f]{64}$/.test(r.originalDistrictDigest??'')||r.candidateOnly!==true||r.formalWriteAuthorized!==false||r.mayActivate!==false||['actualYardM2','actualAuxiliaryFarmBuildingM2','actualAgriculturalParcelM2','actualAvailable','actualTenure','actualOccupants'].some(k=>r[k]!==null))return false;
  seen.add(r.district);if(!['mainHouses','sourceIndependentWholeHouses','sourceMultiAddressBuildings','sourceAddressCount','mainFloors','mainLayoutFloors','unknownMainFloors','sourceTerrainFarmlandLabels','sourceHousesMissingGeometry','sourceYardEvidence','sourceAuxiliaryFarmBuildingEvidence','sourceCadastralAgricultureEvidence'].every(k=>count(r[k]))||!['mainFootprintM2','mainFloorRectangleSumM2','districtModelAgriculturalKm2'].every(k=>number(r[k]))||r.mainHouses!==r.sourceIndependentWholeHouses+r.sourceMultiAddressBuildings+r.sourceHousesMissingGeometry||r.mainFloors!==r.mainLayoutFloors+r.unknownMainFloors||r.sourceTerrainFarmlandLabels>r.mainHouses||r.sourceAddressCount<r.sourceIndependentWholeHouses+r.sourceMultiAddressBuildings||r.districtModelAgricultureScope!=='district aggregate only, not household parcel')return false;
  const h=r.historicalShard;if(!h){if(r.lazyShardCandidateHomes!==null)return false;continue;}
  shardCount++;const {districtDigest,...body}=h;if(Object.keys(h).some(k=>!historicalKeys.has(k))||!/^[0-9a-f]{64}$/.test(districtDigest??'')||hash(body)!==districtDigest||h.district!==r.district||!/^[0-9a-f]{64}$/.test(h.sourceDigest??'')||h.currentMapVerified!==false||['actualYardM2','actualAgriculturalParcelM2','actualAuxiliaryFarmBuildingM2','actualAvailable'].some(k=>h[k]!==null)||!['sourceCandidateHouses','sourceCandidateFloors','sourceOverlappingExistingPublicIds','sourceVerifiedEnvelopeCount','sourceYardEvidence','sourceAuxiliaryFarmBuildingEvidence','sourceAgriculturalParcelEvidence'].every(k=>count(h[k]))||!['sourceCandidateGroundM2','sourceCandidateFloorRectangleSumM2','sourceCollisionEnvelopeM2'].every(k=>number(h[k]))||h.sourceCandidateHouses!==r.lazyShardCandidateHomes||h.sourceVerifiedEnvelopeCount!==h.sourceCandidateHouses||h.sourceOverlappingExistingPublicIds!==0||h.sourceCandidateFloorRectangleSumM2<h.sourceCandidateGroundM2||h.sourceCollisionEnvelopeM2<h.sourceCandidateGroundM2)return false;
 }
 return shardCount===44;
}
