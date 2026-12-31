import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile,districtWindow} from '../site/city2d-rebuild-world.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate,row,column,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {metre,coreX,coreY,coreI,coreJ,localLane} from '../site/city2d-grid.js';

import {blocker,lakeFooting} from '../site/city2d-geometry.js';

import * as renderer from '../site/city2d-perspective.js';
const {perspectiveView}=renderer;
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













import {layout,streetSurface,pedestrianRoadPlace,onRoad,roadCenter,streetZebraOffset} from '../site/city2d-streets.js';
const fixtures=[{i:9337,j:11592,key:241469105,bend:0},{i:9338,j:11593,key:1,bend:0},{i:9399,j:11585,key:241323364,bend:-5},{i:9403,j:11585,key:241323368,bend:6}];
const get=f=>world.at(f.i*width,originY(f.j));
const W=600,H=720,lens=Math.min(W*.91,H*1.28),eye=1.56*metre,near=5;
const rectPoints=([x,y,w,h],z)=>[[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]];
function projected(vertices,f){
 const c=Math.cos(f.heading),s=Math.sin(f.heading),cam=vertices.map(([x,y,z])=>{const u=x-f.p[0],v=y-f.p[1];return[-s*u+c*v,z-eye,c*u+s*v]});
 if(cam.every(q=>q[2]<near)||cam.every(q=>q[2]>1100)||cam.every(q=>q[0]>(q[2]+8)*1.2)||cam.every(q=>q[0]<-(q[2]+8)*1.2))return null;
 const pts=[];for(let i=0;i<cam.length;i++){const a=cam[i],b=cam[(i+1)%cam.length];if(a[2]>=near)pts.push(a);if((a[2]>=near)===(b[2]>=near))continue;const d=(near-a[2])/(b[2]-a[2]);pts.push([a[0]+(b[0]-a[0])*d,a[1]+(b[1]-a[1])*d,near])}
 return pts.map(([s,u,d])=>[W*.5+s*lens/d,H*.45-u*lens/d]);
}
function draw(f,make=perspectiveView){
 globalThis.devicePixelRatio=1;const rows=[],translations=[];let path=[],paths=[],color;
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},createLinearGradient(){return{addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(...q){translations.push(q)},scale(){},arc(){},
  beginPath(){path=[];paths=[]},lineTo(...q){path.push(q)},moveTo(...q){if(path.length)paths.push(path.slice());path=[q]},closePath(){if(path.length)paths.push(path.slice());path=[]},
  fill(){for(const p of paths)rows.push({color,points:p});if(path.length)rows.push({color,points:path.slice()})},stroke(){}
 };
 const cv={getContext:()=>brush,getBoundingClientRect:()=>({width:W,height:H}),dataset:{}};
 make(cv,{initial:f.heading,figure(){},canSee:()=>true}).frame({x:f.p[0],y:f.p[1],room:'street',world,people:[],props:[],night:false,t:100});return{rows,translations};
}
const eq=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6;
const same=(a,b)=>a.length===b.length&&a.every(p=>b.some(q=>eq(p,q)));
function contains(p,q){let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [x,y]=p[i],[u,v]=p[j];if((y>q[1])!==(v>q[1])&&q[0]<(u-x)*(q[1]-y)/(v-y)+x)hit=!hit}return hit}
const projectPoint=(p,f,z)=>projected(rectPoints([p[0],p[1],.001,.001],z),f)?.[0];


