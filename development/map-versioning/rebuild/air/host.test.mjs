import assert from 'node:assert/strict';
import test from 'node:test';
import {createPoseHost} from '../pose-host.mjs';
import {airGap,immutable} from '../../../../site/city2d-rebuild-air-geometry.js';
import {helicopterSites as sites} from '../../../../site/city2d-rebuild-air-sites.js';
import {reachableSites,rotorPlan,flightClear} from '../../../../site/city2d-rebuild-air-space.js';
import {projectRotor} from '../../../../site/city2d-rebuild-air-trip.js';
import {airStep} from './host.mjs';
import {practiceContext,clone,testMap,fakeClock} from './fixture.mjs';

const view=await testMap(),site=sites[0],target=reachableSites(site.id)[0].site;
const boarding=['yield','inspect','board','secure','start'];
const lesson=['lesson',...boarding,'lift','hover','left','forward','align','land','stop','alight','finish'];
const idOf=(id,args={})=>({id,...args});

function fixture(origin=site){
  const ctx=practiceContext(view,origin);
  const charges=[];
  ctx.tickets={quote:r=>charges.push(r),authorize:r=>charges.push(r)};
  const sequence=()=>ctx.record?.seq??0;
  const body=(id,args={})=>({...idOf(id,args),seq:sequence()});
  const send=async(request=null,changes={})=>airStep({...ctx,body:request,...changes});
  function adjust(n){
    ctx.nowMs+=n;ctx.clock=fakeClock(ctx.nowMs);ctx.tick+=Math.floor(n/30000);
  }
  async function read(){
    const q=await send();
    assert.equal(q.ok,true,q.reason);assert.equal(q.state,ctx.record);
    assert.equal(q.reply.seq,sequence());
    return q.reply;
  }
  async function act(id,args={}){
    const seq=sequence();
    const result=await send(body(id,args));
    const {reply,state}=result;
    assert.equal(result.ok,true,id+' '+result.reason+' '+reply.notice);
    assert.equal(reply.seq,seq+1);assert.equal(state.seq,seq+1);
    assert.ok(JSON.stringify(state).length<4096);
    const trace=JSON.stringify(reply);
    for(const forbidden of [ctx.scope,ctx.subject.cid,'generation','epochId','branch','treasury','salary','license'])
      assert.equal(trace.includes(forbidden),false,forbidden);
    ctx.record=immutable(clone(state));
    if(reply.pose)assert.deepEqual(clone(reply.pose),clone(projectRotor(reply.itinerary,ctx.nowMs)));
    return result;
  }
  async function deny(request,reason='invalid-action',changes={}){
    const snapshot=JSON.stringify(ctx.record),q=await send(request,changes);
    assert.equal(q.ok,false,request?.id+' accepted');
    assert.equal(q.reason,reason,request?.id);assert.equal(q.state,ctx.record);
    assert.equal(JSON.stringify(ctx.record),snapshot);assert.equal(q.land,undefined);
    assert.equal(q.reply.ok,false);
  }
  async function step(id,args={}){
    const q=await act(id,args),remaining=q.reply.pose?.remainingMs??0;
    if(remaining)adjust(remaining);
    return remaining?(await read()):q.reply;
  }
  async function run(commands){
    let last;
    for(const c of commands)last=await step(c);
    return last;
  }
  const enter=()=>step('enter',{siteId:origin.id});
  const train=async()=>{await enter();return run(lesson)};
  const practice=async()=>{await train();await step('practice',{siteId:target.id});await run(boarding)};
  return {ctx,charges,body,send,adjust,read,act,deny,step,run,enter,train,practice};
}

test('only an authenticated pedestrian at the actual public door can enter an aircraft scene',async()=>{
  const f=fixture(),{ctx,body,deny}=f;
  assert.equal((await f.send()).state,null);
  assert.deepEqual((await f.read()).actions.map(a=>a.id),['enter']);
  const enter=body('enter',{siteId:site.id}),as={ground:ctx.ground};
  await deny(body('enter',{siteId:target.id}));
  await deny(body('enter',{siteId:site.door}));
  for(const extras of [{point:site.point},{nowMs:100000},{receipt:true},{model:2},{owner:true},{branch:1},
    {right:true},{price:0},{purpose:'practice'},{seq:null},{id:'__proto__'},{aircraft:1}]){
    await deny({...enter,...extras});
  }
  await deny({...enter,seq:5},'out-of-date');
  await deny(enter,'identity-unavailable',{scope:'a'});
  await deny(enter,'identity-unavailable',{subject:{...ctx.subject,generation:0}});
  await deny(enter,'map-unavailable',{pin:{...ctx.pin,revision:'stale'}});
  await deny(enter,'ground-required',{ground:{...as.ground,scene:'indoor'}});
  await deny(enter,'door-required',{ground:{...as.ground,point:site.holding}});
  await deny(enter,'door-required',{ground:{...as.ground,point:[site.point[0]+37,site.point[1]]}});
  await deny(enter,'journey-active',{journeyBusy:true});
  for(const branch of [0,1,2])await deny(enter,'duty-active',{rights:{...ctx.rights,assigned:true,branch}});
  await deny(enter,'driving',{rights:{...ctx.rights,vehicle:true}});
  await deny(enter,'rights-unavailable',{rights:null});
  await deny(enter,'clock-unavailable',{nowMs:500});
  await deny(enter,'clock-unavailable',{tick:-1});
  await deny(enter,'clock-unavailable',{clock:{...ctx.clock,rate:0}});
  await deny(enter,'paused',{clock:fakeClock(ctx.nowMs,true)});
  assert.deepEqual(f.charges,[]);
});

