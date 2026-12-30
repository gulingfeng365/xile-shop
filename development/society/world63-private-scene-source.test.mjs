import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sandbox} from './preview.mjs';
import {create} from './model.mjs';
import {writeState} from './storage.mjs';
import {associations} from './associations.mjs';
import {square,assemblyBounds} from '../../site/city2d-associations.js';
import {readMunicipalRoadGround} from './world63-municipal-road-ground.mjs';
import {sceneSurface} from './world63-bus-surface.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {roadVehicleFootprint} from '../../site/city2d-traffic.js';
import source,{commitIsolatedScene} from './world63-private-scene-source.mjs';

async function setup(t){
 const env=sandbox();t.after(()=>env.db.close());
 const now=shiftMs*4,state=create(now),epoch='national-initial-world.formal.v1';
 env.db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epoch,'initial-national-world',0,1,now);
 const spot=square(0),who='source-isolated';state.people[who]={};
 associations(state,who,{op:'start',city:0,kind:0,slogan:'公园'}, {room:'street',x:spot.x+190,y:spot.y},assert.ok);
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,1));
 const c={worldMs:now+400000,motionMs:8000,revision:2,protocol:'world63-dual-phase-v1',paused:false,rate:50};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(c)}});
 const key=()=>({epoch:epoch+':'+now,worldVersion:1,motionMs:c.motionMs,worldMs:c.worldMs,revision:c.revision,vehicleId:null});
 const call=(k=key(),path='/v1/apricot-north/snapshot',extra={})=>source.fetch(new Request('https://scene.internal'+path,
  {method:'POST',headers:{'content-type':'application/json',...extra},body:JSON.stringify(k)}),env);
 const advance=(ms=150)=>{c.motionMs+=ms;c.worldMs+=ms*50};
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const pos=streetStops.home.slice(0,2),car=roadVehicleFootprint({x:pos[0],y:pos[1],shape:'sedan',angle:0});
 const geo={...car,level:'surface'},b=assemblyBounds(state.assemblies[0],c.worldMs);
 const directory=mkdtempSync(join(tmpdir(),'private-scene-owner-')),filename=join(directory,'isolated.sqlite');
 let registry=new DatabaseSync(filename);
 t.after(()=>{registry.close();rmSync(directory,{recursive:true,force:true})});
 const db={prepare(q){const s=registry.prepare(q);return {first:()=>s.get(),bind(...a){return {first:()=>s.get(...a)}}}}};
 const roster=[{id:'car',kind:'vehicle'},{id:'guest',kind:'person'},{id:'barrier',kind:'closure'},{id:'seat-a',kind:'seat'}];
 const states=[{id:'car',kind:'vehicle',state:'parked',body:geo},
  {id:'guest',kind:'person',state:'present',body:{...geo,x:geo.x+100,halfLength:8.25,halfWidth:8.25}},
  {id:'barrier',kind:'closure',state:'present',body:{...geo,x:geo.x+300}},
  {id:'seat-a',kind:'seat',state:'free',vehicleId:'car',seatId:'a'}];
 const enroll=()=>{
  registry.exec(readFileSync(new URL('./world63-isolated-scene-registry.sql',import.meta.url),'utf8'));
  registry.prepare('INSERT INTO isolated_scene_manifest VALUES(1,?,?,?)').run('private-qa-unique','apricot-north-exclusive-v1',JSON.stringify(roster));
  registry.exec('INSERT INTO isolated_scene_head VALUES(1,0,NULL)');
  Object.assign(env,{WORLD63_SCENE_SOURCE_MODE:'isolated-owner-v1',WORLD63_ISOLATED_SCENE_DOMAIN:'private-qa-unique',WORLD63_ISOLATED_SCENE_DB:db});
 };
 const commit=async(version,list=states,k=key())=>commitIsolatedScene(env,{version,states:list,key:k,groundSignature:(await readMunicipalRoadGround(env.XILE_DB,k))?.signature});
 const isolated=(k=key())=>call(k,'/v1/isolated-apricot-north/snapshot',{'X-Xile-Isolated-Scene':'private-qa-unique'});
 return {env,c,key,call,advance,states,b,roster,enroll,get registry(){return registry},commit,isolated,restart(){registry.close();registry=new DatabaseSync(filename)}};
}
test('actual formal D1 civic obstacle and road ground feed: public never claims all categories, default off, future/cookie rejected',async t=>{
 const f=await setup(t);
 assert.equal((await f.call()).status,404);
 f.env.WORLD63_SCENE_SOURCE_MODE='formal-evidence-v1';
 const res=await f.call(),data=await res.json();
 assert.equal(res.status,409);assert.equal(data.complete,false);assert.ok(data.partitions.civic&&data.partitions.municipalGround);
 assert.equal(data.closures[0].x,(f.b.l+f.b.r)/2);assert.equal(data.closures[0].y,(f.b.t+f.b.b)/2);
 assert.ok(Object.values(data.coverage).every(x=>x===false));
 assert.equal((await f.call({...f.key(),motionMs:f.key().motionMs+1})).status,409);
 assert.equal((await f.call(f.key(),undefined,{cookie:'not-allowed'})).status,400);
 assert.equal((await f.call({...f.key(),x:5})).status,400);
});
test('private owner persists every registered entity atomically, exact frame and vehicle seat selection; same public route remains incomplete',async t=>{
 const f=await setup(t);f.enroll();
 assert.equal((await f.isolated()).status,409);
 assert.equal(await f.commit(0,[]),false);assert.equal(await f.commit(0,f.states.slice(1)),false);
 assert.equal(await f.commit(0),true);assert.equal(await f.commit(0),false);
 f.restart();const a=await f.isolated(),snap=await a.json();assert.equal(a.status,200);
 assert.ok(Object.values(snap.coverage).every(Boolean));assert.equal(snap.parked.length,1);
 assert.equal(snap.pedestrians.length,1);assert.equal(snap.closures.length,1);
 assert.equal((await f.call()).status,409);
 const frame={epoch:{id:'national-initial-world.formal.v1',at:Number(f.key().epoch.split(':').at(-1))},
   expectedVersion:1,clock:{revision:f.key().revision,motionMs:f.key().motionMs,worldMs:f.key().worldMs}};
 // Current formal consumer compatibility is intentionally unavailable from public endpoint.
 const surface=await sceneSurface(async k=>(await f.isolated(k)).json())(frame,null);
 assert.equal(surface.complete,true);assert.equal(surface.bodies.length,3);
 f.advance();assert.equal((await f.isolated()).status,409);
 const next=structuredClone(f.states);next[0].state='moving';next[3].state='occupied';
 const races=await Promise.all([f.commit(1,next),f.commit(1,next)]);assert.equal(races.filter(Boolean).length,1);
 const current=await (await f.isolated({...f.key(),vehicleId:'car'})).json();
 assert.deepEqual(current.occupiedSeats,['a']);assert.equal(current.vehicles.length,1);assert.equal(current.parked.length,0);
 assert.equal(await f.commit(2,next),false);
 assert.equal((await f.isolated({...f.key(),vehicleId:'unregistered-bus'})).status,409);
 assert.throws(()=>f.registry.exec("UPDATE isolated_scene_manifest SET roster='[]'"),/immutable/);
});
test('isolation DB alias, wrong namespace, missing occupant, wrong epoch and stale versions all fail closed',async t=>{
 const f=await setup(t);f.enroll();assert.equal(await f.commit(0),true);
 assert.equal((await f.call(f.key(),'/v1/isolated-apricot-north/snapshot')).status,403);
 f.advance();const bad=structuredClone(f.states);bad[3].vehicleId='unknown-car';
 assert.equal(await f.commit(1,bad),false);
 assert.equal(await f.commit(1,f.states,{...f.key(),epoch:'wrong'}),false);
 f.env.WORLD63_ISOLATED_SCENE_DB=f.env.XILE_DB;
 assert.equal(await f.commit(1),false);assert.equal((await f.isolated()).status,409);
 assert.equal(f.registry.prepare('SELECT version FROM isolated_scene_head').get().version,1);
});

