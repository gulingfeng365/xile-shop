import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeOccupationPilot,normalizePilotAcademic,normalizePilotPayroll,runOccupationPilotStage,pilotStageLimits,createOccupationPilotClient} from '../site/city2d-occupation-pilot.js';
const id='local-8350-10885-0',studentId='local-8355-10888-21';
const teacher={localId:id,phase:'classroom-ready',room:'district-2-5:2',x:420,y:250,walkedMetres:74,visitedRooms:['home','street','district-2-5:1','district-2-5:2']};
const student={localId:studentId,phase:'arrived',room:'district-2-5:2',x:193,y:248,walkedMetres:109,visitedRooms:['home','street','district-2-5:1','district-2-5:2']};
const academic={ok:true,formal:false,clock:'private-discrete-test-clock',worldMs:10000000,motionMs:500000,sceneRevision:10,teacher,student,
 lesson:null,payable:false,completedShift:false,capabilities:{'prepare-class':false,'advance-teacher':false,'start-student':false,'advance-student':false,'perform-lesson':true}};
const payroll={ok:true,formal:false,stage:'funded-test-shift',remainingMs:3600000,workedMs:10800000,verifiedIntervals:18,paid:0,capabilities:['advance-work']};
const actor=(a={})=>({ok:true,formal:false,localId:id,name:'试点教师',state:'employed-in-pilot',jobLabel:'教师',actualWagesPaid:0,academic,payroll,capabilities:['perform-lesson','advance-work'],...a});
const packet=(a,capabilities)=>({ok:true,formal:false,synthetic:true,scope:'isolated-nonplayer-v1',actors:[a],capabilities});
test('actual academic/payroll fields stay separate; no claim that elapsed class or advance is payment',()=>{
 const v=normalizeOccupationPilot(packet(actor(),['perform-lesson','advance-work']));
 assert.deepEqual(v.actors[0].actions,['perform-lesson','advance-work']);
 assert.equal(v.actors[0].academic.student.room,'district-2-5:2');assert.deepEqual(v.actors[0].academic.student.position,[193,248]);
 assert.equal(v.actors[0].payroll.remainingMs,3600000);assert.equal(v.actors[0].payroll.workedMs,10800000);
 const lesson={service:'授课',teacherRole:'instructor',studentRole:'attendee',startedAt:9990000,endsAt:13590000,phase:'active',completed:false,payable:false};
 const a=normalizePilotAcademic({...academic,lesson,payable:false,completedShift:true},id);
 assert.equal(a.lesson.completed,false);assert.equal(a.lesson.phase,'active');assert.equal(a.completedShift,true);
 assert.equal(normalizePilotPayroll({...payroll,paid:12}).paid,12);
});
test('only same actor, known active private mode and both server capability sets enable actions',()=>{
 const cases=[
  [actor({capabilities:[]}),['perform-lesson','advance-work'],[]],
  [actor(),['advance-work'],['advance-work']],
  [actor({academic:{...academic,teacher:{...teacher,localId:studentId}}}),['advance-work','perform-lesson'],['advance-work']],
  [actor({academic:{...academic,student:null}}),['advance-work','perform-lesson'],['advance-work']],
  [actor({payroll:{...payroll,formal:true}}),['advance-work','perform-lesson'],['perform-lesson']],
  [actor({payroll:{...payroll,stage:'test-wage-paid',paid:12,capabilities:['settle-wage']},capabilities:['settle-wage']}),['settle-wage'],[]],
  [actor({payroll:{...payroll,remainingMs:0,capabilities:['advance-work']},academic:null}),['advance-work'],[]],
  [actor({academic:null,payroll:{...payroll,stage:'eligible-for-isolated-wage',remainingMs:0,paid:0,capabilities:['settle-wage']},capabilities:['settle-wage']}),['settle-wage'],['settle-wage']]
 ];
 for(const [a,caps,expected] of cases)assert.deepEqual(normalizeOccupationPilot(packet(a,caps)).actors[0].actions,expected);
 assert.equal(normalizePilotAcademic({...academic,clock:'formal-clock'},id),null);
 assert.equal(normalizePilotPayroll({...payroll,formal:true}),null);
});
const view=(action,n=0,end=Infinity)=>({actors:[{id,actions:n>=end?[]:[action],
 payroll:{remainingMs:Math.max(0,28800000-n*600000),workedMs:n*600000,verifiedIntervals:n,stage:'funded-test-shift'},
 academic:{worldMs:n*8000,motionMs:n*8000,revision:n,teacher:{phase:'teaching-transit'},student:{phase:'street'}}}]});