function sourceArt(tile){
 const stripes=[],seams=[],stops=[],dashes=[],roads=[];let transform=[1,0,0,1,tile.x,tile.y],stack=[],color,strokeColor,lineWidth,shape,points=[];
 const point=(x,y)=>[transform[0]*x+transform[2]*y+transform[4],transform[1]*x+transform[3]*y+transform[5]];
 const change=(a,b,c,d,e,f)=>{const [A,B,C,D,E,F]=transform;transform=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F]};
 const capture=(x,y,w,h,r=0)=>{
  // These are the original upright, source-defined marking dimensions.
  if(stack.length!==1)return;
  const p=point(x,y),q={color,rect:[p[0],p[1],w,h],radius:r};
  if(color==='#f9efd0'&&(w===24&&h===5.8||w===6.3&&h===24))stripes.push(q);
  if(color==='#747f77'&&w===3.9&&h===30)seams.push(q);
  if(color==='#f8d584'&&w===21&&h===3)dashes.push(q);
  if(color==='#747f77'&&w===840&&h===2*localLane)roads.push(q);
 };
 const brush=new Proxy({save(){stack.push(transform.slice())},restore(){transform=stack.pop()},
  translate(x,y){change(1,0,0,1,x,y)},rotate(a){change(Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0)},scale(a,b){change(a,0,0,b,0,0)},
  set fillStyle(v){color=v},get fillStyle(){return color},set strokeStyle(v){strokeColor=v},get strokeStyle(){return strokeColor},set lineWidth(v){lineWidth=v},get lineWidth(){return lineWidth},
  beginPath(){shape=null;points=[]},roundRect(x,y,w,h,r=0){shape=[x,y,w,h,r]},fill(){if(shape)capture(...shape)},fillRect(...a){capture(...a)},
  moveTo(x,y){points=[point(x,y)]},lineTo(x,y){points.push(point(x,y))},
  stroke(){if(stack.length===1&&strokeColor==='#f9efd0'&&lineWidth===3.5&&points.length===2){
   const [a,b]=points,d=Math.abs(a[0]-b[0]),h=Math.abs(a[1]-b[1]),w=lineWidth;
   stops.push({color:strokeColor,rect:d?[Math.min(a[0],b[0]),a[1]-w/2,d,w]:[a[0]-w/2,Math.min(a[1],b[1]),w,h],radius:0})
  }}
 },{get(o,k){return k in o?o[k]:()=>{}}});
 streetSurface(brush,tile);return{stripes,seams,stops,dashes,roads};
}
function rounded(q,z=.15){
 const [x,y,w,h]=q.rect,r=q.radius,pts=[];
 if(!r)return rectPoints(q.rect,z);
 for(const [a,b,start] of [[x+w-r,y+r,-Math.PI/2],[x+w-r,y+h-r,0],[x+r,y+h-r,Math.PI/2],[x+r,y+r,Math.PI]])
  for(let i=0;i<=4;i++)pts.push([a+r*Math.cos(start+i*Math.PI/8),b+r*Math.sin(start+i*Math.PI/8),z]);
 return pts;
}
const format=rows=>rows.map(q=>JSON.stringify([q.color,...q.rect.map(x=>Math.round(x*1e5)/1e5),q.radius])).sort();
for(const fixture of fixtures)test('actual retained YX urban intersection '+fixture.i+'/'+fixture.j+' shows all four existing zebra arms and original approach bars',()=>{
 const tile=get(fixture),{cx,cy}=layout(tile);assert.equal(tile.key,fixture.key);assert.equal(tile.place?.bend??0,fixture.bend);
 assert.deepEqual(districtWindow(tile.x+cx,tile.y+cy),['YD-XL-XLC-YX']);
 assert.ok(!tile.rebuild&&!tile.fourLane&&!tile.avenue&&!tile.network&&!tile.lake&&!layout(tile).rural);
 const source=sourceArt(tile);assert.equal(source.stripes.length,56);assert.equal(source.seams.length,2);assert.equal(source.stops.length,4);assert.equal(source.roads.length,1);
 const marks=renderer.nativeUrbanMarks?.(tile);
 if(marks){assert.deepEqual(marks.groups.map(format),[format(source.stripes),format(source.seams),format(source.stops)]);assert.equal(renderer.nativeUrbanMarks(tile),marks)}
 for(const {rect:[x,y,w,h]} of source.stripes){const p=[x+w/2,y+h/2];assert.equal(pedestrianRoadPlace(tile,...p),'zebra');assert.ok(onRoad(tile,...p))}
 const local=(x,y)=>[tile.x+cx+x,tile.y+cy+y];
 for(const q of [local(106,0),local(0,106)])assert.ok(ground.clear(q));
 assert.equal(pedestrianRoadPlace(tile,...local(86,0)),'road');assert.equal(ground.clear(local(86,0)),false);
 const views=[{p:local(106,90),heading:-Math.PI/2},{p:local(106,-90),heading:Math.PI/2},{p:local(-106,90),heading:-Math.PI/2},{p:local(90,106),heading:Math.PI},{p:local(-90,106),heading:0}];
 let visible=0,oldFalse=0,dashes=0,asphalt=0;
 for(const f of views){assert.ok(ground.clear(f.p)&&!blocker('street',...f.p,world,true));
  const {rows}=draw(f);
  for(const q of [...source.stripes,...source.seams,...source.stops]){
   const p=projected(rounded(q),f);if(!p?.length)continue;visible++;
   assert.ok(rows.some(r=>r.color===q.color&&same(r.points,p)),'missing original marking '+JSON.stringify(q.rect));
  }
  for(const q of source.dashes){
   const p=projected(rectPoints(q.rect,.11),f);if(!p?.length)continue;dashes++;
   assert.ok(rows.some(r=>r.color==='#f8d584'&&same(r.points,p)),'missing original approach dash');
  }
  for(let u=0;u<840;u+=48){
   const p=projected(rectPoints([tile.x+u,tile.y+cy-localLane,Math.min(48,840-u),2*localLane],.10),f);
   if(!p?.length)continue;asphalt++;assert.ok(rows.some(r=>r.color==='#747f77'&&same(r.points,p)),'retained original asphalt material missing');
  }
  for(const side of [-1,1])for(let k=-3;k<=3;k++){
   const r=[tile.x+roadCenter(tile,cy)+side*100-15,tile.y+cy+k*18-5,30,10];
   const p=projected(rectPoints(r,.15),f);if(!p?.length)continue;oldFalse++;
   assert.ok(!rows.some(r=>r.color==='#ffefd2'&&same(r.points,p)),'old false painted zebra');
  }
 }
 assert.ok(visible>80&&oldFalse>10&&dashes>10&&asphalt>20);
});
test('actual ordinary marks cache is narrow and recomputes changed layout; special or measured tiles do not receive it',()=>{
 const t=get(fixtures[2]),helper=renderer.nativeUrbanMarks;assert.equal(typeof helper,'function');
 for(const props of [{key:0},{lake:true},{rebuild:{}},{fourLane:true},{avenue:{}},{network:{}},{harbor:true},{portBasin:true},{rural:true,place:null},{place:{promenade:true}},{place:{canal:true}}])
  assert.equal(helper({...t,...props}),null);
 const copy={...t,place:{...t.place}},first=helper(copy);assert.equal(helper(copy),first);copy.place.bend+=4;
 const next=helper(copy);assert.notEqual(next,first);assert.equal(next.groups[0][0].rect[0]-first.groups[0][0].rect[0],4);
});