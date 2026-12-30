import assert from 'node:assert/strict';
import test from 'node:test';
import {createAirGame} from '../../../../site/city2d-rebuild-air-game.js';
import {helicopterSites as sites} from '../../../../site/city2d-rebuild-air-sites.js';
import {projectRotor} from '../../../../site/city2d-rebuild-air-trip.js';
import {drawRotorView} from '../../../../site/city2d-rebuild-air-view.js';
import {airports,airAirport,airDestination} from '../../../../site/city2d-rebuild-air-airport.js';
import {drawAirportView} from '../../../../site/city2d-rebuild-air-terminal-view.js';
import {projectAirport} from '../../../../site/city2d-rebuild-air-terminal.js';
import {passengerContext} from './airport-fixture.mjs';
import {airJourney} from '../../../../site/city2d-rebuild-air-journey.js';
import {airCity} from '../../../../site/city2d-rebuild-air-place.js';
import {rotorGuide} from '../../../../site/city2d-rebuild-air-hops.js';
import {airConnections} from '../../../../site/city2d-rebuild-air-connections.js';
import {airFlight} from '../../../../site/city2d-rebuild-air-jet.js';
import {isolatedCarrier} from './operator-fixture.mjs';
import {dutyTasks} from './mission.mjs';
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
      if(start?.recoveredLanding===true&&outcome.land&&body?.id==='ack'){
        context.ground={...context.ground,seq:context.ground.seq+1,point:[...outcome.land],district:view.districtAt(...outcome.land)};
        const snapshot=await airStep({...context,body:null});
        assert.ok(snapshot.ok);assert.equal(snapshot.reply.settled,undefined);assert.equal(snapshot.reply.pose,null);
        // The real session checks both same-owner CAS in the independent
        // official/air-passenger-landing-recovery.test.mjs.
        return last={...clone(snapshot.reply),recoveredLanding:true};
      }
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
    assert.ok(stopped,'key not consumed '+code+' '+last?.notice+' '+last?.actions.map(a=>a.id).join(','));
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

test('airport tab finds the original station, navigation never jumps to the gate',async()=>{
  const q=await cockpit();
  await q.game.open();
  assert.ok(q.button('enter'));
  await q.click('airports');
  assert.equal(q.button('routes'),undefined);
  assert.equal(q.button('enter'),undefined);
  const [search]=q.viewport.querySelectorAll('input');
  search.value='喜乐城银杏区';search.oninput();
  assert.equal(q.button('guide-airport').dataset.airSite,airports[0].id);
  const labels=q.viewport.querySelectorAll('small').map(q=>q.textContent);
  assert.ok(labels.some(t=>t.includes('喜乐城银杏区')));
  assert.ok(labels.every(t=>!t.includes('YD-')));
  search.value='xl101';search.oninput();
  const airport=airAirport(q.button('guide-airport').dataset.airSite);
  assert.ok(airport.doors.some(d=>d.service==='XL101'));
  await q.click('guide-airport');
  assert.deepEqual(q.guides,['station/'+airport.id]);
  assert.equal(q.game.active(),false);
  assert.equal(q.writes(),0);
  q.game.dispose();
});

