import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {hash} from './worker.mjs';
import {readState,writeState} from './storage.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';



import {serverCityFleet} from './world63-bus-fleet.mjs';
import {apricotTiming} from '../../site/city2d-apricot-timing.js';
import {apricotLines} from '../../site/city2d-apricot-lines.js';
test('R357 committed fleet door frames use actual right door, traffic, motion phase and database fences',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const {db}=env;
 const start=1_802_480_205_842,clock={worldMs:start,paused:true,rate:0,revision:1};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 db.exec(readFileSync(new URL('./world63-bus-motion.sql',import.meta.url),'utf8'));

 const [player,other]=await Promise.all([guest(db),guest(db)]);
 const reopened={id:player.id,token:crypto.randomUUID()};
 db.prepare("INSERT INTO sessions VALUES(?,?,'2099-01-01','')").run(await hash(reopened.token),player.id);
 for(const p of [player,other])db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)")
  .run(p.id,JSON.stringify(newBlankPlayer()));
 assert.ok((await initializePausedNationalWorld(env,{worldMs:start,revision:1})).ok);
 const epoch=await readWorld63Epoch(env.XILE_DB);
 const {state,version,previous}=await readState(env.XILE_DB);
 state.people[player.id].cid='actual-cid';state.people[other.id].cid='other-cid';
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,version,previous));
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const req=(p=player)=>new Request('https://fixture.invalid/open-world?cid=wrong&uid='+other.id,{headers:{Cookie:p?'__Host-xile_session='+p.token:''}});
 const line=apricotLines[5],key=line.runs[0].key;
 const policy=apricotTiming[5],base=policy.offset+policy.period;
 const time=motionMs=>Object.assign(clock,{motionMs,worldMs:start+Math.floor(motionMs*1.5),
  protocol:'world63-dual-phase-v1',paused:false,rate:1.5,revision:3});
 time(base+2000);
 let patch={},versionNo=1;
 const readSurface=f=>({complete:true,epoch:f.epoch.id+':'+f.epoch.at,revision:f.clock.revision,
  worldVersion:f.expectedVersion,motionMs:f.clock.motionMs,version:versionNo,bodies:[],...patch});
 const api=serverCityFleet({world:w,db:env.XILE_DB,numbers:[6],readSurface});
 const capture=()=>api.capture(req(),env,key);
 const read=()=>api.read(req(reopened),env,key);
 assert.equal((await api.capture(req(),env,{...clock,key,atStop:'杏花北苑',doorOpen:true})).ok,false);
 assert.equal((await api.capture(req(),env,'apricot-north-bus:06')).ok,false);
 assert.equal((await api.capture(req(null),env,key)).ok,false);
 assert.equal((await read()).ok,false);
 const initial=await capture();
 assert.equal(initial.safe,true,JSON.stringify(initial));
 assert.equal(initial.doorOpen,false);
 assert.equal(initial.atStop,'杏花北苑');
 assert.equal(initial.nextStop,'朱雀北苑');
 assert.equal(initial.vehicleId,line.key);
 assert.equal(initial.cycle,1);
 assert.deepEqual(await read(),initial);
 time(base+2039);
 assert.equal((await capture()).doorOpen,false);
 time(base+2040);
 assert.equal((await read()).ok,false);
 const open=await capture();
 assert.equal(open.speed,0);
 assert.equal(open.doorOpen,true);
 assert.deepEqual(await read(),open);
 assert.deepEqual(await capture(),open);
 time(base+2055);assert.deepEqual(await read(),open);
 patch={bodies:[{x:open.doorX,y:open.doorY,c:1,s:0,halfLength:10,halfWidth:10,level:'surface'}]};
 assert.equal((await read()).ok,false);
 versionNo++;time(base+2090);
 assert.equal((await capture()).doorOpen,false);
 patch={};versionNo++;time(base+2140);
 assert.equal((await capture()).doorOpen,false);
 time(base+2190);assert.equal((await capture()).doorOpen,true);
 time(base+2590);assert.equal((await capture()).doorOpen,false);
 time(base+2640);assert.equal((await capture()).doorOpen,true);
 patch={complete:false};assert.equal((await read()).ok,false);patch={};
 time(base+2600);assert.equal((await capture()).ok,false);
 time(base+8000);assert.equal((await capture()).doorOpen,false);
 time(base+10000);const moving=await capture();
 assert.equal(moving.doorOpen,false);assert.notEqual(moving.x,open.x);
 time(base+10040);assert.ok((await capture()).speed>0);
 clock.paused=true;clock.rate=0;assert.equal((await capture()).ok,false);
 time(base+10080);
 patch={motionMs:base+10000};assert.equal((await capture()).ok,false);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_confirmed_bus_rides').get().n,0);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts WHERE delta<>0').get().n,0);
});

test('all eight R357 dual-direction line surveys compile on the R361 national map',()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const api=serverCityFleet({world:w,db:{},numbers:apricotLines.map(a=>a.number),readSurface:()=>null});
 assert.ok(api);
 assert.equal(apricotLines.reduce((n,line)=>n+line.runs.length*2,0),324);
});
