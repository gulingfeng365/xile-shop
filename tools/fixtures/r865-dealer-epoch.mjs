import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
// Actual packed R865 G4 traffic-clock projection has no epoch key.
// The original ordinary authenticated GET records npcAgeOriginMs in
// npcAgeOrigin. Its 64-hex visualReturnScope already binds exact epoch ID,
// epoch world_ms, authenticated UID and generation. Current CID is separate.
const changes=[["selectedDealerEpoch=selectedDealerData.trafficClock?.epoch","selectedDealerEpoch=npcAgeOrigin"],["selectedDealerEpoch!=null&&selectedDealerEpoch===data?.trafficClock?.epoch","Number.isSafeInteger(selectedDealerEpoch)&&selectedDealerEpoch>=0&&selectedDealerEpoch===npcAgeOrigin"]];
export function composeR865DealerEpoch(source,parent){
 if(sha(source)!==parent)throw Error('exact parent');let candidate=source;
 for(const [a,b] of changes){if(candidate.split(a).length!==2)throw Error('anchor');candidate=candidate.replace(a,()=>b)}
 let inverse=candidate;for(const [a,b] of [...changes].reverse()){if(inverse.split(b).length!==2)throw Error('inverse anchor');inverse=inverse.replace(b,()=>a)}
 if(inverse!==source)throw Error('inverse mismatch');return {source:candidate,parent,sha256:sha(candidate),edits:2};
}
