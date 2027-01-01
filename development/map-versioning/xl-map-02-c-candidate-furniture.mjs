// Local furniture shadow planning. A revision pin and exact prior result make
// editing/revert detached from formal dwelling or any occupant's inventory.
import {createHash} from 'node:crypto';
import {buildCandidateRoomWalk} from './xl-map-02-c-candidate-room-journey.mjs';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const auth={candidateOnly:true,mayActivate:false,mayEnter:false,formalWriteAuthorized:false,actualFireEgressVerified:null,actualRights:null};
const deny=reason=>({status:'blocked',reason,...auth});
export function planCandidateFurnitureShadow(group,exact,homeId,{sourcePinDigest,expectedFloorDigest,expectedRoomWalkDigest,placements=[]}={}){
 const original=buildCandidateRoomWalk(group,exact,homeId);
 if(!original.roomWalkDigest||typeof sourcePinDigest!=='string'||!sourcePinDigest||original.candidateFloorDigest!==expectedFloorDigest||original.roomWalkDigest!==expectedRoomWalkDigest)return deny('candidate-furniture-source-changed');
 const walk=buildCandidateRoomWalk(group,exact,homeId,{shadowFurniture:placements});
 if(!walk.roomWalkDigest)return deny(walk.reason);
 const value={status:'candidate-furniture-shadow-only',sourcePinDigest,homeId,floor:walk.floor,expectedFloorDigest,originalRoomWalkDigest:original.roomWalkDigest,roomWalkDigest:walk.roomWalkDigest,placements:walk.shadowFurniture??[],originalDoor:walk.originalRoomDoor,fixtureApproachesPreserved:true,candidateExitPreserved:true,walk,...auth};
 return {...value,shadowDigest:h(value)};
}
export function revertCandidateFurnitureShadow(group,exact,shadow,{sourcePinDigest,expectedShadowDigest}={}){
 if(!shadow||shadow.sourcePinDigest!==sourcePinDigest||shadow.shadowDigest!==expectedShadowDigest)return deny('candidate-furniture-shadow-changed');
 const {shadowDigest,...value}=shadow;if(h(value)!==shadowDigest)return deny('candidate-furniture-shadow-tampered');
 const original=buildCandidateRoomWalk(group,exact,shadow.homeId);
 if(original.roomWalkDigest!==shadow.originalRoomWalkDigest||original.candidateFloorDigest!==shadow.expectedFloorDigest)return deny('candidate-furniture-source-changed');
 return {status:'candidate-furniture-shadow-reverted',roomWalkDigest:original.roomWalkDigest,originalDoor:original.originalRoomDoor,placements:[],...auth};
}