test('airport officer training, manual captain inputs and safe recovery all render from the signed event log',async()=>{
  const a=airports[0],q=await cockpit(a,{context:await passengerContext(a)});
  await q.game.open();
  assert.equal(q.button('airports').getAttribute('aria-pressed'),'true');
  await q.click('enter-airport');
  assert.ok(q.button('train-captain').disabled);
  await q.click('train-first-officer');
  const {service,from}=q.read().itinerary,b=airAirport(airDestination(service,from));
  for(const id of ['jet-manifest','jet-'+a.designator,'jet-v1','jet-vr','jet-gear','jet-field-'+b.city,
    'jet-'+b.designator,'jet-locked','jet-clear','jet-stopped','finish-training'])await q.click(id);
  assert.equal(q.button('train-captain').disabled,false);
  await q.click('train-captain');await q.click('jet-release');await q.key('KeyT');
  await q.click('jet-reject');await q.click('jet-again');await q.key('KeyT');await q.click('jet-continue');
  q.timeout();await q.key('KeyR');
  assert.equal(q.read().pose.trainer.aircraft.airborne,true);
  q.game.dispose();
  const next=await cockpit(a,{context:q.context,reply:q.read()});
  assert.equal(next.game.active(),true);
  await next.key('KeyG');await next.click('jet-final');await next.click('jet-down');
  const {trim}=next.read().itinerary;
  for(let i=0;i<Math.floor(Math.abs(trim.y)/2);i++)await next.key(trim.y>0?'ArrowLeft':'ArrowRight');
  for(let i=0;i<Math.floor(Math.abs(trim.z)/2);i++)await next.key(trim.z>0?'ArrowDown':'ArrowUp');
  await next.click('jet-fly');await next.click('jet-hold');
  await next.key('KeyF');await next.key('KeyB');
  await next.click('jet-shutdown');await next.click('finish-training');
  assert.equal(next.read().crew.captain.qualified,true);
  await next.click('train-cabin');await next.click('jet-brief');
  await next.click('jet-row-'+Math.ceil(next.read().lesson.attention/2));await next.click('stop-training');
  await next.click('train-ground');await next.click('jet-chocks');
  const {ctx,state}=tracedCanvas();
  assert.equal(next.game.draw(ctx,{width:320,height:220}),true);
  for(const reply of [...q.frames,...next.frames]){
    for(const fraction of [0,.44,1]){
      const nowMs=reply.nowMs+Math.floor(fraction*reply.pose.remainingMs);
      const pose=projectAirport(reply.itinerary,nowMs);
      for(const [width,height] of [[280,174],[882,408],[340,680]]){
        assert.equal(drawAirportView(ctx,{...reply,width,height,pose,nowMs,topInset:44,bottomInset:76}),true);
        assert.equal(state.depth,0);assert.equal(ctx.orbit,.4);assert.equal(ctx.flatOrbit,false);
      }
    }
  }
  for(const word of ['机组训练中心','客舱巡检','空速 m/s','机位检查'])
    assert.ok(state.words.includes(word),word);
  await next.click('stop-training');await next.click('exit');await next.click('ack');
  assert.equal(next.game.active(),false);
  assert.deepEqual(q.context.ground.point,a.point);
  next.game.dispose();
});

async function terminalUI(){
  const fixtures=isolatedCarrier(),site=airports[0];
  const context={...await passengerContext(site),tickets:fixtures.tickets,airServices:fixtures.airServices};
  const q=await cockpit(site,{context});
  await q.game.open();await q.click('enter-airport');
  return {q,...fixtures};
}
async function syncAt(q,at){
  if(q.context.nowMs<at)q.forward(at-q.context.nowMs);
  await q.settle();
}

test('a table touch only selects, a changed fare asks again, and a lost admission response never duplicates a sale',async()=>{
  const {q,terms,calls}=await terminalUI(),{ctx,state}=tracedCanvas();
  await q.click('flight-list',false);
  const roster=q.read().departures;
  const control=q.controls.querySelectorAll('select')[0];
  assert.equal(control.children.length,roster.length);
  assert.equal(control.dataset.airPicker,'select-flight');
  assert.equal(control.value,roster[0].run.runId);
  const before=q.writes();
  q.game.draw(ctx,{width:640,height:440});
  const pick=q.canvas.listeners.get('click');
  let picked=false;
  pick({offsetX:100,offsetY:192,preventDefault(){picked=true},stopPropagation(){}});
  assert.equal(picked,true);
  assert.equal(control.value,roster[1].run.runId);
  assert.equal(q.writes(),before);
  assert.ok(state.words.includes('最迟出发余时'));
  await q.click('select-flight',false);
  const {connection}=q.read();
  assert.equal(connection.run.runId,roster[1].run.runId);
  assert.equal(q.game.draw(ctx,{width:330,height:580}),true);
  assert.ok(state.words.includes('最迟出发还剩'));
  await q.click('to-apron',false);
  const t=q.read().pose.transfer;
  await syncAt(q,t.departMs+60000);assert.equal(q.read().pose.phase,'express');
  q.game.draw(ctx,{width:320,height:500});
  await syncAt(q,Math.max(t.endMs,connection.run.boardOpenMs)+700);
  assert.equal(q.read().pose.phase,'gate-open');
  terms.amount+=1;await q.click('admit',false);
  assert.equal(q.read().reason,'air-price');
  assert.equal(calls.payments.length,0);
  assert.ok(q.button('admit').textContent.includes(terms.amount+' 联邦币'));
  await q.click('recheck',false);
  const issued=q.writes();
  q.timeout();await q.click('admit',false);
  assert.equal(q.read().pose.stage,'aboard');
  assert.equal(calls.payments.length,1);assert.equal(calls.seats.length,1);
  const journey=airJourney(q.read().itinerary);
  assert.equal(q.button('duty-sheet'),undefined);
  assert.equal(q.read().dutyPlan,undefined);
  await syncAt(q,journey.run.departMs+90000);
  for(let i=0;i<3;i++){
    await q.click('camera',false);
    q.game.draw(ctx,{width:360,height:440});
  }
  assert.ok(state.words.some(q=>q.includes('左侧舷窗')));
  assert.equal(q.writes(),issued+1);
  await syncAt(q,journey.returning.startMs+20000);
  assert.equal(q.button('camera'),undefined);
  assert.equal(q.read().pose.stage,'from-gate');
  await syncAt(q,journey.returning.endMs+21000);
  await q.click('ack',false);
  assert.equal(q.game.active(),false);
  assert.equal(calls.seats.length,1);
  q.game.dispose();
  assert.equal(q.canvas.listeners.size,0);
});

