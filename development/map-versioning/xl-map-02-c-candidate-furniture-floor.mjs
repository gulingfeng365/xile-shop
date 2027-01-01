// Same-floor detached furniture edit session. Candidate IDs are stable across
// moves; source/old-room identities and common floor geometry never change.
// A signed host receipt carries this immutable snapshot; it is not a durable
// authoring transaction or a real owner's furniture registry.
import {createHash} from 'node:crypto';
import {buildCandidateRoomWalk} from './xl-map-02-c-candidate-room-journey.mjs';
import {planCandidateFurnitureShadow} from './xl-map-02-c-candidate-furniture.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const auth={candidateOnly:true,mayActivate:false,mayEnter:false,formalWriteAuthorized:false,actualFireEgressVerified:null,actualFurnitureTitle:null};
const deny=reason=>({status:'blocked',reason,...auth});
const seal=v=>({...v,sessionDigest:hash(v)});
function validate(s,group,exact){
 if(!s||s.scope!=='candidate-floor-furniture-session-v1'||s.building!==group?.door||!Number.isSafeInteger(s.revision)||s.revision<0||s.revision>24||typeof s.sourcePinDigest!=='string')return false;
 const f=group.floors.find(x=>x.floor===s.floor);
 if(!Array.isArray(s.requests)||s.requests.length!==s.revision||new Set(s.requests.map(r=>r.requestId)).size!==s.requests.length)return false;
 if(!f||f.candidateFloorDigest!==s.floorDigest||exact?.placement?.candidateFloorDigest!==s.floorDigest||!Array.isArray(s.units)||new Set(s.units.map(x=>x.homeId)).size!==s.units.length||s.units.some(x=>!f.oldKeys.includes(x.homeId)))return false;
 const {sessionDigest,...rest}=s;return hash(rest)===sessionDigest;
}
export function openCandidateFloorFurnitureSession(group,exact,floor,{sourcePinDigest}={}){
 const f=group?.floors?.find(x=>x.floor===floor);
 if(!f||typeof sourcePinDigest!=='string'||!sourcePinDigest||exact?.placement?.candidateFloorDigest!==f.candidateFloorDigest||!f.oldKeys.every(k=>buildCandidateRoomWalk(group,exact,k).roomWalkDigest))return deny('candidate-floor-source-unverified');
 return seal({scope:'candidate-floor-furniture-session-v1',status:'candidate-furniture-floor-session-only',building:group.door,floor,sourcePinDigest,floorDigest:f.candidateFloorDigest,revision:0,units:[],requests:[],lastRequest:null,...auth});
}
export function editCandidateFloorFurnitureSession(group,exact,session,request){
 if(!validate(session,group,exact))return deny('candidate-floor-session-unverified');
 const {requestId,expectedRevision,homeId,operation,relative}=request??{};
 if(typeof requestId!=='string'||!/^[-a-zA-Z0-9_.:]{1,96}$/.test(requestId)||!Number.isSafeInteger(expectedRevision)||typeof homeId!=='string'||!['set','undo'].includes(operation))return deny('candidate-furniture-request-invalid');
 const requestDigest=hash([requestId,expectedRevision,homeId,operation,relative??null]);
 const previous=session.requests?.find(r=>r.requestId===requestId);if(previous)return previous.requestDigest===requestDigest?session:deny('candidate-furniture-request-id-reused');
 if(expectedRevision!==session.revision||session.revision>=24)return deny('candidate-furniture-revision-changed');
 const f=group.floors.find(x=>x.floor===session.floor);if(!f.oldKeys.includes(homeId))return deny('candidate-furniture-room-mismatch');
 const original=buildCandidateRoomWalk(group,exact,homeId);if(!original.roomWalkDigest)return deny('candidate-furniture-original-room-unverified');
 const candidateId='candidate-furniture-'+hash([session.sourcePinDigest,session.floorDigest,homeId]).slice(0,24);
 const old=session.units.find(x=>x.homeId===homeId);
 const units=session.units.filter(x=>x.homeId!==homeId);let next;
 if(operation==='undo'){
  if(!old)return deny('candidate-furniture-nothing-to-undo');
  if(old.history.length){
   const {relative,roomWalkDigest}=old.history.at(-1);
   next={...old,relative,roomWalkDigest,history:old.history.slice(0,-1)};
  }
 }else{
  const r=exact.plan.parts.find(p=>p.homeId===homeId)?.rect;
  if(!r||!Array.isArray(relative)||relative.length!==4||!relative.every(Number.isFinite))return deny('candidate-furniture-placement-unverified');
  const shadow=planCandidateFurnitureShadow(group,exact,homeId,{sourcePinDigest:session.sourcePinDigest,expectedFloorDigest:session.floorDigest,expectedRoomWalkDigest:original.roomWalkDigest,placements:[{kind:'candidate-storage',rect:[r[0]+relative[0],r[1]+relative[1],relative[2],relative[3]]}]});
  if(!shadow.shadowDigest)return deny(shadow.reason);
  const history=old?[...old.history,{relative:old.relative,roomWalkDigest:old.roomWalkDigest}].slice(-4):[];
  next={homeId,candidateId,relative:relative.slice(),originalRoomWalkDigest:original.roomWalkDigest,roomWalkDigest:shadow.roomWalkDigest,history};
 }
 if(next)units.push(next);units.sort((a,b)=>a.homeId.localeCompare(b.homeId));
 const {sessionDigest,...v}=session;
 return seal({...v,revision:session.revision+1,units,requests:[...session.requests,{requestId,requestDigest}],lastRequest:{requestId,requestDigest,homeId,operation},...auth});
}
export function readCandidateFloorFurnitureSession(group,exact,session,{sourcePinDigest,homeId}={}){
 if(!validate(session,group,exact)||sourcePinDigest!==session.sourcePinDigest)return deny('candidate-floor-session-changed');
 const f=group.floors.find(x=>x.floor===session.floor);
 if(homeId!==undefined&&!f.oldKeys.includes(homeId))return deny('candidate-furniture-room-mismatch');
 const unit=session.units.find(x=>x.homeId===homeId),original=homeId&&buildCandidateRoomWalk(group,exact,homeId);
 if(homeId&&!original?.roomWalkDigest)return deny('candidate-furniture-original-room-unverified');
 if(unit){
  const r=exact.plan.parts.find(p=>p.homeId===homeId)?.rect,relative=unit.relative,shadow=planCandidateFurnitureShadow(group,exact,homeId,{sourcePinDigest,expectedFloorDigest:session.floorDigest,expectedRoomWalkDigest:original.roomWalkDigest,placements:[{kind:'candidate-storage',rect:[r[0]+relative[0],r[1]+relative[1],relative[2],relative[3]]}]});
  if(!shadow.shadowDigest||shadow.roomWalkDigest!==unit.roomWalkDigest||unit.originalRoomWalkDigest!==original.roomWalkDigest)return deny('candidate-furniture-room-changed');
 }
 return {status:'candidate-floor-furniture-read-only',floor:session.floor,revision:session.revision,editedUnitCount:session.units.length,selected:homeId?{candidateId:unit?.candidateId??null,relative:unit?.relative??null,originalRoomWalkDigest:original.roomWalkDigest,roomWalkDigest:unit?.roomWalkDigest??original.roomWalkDigest,historyDepth:unit?.history.length??0}:null,...auth};
}

