import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate,row,column,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {metre,coreX,coreY} from '../site/city2d-grid.js';
import {homes} from '../site/city2d-orbit.js';
import {verifyLot} from '../site/city2d-map-contract.js';
import {housingFloor} from '../site/city2d-rebuild-housing.js';
import {serviceFloor} from '../site/city2d-rebuild-services.js';

import {pedestrianRoadPlace,onRoad} from '../site/city2d-streets.js';
import {blocker} from '../site/city2d-geometry.js';

import {perspectiveView,buildingSolid} from '../site/city2d-perspective.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const root=new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url);
const read=f=>JSON.parse(readFileSync(new URL(f,root),'utf8'));
const pin=read('pin.json');
assert.equal(pin.revision,'xl-map-02-05f56dbbb7a3b6f9ac5af2f9');
assert.equal(pin.manifestDigest,'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
const district=openDistrict(read('districts/YD-XL-XLC-YX.json'));
const doors=new Set(read('directory.json').flatMap(d=>d.doors));
const original=nativeProjection({isLegacy:id=>doors.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
const area=combineRebuildDistricts([district]),ground=streetGround(area,original),cache=new Map();
const world=Object.assign(Object.create(original),{at(x,y){
  const i=column(x),j=row(y),k=i+'/'+j;
  if(!cache.has(k))cache.set(k,measuredTile(ground,area,i,j)??ground.lookup(i,j).tile??original.at(x,y));
  return cache.get(k);
}});





// Four actual signed doors with all four facings. The original building,
// measured ground entrance and indoor signed plan are the same geometry.
const fixtures=[
 {id:'road-965959729',kind:'service',rect:[7836996,8346322,596,1276],threshold:[7836996,8346960],p:[7836912,8346960],facing:'W',width:48,heading:0},
 {id:'xlb-yd-xl-xlc-satellite-0004-11',kind:'housing',rect:[7522036,8178416,736,584],threshold:[7522404,8178416],p:[7522404,8178332],facing:'N',width:32,heading:Math.PI/2},
 {id:'road-964293701',kind:'housing',rect:[7920140,8323328.5,424,416],threshold:[7920564,8323536.5],p:[7920648,8323536.5],facing:'E',width:32,heading:Math.PI},
 {id:'xlb-yd-xl-xlc-dispersed-0002-4',kind:'service',rect:[7548076.5,8337504,356,320],threshold:[7548254.5,8337824],p:[7548254.5,8337908],facing:'S',width:48,heading:-Math.PI/2}
];
const W=400,H=800,lens=Math.min(W*.91,H*1.28),horizon=H*.45;
const same=(a,b)=>a.length===b.length&&a.every((n,i)=>Math.abs(n-b[i])<1e-6);
const samePoints=(a,b)=>a.length===b.length&&a.every((q,i)=>same(q,b[i]));
function draw(world,f){
 globalThis.devicePixelRatio=1;
 const polygons=[];let path=[],color;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},
  createLinearGradient(){return {addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[]},closePath(){},lineTo(...q){path.push(q)},fill(){polygons.push({color,points:path.slice()})},stroke(){}
 };
 const canvas={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 perspectiveView(canvas,{initial:f.heading,figure(){},canSee:()=>true}).frame({x:f.p[0],y:f.p[1],room:'street',world,people:[],props:[],night:false,t:100});
 return polygons;
}
function doorPanel(f,width,height=2.25*metre){
 const [x,y]=f.threshold,[a,b]=({N:[1,0],S:[-1,0],E:[0,1],W:[0,-1]})[f.facing];
 const left=[x-a*width/2,y-b*width/2],right=[x+a*width/2,y+b*width/2];
 const c=Math.cos(f.heading),s=Math.sin(f.heading);
 const project=([x,y],z)=>{
  const u=x-f.p[0],v=y-f.p[1],depth=c*u+s*v;
  assert.ok(depth>5);
  return [W*.5+(-s*u+c*v)*lens/depth,horizon-(z-1.56*metre)*lens/depth];
 };
 return [project(left,0),project(right,0),project(right,height),project(left,height)];
}
const panels=(rows,f,width,height)=>rows.filter(r=>r.color==='#4e443b'&&samePoints(r.points,doorPanel(f,width,height))).length;
for(const f of fixtures)test('surveyed main doorway exact physical width '+f.id+' '+f.facing,()=>{
 const l=district.locate(f.id);assert.ok(l);verifyLot(l);
 assert.deepEqual(l.rect,f.rect);assert.deepEqual(l.threshold,f.threshold);assert.equal(l.facing,f.facing);assert.equal(l.spec.kind,f.kind);
 assert.ok(ground.clear(l.point));assert.ok(ground.anchors(l.point).length);
 assert.ok(ground.clear(f.p));assert.ok(world.at(...f.p).rebuild.onFootway(...f.p));
 assert.equal(pedestrianRoadPlace(world.at(...f.p),...f.p),null);
 assert.equal(blocker('street',...f.p,world,true),undefined);
 // The actual source floor's two exterior walls flank this opening. The
 // street transition still owns access; the vision renderer cannot
 // create a second door or change any permission by drawing a panel.
 const floor=(f.kind==='housing'?housingFloor:serviceFloor)(l.spec,1);
 const walls=floor.walls.filter(r=>r[1]+r[3]===l.spec.depth).sort((a,b)=>a[0]-b[0]);
 assert.equal(walls.length,2);
 assert.equal(walls[1][0]-walls[0][0]-walls[0][2],f.width);
 assert.equal((walls[0][0]+walls[0][2]+walls[1][0])/2,l.spec.frontage/2);
 const rows=draw(world,f);
 assert.equal(panels(rows,f,f.width),1,'door painting must match the measured opening, once');
 assert.equal(panels(rows,f,38),0,'the old generic opening is not the measured door');
});
test('retained unmeasured original facade keeps the legacy 38-unit doorway',()=>{
 const tile=original.at(coreX+100,coreY+100),lot=homes.find(q=>q.plotId==='school');
 assert.equal(tile.key,0);assert.ok(lot.original);
 const solid=buildingSolid(tile,lot),f={threshold:[solid.x+solid.width/2,solid.y+solid.depth],
  p:[solid.x+solid.width/2,solid.y+solid.depth+84],facing:'S',heading:-Math.PI/2};
 const height=Math.min(solid.height*.89,2.25*metre);
 assert.equal(panels(draw(original,f),f,38,height),1);
});