test('qualified crew use the duty selector without a passenger charge, guided by signed task windows',async()=>{
  const {q,calls}=await terminalUI();
  q.viewport.clientWidth=365;
  await q.click('train-ground');
  const {service,from}=q.read().itinerary,plan=airFlight(service,from);
  for(const id of ['jet-chocks','jet-fuel-'+plan.dispatch.fuelKg,'jet-unload','jet-remove','jet-move',
    'jet-report','finish-training'])await q.click(id);
  const {ctx,state}=tracedCanvas();
  await q.click('jobs');
  for(const [width,height] of [[330,380],[720,270],[320,125]]){
    assert.equal(q.game.draw(ctx,{width,height}),true);
  }
  assert.ok(state.words.some(t=>t==='可应聘'));
  assert.ok(state.words.some(t=>t==='需实操'));
  assert.ok(state.words.some(t=>t==='47 联邦币 / 4 小时'));
  assert.ok(!state.words.some(t=>t.includes('联邦币 / 班')));
  await q.click('apply-ground');
  assert.equal(q.game.draw(ctx,{width:305,height:225}),true);
  assert.ok(state.words.some(t=>t==='拟签约'));
  assert.ok(state.words.every(t=>!t.includes('已入账')));
  await q.click('accept-job');
  const field=q.controls.querySelectorAll('select')[0];
  assert.equal(field.value,'ground');
  await q.click('duty-list',false);
  assert.equal(q.button('routes'),undefined);
  await q.click('select-flight',false);
  const link=q.read().connection;
  assert.ok(link.duty);
  const showPlan=async(open=true)=>{
    const before=clone(q.context.record),reads=q.reads(),writes=q.writes();
    await q.click('duty-sheet',false);
    assert.equal(q.button('duty-sheet').getAttribute('aria-pressed'),String(open));
    for(const [width,height] of [[330,390],[640,450],[345,125],[270,179]]){
      const {ctx,state}=tracedCanvas();
      assert.ok(q.game.draw(ctx,{width,height}));
      assert.equal(state.words.includes(q.read().duty?'值勤表':'值勤预览'),open);
      if(open)for(const t of q.read().dutyPlan)assert.ok(state.words.includes(t.title));
      assert.equal(state.depth,0);
    }
    assert.deepEqual(q.context.record,before);
    assert.equal(q.reads(),reads);assert.equal(q.writes(),writes);
  };
  await showPlan();await showPlan(false);
  let gate=tracedCanvas();
  assert.ok(q.game.draw(gate.ctx,{width:370,height:510}));
  assert.ok(gate.state.words.includes('地勤 · 47 联邦币 / 4 小时'));
  await q.click('to-apron',false);
  await syncAt(q,Math.max(link.transfer.endMs,link.run.boardOpenMs)+1001);
  assert.equal(q.button('admit'),undefined);
  gate=tracedCanvas();
  assert.ok(q.game.draw(gate.ctx,{width:365,height:470}));
  assert.ok(gate.state.words.includes('合同费率'));
  assert.ok(gate.state.words.includes('47 联邦币 / 4 小时'));
  assert.ok(!gate.state.words.includes('按班完勤'));
  await showPlan();
  await q.click('sign-duty',false);
  assert.equal(q.button('duty-sheet').getAttribute('aria-pressed'),'false');
  const leg=airJourney(q.read().itinerary),tasks=dutyTasks(leg.carriage);
  for(const task of tasks){
    await showPlan();
    await syncAt(q,task.openMs+1001);
    assert.equal(q.button('duty-sheet').getAttribute('aria-pressed'),'false');
    assert.equal(q.button('camera'),undefined);
    assert.ok(q.button(task.answer));
    assert.equal(q.game.draw(ctx,{width:365,height:520}),true);
    await q.click(task.answer,false);
  }
  assert.ok(state.words.some(t=>t.startsWith('操作还剩')));
  assert.equal(q.read().duty.passed,true);
  const last=clone(q.context.record.anchor);
  assert.equal(q.context.record.trip.events.at(-1)[1],last.motionMs);
  await showPlan();
  await syncAt(q,leg.returning.endMs+30000);
  assert.deepEqual(q.context.record.anchor,last);
  await showPlan();
  assert.deepEqual(q.context.record.anchor,last);
  await q.click('ack',false);
  assert.equal(q.button('duty-sheet'),undefined);
  assert.equal(q.read().crew.ground.duties,1);
  assert.equal(calls.duties.length,1);assert.equal(calls.payments.length,0);
  q.game.dispose();
});

