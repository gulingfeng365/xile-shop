import assert from 'node:assert/strict';
import {openCampusPayroll} from '../development/society/world63-academic-service-campus-payroll.mjs';
import {campusPayrollTemplate,campusPayrollGuards} from './xl32-g08-campus-payroll-template.mjs';

export const schoolPayTemplate={template:campusPayrollTemplate,guards:campusPayrollGuards};
const ok=r=>{assert.equal(r?.ok,true,JSON.stringify(r));return r};
const fiscal=`SELECT revision,json_extract(body,'$.openingFunds') opening,
 json_extract(body,'$.employers[0].balance') employer,json_extract(body,'$.employers[0].wagesPaid') paid,
 json_extract(body,'$.wallets[0].balance') wallet,json_array_length(body,'$.shifts') shifts,
 json_extract(body,'$.shifts[0].status') status,
 (SELECT count(*) FROM pop_pilot_work_interval) intervals,
 (SELECT sum(end_ms-start_ms) FROM pop_pilot_work_interval) measured,
 (SELECT count(*) FROM pop_pilot_economy_receipts WHERE kind='settle') settlements
 FROM pop_pilot_economy_head`;

export async function schoolPayCase(f,workplaces,enabled){
 const {map,slot,site,instructor,scope,head,one}=f,{assignment:a,proof,v}=instructor,slotId=slot.id;
 let changed={},calls=0,revokeAt=0,dismissedAfterMark=null;
 const readPermit=async(h,t)=>{
  calls++;
  assert.equal(t.slotId,slotId);assert.equal(t.assignmentId,a.assignmentId);
  assert.equal(t.actorIndex,v.actorIndex);assert.equal(t.cid,a.cid);assert.equal(t.selection,v.localId);
  assert.equal(t.generation,a.generation);assert.equal(t.assignmentRevision,a.assignmentRevision);
  assert.equal(t.roleKey,a.roleKey);assert.equal(t.shiftStart,proof.shiftStart);
  assert.equal(t.stationId,site.staff.id);assert.equal(t.seatId,site.student.id);
  return {...h,...t,source:'authorized-campus-payroll',approved:true,formal:false,synthetic:true,
   stationConfirmed:true,funded:true,qualified:true,expiresAt:h.worldMs+3600000,
   receipt:'approved-'+slotId,dismissedAfterMark,...changed,...calls===revokeAt?{approved:false}:{}};
 };
 const args={db:f.f.db,scope,map,workplaces,slotId,readPermit};
 const payroll=()=>openCampusPayroll(args);
 if(!enabled){
  // Original stores lack the opt-in lesson reader. Do not modify or
  // attempt to initialize them, even if they contain a valid check-in.
  assert.equal((await payroll().view()).ok,false);assert.equal(calls,0);return null;
 }
 const inspect=()=>one(fiscal);
 const view=async()=>ok(await payroll().view());
 const initial=await inspect();
 assert.equal(initial.opening,100);assert.equal(initial.employer,100);assert.equal(initial.wallet,0);
 assert.equal(initial.shifts,0);assert.equal(initial.intervals,0);
 assert.equal((await head()).worldMs,proof.shiftStart);
 assert.deepEqual((await view()).capabilities,['hold-shift']);
 assert.throws(()=>openCampusPayroll({...args,scope:{...scope,pilotId:'trial-academic-city2'}}));
 const reserve={action:'hold-shift',requestId:'school-wage-reserve'};
 const early={action:'settle-wage',requestId:'school-early-wage'};
 const denied=async q=>assert.equal((await payroll().act(q)).ok,false);
 for(const invalid of [{approved:false},{formal:true},{stationConfirmed:false},{funded:false},{qualified:false},
  {actorIndex:999},{assignmentRevision:0},{cid:'other'},{slotId:'other'},{worldVersion:0},{expiresAt:0}]){
  changed=invalid;await denied(reserve);
 }
 changed={};revokeAt=calls+2;await denied(reserve);assert.equal(calls,revokeAt);revokeAt=0;
 await denied({...reserve,wage:999});await denied({...reserve,selection:v.localId});await denied(early);
 assert.deepEqual(await inspect(),initial);
 const held=ok(await payroll().act(reserve));
 assert.equal(held.wageReserved,a.wagePerShift);assert.equal(held.paid,0);assert.equal(held.replayed,false);
 f.f.open?.();assert.equal(ok(await payroll().act(reserve)).replayed,true);
 await denied({...reserve,requestId:'school-repeat-reserve'});
 const locked=await inspect();
 assert.equal(locked.shifts,1);assert.equal(locked.status,'held');assert.equal(locked.paid,0);assert.equal(locked.wallet,0);
 let index=0;
 const key=()=>({action:'advance-work',requestId:'school-work-step-'+index});
 async function step(){
  const q=key(),result=ok(await payroll().act(q));
  assert.equal(result.steppedMs,600000);assert.equal(result.paid,0);assert.equal(result.replayed,false);
  if(index===1||index===7){
   const before=await head();
   f.f.open?.();assert.equal(ok(await payroll().act(q)).replayed,true);
   assert.deepEqual(await head(),before);
  }
  index++;
 }
 const deniedStep=async()=>{const before=await head();await denied(key());assert.deepEqual(await head(),before)};
 changed={expiresAt:proof.shiftStart+500000};await deniedStep();changed={};
 for(let n=0;n<6;n++)await step();
 assert.equal((await head()).worldMs,slot.startMs);
 await deniedStep();await denied(early);
 assert.equal(await payroll().teachingIntervals(),null);
 return {step,deniedStep,intervals:()=>payroll().teachingIntervals(),
  async dismiss(mark){
   await deniedStep();dismissedAfterMark='unrelated-mark';await deniedStep();
   dismissedAfterMark=mark;
  },
  async finish(retrySteps){
   assert.equal(index,6+Math.ceil(site.minutes/10)+retrySteps);
   await denied(early);
   const event=await one('SELECT count(*) n FROM pop_pilot_work_academic_event');assert.equal(event.n,1);
   changed={funded:false};await deniedStep();changed={};
   for(;index<24;)await step();
   await deniedStep();
   const ready=await view();
   assert.equal(ready.workedMs,14400000);assert.equal(ready.verifiedIntervals,24);
   assert.deepEqual(ready.capabilities,['settle-wage']);
   const covered=await inspect();
   assert.equal(covered.status,'held');assert.equal(covered.wallet,0);assert.equal(covered.measured,14400000);
   const settlement={action:'settle-wage',requestId:'school-wage-payday'};
   changed={approved:false};await denied(settlement);changed={};assert.deepEqual(await inspect(),covered);
   const rivals=[settlement,{...settlement,requestId:'school-wage-other'}];
   const results=await Promise.all(rivals.map(q=>payroll().act(q)));
   const winner=results.findIndex(r=>r.ok);
   assert.equal(results.filter(r=>r.ok).length,1,JSON.stringify(results));
   assert.equal(results[winner].paid,a.wagePerShift);assert.equal(results[winner].replayed,false);
   f.f.open?.();
   const saved=await inspect(),again=ok(await payroll().act(rivals[winner]));
   assert.equal(again.replayed,true);assert.equal(again.paid,a.wagePerShift);
   changed={approved:false};await denied(rivals[winner]);changed={};
   await denied(rivals[1-winner]);assert.deepEqual(await inspect(),saved);
   assert.equal(saved.shifts,1);assert.equal(saved.status,'paid');assert.equal(saved.settlements,1);
   assert.equal(saved.paid,a.wagePerShift);assert.equal(saved.wallet,a.wagePerShift);
   assert.equal(saved.employer+saved.wallet,saved.opening);assert.equal(saved.intervals,24);
   return {measured:saved.measured,intervals:saved.intervals,settlements:saved.settlements,retrySteps,
    wage:saved.paid,employer:saved.employer,wallet:saved.wallet};
  }};
}
