import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops,blocker} from '../../site/city2d-geometry.js';
import {driveSurface,clearDriveHull,sweptDriveGround,streetDriveBoxes} from '../../site/city2d-drive-ground.js';
import {twoWheelProps,advanceCycle} from '../../site/city2d-two-wheel.js';
import {roadVehicleContact,roadVehicleFootprint} from '../../site/city2d-traffic.js';
const s=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const i=s.indexOf('function cycleSurface('),j=s.indexOf('function cycleParkingPassage(',i);
assert.ok(i>=0&&j>i);
const body=s.slice(i,j),a="  if(!world.at(u,v)||!cycleSurface(u,v)||!walkable(u,v,0))return false;\n }\n const others=roadBodies.filter(o=>o.id!==from.id);",b="  if(!world.at(u,v)||!cycleSurface(u,v)||coastService&&nearCoastFerry(u,v)&&!walkable(u,v,0))return false;\n }\n // Use the real cycle hull against ground props, not the additional\n // walking clearance around each already-expanded hull probe.\n if(!sweptDriveGround(from,to,(u,v,heading)=>clearDriveHull(world,[b.halfLength,b.halfWidth],u,v,heading)))return false;\n const others=roadBodies.filter(o=>o.id!==from.id);";
assert.equal(body.split(b).length,2);
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const fixture=(source,roadBodies=[])=>new Function('d',
 'const {world,walkable,roadBodies,twoWheelProps,roadVehicleContact,driveSurface,clearDriveHull,sweptDriveGround}=d;'+
 'const coastService=false,roadWalkers=[];'+source+';return {surface:cycleSurface,clear:clearCycle};'
)({world,walkable,roadBodies,twoWheelProps,roadVehicleContact,driveSurface,clearDriveHull,sweptDriveGround});
const p={id:'bike',x:7841680,y:8345882,heading:0,speed:110},input={x:1,y:0};
const tile=world.at(p.x,p.y);
assert.equal(tile.key,241448274);
assert.ok(streetDriveBoxes(tile).some(x=>x.join(',')==='302,346,6,4'));
test('actual bicycle can leave the curb past the authored pole without false pedestrian padding',()=>{
 const prev=advanceCycle(p,input,.03,fixture(body.replace(b,a)));
 assert.equal(prev.blocked,true);assert.equal(prev.x,p.x);
 const cfg=fixture(body);
 let q=p;const grounds=new Set([cfg.surface(p.x,p.y)]);
 for(let n=0;n<20;n++){q=advanceCycle(q,input,.03,cfg);assert.equal(q.blocked,false);grounds.add(cfg.surface(q.x,q.y));}
 assert.deepEqual([...grounds],['sidewalk','paved']);
 assert.ok(Math.abs(q.x-7841754.676)<.001);assert.equal(q.y,p.y);
});
test('the actual pole and a distinct same-layer vehicle remain solid for the existing two-wheeler',()=>{
 const cfg=fixture(body);
 const v={...p,x:tile.x+288,y:tile.y+348},to={...v,x:v.x+3};
 assert.ok(cfg.clear(v,v));assert.equal(cfg.clear(v,to),false);
 const car={...roadVehicleFootprint({x:p.x+13+43+1,y:p.y,angle:0,style:'sedan'}),level:'surface',id:'other-car'};
 assert.equal(fixture(body,[car]).clear(p,{...p,x:p.x+3}),false);
});