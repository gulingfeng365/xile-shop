// CITY_NATIONAL=1 node --test development/society/world63-g10-police-return.test.mjs
// Scoped test-loader composition on frozen Git sources; signed local Owner
// HTTP handlers and temporary native SQLite only. No browser or production test.
import assert from 'node:assert/strict';
import {test,after} from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {sandbox,guest} from './preview.mjs';
import {act,create} from './model.mjs';
import {writeState,readState} from './storage.mjs';
import {policeStation,observePoliceReturn} from './world63-public-safety-return-walk.mjs';
import {pilotSceneMap,pilotScenePath} from './world63-occupation-pilot-scene.mjs';
import {address} from '../../site/city2d-jobs.js';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {installG10PoliceReturnFixture} from '../../tools/xl32-g10-police-return-local.mjs';

const national=process.env.CITY_NATIONAL==='1',options={skip:!national,timeout:120000};
const lateReviewFixture=process.env.G10_TEST_LATE_REVIEW==='1';
const dir=mkdtempSync(join(tmpdir(),'g10-return-case-'));
const local=national?installG10PoliceReturnFixture():null;
after(()=>{local?.stop();rmSync(dir,{recursive:true,force:true})});
const owner=local&&await local.owner('fixture-only');
const offOwner=local&&await local.owner('default-off');
const stockOwner=world63OwnerEntry({});
const normalizeMapPoliceDesk=local&&(await local.moduleFor('site/city2d-pocket.js')).normalizeMapPoliceDesk;
const street=(x,y)=>({room:'street',x,y});
const base=1700000000000;
const origin='https://synthetic-precinct.invalid', path='/api/world/world63/society';
const station=national&&policeStation(0);
const entrance=national&&{...station.door,room:'street'};
const ground=national&&{...station.landing,room:station.room};
const report=national&&street(entrance.x+364,entrance.y);
const route=national&&pilotScenePath(pilotSceneMap(),'street',0,
  [report.x,report.y],[entrance.x,entrance.y]).pts.map(([x,y])=>street(x,y));
const privateFields=/policeReturn|policeTrace|privatePoliceService|resolution|actorScope|subjectScope|request_id|motionMs|\bproof\b/;
const pulse=()=>({request:crypto.randomUUID(),type:'pulse'});

test('the existing workplace map resolves all 63 actual police lobbies',options,()=>{
  const ids=new Set();
  for (let city=0;city<63;city++) {
    const s=policeStation(city);
    assert.equal(s?.id,address(city,1).id);
    assert.equal(s.room,s.id+':1');
    assert.equal(s.city,city);
    assert.deepEqual(s.landing,{x:420,y:490});
    ids.add(s.id);
  }
  assert.equal(ids.size,63);
  assert.equal(policeStation(63),null);
  assert.equal(policeStation(-1),null);
});