// Nationwide classification for a bounded optional 12x12-world-unit storage
// shadow. These are candidate geometry probes, not a furniture supply offer,
// occupancy, pricing, or proof that every possible furnishing fits.
export function surveyCandidateFurnitureFeasibility(map,archive,records,{options={},readExact}={}){
 if(typeof readExact!=='function')throw Error('exact candidate source reader required');
 const reviews=new Map(records.map(x=>[x.review.door,x.review]));if(reviews.size!==records.length)throw Error('duplicate source building');
 const districts=archive.districts.map(d=>{
  const row={district:d.district,sourceBuildings:d.data.sourceBuildings,candidateFloors:0,candidateRooms:0,storageShadowFeasible:0,noFeasibleBoundedProbe:0,sourceUnverified:0,actualFurnitureTitle:null,actualFireEgressVerified:null};
  for(const group of d.data.buildings)for(const f of group.floors){
   row.candidateFloors++;const review=reviews.get(group.door),exact=review&&readExact(map,review,group,f.floor,options);
   for(const homeId of f.oldKeys){row.candidateRooms++;
    const room=exact?.plan?.parts?.find(p=>p.homeId===homeId),original=room&&buildCandidateRoomWalk(group,exact,homeId);
    if(!original?.roomWalkDigest){row.sourceUnverified++;continue;}
    const r=room.rect,probes=[[44,8],[8,44],[44,r[3]-20],[r[2]-20,44],[8,8],[r[2]-20,r[3]-20]];
    const feasible=probes.some(([x,y])=>buildCandidateRoomWalk(group,exact,homeId,{shadowFurniture:[{kind:'candidate-storage',rect:[r[0]+x,r[1]+y,12,12]}]}).roomWalkDigest);
    if(feasible)row.storageShadowFeasible++;else row.noFeasibleBoundedProbe++;
   }
  }
  return row;
 });
 return {scope:'candidate-furniture-feasibility-survey-v1',districts,...auth};
}
