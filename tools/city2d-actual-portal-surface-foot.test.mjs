import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {measuredTile} from '../site/city2d-rebuild-world.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetRow} from '../site/city2d-grid.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {rail,express} from '../site/city2d-corridors.js';
import {arterialHalf,outerLane,rampRadius,onRamp} from '../site/city2d-network.js';
import {pedestrianRoadPlace,boulevardSideZebraY,onRoad} from '../site/city2d-streets.js';
import {blocker} from '../site/city2d-geometry.js';
import {flows,roadVehicleFootprint,stationaryRoadOverlap,roadVehicleContact,curvedQueuePose,createRoadClearance} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{}));
const signed=process.env.XILE_ACTUAL_YX_DISTRICT;
let world=native,ground;
if(signed){
 const bytes=await readFile(signed);assert.equal(createHash('sha256').update(bytes).digest('hex'),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
 const raw=JSON.parse(bytes),area=openDistrict(raw),tiles=new Map();assert.equal(raw.district,'YD-XL-XLC-YX');
 ground=streetGround(area,native);
 world=Object.assign(Object.create(native),{at(x,y){
  const i=Math.floor(x/840),j=streetRow(y),key=i+','+j;
  if(!tiles.has(key)){const q=ground.lookup(i,j);tiles.set(key,q.changed?measuredTile(ground,area,i,j):q.tile);}
  return tiles.get(key)
 }});
}
const src=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const helper=src.match(/function crossingWalkers\([\s\S]*?(?=\n\/\/ Only expand the ambient crossing sample)/)?.[0];assert.ok(helper);
const crossingWalkers=Function(helper+';return crossingWalkers')();
const bodyFn=src.match(/function inTunnel\([^}]+?\}/)?.[0];assert.ok(bodyFn);
const inTunnel=Function('arterialHalf','rail','express',bodyFn+';return inTunnel')(arterialHalf,rail,express);
const placeAt=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
const fp=v=>({...roadVehicleFootprint(v),route:v.route,kind:'car',level:inTunnel(world.at(v.x,v.y),v.x,v.y,v.angle)?'underpass':'surface'});
const row=11583,cols=[9405,9429,9456],at=(i,j=row)=>world.at(streetX(i),streetY(j));
const feet=(x,y)=>({x,y,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',level:'surface',id:'local-verified-road-fixture'});
const guarded=p=>crossingWalkers([p],350,placeAt,true);
const cases=[
 [9405,1,'a11583/8/1/1',7900679.25,8340236],
 [9405,-1,'a11583/8/0/-1',7900562.25,8340076],
 [9429,1,'a11583/32/1/1',7920831.25,8340236],
 [9429,-1,'a11583/32/0/-1',7920721.75,8340076],
 [9456,1,'a11583/59/1/1',7943517.25,8340236],
 [9456,-1,'a11583/59/0/-1',7943417.75,8340076]
];
for(const [i,d,id,x,y] of cases)test('actual upper express carriageway '+id+' protects an observed surface foot despite the tunnel below',()=>{
 const tile=at(i),p=feet(x,y),physical={...p,halfLength:8.25,halfWidth:8.25};
 assert.ok(tile.network.tunnel&&tile.avenue.road==='文昌快速路');assert.equal(world.at(x,y),tile);
 assert.ok(onRoad(tile,x,y));assert.equal(blocker('street',x,y,world,true),undefined);
 const v=flows(tile,0,null,null,world).find(v=>v.route===id),n=flows(tile,350,null,null,world).find(v=>v.route===id);
 assert.ok(v&&n);assert.equal(v.d,d);assert.equal(fp(v).level,'surface');
 assert.equal(stationaryRoadOverlap(fp(v),physical),false,'initial actual car was not already in contact');
 const keep=createRoadClearance(),move=createAmbientMotion(),args={world,footprint:fp,isVisible:()=>true};
 const first=move(keep([v],[],0,fp,null,world),0,args)[0];assert.ok(first);
 const blockers=guarded(p),next=move(keep([n],blockers,350,fp,null,world),350,{...args,solid:blockers})[0];
 assert.ok(next);
 assert.equal(stationaryRoadOverlap(fp(next),physical),false,'actual surface traffic crossed the occupied foot');
 assert.equal(placeAt(x,y),'road','no invented zebra under the expressway');
 assert.equal(blockers.length,1,'actual observed surface foot is a collision body');
 assert.ok(next.brake,'actual bumper must yield');
 if(ground){
  assert.equal(ground.clear([x,y],[x,y],8),false,'server ground must not treat live express lanes as clear footways');
  assert.equal(ground.clear([x,y],[x,y],18),true,'same point is still legal vehicle ground');
 }
});
test('actual surface approaches, deck median, ramps and overwritten old stripes retain correct layer geometry',()=>{
 for(const i of cols){
  const t=at(i),q=(u,v)=>pedestrianRoadPlace(t,t.x+u,t.y+v);
  assert.equal(q(420,rail.mid),null,'upper median remains non-lane, not the lower crossing');
  for(const d of [-1,1]){
   assert.equal(q(200,rail.mid+d*(express.half-2)),'road');
   assert.equal(q(200,rail.mid+d*(express.half+19)),null,'the real side is not road');
   assert.equal(q(420+d*36,rail.mid+d*(express.half+60)),'road');
   assert.equal(q(420+d*36,boulevardSideZebraY(t.avenue,d)),'road','tunnel approach painter covers the old boulevard zebra');
   const r=rampRadius(t.network),u=420+outerLane+r-r*Math.cos(Math.PI/4),v=rail.mid+d*(express.lanes[2]+r-r*Math.sin(Math.PI/4));
   assert.ok(onRamp(t,u,v));assert.equal(q(u,v),'road','real connector ramp, not a fake crossing');
  }
 }
});
test('actual lower arterial route at the same coordinates is not a surface pedestrian collision',()=>{
 for(const i of cols){
  const t=at(i),up=at(i,row-1),routes=[];
  for(let clock=0;clock<8000&&!routes.length;clock+=100)routes.push(...flows(up,clock,null,null,world).filter(v=>v.axis===1&&v.d===1));
  assert.ok(routes.length);const from=routes[0],a=curvedQueuePose(world,from,t.y+rail.mid+80),b=curvedQueuePose(world,from,t.y+rail.mid+88);
  assert.ok(a&&b);const lower=fp({...from,...a}),next=fp({...from,...b});
  assert.equal(lower.level,'underpass');assert.equal(next.level,'underpass');assert.ok(onRoad(t,lower.x,lower.y));
  const p=feet(lower.x,lower.y),solid=guarded(p);
  assert.equal(placeAt(p.x,p.y),'road');assert.equal(solid.length,1);
  assert.equal(stationaryRoadOverlap(lower,solid[0]),false);
  assert.equal(roadVehicleContact(solid,lower,next),null,'upper foot cannot block an actual lower vehicle');
  assert.equal(guarded({...p,level:'underpass'}).length,0,'do not claim a fictional lower pedestrian crossing');
 }
});
