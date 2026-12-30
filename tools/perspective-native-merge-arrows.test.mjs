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

import {blocker} from '../site/city2d-geometry.js';
import {streetSurface,onRoad,pedestrianRoadPlace} from '../site/city2d-streets.js';

import {perspectiveView} from '../site/city2d-perspective.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const root=new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url);
const read=f=>JSON.parse(readFileSync(new URL(f,root),'utf8'));
const pin=read('pin.json');
assert.equal(pin.revision,'xl-map-02-05f56dbbb7a3b6f9ac5af2f9');
assert.equal(pin.manifestDigest,'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
const district=openDistrict(read('districts/YD-XL-XLC-YX.json')),south=openDistrict(read('districts/YD-XL-XLC-NW.json'));
const doors=new Set(read('directory.json').flatMap(d=>d.doors));
const original=nativeProjection({isLegacy:id=>doors.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
const area=combineRebuildDistricts([district,south]),ground=streetGround(area,original),cache=new Map();
const world=Object.assign(Object.create(original),{at(x,y){
  const i=column(x),j=row(y),k=i+'/'+j;
  if(!cache.has(k))cache.set(k,measuredTile(ground,area,i,j)??ground.lookup(i,j).tile??original.at(x,y));
  return cache.get(k);
}});











const color='#f9f1d7cc',W=400,H=800,lens=Math.min(W*.91,H*1.28),eye=1.56*metre;
const fixtures=[
 {name:'west sand street eastbound taper',tile:[9404,11561],target:[7900039,8324453.078161564],p:[7900039,8324525.078161564],heading:-Math.PI/2},
 {name:'adjacent northbound taper',tile:[9404,11560],target:[7899880.0693333335,8323361],p:[7899880.0693333335,8323289],heading:Math.PI/2},
 {name:'south retained block northbound taper',tile:[9405,11562],target:[7900720.0693333335,8324801],p:[7900720.0693333335,8324729],heading:Math.PI/2},
 {name:'apricot north road westbound taper',tile:[9402,11555],target:[7897841,8319946.921838436],p:[7897841,8319874.921838436],heading:Math.PI/2}
];
function flatArrows(tile){
 let m=[1,0,0,1,tile.x,tile.y],stack=[],path=[],fillStyle;const rows=[];
 function transform(a,b,c,d,e,f){const [A,B,C,D,E,F]=m;m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F]}
 const add=(x,y)=>{const [a,b,c,d,e,f]=m;path.push([a*x+c*y+e,b*x+d*y+f])};
 const ctx={save(){stack.push(m.slice())},restore(){m=stack.pop()},translate(x,y){transform(1,0,0,1,x,y)},rotate(a){transform(Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0)},
  beginPath(){path=[]},lineTo:add,moveTo:add,roundRect(){},closePath(){},stroke(){},set fillStyle(v){fillStyle=v},get fillStyle(){return fillStyle},
  fill(){if(fillStyle===color)rows.push(path.slice())}
 };
 streetSurface(ctx,tile);return rows;
}
function project(q,f,z=.125){
 const c=Math.cos(f.heading),s=Math.sin(f.heading),u=q[0]-f.p[0],v=q[1]-f.p[1],d=c*u+s*v;
 assert.ok(d>5);return [W*.5+(-s*u+c*v)*lens/d,H*.45+(eye-z)*lens/d];
}
function draw(f,source=world,make=perspectiveView){
 globalThis.devicePixelRatio=1;
 const rows=[];let path=[],fillStyle;
 const ctx={createLinearGradient(){return{addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[]},lineTo(...p){path.push(p)},moveTo(...p){path.push(p)},closePath(){},stroke(){},set fillStyle(v){fillStyle=v},get fillStyle(){return fillStyle},
  fill(){rows.push({color:fillStyle,points:path.slice()})}
 };
 const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 make(canvas,{initial:f.heading,figure(){},canSee:()=>true}).frame({x:f.p[0],y:f.p[1],room:'street',world:source,people:[],props:[],night:false,t:100});
 return rows;
}
const same=(a,b)=>a.length===b.length&&a.every((p,i)=>Math.hypot(p[0]-b[i][0],p[1]-b[i][1])<1e-6);
const at=f=>world.at(f.tile[0]*width,originY(f.tile[1]));
function contains(p,q){let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [x,y]=p[i],[u,v]=p[j];if((y>q[1])!==(v>q[1])&&q[0]<(u-x)*(q[1]-y)/(v-y)+x)hit=!hit}return hit}
for(const f of fixtures)test('original actual '+f.name+' arrow has the same seven projected vertices and real road footprint',()=>{
 const tile=at(f);assert.ok(tile.fourLane&&!tile.rebuild);
 assert.ok(ground.clear(f.p));assert.equal(blocker('street',...f.p,world,true),undefined);
 const actual=flatArrows(tile).filter(p=>contains(p,f.target));
 assert.equal(actual.length,1,'exact original top-down arrow at public fixture must exist');
 assert.equal(actual[0].length,7);
 for(const point of actual[0]){assert.ok(onRoad(tile,...point));assert.equal(pedestrianRoadPlace(tile,...point),'road')}
 const expected=actual[0].map(p=>project(p,f));
 const frame=draw(f);
 assert.equal(frame.filter(p=>p.color===color&&same(p.points,expected)).length,1,'missing/duplicated or displaced original outbound arrow');
});
test('no merge arrow is synthesized for the actual full-width retained block or signed two-lane road',()=>{
 const full=world.at(9403*width,originY(11561)),signed=world.at(9405*width,originY(11561));
 assert.ok(full.fourLane&&!full.rebuild&&signed.rebuild);
 assert.equal(flatArrows(full).length,0);
 const f={p:[7900039,8324525.078161564],heading:-Math.PI/2};
 for(const tile of [full,signed]){
  const source=Object.assign(Object.create(world),{at(x,y){return column(x)===column(tile.x)&&row(y)===row(tile.y)?tile:null}});
  assert.equal(draw(f,source).filter(p=>p.color===color).length,0);
 }
});
test('west sand street meets the actual 72-unit signed road at its boundary without fabricating width or changing asphalt tint',()=>{
 const f={p:[7900039,8324525.078161564],heading:Math.atan2(8324396-8324525.078161564,7900200-7900039)};
 assert.ok(ground.clear(f.p));
 const western=world.at(9404*width,originY(11561)),eastern=world.at(9405*width,originY(11561));
 assert.equal(western.streetSection(0,840).half,72);
 const rows=draw(f);
 for(const point of [[7900194,8324396],[7900206,8324396]]){assert.ok(onRoad(world.at(...point),...point));
  assert.ok(rows.some(p=>p.color==='#536562'&&contains(p.points,project(point,f,.10))));}
 for(const point of [[7900194,8324450],[7900206,8324450]]){assert.equal(onRoad(world.at(...point),...point),false);
  assert.equal(rows.some(p=>p.color==='#536562'&&contains(p.points,project(point,f,.10))),false);}
});