const accepted={status:200,accepted:true};
function fixture(action,{end=Infinity,stopAfter=Infinity}={}){
 let n=0,calls=[],reads=0,keep=true,updates=[];
 return {calls,updates,get n(){return n},get reads(){return reads},opts:{selection:id,action,uuid:()=>String(calls.length+1).padStart(18,'0'),
  read:async()=>{reads++;return view(action,n,end)},
  perform:async(op,selection,requestId)=>{calls.push({op,selection,requestId});n++;return accepted},
  canContinue:()=>keep,pause:async()=>{},onUpdate:r=>{updates.push(r);if(r.completed>=stopAfter)keep=false}}};
}
test('bounded stage progression: exactly 18/48/8 accepted steps, each followed by a fresh read, unique requests',async()=>{
 for(const [op,limit] of Object.entries(pilotStageLimits)){
  const f=fixture(op);
  const r=await runOccupationPilotStage(f.opts);
  assert.equal(r.completed,limit,op);assert.equal(r.reason,'limit');assert.equal(f.calls.length,limit);
  assert.equal(f.reads,limit+1);assert.equal(new Set(f.calls.map(c=>c.requestId)).size,limit);
  assert.ok(f.calls.every(c=>c.selection===id&&c.op===op));
 }
});
test('stop and server capability termination never launch extra step; no automatic settlement',async()=>{
 const a=fixture('advance-work',{stopAfter:2}),r=await runOccupationPilotStage(a.opts);assert.equal(r.completed,2);assert.equal(a.calls.length,2);assert.equal(r.reason,'stopped');
 const b=fixture('advance-teacher',{end:4}),q=await runOccupationPilotStage(b.opts);assert.equal(q.completed,4);assert.equal(q.reason,'stage-ended');assert.equal(b.calls.length,4);
 for(const op of ['hold-shift','start-student','prepare-class','perform-lesson','settle-wage','constructor']){
  await assert.rejects(runOccupationPilotStage({...a.opts,action:op}),/unsupported/);
 }
});
test('ambiguous or unchanged response stops with same pending request; missing actor is not counted',async()=>{
 const a=fixture('advance-student'),opts={...a.opts,perform:async(op,selection,requestId)=>{a.calls.push({op,selection,requestId});return {status:503}}};
 const r=await runOccupationPilotStage(opts);assert.equal(r.completed,0);assert.equal(r.reason,'unconfirmed');assert.equal(r.pending.requestId,a.calls[0].requestId);assert.equal(a.calls.length,1);assert.equal(a.reads,2);
 const b=fixture('advance-work');const q=await runOccupationPilotStage({...b.opts,perform:async()=>accepted});
 assert.equal(q.completed,0);assert.equal(q.reason,'unconfirmed');assert.ok(q.pending);
 let reads=0;
 const c=await runOccupationPilotStage({...b.opts,read:async()=>++reads===1?view('advance-work',0):{actors:[]},perform:async()=>accepted});
 assert.equal(c.completed,0);
});
test('new stage capability stops at current real step and no untrusted fields in POST',async()=>{
 let n=0;
 const r=await runOccupationPilotStage({selection:id,action:'advance-work',read:async()=>{
  const v=view('advance-work',n);if(n)v.actors[0].actions.push('start-student');return v;
 },perform:async()=>{n++;return accepted},uuid:()=>String(n).padStart(18,'0'),pause:async()=>{}});
 assert.equal(r.completed,1);assert.equal(r.reason,'next-phase');
 const calls=[],client=createOccupationPilotClient(async(url,options)=>{calls.push(JSON.parse(options.body));return new Response(JSON.stringify({pilot:{ok:true,formal:false}}))});
 for(const op of ['advance-work','advance-teacher','advance-student','hold-shift','prepare-class','start-student','perform-lesson','settle-wage']){
  assert.equal((await client.perform(op,id,'pilot-request-00000000001')).accepted,true);
 }
 assert.ok(calls.every(c=>JSON.stringify(Object.keys(c).sort())===JSON.stringify(['action','requestId','selection'])));
});

test('academic authority may expire after the shift without hiding independent payroll or claiming class completion',()=>{
 const caps=['settle-wage'],expired={ok:false,formal:false,code:'academic-authority-unavailable'};
 const a=normalizeOccupationPilot(packet(actor({academic:expired,payroll:{ok:true,formal:false,stage:'eligible-for-isolated-wage',workedMs:14400000,verifiedIntervals:72,capabilities:caps},capabilities:caps}),caps)).actors[0];
 assert.equal(a.academic,null);assert.deepEqual(a.actions,['settle-wage']);assert.equal(a.payroll.workedMs,14400000);
 const paid=normalizeOccupationPilot(packet(actor({academic:expired,actualWagesPaid:0,payroll:{ok:true,formal:false,stage:'test-wage-paid',paid:12,capabilities:[]},capabilities:[]}),[])).actors[0];
 assert.equal(paid.payroll.paid,12);assert.deepEqual(paid.actions,[]);assert.equal(paid.academic,null);
});

test('historical classroom is read-only after duty ends; an active real class is not declared complete or current duty',()=>{
 const lesson={service:'授课',teacherRole:'instructor',studentRole:'attendee',startedAt:9990000,endsAt:13590000,phase:'active',completed:false,payable:false};
 const historical={...academic,teacher:{...teacher,phase:'teaching'},lesson,historicalOnly:true,currentDuty:false,
  capabilities:{'perform-lesson':true,'advance-teacher':true}};
 const caps=['perform-lesson','advance-teacher','settle-wage'];
 const v=normalizeOccupationPilot(packet(actor({academic:historical,payroll:{ok:true,formal:false,stage:'eligible-for-isolated-wage',capabilities:['settle-wage']},capabilities:caps}),caps)).actors[0];
 assert.equal(v.academic.historicalOnly,true);assert.equal(v.academic.currentDuty,false);
 assert.equal(v.academic.lesson.phase,'active');assert.equal(v.academic.lesson.completed,false);
 assert.deepEqual(v.actions,['settle-wage']);
 assert.equal(normalizePilotAcademic({...historical,currentDuty:true},id),null);
});
