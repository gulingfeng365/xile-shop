import test from 'node:test';
import assert from 'node:assert/strict';
import {coreX,coreY} from '../../../site/city2d-grid.js';
import {address} from '../../../site/city2d-jobs.js';
import {act,advance} from '../../society/model.mjs';
import {handleIncident,incidentView} from '../../society/incidents.mjs';
import {caseDesk} from '../../society/legal.mjs';
import {ownerFixture} from '../fixtures/owner.mjs';
import {isolated,member} from '../fixtures/connection.mjs';
import {temporaryFence} from '../fixtures/fence.mjs';
import {Handoff} from '../src/handoff.mjs';
import {responseFeed} from '../src/response.mjs';
import {scopedReceiver} from '../src/scoped-feed.mjs';

const begin=1700000000000,scene={room:'street',x:coreX+20,y:coreY+20,vehicle:false};
const station=address(0,1),inside={room:station.id+':1',x:150,y:220,vehicle:false};
const outside={room:'street',x:station.i*840+20,y:station.j*720+20,vehicle:false};
const command=(type,args)=>({type,...args,request:crypto.randomUUID()});
async function ok(response){
 const r=await response,b=await r.json();
 assert.equal(r.status,200,b.error||b.message||'original service did not accept');
 return b;
}
function bind(h,c,grant,read,permitted=()=>true){
 const {world,epoch,room}=c.actor;
 const feed=responseFeed(h.region,c,{grant:{world,epoch,room,...grant},read,permitted});
 let current;
 const receiver=scopedReceiver({generation:c.generation,...feed,allowed:()=>true,
  render:q=>{current=q},clear:()=>{current=null}});
 async function update(minimum=0){
  await feed.refresh(minimum);
  for(const q of c.wire.frames.splice(0)){
   if(q.type==='feed'||q.type==='feed-off'){
    assert.doesNotMatch(JSON.stringify(q),/alias|location|number|officer|reason|subject|ticket|caller|health|family|assignment|"x"|"y"|user/i);
    assert.equal(receiver.receive(q),true);
   }
  }
  return current;
 }
 return {update,c,feed,receiver};
}

test('R849 caller and assigned officer retain one episode from station to street to scene, private even on retry',async t=>{
 const w=await ownerFixture(3,{at:begin,configure(s,env,users){
  env.WORLD63_DUAL_PHASE='cutover-v1';
  const id=users[1].id;
  s.firms[1].staff.push(id);
  Object.assign(s.people[id],{firm:1,role:0,work:{offSite:false,done:false,elapsed:500,last:begin}});
 }});
 t.after(()=>w.close());
 Object.assign(w.clock,{motionMs:500,rate:1.5,protocol:'world63-dual-phase-v1'});
 const move=(i,p)=>ok(w.send(i,p,'/api/world/world63/society/presence'));
 await move(0,scene);await move(1,inside);await move(2,scene);
 const call=command('legal',{op:'call',kind:'help'});
 await ok(w.send(0,call));
 const current=(await w.read()).state.people[w.users[0].id].policeCall;
 assert.ok(current?.number);
 const number=current.number;
 const source=i=>async(p,g)=>{
  const {state:s,version}=await w.read();
  const r=await caseDesk(w.env.XILE_DB,s,w.users[i].id,w.clock,true);
  const own=s.people[w.users[i].id].policeCall;
  const record=g.role==='caller'?own:r.fieldAssignment;
  if(record?.number!==number)return null;
  return {...g,started:record.at,alias:p.alias,life:p.life,version,at:w.clock.worldMs,...r};
 };
 const base={role:'caller',number,started:current.at};
 const reporter=member('reporter',scene),h=isolated(reporter);
 const self=bind(h,h.join(reporter),base,source(0));
 const other=bind(h,h.join(member('witness',scene)),base,source(2));
 assert.equal((await self.update()).phase,'awaiting-review');assert.equal(await other.update(),undefined);
 async function perform(op,expected){
  const q=command('legal',{op,number});
  await ok(w.send(1,q));
  assert.equal((await ok(w.send(1,q))).replay,true);
  assert.equal((await self.update()).phase,expected);
 }
 await perform('reviewCall','review-assigned');
 await perform('dispatchCall','dispatch-assigned');
 const actor=member('assigned',inside);
 const owner=temporaryFence(actor);
 owner.replace({...owner.peek(),mark:{revision:1,event:1}});
 const local=p=>isolated(p,{current:owner.current});
 let a=local(actor),conn=a.join(actor);
 const field=c=>bind(a,c,{...base,role:'officer'},source(1));
 let follow=field(conn);
 assert.equal((await follow.update()).phase,'assigned');
 const handoff=new Handoff({owner,check:()=>true,drain:async()=>({revision:follow.feed.version,event:follow.feed.version}),
  stage:async({intent,mark})=>({area:intent.target,token:intent.token,mark})});
 async function transfer(pos){
  const old=follow,prior=conn,revision=follow.feed.version;
  const p={...conn.actor,...pos,version:conn.actor.version+1,owner:conn.actor.owner+1};
  await move(1,pos);
  assert.equal(await handoff.move(a.region,conn,p),'transferred');
  assert.ok(prior.closed);assert.equal(await old.feed.refresh(),false);
  a=local(p);conn=a.join(p);follow=field(conn);
  assert.equal(owner.peek().mark.event,revision);
  return (await follow.update(revision)).phase;
 }
 assert.equal(await transfer(outside),'assigned');
 await perform('departCall','dispatch-departed');
 assert.equal((await follow.update()).phase,'departed');
 const dt=2*Math.ceil(Math.hypot(scene.x-outside.x,scene.y-outside.y));
 w.clock.motionMs+=dt;w.clock.worldMs+=dt*1.5;
 assert.equal(await transfer(scene),'departed');
 await perform('arriveCall','dispatch-arrived');
 assert.equal((await follow.update()).phase,'arrived');
 await perform('resolveCall','dispatch-completed');
 assert.equal(await follow.update(),null);
 const q=await w.read();
 assert.ok(q.state.people[w.users[0].id].policeCall.dispatch.resolvedAt);
 assert.equal(q.state.people[w.users[1].id].work.policeDispatch,undefined);
 const totals=w.db.prepare("SELECT count(*) AS n,sum(abs(delta)) AS change FROM society_receipts WHERE actor!=''").get();
 assert.equal(totals.n,6);assert.equal(totals.change,0);
 t.diagnostic(JSON.stringify({...totals,transfers:2,revision:q.version}));
});

