// Pure isolation tool. No game model, authorization store, receipts, or wallet.
const valid=n=>Number.isSafeInteger(n)&&n>=0;
const fail=code=>({ok:false,code});

export function createIsolatedCleanupOrder({target,atTarget,eligible,claimedText,completeText,maxGap=5000,required=20000}){
 let phase='available',claimant=null,elapsed=0,observedWorldMs=-1,worldPaused=false;
 const actors=new WeakMap();

 // Opaque identities exist in the fixture process only. Neither the public
 // projection nor command data can manufacture an authorized cleaner.
 function issueTestRole(proof){
  if(eligible(proof)!==true)return null;
  const handle=Object.freeze({}); actors.set(handle,{latest:null});return handle
 }
 // The isolation controller acts as authoritative movement and game clock.
 // Do not wire this to production /presence, whose positions are client-fed.
 function sampleByController(handle,{worldMs,paused,room,x,y,vehicle}={}){
  const actor=actors.get(handle);
  if(!actor||!valid(worldMs)||typeof paused!=='boolean'||typeof room!=='string'||
     !Number.isFinite(x)||!Number.isFinite(y)||![0,1].includes(vehicle)||
     actor.latest&&worldMs<=actor.latest.worldMs||worldMs<observedWorldMs||
     worldMs===observedWorldMs&&paused!==worldPaused)return fail('sample-rejected');
  observedWorldMs=worldMs;worldPaused=paused;
  const next={worldMs,paused,room,x,y,vehicle};
  if(phase==='claimed'&&claimant===handle){
   const prev=actor.latest,gap=prev?worldMs-prev.worldMs:0;
   if(!atTarget(next)||!atTarget(prev)||gap>maxGap)elapsed=0;
   else if(!paused&&!prev.paused)elapsed=Math.min(required,elapsed+gap);
  }
  actor.latest=next;
  return {ok:true}
 }
 // The transport supervisor can invalidate continuity without creating a
 // fake location or advancing game time. The same claim and receipt survive.
 function breakContinuousObservation(handle){
  const actor=actors.get(handle);
  if(!actor)return fail('not-authorized');
  actor.latest=null;
  if(phase==='claimed'&&claimant===handle)elapsed=0;
  return {ok:true}
 }
 function project(room){
  return room===target.room?{target,phase,visible:phase!=='completed'}:null
 }
 function dispatch(handle,id,op){
  const actor=actors.get(handle);
  if(!actor)return fail('not-authorized');
  if(id!==target.id||!['claim','complete'].includes(op))return fail('unknown-work-order');
  if(phase==='completed')
   return op==='complete'&&claimant===handle?{ok:true,replay:true,phase}:fail('work-order-closed');
  if(worldPaused||actor.latest?.paused)return fail('world-paused');
  if(actor.latest&&observedWorldMs-actor.latest.worldMs>maxGap)return fail('sample-stale');
  if(!atTarget(actor.latest))return fail('wrong-room-or-target');
  if(op==='claim'){
   if(phase==='claimed')return claimant===handle?{ok:true,replay:true,phase}:fail('already-claimed');
   claimant=handle;phase='claimed';elapsed=0;
   return {ok:true,replay:false,phase,message:claimedText};
  }
  if(claimant!==handle)return fail('not-claimant');
  if(elapsed<required)return fail('cleaning-in-progress');
  phase='completed';
  return {ok:true,replay:false,phase,message:completeText};
 }
 return Object.freeze({issueTestRole,sampleByController,breakContinuousObservation,project,dispatch})
}

