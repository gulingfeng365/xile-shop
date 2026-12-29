import assert from 'node:assert/strict';
import test from 'node:test';
import {createAirGame} from '../../../../site/city2d-rebuild-air-game.js';
import {helicopterSites as sites} from '../../../../site/city2d-rebuild-air-sites.js';
import {projectRotor} from '../../../../site/city2d-rebuild-air-trip.js';
import {drawRotorView} from '../../../../site/city2d-rebuild-air-view.js';
import {airStep} from './host.mjs';
import {clone,fakeClock,practiceContext,testMap} from './fixture.mjs';
import {elements,tracedCanvas} from './ui-fixture.mjs';

const view=await testMap();
const yieldTurn=()=>new Promise(resolve=>setImmediate(resolve));
async function cockpit(site=sites[0],start){
  const {viewport,canvas,controls,readout,button,doc}=elements();
  const context=start?.context??practiceContext(view,site);
  let time=100,last=start?.reply??null,inFlight=Promise.resolve(),timeout=false;
  let writes=0,reads=0;
  const frames=[],notices=[],guides=[];
  const session={pin:view.pin,flush:async()=>true,street:()=>context.ground.point,map:{view:()=>view}};
  const ui={viewport,canvas,tell:text=>notices.push(text),hold(){},appearance:()=>({shirt:'#28598c'})};
  const act=fields=>{
    const request=async()=>{
      const body=fields&&{...fields,seq:context.record?.seq??0};
      if(body)writes++;else reads++;
      const outcome=await airStep({...context,body});
      if(outcome.ok&&body)context.record=clone(outcome.state);
      if(timeout&&body){timeout=false;throw Error('lost acknowledgement')}
      last=clone(outcome.reply);
      if(last.pose)frames.push(last);
      return last;
    };
    inFlight=request();return inFlight;
  };
  const input={session,context:ui,act,read:()=>last,navigate:async id=>{guides.push(id);return true},
    controls,readout,now:()=>time};
  const game=createAirGame(input);
  async function settle(){
    for(let j=0;j<3;j++){
      const p=inFlight;
      await p.catch(()=>{});await yieldTurn();
      if(p===inFlight)break;
    }
    game.step(time);
  }
  function forward(ms){
    time+=ms;context.nowMs+=ms;context.clock=fakeClock(context.nowMs);
    game.step(time);
  }
  async function done(){
    if(last?.pose?.remainingMs)forward(last.pose.remainingMs+1001);
    await settle();
  }
  async function click(id,finish=true){
    if(!button(id)&&button('more'))button('more').onclick();
    const b=button(id);
    assert.ok(b&&!b.disabled,'inactive button '+id+' at '+last?.pose?.stage);
    b.onclick();await settle();
    if(finish)await done();
  }
  async function key(code){
    let stopped=false;
    viewport.listeners.get('keydown')({code,preventDefault(){stopped=true},stopPropagation(){}});
    assert.ok(stopped,'key not consumed '+code);
    await settle();await done();
  }
  return {game,doc,controls,canvas,readout,context,viewport,button,settle,click,key,done,forward,frames,notices,guides,
    timeout(){timeout=true},read:()=>last,writes:()=>writes,reads:()=>reads};
}
test('the street modal guides to the original door and never grants remote boarding',async()=>{
  const q=await cockpit();
  q.context.ground={...q.context.ground,point:[sites[0].point[0]+100,sites[0].point[1]]};
  assert.equal(await q.game.open(),true);
  assert.equal(q.doc.head.children.length,1);
  assert.equal(q.doc.getElementById('xlAirPanel').open,true);
  assert.equal(q.button('enter'),undefined);
  await q.click('guide');
  assert.deepEqual(q.guides,[sites[0].door]);
  assert.equal(q.doc.getElementById('xlAirPanel'),undefined);
  assert.equal(q.game.active(),false);assert.equal(q.writes(),0);
  q.game.dispose();assert.equal(q.viewport.listeners.size,0);
});