const warning={type:'challengeRide',city:0,station:0,dir:1};
function advanceStory(s,uid,choice,random=0){
 const p=s.people[uid],{number,stage}=p.incident;
 const msg={type:'rideDecision',choice,number,stage};
 handleIncident(s,uid,p,msg,(value,reason)=>assert.ok(value,reason),()=>{},()=>random);
 return msg;
}
function storyFeed(h,c,w,index,grant,permission){
 const id=w.users[index].id;
 return bind(h,c,grant,async(p,g)=>{
  const {state:s,version}=await w.read();
  const projection=incidentView(s,s.people[id],id);
  const ref=g.role==='affected'?projection.life.report:projection.streetAlerts.find(e=>e.number===g.number);
  if(!ref)return null;
  return {...g,subject:projection.life,streetAlerts:projection.streetAlerts,number:ref.number,
   at:s.now,alias:p.alias,version,life:p.life};
 },permission);
}

test('nearby responders can see original aid exactly once, outsiders cannot see it or lose checkout',async t=>{
 const w=await ownerFixture(4,{configure(s,env,[u]){
  act(s,u.id,warning);advanceStory(s,u.id,'continue');
 }});
 t.after(()=>w.close());
 const initial=(await w.read()).state,person=w.users[0].id;
 const {start:started,number}=initial.people[person].incident;
 const primary=member('primary',scene),h=isolated(primary),local=h.join(primary);
 const affected=storyFeed(h,local,w,0,{number,started,role:'affected',subjectLife:1});
 const grant={number,started,role:'witness',city:0};
 const nearby=storyFeed(h,h.join(member('helper',scene)),w,1,grant);
 const distant=storyFeed(h,h.join(member('other',scene)),w,2,{...grant,city:2});
 let permit=true;
 const leaving=storyFeed(h,h.join(member('leaves',scene)),w,3,grant,()=>permit);
 assert.deepEqual(await affected.update(),{phase:'driving'});
 assert.deepEqual(await nearby.update(),{phase:'driving',aid:false,team:false});
 assert.equal(await distant.update(),undefined);
 assert.equal((await leaving.update()).aid,false);permit=false;
 const help=command('interveneRide',{number,help:'aid'});
 const {quote}=await import('../../society/model.mjs');
 const order=command('shop',{firm:18,price:quote(initial.firms[18])});
 await Promise.all([ok(w.send(1,help)),ok(w.send(2,order))]);
 assert.equal((await ok(w.send(1,help))).replay,true);
 assert.equal((await ok(w.send(2,order))).replay,true);
 assert.notEqual((await w.send(1,command('interveneRide',{number,help:'aid'}))).status,200);
 assert.deepEqual(await nearby.update(),{phase:'driving',aid:true,team:false});
 assert.equal(await leaving.update(),null);
 const final=(await w.read()).state,helper=w.users[1].id;
 assert.equal(initial.people[helper].energy-final.people[helper].energy,5);
 assert.equal(initial.firms[18].stock-final.firms[18].stock,1);
 assert.equal(final.people[person].incident.aid,1);
 assert.equal(w.db.prepare("SELECT count(*) n FROM society_receipts WHERE actor!=''").get().n,2);
});

