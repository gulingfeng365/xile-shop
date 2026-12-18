// Managed preview only. The controller travels over parent process IPC; there
// is no browser-facing command endpoint and no reference to the D1 store.
import {cleanerFirm,cleanerRole} from '../site/city2d-jobs.js';
import {cleanerLobbyPreviewCapability} from '../site/city2d-cleaner-trial-art.js';
import {cleanerLobbyStain,createCleanerLobbyWorkOrderFixture} from './cleaner-lobby-work-order-fixture.mjs';
export function openCleanerLobbyPreview(env,hasIPC){
 if(env.SOCIETY_CLEANER_LOBBY!=='isolated')return null;
 if(env.TRIAL_DB!==':memory:'||env.TRIAL_MANAGED!=='1'||env.CITY_NATIONAL!=='1'||hasIPC!==true)
  throw new Error('Cleaner fixture requires IPC-controlled nationwide memory-only preview');
 const f=createCleanerLobbyWorkOrderFixture(),actor=f.issueTestRole({firm:cleanerFirm,role:cleanerRole,activeShift:true});
 return Object.freeze({
  state(){
   const view=f.project(cleanerLobbyStain.room);
   return {capability:cleanerLobbyPreviewCapability,objectId:view.target.id,phase:view.phase}
  },
  drive(message){
   if(message?.type!=='cleaner-lobby-preview')return null;
   return message.op==='sample'?f.sampleByController(actor,message.position):f.dispatch(actor,cleanerLobbyStain.id,message.op)
  }
 })
}
