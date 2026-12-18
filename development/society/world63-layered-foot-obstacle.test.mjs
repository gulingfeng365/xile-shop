import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {compileFunction} from 'node:vm';
import {region,simulate,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker,streetStops} from '../../site/city2d-geometry.js';
import {express,rail,avenues} from '../../site/city2d-corridors.js';
import {arterialHalf,spines} from '../../site/city2d-network.js';
import {onRoad} from '../../site/city2d-streets.js';
import {surfaceFootRoadBodies} from '../../site/city2d-journey-guide.js';
import {flows,pedestrianVehicleBlocked,roadVehicleContact,roadVehicleFootprint} from '../../site/city2d-traffic.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const bypass=avenues.find(x=>x.city===0&&!x.tram),junction=spines.find(x=>x.city===0&&x.i>=bypass.left&&x.i<bypass.left+72&&
 bypass.j>=x.top&&bypass.j<x.top+60);
const tile=world.at(junction.i*840,originY(bypass.j));
assert.equal(tile.network.tunnel,true);

function officialGrade({x,y,angle}){
 return Math.abs(x-tile.x-420)<arterialHalf&&Math.abs(y-tile.y-rail.mid)<express.half&&Math.abs(Math.sin(angle))>.7
  ?'underpass':'surface';
}
test('real express overpass: certified distinct grades isolate cars, but the unfiltered ground-foot solver stops for a lower sedan',()=>{
 const through=Array.from({length:80},(_,i)=>flows(tile,100*i))
  .flat().find(v=>!v.bus&&Math.abs(v.x-tile.x-420)<80&&Math.abs(v.y-tile.y-rail.mid)<110);
 assert.ok(through,'find actual surface scheduled sedan');
 assert.equal(officialGrade(through),'surface');
 const lower={...through,angle:Math.PI/2,route:'isolated-lower-lane-fixture'};
 assert.ok(onRoad(tile,lower.x,lower.y));
 assert.equal(officialGrade(lower),'underpass');
 assert.equal(world.at(lower.x,lower.y).key,tile.key);
 const fixed={...roadVehicleFootprint(lower),level:officialGrade(lower)};
 const body={...roadVehicleFootprint(through),level:officialGrade(through)};
 // The real upper deck is exposed by roadDetails for local x 250..590,
 // y=rail.mid±express.half. Lower lane car uses the same map projection.
 const a=[lower.x-75,lower.y],b=[lower.x+75,lower.y];
 assert.ok(a[0]>tile.x+250&&b[0]<tile.x+590);
 assert.equal(Array.from({length:151},(_,i)=>blocker('street',a[0]+i,a[1],world,true)).some(Boolean),false);
 assert.equal(roadVehicleContact([fixed],{...body,x:a[0]},{...body,x:b[0]}),null);
 assert.equal(pedestrianVehicleBlocked([fixed],...a,...b),true,
  'existing ground-foot consumer uses the planar body without a layer gate');
 const sameSurface={...fixed,level:'surface'};
 assert.equal(roadVehicleContact([sameSurface],{...body,x:a[0]},{...body,x:b[0]}),sameSurface);
 assert.equal(pedestrianVehicleBlocked(surfaceFootRoadBodies([fixed]),...a,...b),false);
 const unknown={...fixed}; delete unknown.level;
 for(const obstacle of [sameSurface,unknown,{...fixed,level:'unrecognized'}]){
  const picked=surfaceFootRoadBodies([fixed,obstacle]);
  assert.deepEqual(picked,[obstacle]);
  assert.equal(pedestrianVehicleBlocked(picked,...a,...b),true);
 }
 // The helpers used by both consumers must leave the actual body untouched
 // for the independent vehicle solver, rendering and boarding consumers.
 assert.equal(fixed.level,'underpass');
 assert.equal(pedestrianVehicleBlocked([fixed],...a,...b),true);
 assert.equal(roadVehicleContact([fixed],{...body,x:a[0]},{...body,x:b[0]}),null);
});

test('actual ground steer and path consumer use one surface-only obstacle set',()=>{
 const src=globalThis.__layerCandidateSource??readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
 const body=src.split('function steer(a,b,manual=false){')[1]?.split('\nlet walkingMarch=')[0];
 assert.ok(body?.includes('surfaceFootRoadBodies(roadBodies)'));
 const route=src.split('function startFootSegment(target){')[1]?.split('\nfunction ')[0];
 assert.ok(route?.includes('const obstacles=surfaceFootRoadBodies(roadBodies);'));
 assert.ok(route.includes('const occupied=(i,j)=>obstacles.some'));
 assert.ok(route.includes('pedestrianVehicleBlocked(obstacles,a,b,u,v)'));
 const steer=compileFunction([
  'let x=baseX,y=baseY,dir=1;',
  'const canvas={dataset:{}},car=false,world63OwnerPlay=true,world63ScopedPlay=true,coastService=false;',
  'const indoor=()=>false,angle=()=>0,rotate=(a,b)=>[a,b],walkable=()=>true;',
  'function steer(a,b,manual=false){'+body,
  'steer(12,0,false); return [x,y,canvas.dataset.blockedByVehicle];'
 ].join('\n'),['baseX','baseY','roadBodies','surfaceFootRoadBodies','pedestrianVehicleBlocked']);
 const x=tile.x+420,y=tile.y+rail.mid-80;
 const below={...roadVehicleFootprint({x:x+16,y,angle:Math.PI/2,style:'sedan'}),level:'underpass'};
 assert.deepEqual(steer(x,y,[below],surfaceFootRoadBodies,pedestrianVehicleBlocked),[x+12,y,'false']);
 for(const level of ['surface',undefined]){
  assert.deepEqual(steer(x,y,[{...below,level}],surfaceFootRoadBodies,pedestrianVehicleBlocked),[x,y,'true']);
 }
});
