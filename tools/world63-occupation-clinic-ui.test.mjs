import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeClinicPilot,normalizeClinicOwner,createClinicPilotClient,confirmClinicAction,runClinicJourney,clinicBatchLimit} from '../site/city2d-occupation-clinic-pilot.js';
const id='local-10631-10691-0',patientId='local-10631-10692-0',scope='isolated-nonplayer-v1';
function view(phase='arrived'){
 const arrived=phase==='arrived',none=phase==='not-started';
 return {ok:true,formal:false,scope,doctorSelection:id,capabilities:none?['patient-start']:arrived?['care']:['patient-step'],carePrice:12,
 clinic:{ok:true,formal:false,clock:'private-discrete-test-clock',service:null,
 doctor:{localId:id,room:'district-1-4:1',x:420,y:250,confirmedOnDuty:true},
 patient:{localId:patientId,phase,room:none?null:arrived?'district-1-4:1':'street',x:none?null:arrived?420:120,y:none?null:arrived?290:220,walkedMetres:none?0:arrived?75:24,health:50,energy:40,balance:100},
 unit:{employerId:'pilot:hospital',stock:2,cash:0,currency:'联邦币',ledger:'isolated-clinic-only'}}}
}
test('requires exact isolated clock and distinct patient, verified doctor and local-only ledger',()=>{
 for(const mutate of [x=>x.scope='formal',x=>x.clinic.formal=true,x=>x.clinic.clock='real',x=>x.clinic.patient.localId=id,
  x=>x.clinic.doctor.confirmedOnDuty=false,x=>x.clinic.unit.ledger='formal',x=>x.clinic.patient.health=200,
  x=>x.clinic.patient.x=x.clinic.doctor.x,x=>{x.clinic.patient.x=420;x.clinic.patient.y=250},
  x=>x.clinic.patient.walkedMetres=NaN,x=>x.capabilities=['care','care'],x=>x.capabilities=['unimplemented']].filter((_,i)=>i!==7)){
  const v=view();mutate(v);assert.equal(normalizeClinicPilot(v),null)
 }
});
test('does not infer actions from view; requires quote and available stock, exact phase',()=>{
 const v=view();v.capabilities=[];assert.deepEqual(normalizeClinicPilot(v).actions,[]);
 v.capabilities=['care'];delete v.carePrice;assert.deepEqual(normalizeClinicPilot(v).actions,[]);
 v.carePrice=12;v.clinic.patient.balance=11;assert.deepEqual(normalizeClinicPilot(v).actions,[]);
 v.clinic.patient.balance=100;v.clinic.unit.stock=0;assert.deepEqual(normalizeClinicPilot(v).actions,[]);
 const walking=view('street');walking.capabilities=['care','patient-start'];assert.deepEqual(normalizeClinicPilot(walking).actions,[])
});
test('confirm receipt only on actual persisted fee, stock and clinic cash/recovery',()=>{
 const before=normalizeClinicPilot(view()),v=view();v.clinic.patient.health=85;v.clinic.patient.energy=80;v.clinic.patient.balance=88;
 v.clinic.unit.cash=12;v.clinic.unit.stock=1;
 const after=normalizeClinicPilot(v);v.clinic.service={label:'接诊',price:12,paidWage:false,completedShift:false};
 const r=normalizeClinicOwner(v.clinic,id);assert.ok(confirmClinicAction(before,after,'care',r));
 for(const bad of [{...r,unit:{...r.unit,cash:11}},{...r,patient:{...r.patient,balance:99}},{...r,service:null},{...r,service:{...r.service,price:11}}])assert.equal(confirmClinicAction(before,after,'care',bad),false)
});
test('only explicit same-origin endpoint, exact POST contract, no client-supplied money/medical proof',async()=>{
 for(const endpoint of ['https://example.com/api/world/world63/pop-clinic','//error','/api/world/world63/pop-clinic?fake=1','/api/world/world63/../pop-clinic'])assert.throws(()=>createClinicPilotClient({endpoint}));
 const calls=[],client=createClinicPilotClient({endpoint:'/api/world/world63/pop-clinic',send:async(path,req)=>{
  calls.push({path,req});return {status:200,json:async()=>req.method==='POST'?{ok:true,scope,clinic:view().clinic}:view()}
 }});
 assert.ok(await client.read());assert.ok((await client.perform('care',id,'request-0000000000')).accepted);
 assert.deepEqual(JSON.parse(calls[1].req.body),{action:'care',selection:id,requestId:'request-0000000000'});
 assert.equal(calls[1].req.redirect,'error');await assert.rejects(client.perform('care','forged','request-0000000000'))
});
function runner(mode){
 let calls=[],count=0,stop=false;
 const make=()=>{const v=view('street');v.clinic.patient.walkedMetres=count;v.clinic.patient.x=count;return normalizeClinicPilot(v)};
 const client={read:async()=>{calls.push('get');return make()},perform:async(op,selection,req)=>{
  calls.push(op);assert.equal(op,'patient-step');assert.equal(selection,id);
  if(mode!=='no-progress')count++;
  if(mode==='disconnect')return {status:0};
  return {status:200,accepted:true,receipt:make()};
 }};
 return {client,calls,get count(){return count},get stopped(){return stop},stop(){stop=true}}
}
test('bounded walking only, GET after every POST, no hidden care',async()=>{
 const x=runner(),result=await runClinicJourney({client:x.client,selection:id,uuid:()=>String(x.count),pause:async()=>{}});
 assert.equal(result.completed,clinicBatchLimit);assert.equal(x.count,clinicBatchLimit);
 assert.deepEqual(x.calls,['get',...Array.from({length:clinicBatchLimit},()=>['patient-step','get']).flat()]);
});
test('stop before submission, no hidden follow-up; uncertain receipt preserves same ID',async()=>{
 const x=runner(),r=await runClinicJourney({client:x.client,selection:id,uuid:()=>String(x.count),canContinue:()=>!x.stopped,pause:async()=>{},update:state=>{if(state.completed===2)x.stop()}});
 assert.equal(r.completed,2);assert.equal(x.count,2);
 const y=runner('disconnect'),unknown=await runClinicJourney({client:y.client,selection:id,uuid:()=> 'request-0000000000',pause:async()=>{}});
 assert.equal(unknown.completed,0);assert.equal(unknown.pending.requestId,'request-0000000000');assert.equal(y.count,1);
});
test('no motion progress stops and never invents physics state',async()=>{
 const x=runner('no-progress'),r=await runClinicJourney({client:x.client,selection:id,uuid:()=> 'request-0000000000',pause:async()=>{}});
 assert.equal(r.completed,0);assert.equal(r.reason,'unconfirmed');assert.equal(x.calls.filter(c=>c==='patient-step').length,1)
});
