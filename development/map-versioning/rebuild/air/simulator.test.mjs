// End-to-end controls against the candidate airport and unmodified owner
// handler. The isolated clock advances independently of browser animation.
import assert from 'node:assert/strict';
import test from 'node:test';
import {createAirGame} from '../../../../site/city2d-rebuild-air-game.js';
import {airports,airAirport,airDestination} from '../../../../site/city2d-rebuild-air-airport.js';
import {simKeys as key,simDecode} from '../../../../site/city2d-rebuild-air-sim.js';
import {elements,tracedCanvas} from './ui-fixture.mjs';
import {clone} from './fixture.mjs';
import {visit} from './airport-fixture.mjs';
import {airStep} from './host.mjs';

const nextTurn=()=>new Promise(resolve=>setImmediate(resolve));
async function station(prior){
  const f=prior??await visit();
  if(!prior)await f.enter();
  else await f.step();
  const {viewport,canvas,controls,readout,button}=elements();
  const {context}=f,{view}=context;
  const session={pin:view.pin,street:()=>context.ground.point,map:{view:()=>view}};
  let time=1000,reply=f.reply,writes=[],reads=0,failure=null,focus=0,release=null;
  let inFlight=Promise.resolve();
  canvas.focus=()=>{focus++};
  const actions=[],notices=[];
  async function call(fields){
    const body=fields&&{...fields,seq:context.record.seq};
    if(body)writes.push(body);else reads++;
    const fault=body?failure:null;
    if(fault)failure=null;
    if(fault==='before')throw Error('no route');
    const outcome=await airStep({...context,body});
    if(body&&outcome.ok)context.record=clone(outcome.state);
    if(fault==='after')throw Error('lost reply');
    if(fault==='delay')await new Promise(resolve=>{release=resolve});
    actions.push({body,ok:outcome.ok,reason:outcome.reason});
    const latest=clone(outcome.reply);
    if(latest.ok)reply=latest;
    return latest;
  }
  const game=createAirGame({session,controls,readout,context:{viewport,canvas,tell:s=>notices.push(s)},
    read:()=>reply,act:fields=>(inFlight=call(fields)),navigate:async()=>false,now:()=>time});
  const advance=(ms,clockMs=ms)=>{
    time+=ms;f.elapse(clockMs);
    assert.ok(game.step(time));
  };
  const settle=async()=>{
    for(let j=0;j<5;j++){
      const prev=inFlight;
      await prev.catch(()=>{});await nextTurn();game.step(time);
      if(prev===inFlight)return;
    }
    assert.fail('unbounded retry');
  };
  const hit=(id,event)=>{
    const b=button(id);
    assert.ok(b,'missing button '+id+' at '+reply.pose.stage);
    assert.equal(b.disabled,false);
    b.onclick(event);
  };
  const click=async id=>{hit(id);await settle()};
  const input=(code,end=false,repeat=false)=>{
    let stopped=false,defaulted=false;
    viewport.listeners.get(end?'keyup':'keydown')({code,repeat,target:canvas,
      stopPropagation(){stopped=true},preventDefault(){defaulted=true}});
    if(!end)assert.ok(stopped&&defaulted);
  };
  const trace=(width=640,height=440)=>{
    const {state,ctx}=tracedCanvas();
    assert.ok(game.draw(ctx,{width,height}));assert.equal(state.depth,0);
    assert.ok(state.draws>4);return state.words.join(' ');
  };
  const flight=async(full=false)=>{
    await click('sim-open');
    assert.equal(reply.pose.stage,'sim-menu');
    const select=controls.querySelectorAll('select')[0];
    const item=select.children.at(-1);
    assert.ok(item);select.value=item.value;select.onchange();
    assert.ok(trace().includes(airAirport(airDestination(item.value,airports[0].id)).name));
    await click(full?'sim-launch':'sim-final');
    assert.equal(reply.pose.stage,'sim');
    assert.equal(reply.itinerary.service,item.value);
    assert.equal(reply.itinerary.exercise,full?'departure':'final');
    assert.ok(trace().includes(full?'全程驾驶':'短进近练习'));
  };
  assert.ok(game.active());assert.ok(game.step(time));
  return {f,game,actions,notices,writes,advance,settle,hit,click,trace,flight,input,button,controls,viewport,
    readout,canvas,get focus(){return focus},get reads(){return reads},get reply(){return reply},
    get state(){return context.record.trip.model},fail:value=>{failure=value},
    release(){assert.ok(release);release();release=null}};
}

