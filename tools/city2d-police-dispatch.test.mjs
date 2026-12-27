import test from 'node:test';
import assert from 'node:assert/strict';
import {create,act} from '../development/society/model.mjs';
import {guest,sandbox} from '../development/society/preview.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {address} from '../site/city2d-jobs.js';
import {normalizeMapPoliceDesk} from '../site/city2d-pocket.js';
import {pathToFileURL} from 'node:url';
import {streetTop,streetInset} from '../site/city2d-grid.js';

test('authenticated formal Worker + SQLite: one local officer takes a call through actual presence checkpoints and completes it privately',async()=>{
 const base=1700000000000,env=sandbox(),clock={worldMs:base,motionMs:1900,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',revision:3};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const [caller,officer,coworker,outsider,foreign]=await Promise.all(Array.from({length:5},()=>guest(env.db)));
 const s=create(base);
 try{
  for(const u of [caller,officer,coworker,outsider,foreign])act(s,u.id,{type:'shop',firm:6,price:18});
  for(const [u,firm,role] of [[officer,1,0],[coworker,1,1],[foreign,13,0]]){
   Object.assign(s.people[u.id],{firm,role});s.firms[firm].staff.push(u.id);
  }
  await env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
  const owner=process.env.POLICE_WORKER_BUNDLE?(await import(pathToFileURL(process.env.POLICE_WORKER_BUNDLE).href)).default:world63OwnerEntry({}),origin='https://xile-field-response.invalid',path='/api/world/world63/society';
  const request=(u,a,tail='')=>owner.fetch(new Request(origin+path+tail,{
   method:a?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+u.token},
   ...(a?{body:JSON.stringify(a)}:{})
  }),env);
  const here=(u,room,x,y)=>request(u,{room,x,y},'/presence');
  const command=(u,op,fields={},type='legal')=>request(u,{type,op,request:crypto.randomUUID(),...fields});
  const desk=async u=>{const r=await request(u,null,'?feed=police');assert.equal(r.status,200);const data=await r.json();assert.ok(normalizeMapPoliceDesk(data),'real feed must satisfy the phone UI contract');return data};
  const ok=async(p,label)=>{const r=await p;assert.equal(r.status,200,label+': '+(await r.clone().text()).slice(0,240));return r};
  const deny=async(p,label)=>assert.equal((await p).status,409,label);
  const move=t=>{clock.motionMs+=t;clock.worldMs+=t*1.5};
  const station=address(0,1),departure=[station.i*840+420,streetTop(station.j)+streetInset(station.j)+280],
   scene=[7893670,8352920];
  for(const u of [officer,coworker]){
   await ok(here(u,station.id+':1',420,250),'station');
   await ok(command(u,'now',{},'start'),'shift');
  }
  await ok(here(foreign,'district-1-1:1',420,250),'foreign station');await ok(command(foreign,'now',{},'start'),'foreign shift');
  await ok(here(caller,'street',...scene),'caller location');
  await ok(command(caller,'call',{kind:'help'}),'call');
  const queue=(await desk(officer)).reviewQueue;
  assert.equal(queue.length,1);assert.equal(queue[0].reason,'请求协助');assert.equal(queue[0].x,undefined);
  const n=queue[0].number;
  await deny(command(outsider,'dispatchCall',{number:n}),'ordinary actor cannot dispatch');
  await deny(command(foreign,'reviewCall',{number:n}),'foreign officer cannot claim');
  await deny(command(officer,'dispatchCall',{number:n}),'review first');
  await ok(command(officer,'reviewCall',{number:n}),'review');
  await deny(command(coworker,'dispatchCall',{number:n}),'another officer cannot dispatch this review');
  const assign={type:'legal',op:'dispatchCall',number:n,request:crypto.randomUUID()};
  await ok(request(officer,assign),'dispatch');
  assert.equal((await request(officer,assign).then(r=>r.json())).replay,true);
  assert.equal((await desk(caller)).call.status,'dispatch-assigned');
  const privateTask=(await desk(officer)).fieldAssignment;
  assert.deepEqual([privateTask.number,privateTask.city,privateTask.x,privateTask.y,privateTask.stage],[n,0,...scene,'assigned']);
  assert.equal((await desk(coworker)).fieldAssignment,undefined);
  assert.equal((await desk(outsider)).fieldAssignment,undefined);
  assert.equal((await desk(caller)).fieldAssignment,undefined);
  assert.equal((await desk(caller)).call.x,undefined);
  assert.equal((await request(officer).then(r=>r.json())).me.work.policeDispatch,undefined,'raw private caller id not in public view');
  assert.equal((await desk(coworker)).reviewQueue.length,0);
  await deny(command(officer,'arriveCall',{number:n}),'cannot click arrive from station');
  await deny(command(officer,'departCall',{number:n}),'cannot claim departed inside station');
  await ok(here(officer,'street',...departure),'verified street checkpoint');
  move(1000);
  await ok(command(officer,'departCall',{number:n}),'depart');
  await deny(command(officer,'now',{},'duty'),'cannot perform a second duty while dispatched');
  assert.equal((await desk(caller)).call.status,'dispatch-departed');
  await ok(here(officer,'street',...scene),'near scene');
  await deny(command(officer,'arriveCall',{number:n}),'cannot instantly cross distance');
  move(60000);
  await ok(here(officer,'street',...departure),'still at departure');
  await deny(command(officer,'arriveCall',{number:n}),'time alone cannot declare arrival');
  await ok(here(officer,'street',...scene),'fresh scene checkpoint');
  await ok(command(officer,'now',{},'pulse'),'field attendance');
  assert.equal((await readState(env.XILE_DB)).state.people[officer.id].work.offSite,false);
  const arrive={type:'legal',op:'arriveCall',number:n,request:crypto.randomUUID()};
  await ok(request(officer,arrive),'arrive');
  assert.equal((await request(officer,arrive).then(r=>r.json())).replay,true);
  assert.equal((await desk(caller)).call.status,'dispatch-arrived');
  await deny(command(coworker,'resolveCall',{number:n}),'nonassigned officer cannot resolve');
  await ok(here(officer,'street',...departure),'left scene');
  await deny(command(officer,'resolveCall',{number:n}),'cannot resolve elsewhere');
  await ok(here(officer,'street',...scene),'returned to scene');
  move(1000);
  await ok(command(officer,'resolveCall',{number:n}),'resolve');
  const closed=(await desk(caller)).call;
  assert.equal(closed.status,'dispatch-completed');
  assert.ok(closed.dispatchAt<=closed.departedAt&&closed.departedAt<=closed.arrivedAt&&closed.arrivedAt<=closed.resolvedAt);
  assert.equal((await desk(officer)).fieldAssignment,undefined);
  await deny(command(officer,'resolveCall',{number:n}),'cannot close twice');
  const state=(await readState(env.XILE_DB)).state;
  assert.equal(state.people[officer.id].work.policeDispatch,undefined);
  assert.equal(state.people[caller.id].armory?.case??null,null,'call is not proof of any violation');
  const ledger=env.db.prepare("SELECT count(*) n FROM society_receipts WHERE actor IN (?,?) AND delta<>0").get(caller.id,officer.id);
  assert.equal(ledger.n,0,'no charge or invented payment');
  // New call following cooldown; interrupted dispatch returns to the queue.
  move(180000);
  await ok(here(caller,'street',...scene),'new call presence');
  await ok(command(caller,'call',{kind:'property'}),'new call');
  await ok(here(officer,station.id+':1',420,250),'back at station');
  await ok(command(officer,'now',{},'pulse'),'return heartbeat');
  const n2=(await desk(officer)).reviewQueue[0].number;
  await ok(command(officer,'reviewCall',{number:n2}),'new review');
  await ok(command(officer,'dispatchCall',{number:n2}),'new dispatch');
  await deny(command(caller,'call',{kind:'help'}),'active call cannot be overwritten');
  await deny(command(coworker,'releaseCall',{number:n2}),'even a coworker cannot release an assigned case');
  await ok(request(officer,{leave:true},'/presence'),'position deliberately absent in fixture');
  assert.equal(env.db.prepare('SELECT seen FROM society_presence WHERE actor=?').get(officer.id)?.seen,0);
  const handover={type:'legal',op:'releaseCall',number:n2,request:crypto.randomUUID()};
  await ok(request(officer,handover),'the current assigned officer can release without presence');
  const replay=await ok(request(officer,handover),'existing idempotent handover');
  assert.equal((await replay.json()).replay,true);
  const stored=env.db.prepare('SELECT count(*) quantity, sum(delta) delta FROM society_receipts WHERE actor=? AND request_id=?').get(officer.id,handover.request);
  assert.equal(stored.quantity,1);assert.equal(stored.delta,0);
  await deny(command(officer,'releaseCall',{number:n2}),'a new request cannot repeat a completed handover');
  assert.equal((await desk(caller)).call.status,'dispatch-interrupted');
  await ok(here(coworker,station.id+':1',420,250),'coworker returns');
  await ok(command(coworker,'now',{},'pulse'),'coworker shift');
  assert.equal((await desk(coworker)).reviewQueue[0].number,n2);
  await ok(command(coworker,'reviewCall',{number:n2}),'reassign review');
  await ok(command(coworker,'dispatchCall',{number:n2}),'reassign field');
  assert.equal((await desk(caller)).call.status,'dispatch-assigned');
  // Change the synthetic responder's formal character generation. Old
  // assignment must immediately fail closed and cannot be used to arrive.
  const checkpoint=await readState(env.XILE_DB);
  checkpoint.state.people[coworker.id].generation=(checkpoint.state.people[coworker.id].generation??1)+1;
  await env.XILE_DB.batch(writeState(env.XILE_DB,checkpoint.state,checkpoint.version+1,checkpoint.previous));
  assert.equal((await desk(coworker)).fieldAssignment,undefined);
  assert.equal((await desk(caller)).call.status,'dispatch-interrupted');
  await deny(command(coworker,'departCall',{number:n2}),'different generation cannot inherit responder permission');
 }finally{env.db.close()}
});

