// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-apricot6-first-board-readiness.mjs
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {compileApricotBus,apricotBusAt} from '../site/city2d-physical-bus.js';
import {streetBusStandingPoint} from '../site/city2d-traffic.js';
import {makeApricot6FirstBoardScene} from '../development/society/world63-apricot6-first-board-scene.mjs';
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const route=compileApricotBus(world),parked=apricotBusAt(100,route),standing=streetBusStandingPoint(parked);
const owner=Object.freeze({}),topologyVersion='isolation-3',worldEpoch='isolation-epoch';
const clock={motionMs:100,worldMs:1800000000100,revision:2,rate:1.5,paused:false,protocol:'world63-dual-phase-v1'};
const expected={uid:'fixture-user',cid:'fixture-role',generation:2,proof:'fixture-proof',footRevision:31,worldEpoch,topologyVersion,
 cycle:parked.cycle,stop:parked.atStop};
const pin={frameRevision:31,controlRevision:40,blockerRevision:35,observationRevision:20};
let change=x=>x,confirm=true;
const deps={owner,route,world,topologyVersion,mode:'isolated-fixture',requireObservationRevision:true,enabled:true,
 readPinnedClock:async()=>({owner,worldEpoch,topologyVersion,clock}),
 readCommittedBoardScene:async (o,query)=>change({...query,...pin,owner:o,complete:true,source:'synthetic-committed-apricot6-scene',
  foot:{...query,...pin,x:Math.round(standing.x),y:Math.round(standing.y),room:'street',locomotion:'foot',level:'surface'},
  bus:{...parked,vehicleId:parked.route,...pin,clockRevision:clock.revision,motionMs:clock.motionMs,worldMs:clock.worldMs,level:'surface'},
  coverage:{left:parked.x-250,right:parked.x+250,top:parked.y-250,bottom:parked.y+250},bodies:[]}),
 confirmCommittedBoardScene:async()=>confirm};
const reader=makeApricot6FirstBoardScene(deps);
const deny=async (modify,code)=>{
 change=modify;
 assert.deepEqual(await reader.readReadiness(expected),{ok:false,code});
 assert.equal(await reader(expected),null,'old private consumer must still fail closed');
};
assert.deepEqual(await makeApricot6FirstBoardScene({...deps,enabled:false}).readReadiness(expected),
 {ok:false,code:'motion-source-unwired'});
await deny(x=>({...x,cid:'another-role',bus:null}),'motion-scope-changed');
await deny(x=>({...x,foot:null,bus:null}),'role-foot-unverified');
await deny(x=>({...x,bus:null,complete:false}),'bus-instance-missing');
await deny(x=>({...x,bus:{...x.bus,vehicleId:'unrelated-car'}}),'bus-instance-mismatch');
await deny(x=>({...x,coverage:{left:parked.x-2,right:parked.x+2,top:parked.y-2,bottom:parked.y+2}}),
 'obstruction-coverage-unproven');
await deny(x=>({...x,owner:{}}),'motion-owner-unverified');
confirm=false;await deny(x=>x,'motion-observation-changed');confirm=true;
assert.deepEqual(await reader.readReadiness(expected),{ok:true,state:'geometry-ready-in-isolation'});
assert.equal((await reader(expected)).frameRevision,pin.frameRevision);
console.log('Apricot 6 readiness, original map + synthetic motion provider, 9 cases; no actor, probe ID, seat, writes or production');
