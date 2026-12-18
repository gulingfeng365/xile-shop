import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {national} from '../../site/city2d-grid.js';
import {pavement,rail} from '../../site/city2d-corridors.js';
import {tramGroundBody} from '../../site/city2d-vehicles.js';
import {createXinglinPilotRun} from './world63-xinglin-pilot-motion.mjs';
import {makeXinglinPlatformReview} from './world63-xinglin-platform-review.mjs';

// Adapter injected from the already surveyed 099355f two-station geometry.
// Do not use this branch's thin runner as a production state/clearance source.
const world=region(simulate(0));expand(world,0,()=>{});
const s=createXinglinPilotRun({world,worldId:'verify-world',vehicleId:'verify-vehicle',startMotionMs:10000});
const C=motionMs=>({protocol:'world63-dual-phase-v1',revision:1,motionMs,worldMs:1700000000000,rate:1.5,paused:false});
const at=motionMs=>({world,geometryRevision:'survey-099355f',run:s.run,
 clock:C(motionMs),previous:s.sample(C(motionMs-100)),frame:s.sample(C(motionMs))});
async function snapshot(q,extra={}){
 const f=s.sample(C(q.motionMs)),h=tramGroundBody(f.x,f.y,f.direction);
 const own={entityId:f.vehicleId,level:'surface',minX:f.x-h.halfLength,maxX:f.x+h.halfLength,minY:f.y-h.halfWidth,maxY:f.y+h.halfWidth};
 return {...q,source:'authoritative-collision-index',complete:true,
  vehicle:{id:f.vehicleId,runId:f.runId,x:f.x,y:f.y,doors:f.doors,speed:f.speed},bodies:[own],...extra};
}
export function exercise(bridgeFor){
 test('both actual bridges match the same run and emit observations, never a permission bit',async()=>{
  const run=makeXinglinPlatformReview({bridgeFor,readOccupancy:snapshot});
  const origin=await run(at(13000)),destination=await run(at(31500));
  assert.equal(origin.kind,'two-clear-observations');assert.equal(origin.stop,'杏林书院');
  assert.equal(destination.kind,'two-clear-observations');assert.equal(destination.stop,'杏林广场');
  assert.notEqual(origin.bridge,destination.bridge);assert.equal(origin.runId,destination.runId);
  assert.ok(!Object.hasOwn(origin,'platformClear'));assert.ok(!Object.hasOwn(origin,'fare'));
 });
 test('missing real geometry, wrong motion or incomplete dynamic evidence fail closed',async()=>{
  const create=(readOccupancy,bridge=bridgeFor)=>makeXinglinPlatformReview({bridgeFor:bridge,readOccupancy});
  const request=at(13000);
  assert.equal((await create(snapshot,()=>null)(request)).kind,'missing-surveyed-access');
  assert.equal((await create(snapshot)(at(18000))).kind,'not-confirmed');
  assert.equal((await create(async()=>null)(request)).kind,'missing-occupancy-evidence');
  for(const failed of [{complete:false},{frameSeq:-1},{bodies:[]},{vehicle:null},{source:'client-render'}])
   assert.equal((await create(q=>snapshot(q,failed))(request)).kind,'missing-occupancy-evidence');
 });
 test('separate surface/bridge levels and do not exempt an adjacent person or vehicle',async()=>{
  const request=at(13000),f=request.frame,foot={minX:f.x-2,maxX:f.x+3,minY:f.y-39,maxY:f.y-33};
  const create=(level)=>makeXinglinPlatformReview({bridgeFor,readOccupancy:async q=>{
   const base=await snapshot(q);return {...base,bodies:[...base.bodies,{...foot,level,entityId:'other-user'}]};
  }});
  assert.equal((await create('surface')(request)).kind,'occupied-access');
  assert.equal((await create('bridge')(request)).kind,'two-clear-observations');
 });
}

// Byte-for-byte branch logic from 099355f except for its export specifier.
// Gating remains unavailable until the real survey is actually applied.
const tramBridgeSurvey=new Map([['杏林广场',[9401,11596]],['杏林书院',[9404,11596]]]);
// Reuse the bridge's north stair and deck; the new section is on the island
// side of the north roadway, never across either track.
function tramBridgeBranch(tile){
 const road=tile?.avenue,s=road?.station;
 if(!national||!road?.tram||!road.bridge||road.edge||tile.network?.tunnel||
    s?.city!==0)return null;
 const survey=tramBridgeSurvey.get(s.name);
 if(!survey||s.i!==survey[0]||s.j!==survey[1]||tile.x!==s.i*840)return null;
 const pts=[[82,pavement(true,-1),0],[242,pavement(true,-1),64],[242,rail.mid-rail.platform,64],
  [510,rail.mid-rail.platform,64],[607,rail.mid-rail.platform,0],[632,rail.mid-rail.platform,0]];
 return {key:'tram-bridge-'+tile.key,points:pts.map(([u,v,lift])=>({x:tile.x+u,y:tile.y+v,lift}))};
}

exercise(tramBridgeBranch);