test('only the affected person sees the hospital and custody. Replay has no second treatment or penalty',async t=>{
 // Precondition with the original deterministic test interface. Treatment
 // and departure are made through the real in-memory owner HTTP entry.
 const at=400000;
 const w=await ownerFixture(2,{at,configure(s,env,[u,v]){
  s.now=0;act(s,u.id,warning);
  advanceStory(s,u.id,'continue');
  const p=s.people[u.id];
  act(s,v.id,{type:'interveneRide',number:p.incident.number,help:'aid'});
  advance(s,p.incident.arrival);advanceStory(s,u.id,'refuse');
  advance(s,p.incident.arrival);advanceStory(s,u.id,'refuse',.12);
  assert.equal(s.now,at);
 }});
 t.after(()=>w.close());
 const uid=w.users[0].id;
 const state=async()=>(await w.read()).state.people[uid];
 const p=await state(),{start:started,number,due}=p.incident;
 const a=member('case',scene),h=isolated(a),guest=h.join(a);
 const own=storyFeed(h,guest,w,0,{number,started,role:'affected',subjectLife:1});
 const witness=storyFeed(h,h.join(member('witness',scene)),w,1,{number,started,role:'witness',city:0});
 assert.equal(p.health,35);
 assert.equal((await own.update()).phase,'hospital');
 assert.equal(await witness.update(),undefined);
 const finish=stage=>command('rideDecision',{stage,number,choice:'finish'});
 const complete=finish('hospital');
 assert.notEqual((await w.send(0,complete)).status,200);
 w.clock.worldMs=due;
 await ok(w.send(0,complete));
 const custody=await state();
 assert.equal(custody.health,80);assert.equal((await own.update()).phase,'custody');
 assert.equal((await ok(w.send(0,complete))).replay,true);
 assert.deepEqual((await state()).incident,custody.incident);
 w.clock.worldMs=custody.incident.due;
 const exit=finish('custody');
 await ok(w.send(0,exit));
 assert.equal((await ok(w.send(0,exit))).replay,true);
 assert.equal(await own.update(),null);
 assert.equal((await state()).incident,undefined);
 assert.equal((await state()).health,80);
 const receipts=w.db.prepare('SELECT delta FROM society_receipts WHERE actor=?').all(uid);
 assert.deepEqual(receipts.map(q=>q.delta),[0,0]);
});

test('one authorized responder is promoted in a 1000 person gathering, no area-wide change or leak',async()=>{
 const {responsePriority}=await import('../src/response.mjs');
 const {Interest,countVisible}=await import('../src/interest.mjs');
 const user=member('guest',scene),people=new Map();
 for(let j=1;j<1000;j++){
  const q=member('a'+j,{...scene,x:scene.x+2300+j,y:scene.y+j%54});
  people.set(q.alias,q);
 }
 let at=2000,visible=true;
 const q={world:user.world,epoch:user.epoch,room:user.room,active:true,number:4,
  from:'guest',to:'a900',fromLife:1,toLife:1,fromOwner:1,toOwner:1,at,until:at+2500};
 const priority=responsePriority(()=>q,()=>at);
 const v=new Interest({metre:24,maxDetail:0,priority,visible:(a,b)=>b.alias!=='a900'||visible});
 const sceneAt=()=>v.project(user,people,at,{slow:true});
 const first=sceneAt();
 assert.equal(countVisible(first),999);
 assert.deepEqual([...first.values()].filter(x=>x.tier===0).map(x=>x.alias),[q.to]);
 assert.equal(priority(people.get(q.to),user),false);
 visible=false;
 const hidden=sceneAt();
 assert.equal(countVisible(hidden),998);
 assert.equal(hidden.has(q.to),false);
 visible=true;
 for(const field of ['owner','life']){
  const peer=people.get(q.to);peer[field]++;
  assert.equal(sceneAt().has(q.to),false);peer[field]--;
 }
 at=q.until;
 const end=sceneAt();
 assert.equal(end.has(q.to),false);assert.equal(countVisible(end),999);
 v.reset();assert.equal(v.cache.size+v.aggregates.size,0);
});
