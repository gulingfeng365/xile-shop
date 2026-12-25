import test from 'node:test';
import assert from 'node:assert/strict';
import {create,act} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {surveyLine,fleet} from '../../site/city2d-apricot-network.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
import {createDispatch} from './world63-bus-dispatch.mjs';
import {clinicEvent,lessonEvent,policeCaseEvent,busRunEvent,readOccupationServiceEvent} from './world63-occupation-service-event.mjs';
assert.equal(process.env.CITY_NATIONAL,'1');const now=13e6,start=now-1e6;
function fixture(sector,event,extra={}){
 const stamp={epochId:'test',worldVersion:4},person={id:'civic-'+5*sector,cid:'fixture-cid:'+sector,generation:2},unit=event.employerId;
 const duty={ok:true,...stamp,...person,sector,roleKey:'base:0',room:event.room??'street',city:0,x:event.position?.[0]??430,y:event.position?.[1]??215,employerId:unit,assignmentRevision:7,employerRevision:8,shiftStart:start,sampleWorldMs:now,intent:'work',state:'working',sceneRevision:31,confirmedOnDuty:!event.field};
 const proof={...stamp,...person,source:'service-owner',principalKind:'npc',employerId:unit,roleKey:duty.roleKey,assignmentRevision:7,employerRevision:8,shiftStart:start,kind:event.kind,reference:event.reference,receiptId:'isolated receipt',performedAt:event.at,...extra};
 const head={...stamp,worldMs:now,sceneRevision:31},record={...stamp,source:'service-owner',event};
 const readers={readHead:async()=>head,readPerformer:async()=>proof,readEvent:async()=>record};
 return {duty,proof,readers,result:(p={},d={},r={})=>readOccupationServiceEvent({...duty,...d},event.kind,{...readers,readPerformer:()=>({...proof,...p}),...r})};
}
test('use actual clinic action and ledger command shape; patient debit/visit is not clinician employment or a wage receipt',async()=>{
 const state=create(now),firm=4,actor='isolated-patient';
 state.people[actor]={...newBlankPlayer(),health:50};state.firms[firm].stock=3;
 const cmd={type:'clinic',firm,request:'qa-clinic-1'},debit=act(state,actor,cmd,null,null);
 assert.equal(debit,-12);assert.equal(state.people[actor].health,85);assert.equal(state.firms[firm].stock,2);
 const receipt={command:JSON.stringify(cmd),request_id:cmd.request,actor,world_ms:now,version:4,delta:debit};
 const u={id:'clinic:0',sector:4,city:0,firmIndex:4,confirmed:true,receiptId:cmd.request,room:'district-0-4:1'},event=clinicEvent(receipt,u);assert.ok(event);
 const f=fixture(4,event,{participation:'clinician'}),ok=await f.result();assert.equal(ok.ok,true);assert.equal(ok.payable,false);assert.equal(ok.completedShift,false);assert.ok(!JSON.stringify(ok).includes(actor));
 assert.equal((await f.result({participation:'patient'})).ok,false);assert.equal((await f.result({principalKind:'player'})).ok,false);assert.equal((await f.result({},{confirmedOnDuty:false})).ok,false);
 assert.equal((await f.result({},{confirmedOnDuty:false},{readEvent:()=>({epochId:'test',worldVersion:4,source:'service-owner',event:{...event,field:true}})})).ok,false);
 assert.equal(clinicEvent({...receipt,command:'clinic'},u),null);assert.equal(clinicEvent(receipt,{...u,firmIndex:16}),null);
 assert.equal((await readOccupationServiceEvent(f.duty,'clinic',{...f.readers,readPerformer:()=>null})).code,'performer-not-proven');
});
test('real classroom starts via normal join; an attendee or a generic drawn teacher does not become a verified instructor',async()=>{
 const state=create(now-500),spot={room:'district-0-5:2',x:193,y:248};
 act(state,'isolated-student',{type:'lesson',city:0,choice:'join'},null,spot);
 const event=lessonEvent(state.lessons[0],{id:'university:0',sector:5,city:0},now);
 assert.equal(event.phase,'active');const f=fixture(5,event,{participation:'instructor',performedAt:now});assert.equal((await f.result()).ok,true);
 for(const p of [{participation:'attendee'},{performedAt:event.at-1},{generation:3},{reference:'another-class'},{employerRevision:6}]){
  assert.equal((await f.result(p)).ok,false);
 }
 assert.equal((await f.result({},{room:'district-0-5:1'})).ok,false);
 assert.equal((await readOccupationServiceEvent(f.duty,'lesson',{...f.readers,readPerformer:()=>null})).ok,false);
});
test('police official actorScope tuple, active response and exact officer at scene; interrupted/released/expired call cannot count',async()=>{
 const unit={id:'police:0',city:0,sector:1},id='civic-5',cid='fixture-cid:1',call={at:now-1100,number:17,location:{room:'street',x:1200,y:3300},dispatch:{principalKind:'npc',actor:id,actorScope:[2,cid],dispatchAt:now-900,departedAt:now-700,arrivedAt:now-300,until:now+90000}};
 const e=policeCaseEvent(call,unit,now);assert.ok(e);const f=fixture(1,e,{participation:'responder',reachedAt:call.dispatch.arrivedAt,verifiedAtScene:true,sceneRevision:31});
 assert.equal((await f.result()).ok,true);assert.equal((await f.result({},{x:1800})).ok,false);
 // R466 legal.mjs stores dispatch.actor as a player UID in people; an equal
 // textual NPC id must not change that principal's type.
 const player=policeCaseEvent({...call,dispatch:{...call.dispatch,principalKind:undefined}},unit,now);assert.equal(player.responder.kind,'player');
 assert.equal((await f.result({}, {},{readEvent:()=>({epochId:'test',worldVersion:4,source:'service-owner',event:player})})).ok,false);
 for(const p of [{principalKind:'player'},{id:'civic-7'},{reachedAt:now-900},{sceneRevision:1}]){
  assert.equal((await f.result(p)).ok,false);
 }
 assert.equal(policeCaseEvent({...call,dispatch:{...call.dispatch,interruptedAt:now-1}},unit,now),null);
 assert.equal(policeCaseEvent({...call,dispatch:{...call.dispatch,actorScope:[2,null]}},unit,now),null);
 assert.equal(policeCaseEvent({...call,dispatch:{...call.dispatch,until:now}},unit,now),null);
});
test('real map-compiled live dispatch sample; a driver seat specifically tied to this physical bus/run is required',async()=>{
 const map=expand(region(simulate(0)),0,()=>{}),g=surveyLine(map,apricotLines[0]);let item;do{item=g.next()}while(!item.done);
 const table=item.value,t=1000;assert.ok(table);const vehicle=fleet(table,t)[0].vehicleId;
 const fn=ms=>fleet(table,ms).find(b=>b.vehicleId===vehicle);
 const b=fn(t);const dispatch=createDispatch({routes:[fn],nodes:[],initialMs:t});const sample=dispatch.read(b.route);
 const unit={id:'depot:0',city:0,sector:8,route:b.route,vehicleId:b.vehicleId,cycle:b.cycle,runId:'isolated-run:'+b.vehicleId+':'+b.cycle};
 assert.notEqual(b.route,b.vehicleId);assert.equal(busRunEvent({...sample,vehicleId:undefined},unit,{worldMs:now,motionMs:t}),null);
 assert.equal(busRunEvent(sample,{...unit,cycle:b.cycle+1},{worldMs:now,motionMs:t}),null);
 const e=busRunEvent(sample,unit,{worldMs:now,motionMs:t});assert.ok(e);
 const f=fixture(8,e,{participation:'driver',verifiedDriverSeat:true,seatOccupancyId:'pilot-driver-seat',vehicle:e.vehicle,route:e.route,room:'street',sceneRevision:31});
 assert.equal((await f.result()).ok,true);
 for(const p of [{participation:'passenger'},{vehicle:'wrong'},{route:'other'},{verifiedDriverSeat:false},{seatOccupancyId:''}])assert.equal((await f.result(p)).ok,false);
 assert.equal((await f.result({},{x:e.position[0]+100})).ok,false);assert.equal((await f.result({},{x:NaN})).ok,false);
 assert.equal(busRunEvent(sample,unit,{worldMs:now,motionMs:t+5}),null);
});
