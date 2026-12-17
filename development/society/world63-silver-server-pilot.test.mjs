import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sandbox,guest} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {isolatedSilverServerPilot} from './world63-silver-server-pilot.mjs';
import {isolatedJunctionSlot} from '../../site/city2d-junction-slot.js';

const donor=process.env.SILVER_RIGHT_DONOR,guardTree=process.env.SILVER_GUARD_DONOR;
test('real signed-in viewers share a held game coach and one junction slot, preserving incomplete-occupation fences',
 {skip:!donor||!guardTree},async t=>{
 const {guardPhysicalBusAdvance}=await import(pathToFileURL(resolve(guardTree,'site/city2d-bus-encounter.js')));
 const root=pathToFileURL(resolve(donor,'site')+sep),load=f=>import(new URL(f,root));
 const {region,simulate}=await load('city2d-region.js'),{expand}=await load('city2d-roam.js');
 const {streetStops}=await load('city2d-geometry.js'),{compileSilverRightBus,compiledPhysicalBusAt}=await load('city2d-physical-bus.js');
 const {roadVehicleFootprint,stationaryRoadOverlap}=await load('city2d-traffic.js');
 const {clearDriveHull}=await load('city2d-drive-ground.js');
 const {installation,instruction}=await load('city2d-junction.js');
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const rt=compileSilverRightBus(w);assert.ok(rt);
 const sample=t=>{const v=compiledPhysicalBusAt(t,rt);return {...roadVehicleFootprint(v),level:'surface',route:v.route}};
 const node=installation(w.at(sample(39000).x,sample(39000).y));assert.equal(node.key,'7844760-8346960');
 const protectedBodies=Array.from({length:31},(_,i)=>{const q=sample(38280+50*i);return {...q,halfLength:q.halfLength+8,halfWidth:q.halfWidth+8}});
 const pilot={route:rt.key,revision:'silver-right-proof-0d6871b',node,protectedBodies,
  entry:36900,ingress:37800,exit:41220,direction:1,axis:0,sample};
 const geometry=isolatedJunctionSlot(pilot);assert.ok(!geometry.contains(sample(pilot.entry))&&!geometry.contains(sample(pilot.exit)));

 const folder=mkdtempSync(join(tmpdir(),'silver-shared-coach-'));t.after(()=>rmSync(folder,{recursive:true,force:true}));
 const path=join(folder,'road.sqlite'),one=sandbox(path),beginWorld=1802479753842,beginMotion=10000;
 const clock={worldMs:beginWorld,motionMs:beginMotion,paused:true,rate:0,revision:7,protocol:'world63-dual-phase-v1'};
 const setup=env=>Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 setup(one);t.after(()=>one.db.close());
 const a=await guest(one.db,917),b=await guest(one.db,286);
 assert.equal((await initializePausedNationalWorld(one,{worldMs:beginWorld,revision:7})).ok,true);
 one.db.exec('CREATE TABLE world63_silver_junction_fixture(pilot TEXT PRIMARY KEY, revision INTEGER NOT NULL, body TEXT NOT NULL)');
 const mark=await readWorld63Epoch(one.XILE_DB),epoch=JSON.stringify([mark.request_id,mark.world_ms]);
 const state={epoch,clockRevision:7,routeRevision:pilot.revision,progress:pilot.entry,sequence:0,lastMotion:beginMotion,
  occupied:[],slot:null,status:'unverified-occupancy'};
 one.db.prepare("INSERT INTO world63_silver_junction_fixture VALUES('silver-junction-isolated-v1',0,?)").run(JSON.stringify(state));
 const two=setup(sandbox(path));t.after(()=>two.db.close());
 Object.assign(clock,{paused:false,rate:1.5});
 const fiat=()=>one.db.prepare("SELECT user_id,deposit FROM bank_accounts ORDER BY user_id").all();
 const funds=fiat();
 const publicView=u=>new Request('https://xn--fjqs1p.shop/open-world?pose=ignored',{
   headers:u?{Cookie:'__Host-xile_session='+u.token}:{}});
 const beforePublic=world63OwnerEntry({});
 const normal=await beforePublic.fetch(new Request('https://xn--fjqs1p.shop/api/world/world63/silver-junction',{headers:publicView(a).headers}),one);
 assert.equal(normal.status,404,'no public production pilot path');
 let expectedId=0,plan=null,barrier=null,observedReads=0;
 const coverage={players:true,pedestrians:true,ordinaryVehicles:true,scheduledVehicles:true,entrance:true,exit:true};
 const readCompleteFrame=async ctx=>{
  observedReads++;
  if(barrier)await barrier();
  return plan&&{...plan,epoch:ctx.epoch,clockRevision:ctx.clockRevision,worldVersion:ctx.worldVersion,
   routeRevision:ctx.routeRevision,area:ctx.node}
 };
 const start=env=>isolatedSilverServerPilot({env,pilot,advanceGuard:guardPhysicalBusAdvance,readCompleteFrame});
 let A=start(one),B=start(two);
 const readBoth=async()=>{
  const [ra,rb]=await Promise.all([A.read(publicView(a)),B.read(publicView(b))]);
  assert.equal(ra.status,200);assert.equal(rb.status,200);const av=await ra.json(),bv=await rb.json();assert.deepEqual(av,bv);return av
 };
 const record=()=>JSON.parse(one.db.prepare('SELECT body FROM world63_silver_junction_fixture').get().body);
 const advance=(tracks=[],mask=coverage,offset=0)=>{
  clock.motionMs+=60;clock.worldMs+=90;
  plan={sequence:++expectedId,fromMotion:clock.motionMs-60+offset,toMotion:clock.motionMs+offset,coverage:mask,traffic:tracks}
 };
 const already={...roadVehicleFootprint({x:node.x-35,y:node.y+36,angle:0,style:'sedan'}),
  level:'surface',route:'private-game-ordinary'};
 assert.equal((await A.read(publicView())).status,401);
 const method=await A.read(new Request(publicView(a),{method:'POST',body:'{"grant":true}'}));assert.equal(method.status,405);
 assert.equal((await readBoth()).slot,'idle');
 assert.equal((await A.tick()).mayEnter,false);
 advance([{from:already,to:already}]);
 assert.equal((await A.tick()).status,'draining');
 assert.equal((await readBoth()).mayEnter,false);
 assert.deepEqual(record().occupied,[already.route]);
 advance([],coverage);
 assert.equal((await A.tick()).mayEnter,false,'marked complete but missing a formerly known occupant never implies clearance');
 assert.deepEqual(record().occupied,[already.route]);
 advance([{from:already,to:already}],{...coverage,pedestrians:false});
 assert.equal((await A.tick()).mayEnter,false);
 advance([],coverage,-240);
 assert.equal((await A.tick()).status,'occupancy-stale');
 assert.equal(record().progress,pilot.entry);
 for(let prior=already,i=0;i<32;i++){
  const to={...prior,x:prior.x+12};
  assert.equal(clearDriveHull(w,[to.halfLength,to.halfWidth],to.x,to.y,0),true);
  advance([{from:prior,to}]);await A.tick();
  prior=to;
  if(!geometry.contains(to)){assert.deepEqual(record().occupied,[]);break;}
 }
 assert.deepEqual(record().occupied,[]);
 let calls=0,open;const simultaneous=new Promise(r=>{open=r});
 let reconnected=false,entered=false,slowTicks=0,redHold=0,grantAt=record().milestones?.grantMotion,entryAt,exitAt;
 for(let i=0;i<320&&record().status!=='completed';i++){
  advance([]);
  if(!i){
   barrier=async()=>{if(++calls===2)open();await simultaneous};
   const raced=await Promise.all([A.tick(),B.tick()]);assert.equal(raced.filter(v=>v.status==='newer-frame-won').length,1);
   barrier=null;
  }else await (i%2?A:B).tick();
  const s=record(),view=await readBoth();
  assert.equal(view.sequence,s.sequence);
  assert.equal(view.mayEnter,false,'a read-only projection never grants a browser permission to drive');
  if(s.slot?.phase==='admitted'&&!grantAt)grantAt=clock.motionMs;
  if(s.slot?.entered&&!entered){entered=true;entryAt=clock.motionMs;
   assert.equal(instruction(node,clock.motionMs*50,[]).lights[0],2);
  }
  if(s.slot?.phase==='admitted'&&!s.slot.entered&&instruction(node,clock.motionMs*50,[]).lights[0]===0)redHold++;
  if(entered&&!reconnected){
   // New private reader/worker instances on the same physical SQLite store.
   A=start(one);B=start(two);reconnected=true;
   const oldProgress=s.progress;
   advance([],coverage);
   plan=null;
   assert.equal((await B.tick()).mayEnter,false);
   assert.equal(record().slot.entered,true,'do not revoke a bus already inside during uncertainty');
   assert.equal(record().progress,oldProgress);
   assert.deepEqual((await readBoth()).vehicle,{x:sample(oldProgress).x,y:sample(oldProgress).y,c:sample(oldProgress).c,s:sample(oldProgress).s,level:'surface'});
  }
  if(!view.mayEnter)slowTicks++;
  if(s.status==='completed')exitAt=clock.motionMs;
 }
 assert.ok(calls===2&&observedReads>80&&entered&&reconnected&&slowTicks>0);
 assert.ok(exitAt>entryAt&&entryAt>grantAt);
 assert.deepEqual(record().milestones,{grantMotion:grantAt,entryMotion:entryAt,exitMotion:exitAt});
 assert.equal((await readBoth()).status,'completed');
 assert.ok(!geometry.contains(sample(record().progress)));
 assert.equal(record().slot.phase,'idle');
 assert.deepEqual(fiat(),funds);
 assert.equal(one.db.prepare('SELECT COUNT(*) n FROM society_presence').get().n,0);
 assert.equal(one.db.prepare('SELECT COUNT(*) n FROM society_receipts').get().n,1);
 console.log(JSON.stringify({test:'shared-server-silver-junction',junction:node.key,route:rt.key,
   sharedReaders:2,sharedCoaches:1,grantAt,greenEntryAt:entryAt,tailReleaseAt:exitAt,redHold,oldOccupancyCannotDisappear:true}));
});
