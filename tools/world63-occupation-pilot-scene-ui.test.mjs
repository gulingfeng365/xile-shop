import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeOccupationPilot,normalizeOccupationPilotScene,createOccupationPilotClient} from '../site/city2d-occupation-pilot.js';
import {patchOccupationPilotSceneUI} from './world63-occupation-pilot-scene-ui-patch.mjs';
const id='local-8350-10885-0';
const scene={localId:id,phase:'street',room:'street',position:[123,456],walkedMetres:11.2,routeMetres:72.82,waitMs:500,seq:2,crossedDoors:1,
 sceneRevision:8,confirmedOnDuty:false,waitingForShift:false,scheduledNow:true,clock:'private-discrete-test-clock',formal:false,externalTrafficSimulated:false};
const actor=(a={})=>({ok:true,formal:false,localId:id,name:'隔离试点居民',state:'employed-in-pilot',offer:null,actualWagesPaid:0,...a});
const packet=(a,caps)=>({scope:'isolated-nonplayer-v1',formal:false,synthetic:true,ok:true,capabilities:caps,actors:[a]});
test('scene capabilities require both actual per actor and aggregate authority, plus phase',()=>{
 for(const [s,caps,expected] of [[null,['start-commute'],['start-commute']],[scene,['advance-commute'],['advance-commute']],
 [{...scene,phase:'arrived'},['check-in'],['check-in']],[{...scene,phase:'arrived',confirmedOnDuty:true},['check-in','perform-service'],[]],
 [{...scene,phase:'street'},['check-in','start-commute','perform-service'],[]]]){
  const v=normalizeOccupationPilot(packet(actor({scene:s,capabilities:caps}),caps));assert.deepEqual(v.actors[0].actions,expected);
 }
 assert.deepEqual(normalizeOccupationPilot(packet(actor({scene,capabilities:[]}),['advance-commute'])).actors[0].actions,[]);
 assert.deepEqual(normalizeOccupationPilot(packet(actor({scene,capabilities:['advance-commute']}),[])).actors[0].actions,[]);
});
test('malformed or wrong-actor scene cannot create a movement control or attendance fact',()=>{
 for(const s of [{...scene,localId:'local-8350-10885-1'},{...scene,confirmedOnDuty:true},{...scene,clock:'formal'},
 {...scene,walkedMetres:100},{...scene,seq:2.1},{...scene,externalTrafficSimulated:true},{...scene,position:[123,Infinity]}]){
  const v=normalizeOccupationPilot(packet(actor({scene:s,capabilities:['advance-commute']}),['advance-commute']));
  assert.equal(v.actors[0].scene,null);assert.deepEqual(v.actors[0].actions,[]);
 }
 const v=normalizeOccupationPilotScene(scene,id);assert.deepEqual(v.position,[123,456]);assert.equal(v.walked,11.2);assert.equal(v.waitMs,500);assert.equal(v.seq,2);assert.equal(v.onDuty,false);
});
test('scene actions send explicit action, requestId, selection only',async()=>{
 const calls=[],client=createOccupationPilotClient(async(url,options)=>{calls.push(JSON.parse(options.body));return new Response('{}')});
 for(const action of ['start-commute','advance-commute','wait-for-shift','check-in']){
  await client.perform(action,id,'pilot-step-00000000000001');
 }
 assert.equal(calls.length,4);
 assert.deepEqual(calls.map(x=>Object.keys(x).sort()),Array(4).fill(['action','requestId','selection']));
 await assert.rejects(client.perform('perform-service',id,'pilot-step-00000000000001'),/invalid request/);
 assert.equal(calls.length,4);
});
test('early arrival permits only bounded wait, scheduled arrival only check-in, unknown cannot sign in',()=>{
 const early={...scene,phase:'arrived',waitingForShift:true,scheduledNow:false};
 const both=['wait-for-shift','check-in'];
 const make=(s,local=both,global=both)=>normalizeOccupationPilot(packet(actor({scene:s,capabilities:local}),global)).actors[0];
 assert.deepEqual(make(early).actions,['wait-for-shift']);
 assert.deepEqual(make({...early,waitingForShift:false,scheduledNow:true}).actions,['check-in']);
 assert.deepEqual(make({...early,waitingForShift:false,scheduledNow:null}).actions,[]);
 assert.deepEqual(make({...early,waitingForShift:true,scheduledNow:true}).actions,[]);
 assert.deepEqual(make(early,['check-in']).actions,[]);
 assert.deepEqual(make(early,both,['check-in']).actions,[]);
 assert.equal(make(early).scene.waitingForShift,true);
});
if(process.env.XILE_POP_PILOT_UI_V1)test('patch changes cache key only, all production route/header bytes retained',()=>{
 const old=readFileSync(process.env.XILE_POP_PILOT_UI_V1,'utf8'),next=patchOccupationPilotSceneUI(old);
 assert.equal(next.replace('city2d-occupation-pilot.js?v=world63-pop-pilot-v2','city2d-occupation-pilot.js?v=world63-pop-pilot-v1'),old);
 assert.throws(()=>patchOccupationPilotSceneUI(next),/anchor/);
});