async function routeUI(site){
  const {calls,airServices,tickets,terms}=isolatedCarrier();
  const context={...await passengerContext(site),tickets,airServices};
  const q=await cockpit(site,{context});
  await q.game.open();
  const field=id=>q.viewport.querySelectorAll('select').find(s=>s.dataset.airPlace===id);
  const choose=(id,site)=>{
    const target=field(id);
    assert.ok(target&&!target.disabled&&target.children.some(c=>c.value===site.id));
    target.value=site.id;target.onchange();
  };
  return {q,calls,field,choose,airServices,terms};
}
const wordsOf=node=>[node.textContent,...node.children.map(wordsOf)].filter(Boolean).join(' ');

test('street planner displays genuine itineraries but navigates only to the selected departure door',async()=>{
  const {q,choose,field,calls}=await routeUI(airports[10]);
  const before=q.reads();
  await q.click('routes',false);
  assert.equal(field('from').children.length,20);
  assert.equal(field('to').children.length,19);
  assert.equal(q.button('route-guide').textContent,'进入出发机场');
  choose('from',airports[6]);choose('to',airports[7]);
  assert.equal(q.button('route-guide').dataset.airSite,airports[6].id);
  assert.match(wordsOf(q.viewport),/可比较地面交通/);
  assert.match(wordsOf(q.viewport),/637 公里/);
  assert.match(wordsOf(q.viewport),/捷运车程与办理时限/);
  assert.match(wordsOf(q.viewport),/距登机截止/);
  assert.ok(!q.button('admit')&&!q.button('route-pick'));
  await q.click('route-back',false);
  assert.ok(q.button('enter-airport')&&!field('to'));
  await q.click('routes',false);
  choose('from',airports[0]);choose('to',airports[1]);
  const ids=()=>q.viewport.querySelectorAll('article').map(wordsOf);
  assert.equal(ids().length,6);
  const order=ids();
  await q.click('route-order',false);
  assert.equal(ids().length,6);
  assert.deepEqual(ids().sort(),order.sort());
  await q.click('route-guide',false);
  assert.deepEqual(q.guides,['station/'+airports[0].id]);
  assert.equal(q.writes(),0);assert.equal(q.reads(),before);
  assert.equal(calls.quotes.length+calls.seats.length+calls.payments.length,0);
  assert.equal(q.doc.getElementById('xlAirPanel'),undefined);
  q.game.dispose();
});

