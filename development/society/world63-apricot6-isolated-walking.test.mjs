import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker,streetStops} from '../../site/city2d-geometry.js';
import {apricotBusAt,compileApricotBus} from '../../site/city2d-physical-bus.js';
import {streetBusAccess} from '../../site/city2d-vehicles.js';
import {streetBusStandingPoint} from '../../site/city2d-traffic.js';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {makeApricot6IsolatedWalking} from './world63-apricot6-isolated-walking.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0)); world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const bus=apricotBusAt(100,compileApricotBus(world)),door=streetBusAccess(bus),curb=streetBusStandingPoint(bus,door);
assert.equal(door.side,1);
const {x,y}={x:Math.round(curb.x),y:Math.round(curb.y)};
const options=[['east',1,0],['west',-1,0],['north',0,-1],['south',0,1]];
const [direction,dx,dy]=options.find(([,a,b])=>Array.from({length:20},(_,i)=>!blocker('street',x+i*a,y+i*b,world,true)).every(Boolean));
const scope={uid:'fake-user',cid:'fake-role',generation:3,worldEpoch:'fake-world',topologyVersion:'official-shapes-fixture',restricted:false};
const boot={protocol:dualPhaseV1,motionMs:100,worldMs:1_000_000,paused:false,rate:1.5,revision:12};
function ownerFixture(start={}){
 const owner=Object.freeze({});
 let control={...scope,owner,mode:'street-foot',level:'surface',controlRevision:2,frameRevision:4,blockerRevision:10,clockRevision:12,walk:155};
 control.authorizedStart={...control,x,y,direction:null,motionMs:boot.motionMs,worldMs:boot.worldMs,...start};
 let sample=boot,current=null,bodies=[],race=()=>{},calls=0;
 const svc=makeApricot6IsolatedWalking({owner,world,readClock:async()=>sample,
  readControl:async()=>({...control}),readMotion:async()=>current,
  readBlockerFrame:async request=>({...request,bodies}),
  commitMotion:async(expected,next)=>{
   race();
   if(control.mode!==expected.mode||control.level!==expected.level||!['uid','cid','generation','worldEpoch','topologyVersion','controlRevision',
    'frameRevision','blockerRevision','clockRevision'].every(k=>control[k]===expected[k])||
    ['motionMs','worldMs'].some(k=>sample[k]!==expected[k]))return false;
   calls++;current=next;control={...control,frameRevision:next.frameRevision};return true;
  }});
 return {svc,latest:()=>svc.readLatestCommittedFootFrame(scope),raw:()=>current,calls:()=>calls,
  time:(d,patch={})=>{sample={...boot,motionMs:boot.motionMs+d,worldMs:boot.worldMs+Math.round(d*boot.rate),...patch}},
  race:f=>{race=f},control:p=>{control={...control,...p}},bodies:p=>{bodies=p}};
}
test('formal curb: directions accrue exactly once over server motion time, stop and internal frame stays pinned',async()=>{
 const f=ownerFixture();assert.equal((await f.svc.command(scope,{op:'start',direction})).ok,true);
 f.time(250);assert.equal((await f.svc.command(scope,{op:'stop'})).ok,true);
 const q=await f.latest();assert.equal(q.source,'authoritative-world63-motion');
 assert.deepEqual([q.x,q.y],[x+dx*9,y+dy*9]);assert.equal(q.motionMs,350);
 assert.equal(q.worldMs,1_000_375);assert.equal(q.frameRevision,6);
 f.time(375);assert.equal((await f.svc.tick(scope)).ok,true);
 assert.deepEqual([(await f.latest()).x,(await f.latest()).y],[q.x,q.y]);
 assert.equal('x' in (await f.svc.tick(scope)),false);
});

test('does not cross an occupied surface step; validates static out-of-map start and rejects supplied position',async()=>{
 const f=ownerFixture();
 for(const p of [{op:'start',direction,x:0},{op:'start',direction:'diagonal'},{op:'stop',direction},{op:'warp'}]){
  assert.equal((await f.svc.command(scope,p)).code,'walking-command-invalid');
 }
 assert.equal(f.calls(),0);
 assert.equal((await f.svc.command(scope,{op:'start',direction})).ok,true);
 f.bodies([{x:x+dx*12,y:y+dy*12,c:1,s:0,halfLength:1,halfWidth:1,level:'surface'}]);
 f.time(250);
 assert.equal((await f.svc.tick(scope)).code,'walking-step-blocked');
 assert.deepEqual([f.raw().x,f.raw().y,f.raw().direction],[x,y,null]);
 const invalid=ownerFixture({x:-50,y:-50});
 assert.equal((await invalid.svc.command(scope,{op:'start',direction})).code,'walking-anchor-or-revision-invalid');
 const off=ownerFixture();
 assert.equal((await off.svc.tick(scope)).ok,true);
 off.control({topologyVersion:'different-version'});
 assert.equal(await off.latest(),null);
});
test('stale time and changed control/obstruction revision cannot advance a stored step',async()=>{
 const f=ownerFixture();assert.equal((await f.svc.command(scope,{op:'start',direction})).ok,true);
 f.time(251);assert.equal((await f.svc.tick(scope)).code,'walking-frame-expired');assert.equal(f.calls(),1);
 f.time(240,{revision:13});assert.equal((await f.svc.tick(scope)).code,'walking-control-unavailable');
 f.time(240);f.control({level:'underpass'});
 assert.equal((await f.svc.tick(scope)).code,'walking-control-unavailable');
 f.control({level:'surface'});f.race(()=>f.control({blockerRevision:11}));
 assert.equal((await f.svc.tick(scope)).code,'walking-commit-stale');
 assert.equal(f.calls(),1);assert.equal(await f.latest(),null);
});