async function fixture(t,legacy=false,{host=owner,active=true,lateReview=false}={}) {
  const database=join(dir,crypto.randomUUID()+'.sqlite');
  const clock={worldMs:base,motionMs:1000,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',revision:3};
  const move=elapsed=>{clock.motionMs+=elapsed;clock.worldMs+=Math.floor(elapsed*clock.rate);};
  let env;
  const restart=()=>{
    env?.db.close();
    env=Object.assign(sandbox(database),{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
      WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
  };
  restart();
  t.after(()=>env.db.close());
  const [caller,officer,peer]=await Promise.all([guest(env.db),guest(env.db),guest(env.db)]);
  const s=create(base);
  for (const u of [caller,officer,peer]) {
    act(s,u.id,{type:'shop',firm:6,price:18});
    if (!legacy) Object.assign(s.people[u.id],{generation:2,cid:'synthetic-'+crypto.randomUUID()});
  }
  for (const [role,u] of [officer,peer].entries()) {
    Object.assign(s.people[u.id],{firm:1,role});
    s.firms[1].staff.push(u.id);
  }
  await env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
  const post=async(u,body,tail='',status=200,selected=host)=>{
    const r=await selected.fetch(new Request(origin+path+tail,{method:body?'POST':'GET',
      headers:{Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',
        Cookie:'__Host-xile_session='+u.token},...(body&&{body:JSON.stringify(body)})}),env);
    assert.equal(r.status,status,(body?.op??body?.type??tail)+' HTTP '+r.status);
    return r.json();
  };
  const here=(spot,u=officer)=>post(u,spot,'/presence');
  const command=(u,op,fields={},code=200)=>post(u,{request:crypto.randomUUID(),type:'legal',op,...fields},'',code);
  const desk=async(u=officer)=>{
    const data=await post(u,null,'?feed=police');
    assert.ok(normalizeMapPoliceDesk(data));
    assert.doesNotMatch(JSON.stringify(data),privateFields);
    return data;
  };
  const state=async()=>(await readState(env.XILE_DB)).state;
  const change=async apply=>{
    const source=await readState(env.XILE_DB);
    apply(source.state.people[officer.id],source.state);
    await env.XILE_DB.batch(writeState(env.XILE_DB,source.state,source.version+1,source.previous));
  };
  const trace=()=>JSON.parse(env.db.prepare("SELECT json_extract(detail,'$.policeTrace') sample FROM society_outfits WHERE actor=?")
    .get(officer.id)?.sample??'null');
  const walk=async(points,inspect=false)=>{
    for (const [i,p] of points.entries()) {
      move(600);
      await here(p);
      if (inspect) assert.ok(trace(),'unverified street sample '+i);
    }
  };
  for (const u of [officer,peer]) {
    await here(ground,u);
    await post(u,{type:'start',request:crypto.randomUUID()});
  }
  await here(report,caller);
  await command(caller,'call',{kind:'help'});
  const number=(await desk()).reviewQueue[0].number;
  if(lateReview){move(80000);await here(ground)}
  await command(officer,'reviewCall',{number});
  if(lateReview){
    move(40000);await here(report,caller);
    const before=await readState(env.XILE_DB);
    const receipts=env.db.prepare('SELECT count(*) n FROM society_receipts').get().n;
    const denied=await command(caller,'call',{kind:'property'},409);
    assert.match(denied.error,/正在核实/);
    const after=await readState(env.XILE_DB);
    assert.equal(after.version,before.version);
    assert.equal(after.state.policeDeskSeq,before.state.policeDeskSeq);
    assert.deepEqual(after.state.people[caller.id].policeCall,before.state.people[caller.id].policeCall);
    assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts').get().n,receipts);
    await here(ground);
    assert.deepEqual((await desk()).reviewQueue[0],{number,at:base,reason:'请求协助',mine:true});
  }
  await command(officer,'dispatchCall',{number});
  await here(entrance);
  await command(officer,'departCall',{number});
  await walk(route.slice().reverse());
  await post(officer,pulse());
  await command(officer,'arriveCall',{number});
  move(1000);
  const resolution={type:'legal',op:'resolveCall',number,request:crypto.randomUUID()};
  await post(officer,resolution);
  assert.equal((await post(officer,resolution)).replay,true);
  assert.equal((await desk(caller)).call.status,'dispatch-completed');
  assert.equal((await desk()).fieldAssignment,undefined);
  assert.equal((await desk()).returnAssignment?.number,active?number:undefined);
  assert.equal((await desk(peer)).returnAssignment,undefined);
  assert.equal((await state()).people[officer.id].work.policeDispatch,undefined);
  assert.ok(!('policeReturn' in (await post(officer)).me.work));
  return {get env(){return env;},clock,move,caller,officer,peer,number,post,here,command,desk,state,trace,
    change,walk,restart,resolution};
}

test(lateReviewFixture?'late review retry preserves the original case through same-lobby return':
  'resolved call to signed lobby return with persistence, one private receipt, CAS and no payment',options,async t=>{
  const f=await fixture(t,false,{lateReview:lateReviewFixture});
  const {officer,peer,caller,number}=f;
  const before=await f.state();
  // If the new dispatcher is later disabled, its private metadata must
  // remain hidden from both the old owner view and nearby pedestrians.
  const previous=stockOwner;
  const oldView=(u=officer,body=null,path='')=>f.post(u,body,path,200,previous);
  assert.ok(!('policeReturn' in (await oldView()).me.work));
  await f.command(officer,'returnCall',{number},409);
  await f.here(report);
  const halfway=Math.floor(route.length/2);
  await f.walk(route.slice(1,halfway),true);
  const atHalf=f.trace();
  assert.ok(atHalf.samples>=2 && !atHalf.atDoor);
  await f.post(officer,pulse());
  assert.equal((await f.state()).people[officer.id].work.offSite,false);
  // The R594 parking owner stores its own private motion claim beside
  // our foot trace. A local observer must see neither, even on rollback.
  const outfits=f.env.db.prepare("UPDATE society_outfits SET detail=json_set(detail,'$.registeredMotion',json(?)) WHERE actor=?");
  assert.equal(outfits.run(JSON.stringify({key:'private-motion',seen:atHalf.seen}),officer.id).changes,1);
  const nearby=await f.here(route[halfway-1],peer);
  assert.ok(nearby.nearby.length);
  assert.doesNotMatch(JSON.stringify(nearby.nearby),/policeTrace|policeReturn|privatePoliceService|resolution|registeredMotion|private-motion/);
  const legacyNearby=(await oldView(peer,route[halfway-1],'/presence')).nearby;
  assert.ok(legacyNearby.length);
  assert.doesNotMatch(JSON.stringify(legacyNearby),/policeTrace|policeReturn|privatePoliceService|resolution|registeredMotion|private-motion/);
  // Explicit leave + reopened SQLite. Waiting off-line is not motion.
  await f.here({leave:true});
  f.restart();
  f.move(15000);
  await f.here(route[halfway-1]);
  assert.equal(f.trace().units,atHalf.units);
  await f.walk(route.slice(halfway),true);
  assert.ok(f.trace().atDoor);
  await f.post(officer,pulse());
  assert.equal((await f.desk()).returnReceipt,undefined);
  f.move(560);
  await f.here(ground);
  assert.ok(f.trace().enteredAt);
  assert.equal((await f.desk()).returnReceipt,undefined);
  // Remove presence after the authoritative read but before the CAS.
  const store=f.env.XILE_DB, batch=store.batch;
  let raced=false;
  store.batch=stmts=>{
    if (!raced) {
      raced=true;
      f.env.db.prepare('UPDATE society_presence SET seen=0 WHERE actor=?').run(officer.id);
    }
    return batch(stmts);
  };
  await f.post(officer,pulse());
  store.batch=batch;
  assert.ok(raced);
  assert.equal((await f.desk()).returnReceipt,undefined);
  f.move(500);
  await f.here(ground);
  const q=pulse();
  const results=await Promise.all([f.post(officer,q),f.post(officer,q)]);
  assert.equal(results.filter(r=>r.replay).length,1);
  const finish=(await f.desk()).returnReceipt;
  assert.equal(normalizeMapPoliceDesk(await f.desk()).returnReceipt?.number,number);
  assert.ok(finish?.stage==='returned' && finish.number===number && !finish.payable);
  assert.equal(finish.floor,1);
  assert.ok(finish.streetSamples>=2 && finish.observedMetres>14);
  assert.ok(finish.at<=finish.dispatchAt && finish.dispatchAt<=finish.departedAt &&
    finish.departedAt<finish.arrivedAt && finish.arrivedAt<finish.resolvedAt &&
    finish.resolvedAt<finish.enteredAt && finish.enteredAt<=finish.returnedAt);
  assert.equal((await f.desk()).returnAssignment,undefined);
  assert.equal((await f.desk(peer)).returnReceipt,undefined);
  assert.equal((await f.desk(caller)).returnReceipt,undefined);
  assert.equal((await f.desk(caller)).call.status,'dispatch-completed');
  assert.ok(!('privatePoliceService' in (await f.post(officer)).me));
  f.restart();
  const changes=()=>f.env.db.prepare('SELECT total_changes() n').get().n;
  const count=changes();
  assert.deepEqual((await f.desk()).returnReceipt,finish);
  assert.equal(changes(),count);
  f.move(3000);
  await f.here(ground);
  await f.post(officer,pulse());
  const after=await f.state(),record=after.people[officer.id].privatePoliceService;
  assert.equal(record.proof,q.request);
  assert.equal(after.people[officer.id].work.policeReturn,undefined);
  assert.equal(after.people[officer.id].work.done,false);
  assert.equal(after.people[officer.id].work.escrow,before.people[officer.id].work.escrow);
  assert.deepEqual(after.people[caller.id].policeCall,before.people[caller.id].policeCall);
  assert.equal(after.npcs.length,before.npcs.length);
  assert.equal(after.people[officer.id].generation,before.people[officer.id].generation);
  assert.equal(after.people[officer.id].cid,before.people[officer.id].cid);
  assert.equal(f.env.db.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
  assert.equal(f.env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(officer.id).deposit,2000);
  assert.deepEqual((await f.desk()).returnReceipt,finish);
  assert.ok(!('privatePoliceService' in (await oldView()).me));
  assert.equal((await oldView(officer,null,'?feed=police')).returnReceipt,undefined);
  assert.equal((await oldView(caller,null,'?feed=police')).call.status,'dispatch-completed');
  assert.deepEqual((await f.desk()).returnReceipt,finish);
  t.diagnostic(JSON.stringify({stockProjectionRetained:true,patchedSourceHashes:local.sourceHashes}));
  for (const proof of [record.resolution,record.proof]) {
    f.env.db.exec('SAVEPOINT missing_evidence');
    f.env.db.prepare('DELETE FROM society_receipts WHERE actor=? AND request_id=?').run(officer.id,proof);
    assert.equal((await f.desk()).returnReceipt,undefined);
    f.env.db.exec('ROLLBACK TO missing_evidence; RELEASE missing_evidence');
  }
  await f.change(p=>{p.generation++;});
  assert.equal((await f.desk()).returnReceipt,undefined);
  t.diagnostic(JSON.stringify({stage:finish.stage,streetSamples:finish.streetSamples,
    observedMetres:finish.observedMetres,zeroDelta:true,persisted:true}));
});

test('jumping, waiting, forged fields, vehicles, other floors and another shift never create a return',options,async t=>{
  const f=await fixture(t,true);
  const {officer,peer,number,post,here,desk,move,trace}=f;
  const rejectReceipt=async point=>{
    await here(point);
    await post(officer,{...pulse(),number,policeTrace:{enteredAt:f.clock.worldMs,units:999},returnReceipt:{number}});
    assert.equal((await desk()).returnReceipt,undefined);
  };
  await rejectReceipt(ground);
  move(60000);
  await here(entrance);
  move(800);
  await rejectReceipt(ground);
  assert.equal(trace(),null);
  await here(report);
  move(20);
  await here(route[7]);
  assert.equal(trace(),null,'too fast between samples');
  await here(report);
  move(800);
  await here(street(entrance.x+312,entrance.y));
  assert.equal(trace(),null,'blocked by original street furniture');
  await here(report);
  await f.walk(route.slice(1,4),true);
  move(600);
  await here({...route[4],vehicle:true,style:'sedan'});
  assert.equal(trace(),null);
  await rejectReceipt(ground);
  await here(report);
  await f.walk(route.slice(1),true);
  move(800);
  await rejectReceipt({...ground,room:'district-1-1:1'});
  await rejectReceipt(ground);
  await here(report);
  await f.walk(route.slice(1),true);
  move(800);
  await rejectReceipt({...ground,room:'district-0-1:2'});
  await rejectReceipt(ground);
  await here(report);
  await f.walk(route.slice(1),true);
  move(800);
  await rejectReceipt({...ground,y:250});
  assert.equal(trace(),null,'must enter through the one actual lobby landing');
  await here(report);
  await f.walk(route.slice(1),true);
  move(800);
  await here(ground);
  await post(peer,pulse());
  assert.equal((await desk(peer)).returnReceipt,undefined);
  assert.equal((await desk()).returnReceipt,undefined);
  await f.change(p=>{p.role=3;});
  await rejectReceipt(ground);
  assert.equal((await desk()).returnAssignment,undefined);
  await f.change(p=>{p.role=0;p.work={last:f.clock.worldMs,elapsed:0,done:false};});
  await rejectReceipt(ground);
  assert.equal((await desk()).returnAssignment,undefined);
  assert.equal((await desk(f.caller)).call.status,'dispatch-completed');
  assert.equal(f.env.db.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
});

test('the actual 390px player detour around the bus sign is valid but missing movement time is not',options,()=>{
  // Relative positions observed via the original phone's "find station"
  // navigation. The route brushes a lane edge near the bus sign. Treat
  // route cost separately from solid collision, as the player map does.
  const points=[[364,11],[364,20],[326,22],[281,22],[228,22],[176,0],[130,0],[88,0],[45,0],[15,0]]
    .map(([x,y])=>street(entrance.x+x,entrance.y+y));
  const anchor={number:3,x:points[0].x,y:points[0].y,city:0,resolvedAt:base,revision:3,motionMs:0,
    until:base+1800000};
  const row={policeReturn:JSON.stringify(anchor)};
  const sample=(spot,dt,revision=3)=>observePoliceReturn(row,spot,{worldMs:base+dt*1.5,motionMs:dt,
    revision,paused:false,protocol:'world63-dual-phase-v1'},base+dt);
  for (const [i,spot] of points.entries()) {
    const dt=1200*(i+1);
    const observation=sample(spot,dt);
    assert.equal(observation?.samples,i);
    row.policeTrace=JSON.stringify(observation);
    row.seen=base+dt;
  }
  assert.equal(sample(ground,12000),null);
  assert.equal(sample(ground,14000,4),null);
  assert.equal(sample(ground,18000),null);
  assert.equal(sample(ground,13200).enteredAt,base+19800);
});

test('R594 rounded metal edge keeps a valid street return, never grants a door or crosses the obstacle',options,()=>{
  const gate=policeStation(13).door;
  const origin=street(gate.x+277,gate.y+2);
  const row={policeReturn:JSON.stringify({...origin,city:13,number:5,resolvedAt:base,
    revision:3,motionMs:0,until:base+1800000})};
  const sample=(dx,dy,dt)=>observePoliceReturn(row,street(gate.x+dx,gate.y+dy),
    {worldMs:base+dt*1.5,motionMs:dt,revision:3,paused:false,protocol:'world63-dual-phase-v1'},base+dt);
  const edge=sample(259,2,1200);
  assert.equal(edge.x,gate.x+259);
  assert.equal(edge.y,gate.y+2);
  assert.equal(edge.atDoor,undefined);
  assert.equal(edge.units,17);
  row.policeTrace=JSON.stringify(edge);
  row.seen=base+1200;
  assert.equal(sample(258,2,1800),null,'one more unit is inside the metal obstacle');
  assert.equal(sample(176,2,1300),null,'no time to walk around the planter');
  const side=sample(259,14,2300);
  assert.equal(side.samples,2);
  row.policeTrace=JSON.stringify(side);
  row.seen=base+2300;
  assert.equal(sample(228,14,3200)?.samples,3);
});

test('an old account can return after the caller makes another report, never backfill an old closure',options,async t=>{
  const f=await fixture(t,true);
  const {officer,caller,number,here,post,desk}=f;
  const old=(await f.state()).people[officer.id].work.policeReturn;
  await f.change(p=>{delete p.work.policeReturn;});
  await here(ground);
  await post(officer,pulse());
  assert.equal((await desk()).returnAssignment,undefined);
  assert.equal((await desk()).returnReceipt,undefined);
  assert.equal((await desk(caller)).call.status,'dispatch-completed');
  // Restore the authorized synthetic checkpoint, keeping the work object
  // and its original generation. No new assignment is fabricated.
  await f.change(p=>{p.work.policeReturn=old;});
  f.move(181000);
  await here(report,caller);
  await f.command(caller,'call',{kind:'property'});
  await here(report);
  await f.walk(route.slice(1),true);
  f.move(800);
  await here(ground);
  await post(officer,pulse());
  const own=await desk(),newer=await desk(caller);
  assert.equal(own.returnReceipt?.number,number);
  assert.equal(newer.call.status,'awaiting-review');
  assert.equal(own.reviewQueue[0].number,number+1);
  assert.equal(newer.returnReceipt,undefined);
});

test('rebased candidate is identical to stock for new return writes unless the in-process fixture explicitly enables it',options,async t=>{
  const f=await fixture(t,false,{host:offOwner,active:false});
  // Existing full flow still concludes normally. Supplying an ordinary
  // Worker binding cannot turn on this local-only test feature.
  f.env.WORLD63_POLICE_RETURN='on';
  assert.equal((await f.desk(f.caller)).call.status,'dispatch-completed');
  const assertNoReturn=async()=>{
   const p=(await f.state()).people[f.officer.id];
   assert.equal(p.work.policeReturn,undefined);
   assert.equal(p.privatePoliceService,undefined);
   const view=await f.desk(f.officer);
   assert.equal(view.returnAssignment,undefined);
   assert.equal(view.returnReceipt,undefined);
  };
  await assertNoReturn();
  await f.walk(route);
  assert.equal(f.trace(),null);
  f.move(800);await f.here(ground);await f.post(f.officer,pulse());
  await assertNoReturn();
  assert.equal(f.env.db.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
});