// This street is an actually mapped bus stop on the outskirts of 松泽市,
// outside the ward/village rectangles. Its ownership comes from the same
// bounded national urban map, not a closest-seat heuristic.
test('formal police call numbers cover surveyed urban infill, not unassigned countryside',async()=>{
 const {legalAction}=await import('../development/society/legal.mjs');
 const {areaAt,wards}=await import('../site/city2d-atlas.js');
 const {urbanFootprint}=await import('../site/city2d-nation.js');
 const {row,column}=await import('../site/city2d-region.js');
 const exact={room:'street',x:6966830,y:7861246};
 const i=column(exact.x),j=row(exact.y);
 assert.equal(areaAt(i,j),undefined);
 assert.equal(urbanFootprint(i,j)?.city,2);
 const make=(spot,formal=true)=>{const id='caller',p={generation:1,cid:'test-cid'},s={now:1700000000000,people:{[id]:p}};legalAction(s,id,p,{op:'call',kind:'help'},spot,[],(q,m)=>assert.ok(q,m),()=>{},formal);return {call:p.policeCall,seq:s.policeDeskSeq}};
 assert.equal(make(exact).call.number,1);assert.equal(make(exact).seq,1);
 const q=wards.find(v=>v.city===0);assert.equal(make({room:'street',x:q.i*840+420,y:streetTop(q.j)+280}).call.number,1);
 const outside={room:'street',x:100,y:100};assert.equal(areaAt(column(outside.x),row(outside.y)),undefined);assert.equal(urbanFootprint(column(outside.x),row(outside.y)),undefined);
 for(const invalid of [outside,{...exact,room:'district-2-1:1'},{room:'street',x:-1,y:-1},{room:'street',x:9999999999,y:9999999999}]){assert.equal(make(invalid).call.number,undefined);assert.equal(make(invalid).seq,undefined)}
 assert.equal(make(exact,false).call.number,undefined);
});
