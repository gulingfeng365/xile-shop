// Read-only composition. The registered receipt reader proposes a candidate;
// the same isolated CAS selector rechecks version and first CID in one read
// transaction, then rolls back before preparing any registration.
export async function traceIsolatedNpcBirth({readReceiptCandidate,compareWithoutClaim,input}){
 const evidence=await readReceiptCandidate(input);
 if(evidence?.status!=='candidate')return evidence;
 const {birthSnapshot,eventId,nextCid}=evidence;
 if(!birthSnapshot||!Number.isSafeInteger(birthSnapshot.worldVersion))return {status:'waiting',code:'birth-window-unverified'};
 return compareWithoutClaim(eventId,birthSnapshot.worldVersion,nextCid);
}
