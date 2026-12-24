import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox} from './preview.mjs';
import {create} from './model.mjs';
import {sendDriver,progressDrivers} from './traffic.mjs';
import {associations} from './associations.mjs';
import {writeState} from './storage.mjs';
import {square,assemblyBounds} from '../../site/city2d-associations.js';
import {vanPosition,departure} from '../../site/city2d-junction.js';
import {roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {readCivicObstacles,withCivicObstacles} from './world63-civic-obstacles.mjs';
import {sceneSurface} from './world63-bus-surface.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';

async function setup(t){
 const env=sandbox();t.after(()=>env.db.close());
 const now=shiftMs*4,state=create(now);
 const req='national-initial-world.formal.v1';
 env.db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',req,'initial-national-world',0,1,now);
 let version=0;
 const save=async()=>env.XILE_DB.batch(writeState(env.XILE_DB,state,++version));
 const key=T=>({epoch:req+':'+now,worldVersion:version,worldMs:T,motionMs:17,revision:2,vehicleId:null});
 return {env,now,state,save,key};
}
const ext=k=>({...k,version:12,coverage:{vehicles:true,parked:true,pedestrians:true,closures:true,seats:true},
 vehicles:[],parked:[],pedestrians:[],closures:[],occupiedSeats:[]});
test('actual society assembly → D1 → private surface: moving ground footprint matches civic rule; ending removes it',async t=>{
 const {env,state,now,save,key}=await setup(t),who='isolated-civic-test';
 const pt=square(0),spot={room:'street',x:pt.x+190,y:pt.y};state.people[who]={};
 associations(state,who,{op:'start',city:0,kind:0,slogan:'公交线路'},spot,assert.ok);
 await save();const read=withCivicObstacles(env.XILE_DB,ext);
 const T=now+400000;const o=await read(key(T)),b=assemblyBounds(state.assemblies[0],T);
 assert.ok(b);assert.deepEqual(o.closures,[{id:'civic-d1:assembly:'+state.assemblies[0].id,
  x:(b.r+b.l)/2,y:(b.b+b.t)/2,c:1,s:0,halfLength:(b.r-b.l)/2,halfWidth:(b.b-b.t)/2,level:'surface'}]);
 assert.ok(!JSON.stringify(o).includes(who)&&!JSON.stringify(o).includes('公交线路'));
 const frame={epoch:{id:'national-initial-world.formal.v1',at:now},expectedVersion:key(T).worldVersion,
  clock:{paused:false,worldMs:T,motionMs:17,revision:2}};
 assert.equal((await sceneSurface(read)(frame,null)).bodies[0].kind,'closure');
 const old=key(T);state.now=T;associations(state,who,{op:'end',event:state.assemblies[0].id},spot,assert.ok);
 await save();assert.equal(await read(old),null);assert.deepEqual((await read(key(T))).closures,[]);
});
test('actual employer dispatch → SQLite → approach and confirmed departure; no inferred green-light departure',async t=>{
 const {env,state,save,key}=await setup(t);
 for(let city=0;city<63&&!state.couriers?.length;city++)sendDriver(state,state.firms[city*12+8],1);
 assert.equal(state.couriers.length,1);const run=state.couriers[0];
 await save();const read=k=>readCivicObstacles(env.XILE_DB,k);
 const at=run.arrive-50000;
 const expected=t=>({id:'civic-d1:freight:'+run.index+':'+run.arrive,...roadVehicleFootprint(vanPosition(run,t)),level:'surface'});
 assert.deepEqual((await read(key(at))).vehicles,[expected(at)]);
 const green=departure(run,run.arrive+1250000,[],[]);assert.ok(green);
 const T=green+30000,blocked=await read(key(T));
 assert.deepEqual(blocked.vehicles,[]);assert.equal(blocked.closures.length,1);
 const hold=vanPosition(run,T),possible=vanPosition({...run,go:green},T),zone=blocked.closures[0];
 assert.ok(zone.x-zone.halfLength<=hold.x-roadVehicleFootprint(hold).halfLength);
 assert.ok(zone.x+zone.halfLength>=possible.x+roadVehicleFootprint(possible).halfLength);
 assert.equal(zone.y,possible.y);
 progressDrivers(state,green);state.now=green;await save();assert.equal(run.go,green);
 const actual=await read(key(T));assert.deepEqual(actual.vehicles,[expected(T)]);assert.deepEqual(actual.closures,[]);
 run.cancelled=true;state.now=T;await save();assert.deepEqual(await read(key(T)),{vehicles:[],closures:[]});
});
test('empty arrays cannot certify missing external coverage; reserved IDs require exact same physical body',async t=>{
 const {env,state,key,now,save}=await setup(t),who='isolated';
 const p=square(0);state.people[who]={};associations(state,who,{op:'start',city:0,kind:1,slogan:'车站'}, {room:'street',x:p.x+190,y:p.y},assert.ok);
 await save();const k=key(now),own=(await readCivicObstacles(env.XILE_DB,k)).closures[0];
 for(const missing of ['vehicles','parked','pedestrians','closures','seats']){
  const s=ext(k);s.coverage[missing]=false;
  assert.equal(await withCivicObstacles(env.XILE_DB,()=>s)(k),null);
 }
 for(const item of [{...own,x:own.x+1},{...own,id:'civic-d1:forged'}]){
  assert.equal(await withCivicObstacles(env.XILE_DB,()=>({...ext(k),closures:[item]}))(k),null);
 }
 const merged=await withCivicObstacles(env.XILE_DB,()=>({...ext(k),closures:[own]}))(k);assert.equal(merged.closures.length,1);
 assert.equal(await withCivicObstacles(env.XILE_DB,()=>({...ext(k),vehicles:[own]}))(k),null);
 assert.equal(await readCivicObstacles(env.XILE_DB,{...k,epoch:'different'}),null);
 assert.equal(await readCivicObstacles(env.XILE_DB,{...k,worldMs:now-1}),null);
 state.assemblies={};await save();assert.equal(await readCivicObstacles(env.XILE_DB,key(now)),null);
});