test('the desk adviser refreshes at an expired train, refuses stale picks and closes on revoked service',async()=>{
  const {q,choose,field,calls,airServices}=await routeUI(airports[10]);
  await q.click('enter-airport');await q.click('flight-list',false);
  const count=q.writes();
  await q.click('routes',false);
  assert.ok(field('from').disabled);
  choose('to',airports[19]);
  const prior=q.button('route-pick'),link=q.read().departures[0];
  assert.equal(prior.dataset.airRun,link.run.runId);
  await syncAt(q,link.latestDeskMs+1001);
  assert.notEqual(q.button('route-pick').dataset.airRun,prior.dataset.airRun);
  prior.onclick();await q.settle();
  assert.equal(q.doc.getElementById('xlAirRoutes')?.open,true);
  assert.equal(q.writes(),count);
  airServices.approved=false;
  await syncAt(q,q.context.nowMs+25000);
  assert.equal(q.doc.getElementById('xlAirRoutes'),undefined);
  assert.equal(q.button('routes'),undefined);
  assert.equal(calls.quotes.length+calls.payments.length,0);
  q.game.dispose();
});

test('a transfer pick is a local suggestion until each independent counter and gate confirmation',async()=>{
  const from=airports[10],to=airports[19];
  const {q,choose,calls,field}=await routeUI(from);
  await q.click('routes',false);
  choose('to',to);await q.click('route-guide');
  await q.click('flight-list',false);
  const [plan]=airConnections(from.id,to.id,q.context.nowMs);
  const count=q.writes(),reads=q.reads();
  await q.click('routes',false);
  assert.equal(field('to').value,to.id);
  assert.ok(plan.change);
  for(const leg of plan.legs)assert.ok(wordsOf(q.viewport).includes(leg.run.service));
  const picked=q.button('route-pick');
  await q.click('route-pick',false);
  assert.equal(q.doc.getElementById('xlAirRoutes'),undefined);
  assert.equal(q.controls.querySelectorAll('select')[0].value,picked.dataset.airRun);
  assert.equal(q.writes(),count);assert.equal(q.reads(),reads);
  assert.equal(calls.stock.length+calls.payments.length+calls.quotes.length,0);
  await q.click('select-flight',false);await q.click('to-apron',false);
  const link=plan.legs[0];
  await syncAt(q,Math.max(link.transfer.endMs,link.run.boardOpenMs)+1001);
  await q.click('admit',false);
  const trip=airJourney(q.read().itinerary);
  const middle=airAirport(plan.change.siteId);
  assert.equal(trip.run.to,middle.id);
  await syncAt(q,trip.returning.endMs+15000);
  assert.match(q.readout.textContent,/转机请先回到街道/);
  assert.ok(!q.button('routes'));
  await q.click('ack',false);
  q.context.ground={...q.context.ground,point:middle.point,district:middle.district,
    motionMs:q.context.nowMs,seq:q.context.ground.seq+1};
  await q.game.open();await q.click('enter-airport');
  await syncAt(q,plan.change.readyMs);await q.click('flight-list',false);
  await q.click('routes',false);
  assert.equal(field('to').value,to.id);
  assert.equal(field('from').value,middle.id);
  assert.equal(q.button('route-pick').dataset.airRun,plan.legs[1].run.runId);
  await q.click('route-pick',false);
  assert.equal(calls.seats.length,1);assert.equal(calls.payments.length,1);
  assert.ok(calls.quotes.every(r=>r.runId===plan.legs[0].run.runId));
  await q.click('routes',false);
  q.game.dispose();
  assert.equal(q.doc.getElementById('xlAirRoutes'),undefined);
});

test('every public pad is searchable and selectable before training, without unlocking dispatch',async()=>{
  const q=await cockpit();
  await q.game.open();
  assert.equal(q.button('hops'),undefined);
  const [directory]=q.viewport.querySelectorAll('select'),[search]=q.viewport.querySelectorAll('input');
  assert.equal(directory.children.length,sites.length+1);
  assert.deepEqual(directory.children.slice(1).map(x=>x.value).sort(),sites.map(s=>s.id).sort());
  const end=sites.find(s=>s.id===directory.children.at(-1).value);
  directory.value=end.id;directory.onchange();
  assert.equal(q.button('guide').dataset.airSite,end.id);
  search.value='通航点';search.oninput();
  assert.equal(directory.children.length,sites.length+1);
  search.value=airCity(end)+end.name;search.oninput();
  assert.ok(directory.hidden);
  assert.equal(q.button('guide').dataset.airSite,end.id);
  await q.click('guide',false);
  assert.deepEqual(q.guides,[end.door]);assert.equal(q.writes(),0);
  q.game.dispose();
});