test('physical entry, up/down lift motion, no service-room detour, no early handoff',async()=>{
  const f=fixture(),{body,act,step,deny,adjust,read,ctx}=f;
  const p=[site.point[0]+15,site.point[1]];
  ctx.ground={...ctx.ground,point:p};
  const previous=body('enter',{siteId:site.id});
  const q=await act('enter',{siteId:site.id});
  assert.deepEqual(q.reply.pose.point,p);assert.equal(q.reply.pose.phase,'door');
  assert.ok(q.reply.pose.remainingMs>20000);
  await deny(previous,'out-of-date');
  await deny(body('board'));
  await deny(body('exit'));
  const phases=new Set();
  const total=q.reply.pose.remainingMs;
  for(let t=0;t<total;t+=500){
    const pose=projectRotor(q.reply.itinerary,ctx.nowMs+t);
    phases.add(pose.phase);
    if(pose.phase==='lift')assert.ok(airGap(pose.point,site.ramp[0])<1e-8);
  }
  assert.deepEqual([...phases],['door','lobby','lift','roof']);
  adjust(total-1);
  await deny(body('lesson'));
  adjust(1);
  const hold=await read();
  assert.deepEqual(hold.pose.point,site.holding);assert.equal(hold.pose.stage,'desk');
  await deny(body('practice',{siteId:target.id}));
  await step('lesson');await deny(body('unsafe'),'rotor-safety');await step('cancel');
  await deny(body('ack'));
  const walk=await act('exit');adjust(walk.reply.pose.remainingMs-1);
  await deny(body('ack'));
  adjust(1);const close=await act('ack');
  assert.deepEqual(close.land,site.point);assert.equal(close.reply.settled,true);
  assert.equal(close.state.trip,null);assert.equal(close.state.lock,null);
  await deny(body('ack'));assert.deepEqual(f.charges,[]);
});

test('hospital rescue pad is never a public vehicle or a passenger endpoint',async()=>{
  const clinic=sites.find(t=>t.reserve),f=fixture(clinic);
  await f.enter();await f.step('lesson');
  await f.deny(f.body('unsafe'),'priority-required');
  await f.deny(f.body('yield',{branch:2}));
  await f.run(boarding);
  const flight=await f.step('lift');
  assert.deepEqual(flight.pose.point,clinic.center);
  assert.ok(airGap(flight.pose.point,clinic.reserve)>18);
  await f.deny(f.body('navigate'));await f.deny(f.body('depart'));
  await f.run(['hover','left','back','align','land','stop','alight','finish']);
  assert.equal(f.ctx.record.log.rotor.lessons,1);
});

test('quiz, physical boarding, restraints, engine and control milestones gate training',async()=>{
  const f=fixture(),{body,act,step,deny,adjust,run,ctx}=f;
  await f.enter();await step('lesson');await deny(body('board'));
  await run(['yield','inspect']);
  const path=await act('board');
  assert.ok(path.reply.pose.aircraft.door&&path.reply.pose.aircraft.rpm===0);
  assert.deepEqual(path.reply.pose.point,site.holding);
  adjust(path.reply.pose.remainingMs-1);
  await deny(body('secure'));adjust(1);await deny(body('start'));
  await step('secure');
  const turning=await act('start');
  adjust(turning.reply.pose.remainingMs-1);await deny(body('lift'));adjust(1);
  await deny(body('lift',{model:1}));
  await step('lift');await deny(body('alight'));await deny(body('exit'));
  await deny(body('land',{point:site.center}));
  const early=await run(['land','stop','alight']);
  assert.equal(early.grade.credited,false);await step('finish');
  assert.equal(ctx.record.log.rotor.lessons,0);
  const ready=await run(lesson);
  assert.equal(ctx.record.log.rotor.lessons,1);
  assert.equal(ready.training.lessons,1);
  assert.ok(ready.actions.some(q=>q.id==='practice'&&q.fields.siteId===target.id));
  await deny(body('finish'));
  assert.deepEqual(f.charges,[]);
});

