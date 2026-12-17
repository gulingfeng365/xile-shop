// Cosmetic road phase only. The authoritative published sample never
// substitutes for the server's persisted world or any business time.
export function createTrafficClock(){
 let sample=null;
 return {
  observe(value,receivedAt){
   sample=value&&Number.isSafeInteger(value.worldMs)&&value.worldMs>=0&&
    typeof value.paused==='boolean'&&Number.isFinite(receivedAt)&&receivedAt>=0
    ?{worldMs:value.worldMs,paused:value.paused,receivedAt}:null;
  },
  paused(){return sample?.paused??null},
  phase(frameAt){
   if(!sample||!Number.isFinite(frameAt))return null;
   // A signed pause is a fixed phase; only running snapshots interpolate.
   const elapsed=sample.paused?0:Math.max(0,frameAt-sample.receivedAt);
   return sample.worldMs/50+elapsed;
  }
 };
}
