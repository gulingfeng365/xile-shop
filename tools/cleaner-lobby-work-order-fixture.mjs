// Test-only work-order fixture: no HTTP, D1, gameplay wallet, payroll, or
// integration imports. Only a fixture controller may issue and sample roles.
import {cleanerFirm,cleanerLobbyRoom,cleanerRole,cleanerAtLobby} from '../site/city2d-jobs.js';

export const cleanerLobbyStain=Object.freeze({
 id:'cleaner-lobby-floor-stain:v1',room:cleanerLobbyRoom,x:420,y:490
});
const target=cleanerLobbyStain, near=26, maxGap=5000, required=20000;
const valid=n=>Number.isSafeInteger(n)&&n>=0;
const fail=code=>({ok:false,code});
const atTarget=s=>cleanerAtLobby(s,true)&&Math.hypot(s.x-target.x,s.y-target.y)<=near;

export function createCleanerLobbyWorkOrderFixture(){
 let phase='available',claimant=null,elapsed=0,observedWorldMs=-1,worldPaused=false;
 const actors=new WeakMap();

 // Opaque identities exist in the fixture process only. Neither the public
 // projection nor command data can manufacture an authorized cleaner.
 function issueTestRole({firm,role,activeShift}={}){
  if(firm!==cleanerFirm||role!==cleanerRole||activeShift!==true)return null;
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
   return {ok:true,replay:false,phase,message:'已领取门厅地面清扫任务。'};
  }
  if(claimant!==handle)return fail('not-claimant');
  if(elapsed<required)return fail('cleaning-in-progress');
  phase='completed';
  return {ok:true,replay:false,phase,message:'门厅污渍已清理。未触发工资或物品结算。'};
 }
 return Object.freeze({issueTestRole,sampleByController,project,dispatch})
}

// A small ground decal for the controlled fixture, not a production asset.
export function paintCleanerLobbyStain(ctx,view){
 if(view?.visible!==true||view.target!==target)return false;
 ctx.save();ctx.fillStyle='rgba(112,83,55,0.50)';ctx.beginPath();
 ctx.ellipse(target.x,target.y,16,8,0,0,2*Math.PI);ctx.fill();ctx.restore();
 return true
}
