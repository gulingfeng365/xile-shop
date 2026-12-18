// Isolated bridge only. No production import, route, wallet, payroll, or storage.
import {cleanerFirm,cleanerRole} from '../site/city2d-jobs.js';
import {createCleanerLobbyWorkOrderFixture,cleanerLobbyStain} from './cleaner-lobby-work-order-fixture.mjs';

const fail=code=>({ok:false,code});
export function createCleanerLobbyShiftEvidence(readIsolatedCurrentShift){
 const base=createCleanerLobbyWorkOrderFixture(),target=cleanerLobbyStain;
 let booking=null,completion=null;
 async function current(actor){
  if(typeof actor!=='string'||!actor)return null;
  const p=await readIsolatedCurrentShift(actor);
  if(!p||p.firm!==cleanerFirm||p.role!==cleanerRole||p.active!==true||
   typeof p.startReceipt!=='string'||!p.startReceipt||!Number.isSafeInteger(p.startVersion)||
   p.startVersion<=0)return null;
  return p;
 }
 async function select(actor){
  const p=await current(actor);if(!p)return null;
  if(booking)return booking.actor===actor&&booking.startReceipt===p.startReceipt&&booking.startVersion===p.startVersion?booking:null;
  const handle=base.issueTestRole({firm:p.firm,role:p.role,activeShift:true});
  return booking={actor,handle,startReceipt:p.startReceipt,startVersion:p.startVersion,observedAt:null};
 }
 return Object.freeze({
  project:room=>base.project(room),
  async sample(actor,spot){
   const bind=await select(actor);if(!bind)return fail('no-active-isolated-shift');
   const reply=base.sampleByController(bind.handle,spot);
   if(reply.ok)bind.observedAt=spot.worldMs;
   return reply;
  },
  async dispatch(actor,targetId,op){
   const bind=await select(actor);if(!bind)return fail('no-active-isolated-shift');
   const reply=base.dispatch(bind.handle,targetId,op);
   if(!reply.ok||op!=='complete')return reply;
   completion??=Object.freeze({kind:'isolated.lobby-task-completed',targetId,
    shiftReceipt:bind.startReceipt,shiftVersion:bind.startVersion,completedAt:bind.observedAt});
   return {...reply,receipt:completion};
  }
 });
}