test('signed desk launch accepts held keys, two simultaneous pointers and all camera views',async()=>{
  const c=await station(),initial=clone(c.f.context.record.log);
  const desk=c.reply.pose.point;
  await c.flight(true);
  c.hit('sim-manual');assert.equal(c.focus,1);
  assert.equal(c.controls.dataset.airYoke,'1');
  assert.equal(c.controls.childElementCount,14);
  const left=c.button('sim-left'),more=c.button('sim-more');
  const pointer=i=>({button:0,pointerId:i,stopPropagation(){},preventDefault(){}});
  left.onpointerdown(pointer(12));more.onpointerdown(pointer(22));
  c.advance(200);assert.equal(c.button('sim-left'),left);
  left.onpointercancel(pointer(12));c.advance(200);
  more.onlostpointercapture(pointer(22));c.advance(200);
  c.input('KeyD');c.input('KeyD',false,true);c.advance(200);c.input('KeyD',true);c.advance(200);
  assert.match(c.trace(),/驾驶舱/);
  c.input('KeyV');assert.match(c.trace(),/航图/);
  c.hit('sim-view');assert.match(c.trace(),/尾随/);
  for(const dims of [[1180,720],[320,650],[285,212],[247,140],[90,98]])c.trace(...dims);
  c.input('KeyV');assert.match(c.trace(),/驾驶舱/);
  assert.equal(c.state.frame,0);
  c.input('KeyP');await c.settle();
  const pack=c.writes.at(-1);
  assert.equal(pack.id,'sim-save');assert.deepEqual(Object.keys(pack).sort(),['id','inputs','seq']);
  const commands=simDecode(pack.inputs);
  assert.equal(commands.length,15);
  assert.equal(commands[0],key.left|key.more|key.aid|key.toga);
  assert.deepEqual(commands.slice(1),[...Array(2).fill(key.left|key.more),...Array(3).fill(key.more),
    ...Array(3).fill(0),...Array(3).fill(key.right),...Array(3).fill(0)]);
  assert.equal(c.state.status,'roll');assert.equal(c.state.aid,0);
  assert.equal(c.state.manualTicks,15);
  assert.ok(c.state.distanceM>0);assert.match(c.trace(),/操纵已暂停/);
  assert.deepEqual(c.reply.pose.point,desk);
  c.input('KeyP');assert.equal(c.focus,2);
  c.hit('sim-aid');c.advance(200);
  c.viewport.listeners.get('blur')({relatedTarget:null});await c.settle();
  assert.equal(c.state.aid,15);
  assert.ok(c.button('sim-resume'));
  await c.click('sim-again');assert.equal(c.state.frame,0);
  await c.click('sim-close');assert.equal(c.reply.pose.stage,'desk');
  assert.deepEqual(c.reply.pose.point,desk);
  assert.deepEqual(c.f.context.record.log,initial);
  assert.ok(c.actions.every(a=>a.ok));
  c.game.dispose();assert.equal(c.viewport.listeners.size,0);
});

test('guided final lands through saved controls with no credential or financial side effects',async()=>{
  const c=await station();
  const initial=clone(c.f.context.record.log),desk=c.reply.pose.point;
  c.f.context.tickets=new Proxy({},{get(){throw Error('unexpected ticket access')}});
  await c.flight();c.hit('sim-begin');
  let i=0,missedWindowClosed=false;
  assert.equal(c.button('sim-toga').textContent,'复飞');
  while(c.controls.dataset.airYoke&&i++<400){
    c.advance(200);await c.settle();
    if(c.button('sim-toga')?.textContent==='全推')missedWindowClosed=true;
  }
  assert.ok(missedWindowClosed);
  const saves=c.writes.filter(q=>q.id==='sim-save');
  assert.ok(saves.length>=2);
  for(const row of saves.slice(0,-1))assert.equal(row.inputs.length,450);
  assert.equal(c.state.status,'landed');assert.equal(c.state.manualTicks,0);
  assert.ok(c.state.touchdown.speedMps>36);
  assert.match(c.trace(),/着陆完成/);assert.match(c.trace(325,530),/接地空速/);
  assert.deepEqual(c.reply.pose.point,desk);
  assert.ok(!c.button('sim-resume'));
  await c.click('sim-open');
  await c.click('sim-close');assert.equal(c.reply.pose.stage,'desk');
  assert.deepEqual(c.f.context.record.log,initial);
  c.game.dispose();
});