test('cold restore, monotonic time, pause and optimistic writes do not mint phantom trips or replay actions',async()=>{
  const f=fixture(),{ctx,send,body,deny}=f;
  await f.practice();
  await f.step('lift');
  const request=body('navigate'),prior=clone(ctx.record);
  const left=await send(request),right=await send(request);
  assert.deepEqual(left.state,right.state);assert.deepEqual(ctx.record,prior);
  const q=await f.act('navigate');
  assert.deepEqual(left.state,q.state);
  await deny(request,'out-of-date');
  await deny(null,'record-unavailable',{scope:'a'.repeat(64)});
  await deny(null,'record-unavailable',{subject:{...ctx.subject,generation:2}});
  await deny(null,'flight-locked',{ground:{...ctx.ground,seq:1}});
  await deny(null,'flight-locked',{ground:{...ctx.ground,point:target.point}});
  await deny(null,'clock-rewound',{tick:0});
  await deny(null,'clock-rewound',{nowMs:ctx.nowMs-1,clock:fakeClock(ctx.nowMs-1)});
  await deny(null,'clock-rewound',{clock:{...ctx.clock,revision:0}});
  f.adjust(Math.floor(q.reply.pose.remainingMs/2));
  const midway=await f.read(),held=await send(null,{clock:fakeClock(ctx.nowMs,true)});
  assert.deepEqual(held.reply.pose,midway.pose);assert.deepEqual(held.reply.actions,[]);
  await deny(body('hover'),'paused',{clock:fakeClock(ctx.nowMs,true)});
  assert.ok(midway.pose.speedMps>0&&flightClear(rotorPlan(site.id,target.id),midway.pose.point,midway.pose.elevationM));
  ctx.record=immutable(clone(ctx.record));
  assert.deepEqual((await f.read()).pose,midway.pose);
  f.adjust(86400000);
  const reconnect=await f.read();
  assert.equal(reconnect.pose.stage,'flight');assert.equal(reconnect.pose.above,target.id);
  assert.equal(reconnect.pose.deckM,6);
  await deny(body('ack'));await deny(body('alight'));
  assert.equal(ctx.record.log.rotor.journeys,0);
});

test('revoked training or active duty allows only a safe return and no training credit',async()=>{
  const f=fixture();
  await f.practice();await f.step('lift');const op=await f.act('navigate');
  f.adjust(Math.floor(op.reply.pose.remainingMs/2));
  const first=await f.read();
  f.ctx.rights={branch:1,assigned:true,vehicle:false,work:null};
  const stop=await f.read();
  assert.equal(stop.blocked,'duty-active');
  assert.deepEqual(stop.actions.map(q=>q.id),['return']);
  await f.deny(f.body('hover'));
  const returning=await f.act('return');
  assert.ok(airGap(returning.reply.pose.point,first.pose.point)<1e-7);
  f.adjust(returning.reply.pose.remainingMs);
  const home=await f.read();assert.equal(home.pose.above,site.id);
  await f.run(['land','stop','alight','finish','exit']);
  const close=await f.act('ack');
  assert.deepEqual(close.land,site.point);assert.equal(f.ctx.record.log.rotor.journeys,0);
});

test('manual cross-country course reaches the actual next street door through the signed pose host',async()=>{
  const f=fixture();
  const initial=await view.locate(site.door);
  const host=createPoseHost({pin:view.pin,view,initial,clock:()=>f.ctx.clock});
  f.ctx.ground=host.read(f.ctx.scope);
  await f.practice();
  const over=await f.run(['lift','depart','course','fast','approach']);
  assert.ok(airGap(over.pose.point,target.center)<1e-7);assert.equal(over.pose.above,target.id);
  assert.deepEqual(host.read(f.ctx.scope).point,site.point);
  await f.deny(f.body('ack'));
  await f.run(['land','stop','alight','finish','exit']);
  const end=await f.act('ack');
  assert.deepEqual(end.land,target.point);assert.equal(end.state.trip,null);
  const landed=await host.handoff(f.ctx.scope,f.ctx.ground.seq,end.land);
  assert.ok(landed.ok,landed.reason);assert.deepEqual(landed.pose.point,target.point);
  assert.equal(landed.pose.district,target.district);
  assert.equal(end.reply.training.journeys,1);
  assert.equal((await host.handoff(f.ctx.scope,f.ctx.ground.seq,end.land)).ok,false);
  assert.deepEqual(f.charges,[]);
});