test('clicks and scoped pilot keys submit one intent, survive a cold reload and clear on ground confirmation',async()=>{
  const q=await cockpit();
  await q.game.open();
  const button=q.button('enter');button.onclick();button.onclick();
  await q.settle();
  assert.equal(q.writes(),1);assert.equal(q.game.active(),true);
  assert.equal(q.game.close(),false);
  assert.equal(q.canvas.dataset.airStage,'entry');
  assert.equal(q.button('board'),undefined);
  await q.done();
  for(const id of ['lesson','yield','inspect','board','secure','start'])await q.click(id);
  await q.key('KeyT');
  await q.key('Space');
  await q.key('KeyD');
  assert.equal(q.read().pose.heading,Math.atan2(Math.sin(sites[0].heading+Math.PI/6),Math.cos(sites[0].heading+Math.PI/6)));
  q.game.dispose();
  const next=await cockpit(sites[0],{context:q.context,reply:q.read()});
  assert.ok(next.game.active());
  assert.equal(next.canvas.dataset.airStage,'flight');
  await next.key('KeyW');await next.key('KeyR');await next.key('KeyL');
  for(const id of ['stop','alight','finish'])await next.click(id);
  assert.equal(next.read().training.lessons,1);
  assert.ok(next.button('practice'));
  await next.click('exit');
  assert.equal(next.game.active(),true);
  assert.equal(next.read().pose.stage,'outside');
  await next.click('ack');
  assert.equal(next.game.active(),false);
  assert.equal(next.controls.childElementCount,0);
  assert.equal(next.canvas.dataset.airStage,undefined);
  next.game.dispose();assert.equal(next.viewport.listeners.size,0);
});

test('lost write responses are reconciled by read only, stale gestures do not replay',async()=>{
  const q=await cockpit();
  await q.game.open();await q.click('enter');
  const saved=q.button('lesson'),prior=q.writes();
  q.timeout();saved.onclick();await q.settle();
  assert.equal(q.writes(),prior+1);
  assert.equal(q.read().pose.stage,'brief');
  saved.onclick();await q.settle();assert.equal(q.writes(),prior+1);
  await q.click('unsafe');
  assert.equal(q.read().ok,false);assert.equal(q.read().reason,'rotor-safety');
  assert.ok(q.readout.textContent.includes('停稳'));
  await q.click('yield');
  q.game.dispose();
});

test('all phases draw into the caller canvas at upright and phone aspect ratios, including clinical transfer sites',async()=>{
  const q=await cockpit(sites.find(t=>t.reserve&&t.facing==='W'));
  await q.game.open();await q.click('enter');
  for(const id of ['lesson','yield','inspect','board','secure','start','lift','hover','left','forward',
    'align','land','stop','alight','finish','practice','yield','inspect','board','secure','start','lift',
    'navigate','land','stop','alight','finish','exit'])await q.click(id);
  const {ctx,state}=tracedCanvas(),seen=new Set();
  assert.equal(q.game.draw(ctx,{width:640,height:440}),true);
  for(const reply of q.frames){
    for(const fraction of [0,.35,.62,1]){
      const nowMs=reply.nowMs+Math.floor(fraction*reply.pose.remainingMs);
      const pose=projectRotor(reply.itinerary,nowMs);
      const district=view.cached((sites.find(s=>s.id===pose.siteId)).district);
      seen.add(pose.phase);
      for(const [width,height] of [[340,260],[860,320],[640,680]]){
        assert.equal(drawRotorView(ctx,{width,height,pose,nowMs,grade:reply.grade,
          topInset:44,bottomInset:76,district}),true);
        assert.equal(state.depth,0);assert.equal(ctx.orbit,.4);assert.equal(ctx.flatOrbit,false);
      }
    }
  }
  for(const phase of ['lobby','lift','desk','board','liftoff','steady','landing','cruise','alight','review','outside'])
    assert.ok(seen.has(phase),phase);
  assert.ok(state.words.includes('救援专用')&&state.words.includes('地速')&&state.draws>10000);
  q.game.dispose();
});
