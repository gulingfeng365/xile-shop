// Read the real, completed development from the current map. Shared
// entrance checks can refuse an isolated plot even after construction.
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {pilotScenePath,pilotSceneAdvance,stepMs,pace} from './world63-occupation-pilot-scene.mjs';
import {identity,locate} from '../../site/city2d-routine.js';
import {blocker} from '../../site/city2d-geometry.js';

const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&b.length===2&&
 a.every((v,i)=>Number.isFinite(v)&&v===b[i]);
export function communityClinic(map,workplaces,city,plotId){
 const s=workplaces?.workplaceSpace?.(map,plotId,1);
 if(s?.scope!=='world63-workplace-v1'||s.city!==city||s.sector!==4||s.plotId!==plotId||
  s.type!=='development'||s.name!=='社区诊所'||s.room!==plotId+':1'||s.entrance?.room!=='street')return null;
 const reception=s.stations.find(p=>p.key==='reception'&&p.roles.includes('extra:medical-receptionist'));
 const waiting=s.stations.find(p=>p.key==='waiting'&&p.kind==='visitor');
 if(![reception,waiting].every(p=>p?.capacity===1&&p.room===s.room&&p.id===s.room+'/'+p.key))return null;
 return {...s,reception,waiting};
}

// Private caller supplies one already authorized actor. The route is never
// accepted from a browser. The original scene owner alone moves the body.
export function communityJourney({map,workplaces,plotId,person,target,others}={}){
 if(!['reception','waiting'].includes(target)||!Array.isArray(others))return null;
 const {city,localId,homePlotId,cid,generation}=person??{};
 const clinic=communityClinic(map,workplaces,city,plotId);
 if(!clinic)return null;
 const proof=readLocalResidentEvidence({city,localId});
 if(!proof.ok||proof.mapIdentity.student||proof.home.plotId!==homePlotId)return null;
 const home=proof.home,rest=locate(map,identity(localId),proof.routineProof.sampleWorldMs,[],{},false);
 if(!rest||rest.room!==home.room)return null;
 const {room,landing,entrance}=clinic,inside=[rest.x,rest.y],door=[420,490];
 const interior=workplaces.workplaceRoute(map,{plotId,floor:1,others,
  from:{room,position:landing},target:clinic[target].id});
 const house=pilotScenePath(map,home.room,city,inside,door);
 const road=pilotScenePath(map,'street',city,home.door,entrance.position);
 if(!interior||!house||!road)return null;
 const segments=[house,road,interior];
 return {localId,cid,generation,city,target,room:segments[0].room,position:segments[0].pts[0].slice(),segments,
  phase:'home-interior',seq:0,segment:0,cursor:0,walked:0,waitMs:0,
  crossedDoors:0,visitedRooms:[segments[0].room]};
}

// Replay a server-owned immutable journey against the same registered
// endpoints, private clock and stationary room occupants. Changed doors,
// unverified arrivals, a jump over a light or a shortened walk invalidate
// service. A newly blocked route does not move anyone.
export function verifyCommunityArrival(input,receipt,head){
 const {map,others}=input,r=receipt;
 if(r?.source!=='authoritative-scene'||r.immutable!==true||r.epochId!==head.epochId||
    !Number.isSafeInteger(r.beginMs)||r.beginMs<1||!Number.isSafeInteger(r.motionMs)||r.motionMs<0||
    !Number.isSafeInteger(r.steps)||r.steps<1||r.steps>120||
    r.endMs!==r.beginMs+r.steps*stepMs||r.endMs>head.worldMs||r.motionMs+r.steps*stepMs>head.motionMs||
    !Number.isSafeInteger(r.worldVersion)||r.worldVersion<1||r.worldVersion>head.worldVersion||
    !Number.isSafeInteger(r.sceneRevision)||r.sceneRevision<1||r.sceneRevision>head.sceneRevision)return null;
 let v=communityJourney(input);
 if(!v||v.localId!==r.localId||v.cid!==r.cid||v.generation!==r.generation||v.target!==r.target)return null;
 const distance=v.segments.reduce((n,s)=>n+s.distance,0);
 if(distance>r.steps*stepMs*pace/1000+1e-6)return null;
 for(let n=0;n<r.steps;n++){
  if(v.phase==='arrived')return null;
  v=pilotSceneAdvance(map,v,others,{worldMs:r.beginMs+n*stepMs,motionMs:r.motionMs+n*stepMs});
 }
 if(v.phase!=='arrived'||v.room!==r.room||!same(v.position,r.position)||v.crossedDoors!==2||
    Math.abs(v.walked-distance)>1e-5||blocker(v.room,...v.position,map,true))return null;
 return {localId:v.localId,cid:v.cid,generation:v.generation,room:v.room,position:v.position,phase:v.phase,
  crossedDoors:v.crossedDoors,walkedMetres:v.walked/24,waitMs:v.waitMs,endMs:r.endMs};
}

// The shared path owner caps each survey at 8,000 px. Join two verified
// stretches meeting at one real public sidewalk. It remains ONE street,
// never an extra door, intervening room, bus ride or artificial waypoint.
export function communityToHospital(map,workplaces,clinic,waypoint,from){
 const {city,reception,waiting}=clinic;
 const via=workplaces.workplaceSpace(map,waypoint,1);
 const district=workplaces.workplaceSpace(map,'district-'+city+'-4',1);
 const doctor=district?.stations.find(s=>s.key==='service'&&s.roles.includes('base:0'));
 const patient=district?.stations.find(s=>s.key==='waiting'&&s.kind==='visitor');
 if(via?.city!==city||via.entrance?.room!=='street'||!same(via.entrance.approach,via.entrance.approach)||
    district?.sector!==4||district.city!==city||!doctor||!patient||from?.room!==waiting.room||
    !same(from.position,waiting.position)||from.phase!=='arrived')return null;
 const others=[reception,doctor];
 const exit=workplaces.workplaceRoute(map,{plotId:clinic.plotId,floor:1,from,target:'exit',others});
 const destination=workplaces.workplaceRoute(map,{plotId:district.plotId,floor:1,
  from:{room:district.room,position:district.landing},target:patient.id,others});
 if(!exit||!destination)return null;
 const mid=via.entrance.approach;
 const a=pilotScenePath(map,'street',city,clinic.entrance.position,mid);
 const b=pilotScenePath(map,'street',city,mid,district.entrance.position);
 if(!a||!b||a.distance<=0||b.distance<=0||!same(a.pts.at(-1),b.pts[0]))return null;
 const street={room:'street',pts:a.pts.concat(b.pts.slice(1)),len:a.len.concat(b.len.slice(1).map(n=>n+a.distance)),
  distance:a.distance+b.distance};
 return [exit,street,destination];
}
