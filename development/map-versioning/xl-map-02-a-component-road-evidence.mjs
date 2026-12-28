// Read-only exact C/B alternative review. A geometry evidence never overrides
// B native transport collision observations or C/D land/building authority.
import {createHash} from 'node:crypto';
import {createCandidateComponentTopology} from './xl-map-02-a-component-topology.mjs';
import {candidateComponentPublicGeometry} from './xl-map-02-a-component-public.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const pkey=p=>JSON.stringify([p.point,p.heading,p.originalTileKey]);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const pose=p=>p&&point(p.point)&&Number.isFinite(p.heading)&&Number.isSafeInteger(p.originalTileKey);
const fail=m=>{throw Error(m)};
export function createRectilinearRoadEvidenceReview({manifest,readRegistry,authorize,verifyOwnerReview}={}){
 if([readRegistry,authorize,verifyOwnerReview].some(f=>typeof f!=='function'))fail('Explicit original owner evidence readers and authorization required');
 const topology=createCandidateComponentTopology(manifest),mpin=topology.pin();
 return Object.freeze({async review({request:q,receipt:r,ownerCommit,expectedReviewDigest}={}){
   if(!q||!r||!/^[a-f0-9]{40}$/.test(ownerCommit)||!sha(expectedReviewDigest)||r.reviewDigest!==expectedReviewDigest||!sha(q.componentDigest)||!sha(q.mappingDigest))fail('Exact independent source evidence pin required');
   const permission={districtId:q.districtId,objectId:q.buildingId,componentDigest:q.componentDigest,reviewDigest:r.reviewDigest};
   if(await authorize({...permission,phase:'before-read'})!==true)fail('Original component road evidence permission denied');
   const {requestDigest,...qbody}=q,{reviewDigest,...rbody}=r;
   if(hash(qbody)!==requestDigest||hash(rbody)!==reviewDigest||r.requestDigest!==requestDigest||r.componentDigest!==q.componentDigest||r.mappingDigest!==q.mappingDigest||
      hash([q.buildingId,q.originalRect,q.originalMarker,q.components,q.mappingDigest])!==q.componentDigest||q.mapRevision!==mpin.revision||q.manifestDigest!==mpin.manifestDigest||
      q.sourceGeometryVersion!==manifest.sourceGeometryVersion||q.candidateOnly!==true||q.formalWriteAuthorized!==false||q.actualLandRights!==null||
      r.scope!=='candidate-original-collision-margin-sensitivity-v1'||r.status!=='blocked-candidate-observation-only'||r.reason!=='physical-observed-static-conflict'||
      r.candidateOnly!==true||r.formalWriteAuthorized!==false||r.activationEligible!==false||r.actualRights!==null||r.actualConstructionApproved!==false||
      r.fullRoadClearanceVerified!==false||r.vehicleEmergencyReviewed!==false||r.completeWalkVerified!==false||
      r.sourcePin?.sourceRevision!==mpin.revision||r.sourcePin?.candidateDigest!==q.componentDigest||!sha(r.sourcePin.registryDigest))fail('Independent candidate component evidence mismatch');
   const pin={...mpin,registryDigest:r.sourcePin.registryDigest},registry=await readRegistry(pin);
   if(!registry||!same(registry.pin(),pin))fail('Exact original component registry required');
   const building=registry.readObject({...pin,kind:'building',id:q.buildingId,expectedRecordDigest:r.sourcePin.buildingRecordDigest});
   const entrance=registry.readObject({...pin,kind:'public-entrance',id:q.originalDoorId,expectedRecordDigest:r.sourcePin.entranceRecordDigest});
   if(!building||!entrance||building.geometry?.type!=='Rectangle'||building.geometry.frame!=='world-units'||!same(building.geometry.coordinates,q.originalRect)||
      entrance.geometry?.type!=='Point'||entrance.geometry.frame!=='world-units'||!same(entrance.geometry.coordinates,q.originalMarker)||
      !building.districtIds.includes(q.districtId)||!entrance.districtIds.includes(q.districtId))fail('Original component source object or entrance changed');
   const components=q.components.map((rectangle,i)=>({componentId:q.buildingId+'/piece-'+i,sourceObjectId:q.buildingId,rectangle,declaredDistricts:[q.districtId]}));
   const geometry=topology.checkComponents({components,declaredDistricts:[q.districtId],originalEntrance:q.originalMarker,originalFootprint:q.originalRect,entrancePolicy:'outside-components'});
   if(!geometry.candidateTopologyVerified||!geometry.shardDependencies.some(d=>d.districtId===q.districtId&&d.shardDigest===r.sourcePin.shardDigest))fail('Original component geometry evidence unavailable');
   const v=r.vehicle,physical=r.physical;
   if(!v||!physical||!Number.isSafeInteger(physical.groundSamples)||physical.groundSamples<1||['roadHits','waterHits','footwayHits'].some(k=>!Number.isSafeInteger(physical[k])||physical[k]<0)||
      !Array.isArray(v.validOriginalPoses)||!Array.isArray(v.lostPhysical)||!Array.isArray(v.lostHypotheticalMargin)||
      v.validOriginalPoses.length<1||v.lostPhysical.length<1||v.actualEmergencyVehicleAccess!==null||v.actualTrafficOperation!==null||
      [...v.validOriginalPoses,...v.lostPhysical,...v.lostHypotheticalMargin].some(p=>!pose(p))||v.lostPhysical.some(p=>p.sourceNativeCollisionWitness!==true))fail('Invalid independent native vehicle observation');
   const original=new Set(v.validOriginalPoses.map(pkey));
   if(original.size!==v.validOriginalPoses.length||v.lostPhysical.some(p=>!original.has(pkey(p)))||v.lostHypotheticalMargin.some(p=>!original.has(pkey(p))))fail('Independent vehicle pose evidence mismatch');
   if(await verifyOwnerReview({request:q,receipt:r,ownerCommit,expectedReviewDigest,pin})!==true)fail('Independent B owner receipt unverified');
   if(await authorize({...permission,phase:'after-read'})!==true||!same((await readRegistry(pin))?.pin(),pin))fail('Original component road evidence permission or pin changed');
   return {scope:'candidate-exact-component-road-review-only',objectId:q.buildingId,districtId:q.districtId,pin,ownerCommit,requestDigest,componentDigest:q.componentDigest,
     componentGeometryDigest:geometry.componentGeometryDigest,reviewDigest,geometry:candidateComponentPublicGeometry({type:'owner-rectilinear-components',components}),
     componentAreaM2:geometry.componentAreaM2,originalFootprintPreserved:geometry.originalFootprintPreserved,originalDoorPreserved:geometry.originalDoorPreserved,
     candidateTopologyVerified:true,formalTopologyVerified:false,roadObservation:{status:'blocked-independent-native-vehicle-observation',groundSamples:physical.groundSamples,
       roadHits:physical.roadHits,waterHits:physical.waterHits,footwayHits:physical.footwayHits,validOriginalPoses:original.size,lostPhysical:v.lostPhysical.length,
       lostHypotheticalMargin:v.lostHypotheticalMargin.length,actualTrafficOperation:null,actualEmergencyVehicleAccess:null},
     currentConstructionStatus:'blocked-independent-road-review',actualLandRights:null,actualCapacity:null,mayStagePhysical:false,activationEligible:false,formalNavigationChanged:false};
 }});
}