test('a slow receipt keeps the stick live and saves only its unacknowledged suffix once',async()=>{
  const c=await station();
  await c.flight(true);c.hit('sim-begin');
  const gear=c.button('sim-gear');
  c.fail('delay');
  for(let i=0;i<75;i++)c.advance(200);
  await nextTurn();
  assert.equal(c.reply.itinerary.model.frame,0);
  assert.equal(c.state.frame,225);
  assert.equal(c.button('sim-gear'),gear);
  assert.equal(c.controls.getAttribute('aria-busy'),'true');
  c.input('KeyG');c.advance(200);
  c.input('KeyQ');c.advance(200);c.input('KeyQ',true);
  c.hit('sim-pause');
  assert.ok(c.button('sim-resume').disabled);
  c.release();await c.settle();
  const saved=c.writes.filter(w=>w.id==='sim-save');
  assert.equal(saved.length,2);
  assert.equal(saved[0].inputs.length,450);
  assert.equal(saved[1].seq,saved[0].seq+1);
  assert.deepEqual(simDecode(saved[1].inputs),[key.gear,0,0,key.less,key.less,key.less]);
  assert.equal(c.state.frame,231);
  assert.equal(c.reply.itinerary.model.frame,231);
  assert.equal(c.state.status,'flight');
  assert.equal(c.button('sim-resume').disabled,false);
  c.game.dispose();
  const next=await station(c.f);
  assert.match(next.trace(),/操纵已暂停/);
  next.advance(21000);await next.settle();
  assert.equal(next.state.frame,231);
  assert.equal(next.writes.length,0);
  await next.click('sim-close');assert.equal(next.reply.pose.stage,'desk');
  next.game.dispose();
});

test('uncertain saves cause a fresh read, never a blind replay or offline progress',async()=>{
  for(const fault of ['before','after']){
    const c=await station();
    await c.flight();c.hit('sim-begin');
    for(let i=0;i<5;i++)c.advance(200);
    c.fail(fault);c.hit('sim-pause');await c.settle();
    assert.equal(c.reads,1);
    assert.equal(c.writes.filter(w=>w.id==='sim-save').length,1);
    assert.equal(c.reply.itinerary.model.frame,fault==='after'?15:0);
    assert.equal(c.reply.itinerary.model.frame,c.state.frame);
    assert.match(c.readout.textContent,/恢复/);
    c.hit(fault==='after'?'sim-resume':'sim-begin');c.advance(200);
    c.advance(3500);await c.settle();
    assert.equal(c.state.frame,fault==='after'?18:3);
    assert.ok(c.button('sim-resume'));
    c.advance(21000);await c.settle();
    assert.equal(c.writes.filter(w=>w.id==='sim-save').length,2);
    assert.equal(c.state.frame,fault==='after'?18:3);
    // Refreshed actions retain the same labels and identity checks.
    await c.click('sim-close');assert.equal(c.reply.pose.stage,'desk');
    c.game.dispose();
  }
});

test('the owner can reject an early sample and suspend or resume without a phantom flight',async()=>{
  const c=await station();
  await c.flight();c.hit('sim-begin');c.advance(200,0);
  c.hit('sim-pause');await c.settle();
  const refused=c.actions.find(a=>a.ok===false);
  assert.equal(refused.reason,'sim-clock');
  assert.equal(c.state.frame,0);assert.equal(c.reads,1);
  assert.ok(c.button('sim-manual'));assert.ok(c.button('sim-begin'));
  c.hit('sim-begin');c.advance(200);
  c.f.setTime(c.f.context.nowMs,true);
  assert.ok(await c.game.open());
  assert.ok(c.controls.hidden);
  assert.equal(c.state.frame,0);assert.equal(c.controls.dataset.airYoke,undefined);
  c.f.setTime(c.f.context.nowMs+1,false);
  assert.ok(await c.game.open());
  assert.equal(c.state.frame,0);assert.ok(c.button('sim-manual'));
  c.hit('sim-begin');c.advance(200);c.input('KeyP');await c.settle();
  assert.equal(c.state.frame,3);
  await c.click('sim-close');assert.equal(c.reply.pose.stage,'desk');
  c.game.dispose();
});
