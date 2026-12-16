// Private directional projection of server-attested interactions. An utterance
// can increase familiarity, but cannot by itself prove trust or commitment.
const axes=['familiarity','affinity','trust','respect','reliability'];
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const shifts=Object.freeze({
 conversation:{familiarity:1},
 verifiedHelp:{familiarity:1,affinity:2,trust:2},
 keptCommitment:{trust:1,respect:1,reliability:3},
 missedCommitment:{trust:-1,reliability:-2},
});
export function projectRelationship(previous,event) {
 const {eventId,from,to,worldMs,kind}=event??{};
 if(typeof eventId!=='string'||!eventId||typeof from!=='string'||!from||
 typeof to!=='string'||!to||from===to||!integer(worldMs)||!Object.hasOwn(shifts,kind))
  throw new TypeError('relationship:invalid-event');
 if(previous&&(previous.from!==from||previous.to!==to))
  throw new TypeError('relationship:direction-mismatch');
 if(previous?.lastEventId===eventId){
  if(previous.worldMs!==worldMs||previous.reason!==kind) throw new TypeError('relationship:event-conflict');
  return previous;
 }
 if(previous&&previous.worldMs>worldMs) throw new TypeError('relationship:stale-event');
 const dimensions=Object.freeze(Object.fromEntries(axes.map(axis=>{
  const old=previous?.dimensions?.[axis]??0;
  if(!Number.isSafeInteger(old)||old < -100||old > 100) throw new TypeError('relationship:invalid-axis');
  return [axis,Math.min(100,Math.max(axis==='familiarity'?0:-100,old+(shifts[kind][axis]??0)))];
 })));
 return Object.freeze({version:1,visibility:'private',from,to,lastEventId:eventId,worldMs,reason:kind,dimensions});
}