test('a two-leg rotor journey takes two separate roof-side applications and full manual flights',async()=>{
  const start=sites[0],guide=rotorGuide(start.id);
  const goal=sites.find(s=>guide.summary(s.id)?.hops===2&&s.reserve);
  assert.ok(goal);
  const path=guide.path(goal.id);
  const q=await cockpit(start);
  await q.game.open();await q.click('enter');
  assert.ok(!q.button('hops')&&!q.button('practice'));
  for(const id of ['lesson','yield','inspect','board','secure','start','lift','hover','left','forward',
    'align','land','stop','alight','finish','exit','ack'])await q.click(id);
  await q.game.open();
  const select=id=>q.viewport.querySelectorAll('select').find(s=>s.dataset.airPlace===id);
  const directory=select('directory');
  directory.value=goal.id;directory.onchange();
  const checks=q.writes();
  await q.click('hops',false);
  assert.equal(select('from').children.length,296);
  assert.equal(select('to').children.length,295);
  assert.equal(select('to').value,goal.id);
  assert.match(wordsOf(q.viewport),/救援优先/);
  assert.ok(!q.button('hop-pick'));
  const [search]=q.viewport.querySelectorAll('input');
  search.value='不存在的通航点';search.oninput();
  assert.equal(select('to').children.length,0);
  assert.equal(q.button('route-guide').disabled,true);
  search.value=airCity(goal)+goal.name;search.oninput();
  assert.equal(select('to').children.length,1);
  assert.equal(q.button('route-guide').dataset.airSite,start.id);
  assert.equal(q.writes(),checks);
  await q.click('route-guide');
  assert.equal(q.read().pose.stage,'desk');assert.equal(q.read().pose.siteId,start.id);
  for(const [i,leg] of path.legs.entries()){
    const before=clone(q.context.record),count=q.writes(),reads=q.reads();
    await q.click('hops',false);
    assert.equal(select('from').value,leg.from.id);
    assert.ok(select('from').disabled);
    assert.equal(select('to').value,goal.id);
    assert.equal(q.button('hop-pick').dataset.airSite,leg.to.id);
    assert.equal(q.viewport.querySelectorAll('li').length,2-i);
    await q.click('hop-pick',false);
    assert.equal(q.doc.getElementById('xlAirRoutes'),undefined);
    assert.equal(q.writes(),count);assert.equal(q.reads(),reads);
    assert.deepEqual(q.context.record,before);
    const [picker]=q.controls.querySelectorAll('select');
    assert.equal(picker.dataset.airPicker,'practice');
    assert.equal(picker.value,leg.to.id);
    await q.click('practice');
    assert.equal(q.read().itinerary.to,leg.to.id);
    for(const id of ['yield','inspect','board','secure','start','lift','depart'])await q.click(id);
    if(q.read().actions.some(a=>a.id==='course'))await q.click('course');
    for(const id of ['fast','approach','land','stop','alight','finish'])await q.click(id);
    assert.equal(q.read().pose.stage,'desk');assert.equal(q.read().pose.siteId,leg.to.id);
    assert.equal(q.read().training.journeys,i+1);
  }
  assert.match(q.readout.textContent,/已到达规划终点/);
  await q.click('hops',false);
  const held=q.button('hop-pick'),count=q.writes();
  q.context.rights.assigned=true;await syncAt(q,q.context.nowMs+20500);
  assert.equal(q.doc.getElementById('xlAirRoutes'),undefined);
  assert.ok(!q.button('practice')&&!q.button('hops'));
  held.onclick();assert.equal(q.writes(),count);
  q.context.rights.assigned=false;await syncAt(q,q.context.nowMs+20500);
  await q.click('exit');await q.click('ack');
  assert.ok(!q.game.active());assert.deepEqual(q.guides,[]);
  q.game.dispose();
});

test('civilian airport read-confirmed landing displays the verified exit without claiming another ticket',async()=>{
 const q=await cockpit(airports[0],{context:await passengerContext(airports[0]),recoveredLanding:true});
 assert.ok(await q.game.open());await q.click('enter-airport');await q.click('exit');
 assert.equal(q.read().pose.stage,'outside');const writes=q.writes();await q.click('ack');
 assert.equal(q.read().recoveredLanding,true);assert.equal(q.writes(),writes+1);assert.equal(q.game.active(),false);
 assert.ok(q.notices.includes('已从核实的航站楼正门回到街道。'));
 assert.deepEqual(q.context.ground.point,airports[0].point);q.game.dispose();
});
