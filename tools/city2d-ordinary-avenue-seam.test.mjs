import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {flows,roadVehicleFootprint,junctionTraffic,createRoadClearance} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {driveSurface,clearDriveHull} from '../site/city2d-drive-ground.js';
import {models} from '../site/city2d-vehicles.js';

// Run with CITY_NATIONAL=1. This is local ordinary-traffic presentation on
// actual generated national tiles, with no player/session or transport writes.
const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const at=(i,j)=>world.at(i*width,originY(j));

function observe({i,j,y,stamps,route}){
 const x=i*width,tiles=[i-2,i-1,i,i+1].map(k=>at(k,j)).filter(Boolean);
 const inside=v=>Math.abs(v.x-x)<=130&&Math.abs(v.y-y)<=145;
 const move=createAmbientMotion(),queue=junctionTraffic(),clearance=createRoadClearance();
 const opts={world,footprint:roadVehicleFootprint,isVisible:inside};
 const maps=stamps.map(stamp=>{
  const nominal=tiles.flatMap(tile=>flows(tile,stamp));
  // No special closures, external traffic commands or deliberately spawned
  // obstacle. This isolates the schedule key before any collision variant.
  const scheduled=queue(nominal,new Map(),stamp,world);
  const actors=move(clearance(scheduled,[],stamp,roadVehicleFootprint,null,world),stamp,opts);
  return {nominal,actors,car:actors.find(v=>v.route===route),visible:actors.filter(inside)}
 });
 return {x,y,inside,maps,from:at(i-1,j),to:at(i,j),route}
}
const edge={i:9397,j:11596,y:8349436,stamps:[4950,4975,5000],route:'h11596/9396/1'};
const control={i:9338,j:11592,y:8346716,stamps:[14950,14975,15000],route:'h11592/9336/1'};

test('the ordinary approach to the west end of 杏林大道 stays in view on real pavement',()=>{
 const r=observe(edge),[a,b,c]=r.maps;
 assert.deepEqual([r.from.key,r.to.key,r.to.avenue?.road,r.x],[419,241552481,'杏林大道',7893480]);
 assert.ok(a.car&&b.car&&!b.car.bus);
 assert.equal(b.car.x,7893477.914178237);
 assert.ok(r.inside(b.car)&&r.x-b.car.x<3&&clearDriveHull(world,models[b.car.shape],b.car.x,b.car.y,b.car.angle));
 assert.equal(driveSurface(r.to,r.x+3,r.y),'paved');
 assert.ok(!c.nominal.some(v=>v.route===r.route),'the next source does not emit the prior ordinary slot');
 // A mere alias to an existing nearby corridor car cannot solve this fixture.
 assert.ok(!c.nominal.some(v=>!v.bus&&v.d===1&&Math.hypot(v.x-b.car.x,v.y-b.car.y)<=260*.025));
});
test('the 银杏路 ordinary/ordinary edge preserves the same vehicle instead of replacing it',()=>{
 const r=observe(control),[a,b,c]=r.maps;
 assert.deepEqual([r.from.key,r.to.key],[241469105,241469106]);
 assert.ok(a.car&&b.car&&c.car);
 assert.ok(r.inside(b.car)&&r.inside(c.car));
 assert.ok(c.car.x>=b.car.x&&c.car.x-b.car.x<3);
 assert.equal(c.visible.filter(v=>v.route===r.route).length,1);
});
test('a stable transfer must preserve the visible 杏林大道 vehicle without a duplicate',{
 todo:'The corridor schedule emits no adjacent successor for this phase; align identity and physical movement before landing a fix.'
},()=>{
 const r=observe(edge),[,b,c]=r.maps;
 assert.ok(c.car,'the rendered ordinary identity disappears while still in frame');
 assert.ok(c.car.x>=b.car.x&&c.car.x-b.car.x<=260*.025);
 assert.equal(c.visible.filter(v=>v.route===r.route).length,1);
});