test('durable interval blocks tunnelling, preserves endpoints and clears old sweeps after parking',async t=>{
 const f=await setup(t);f.enroll();
 assert.equal(await f.commit(0),true);
 const next=structuredClone(f.states),car=next[0],x=car.body.x;
 f.advance();
 car.body.x=x+20;
 assert.equal(await f.commit(1,next),false,'a parked vehicle cannot drift');
 car.state='moving';
 car.body.x=x+200;
 assert.equal(await f.commit(1,next),false,'crossing person between samples');
 next[1].body.y+=200;
 car.body.x=x+400;
 assert.equal(await f.commit(1,next),false,'crossing closure between samples');
 car.body.x=x+20;
 assert.equal(await f.commit(1,next),true);
 f.restart();
 const view=await (await f.isolated()).json();
 assert.equal(view.vehicles[0].x,x+10);
 assert.equal(view.vehicles[0].halfLength,car.body.halfLength+10);
 f.advance();car.state='parked';
 assert.equal(await f.commit(2,next),true);
 const parked=await (await f.isolated()).json();
 assert.equal(parked.parked[0].x,x+20);
 assert.equal(parked.parked[0].halfLength,car.body.halfLength);
 assert.equal(parked.vehicles.length,0);
 f.advance(2001);car.state='moving';car.body.x+=5;
 assert.equal(await f.commit(3,next),false);
});

test('only an enrolled segment can bridge a background gap and its entire span stays occupied',async()=>{
 const {collisionView,enrolledSceneStates}=await import('./world63-scene-sweep.mjs');
 const body={x:0,y:0,c:1,s:0,halfLength:10,halfWidth:5,level:'surface'};
 const catalog={roster:[],states:[],signature:'road'};
 const car={id:'car',kind:'vehicle',body,epoch:'test',groundSignature:'road',segment:{start:20,end:1020,dx:100,dy:0}};
 const key={motionMs:4000,epoch:'test'},manifest=JSON.stringify([car]);
 const pose=k=>enrolledSceneStates(catalog,manifest,k,true);
 const before={...key,motionMs:0},old={states:pose(before),key:before,groundSignature:'road'};
 assert.equal(enrolledSceneStates(catalog,manifest,key,false),null);
 assert.equal(pose({...key,epoch:'other'}),null);
 const next=pose(key);
 assert.equal(next[0].state,'parked');
 assert.equal(collisionView([car],old,next,key,'road')[0].body.halfLength,60);
 const foot={seq:3,lease:null,x:50,y:0,transit:[]};
 assert.equal(collisionView([car],old,next,key,'road',foot),null);
 const rider={...foot,lease:'seat'};
 assert.ok(collisionView([car],old,next,key,'road',rider));
 assert.equal(collisionView([car],old,next,key,'road',{...rider,transit:[{...body,x:50}]}),null);
 next[0].body.x++;
 assert.equal(collisionView([car],old,next,key,'road'),null);
});
