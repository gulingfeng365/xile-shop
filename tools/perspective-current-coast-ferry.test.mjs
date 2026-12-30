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

import {perspectiveView} from '../site/city2d-perspective.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const root=new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url);
const read=f=>JSON.parse(readFileSync(new URL(f,root),'utf8'));
const pin=read('pin.json');
assert.equal(pin.revision,'xl-map-02-05f56dbbb7a3b6f9ac5af2f9');
assert.equal(pin.manifestDigest,'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
const district=openDistrict(read('districts/YD-CG-03-D01.json'));
const doors=new Set(read('directory.json').flatMap(d=>d.doors));
const original=nativeProjection({isLegacy:id=>doors.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
const area=combineRebuildDistricts([district]),ground=streetGround(area,original),cache=new Map();
const world=Object.assign(Object.create(original),{at(x,y){
  const i=column(x),j=row(y),k=i+'/'+j;
  if(!cache.has(k))cache.set(k,measuredTile(ground,area,i,j)??ground.lookup(i,j).tile??original.at(x,y));
  return cache.get(k);
}});











import {coastFerryStops,coastSea,coastFerryWater,createCoastFerry,paintCoastFerry} from '../site/city2d-coast-ferry.js';
import {coastPortLand,coastPortDeckRects} from '../site/city2d-coast-port-access.js';
const service=createCoastFerry(world);assert.ok(service?.result?.ok);

import {civilFerryArtwork} from '../site/city2d-perspective.js';
import {transitVehicle,transitSize} from '../site/city2d-vehicles.js';
import {createRequire} from 'node:module';
let createCanvas;try{({createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas'))}catch{}
const W=390,H=844,d=1.5;globalThis.devicePixelRatio=d;
const source=v=>({x:v.x,y:v.y,angle:v.angle,color:'#368877',painted:true});
const phases=[0,service.result.duration[0]+10000];
function lawful(p){return service.walkable(...p)&&!blocker('street',...p,world,true)}
function scene(pos,heading){
 const cv=createCanvas(Math.round(W*d),Math.round(H*d));cv.getBoundingClientRect=()=>({width:W,height:H});cv.dataset={};
 const cam=perspectiveView(cv,{initial:heading,figure(){},canSee:()=>true});
 return(rows,t=100)=>{cam.frame({x:pos[0],y:pos[1],room:'street',world,people:[],props:[],night:false,t,civilFerries:rows});return cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data};
}
function diff(a,b){let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;return n}
function overhead(v){
 const cv=createCanvas(400,350),c=cv.getContext('2d');c.translate(200-v.x,200-v.y);
 transitVehicle(c,v.x,v.y,v.angle,'渡轮','#368877',0);const a=c.getImageData(0,0,400,350).data;let n=0;for(let i=3;i<a.length;i+=4)if(a[i])n++;return n
}
const readSource=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
test('only existing original gated currently painted ferry source passes to eye view, without private or voyage fields and without new cached named dependency',()=>{
 const city=readSource('city2d.js'),eye=readSource('city2d-perspective.js');
 assert.ok(/const coastPilotEnabled=world63OwnerPlay&&document\.body\.hasAttribute\('data-world63-coast-pilot'\)/.test(city));
 assert.ok(/const boat=coastService\.at\(society\?\.trafficTime\(\)\)/.test(city));
 assert.ok(/coastRendered=\{\.\.\.boat,paintedAt:t\};[\s\S]*const civilFerryVisual=\{x:boat\.x,y:boat\.y,angle:boat\.angle,color:'#368877',painted:false\}/.test(city));
 assert.ok(/transitVehicle\(ctx,boat\.x,boat\.y,boat\.angle,'渡轮','#368877',t\);civilFerryVisual\.painted=true/.test(city));
 assert.ok(/const civilFerries=coastPilotEnabled&&coastService&&!indoor\(\)&&!drawingLandscape\?actors\.flatMap\(actor=>\{\s*const q=actor\.civilFerryVisual;return q\?\.painted\?\[q\]:\[\]/.test(city));
 assert.ok(/signalAt,civilTrams,civilFerries,civilRoadVehicles:visibleRoadScenes/.test(city));
 const url=city.match(/from '([^']*city2d-coast-ferry\.js\?v=[^']+)'/)?.[1];
 assert.ok(url);assert.ok(eye.includes("import * as coastVisualSource from '"+url+"'"));
 assert.ok(/if\(typeof water!=='function'\)return \[\];/.test(eye));
 assert.ok(/city2d-perspective\.js\?v=[^']*coastFerryEye-v1(?:-[^']*)?'/.test(city));
});
test('both original actual signed ports and full 46.134-second original course keep the same paintable boat with no visual reset',()=>{
 assert.deepEqual(transitSize['渡轮'],[168,54,36]);assert.ok(Math.abs(service.result.period-46134.15981839823)<1e-6);
 const north=service.at(0),east=service.at(phases[1]);
 assert.deepEqual([north.x,north.y],[13366560,1506453]);assert.deepEqual([east.x,east.y],[13370323,1506404]);
 let n=0;
 for(let t=0;t<service.result.period;t+=25){
  const v=service.at(t),p=source(v),q=civilFerryArtwork([p,p]);
  assert.equal(q.length,1,'lost original current boat at actual source phase '+t);
  assert.deepEqual([q[0].x,q[0].y,q[0].L,q[0].W,q[0].height],[v.x,v.y,84,27,36]);
  assert.equal(q[0].c,Math.cos(v.angle));assert.equal(q[0].s,Math.sin(v.angle));assert.ok(coastFerryWater(v.x,v.y));
  n++;
 }
 assert.ok(n>1800);
});
test('reject invisible, inland and actual original dry deck centres and true hull reaching land, without rejecting legal boarding-edge contact',()=>{
 const v=service.at(10300),p=source(v),s=coastFerryStops[0];assert.ok(coastFerryWater(v.x,v.y));assert.equal(civilFerryArtwork([p]).length,1);
 const road=[s.x,s.landY],deck=[s.x,s.y-55];assert.ok(coastPortLand(...road)&&coastSea(...deck)&&!coastFerryWater(...deck));
 for(const bad of [{...p,painted:false},{...p,color:'#000000'},{...p,x:road[0],y:road[1]},{...p,x:deck[0],y:deck[1]},{...p,x:NaN}])
  assert.deepEqual(civilFerryArtwork([bad]),[]);
 const near=[s.x+90,s.y-5];assert.ok(coastFerryWater(...near));
 assert.deepEqual(civilFerryArtwork([{...p,x:near[0],y:near[1]}]),[],'actual outer hull would reach the original shore');
 const q=civilFerryArtwork([{...p,id:'synthetic-not-forwarded',cycle:5,atPort:'synthetic',pier:[1,2]}])[0];
 assert.deepEqual(Object.keys(q).sort(),['x','y','c','s','L','W','height','color'].sort());
});
test('actual old overhead current public ferry was visible, both gate-preserving true terminal and dry pier eye viewpoints now show same hull',{skip:!createCanvas},()=>{
 for(let k=0;k<2;k++){
  const s=coastFerryStops[k],v=service.at(phases[k]),p=source(v);
  assert.ok(overhead(v)>5000,'original actual ordinary ferry already draws overhead');
  for(const [x,y] of [[s.x,s.landY],[s.x,s.y-55],[s.x+110,s.landY]]){
   const at=[x,y],h=Math.atan2(v.y-y,v.x-x);assert.ok(lawful(at));
   assert.ok(diff(scene(at,h)([]),scene(at,h)([p]))>10000);
  }
 }
});
test('actual original six ferry side windows are not lost to the cabin face depth on a legal dock view',{skip:!createCanvas},()=>{
 const s=coastFerryStops[0],v=service.at(0),p=[s.x,s.landY],a=scene(p,-Math.PI/2)([source(v)]),c=Math.cos(v.angle),sn=Math.sin(v.angle),lens=Math.min(W*.91,H*1.28),eye=1.56*metre;
 for(let i=0;i<6;i++){
  const x=(i-3)*17+7.5,y=18,z=27.5,u=v.x+c*x-sn*y-p[0],q=v.y+sn*x+c*y-p[1],depth=-q;
  const sx=Math.round((W*.5+u*lens/depth)*d),sy=Math.round((H*.45-(z-eye)*lens/depth)*d);let yes=false;
  for(let j=sy-2;j<=sy+2;j++)for(let k=sx-2;k<=sx+2;k++){
   const n=(j*Math.round(W*d)+k)*4;if(a[n]===134&&a[n+1]===185&&a[n+2]===180)yes=true;
  }
  assert.ok(yes,'original side window '+i+' hidden by average wall depth');
 }
});
test('same actual ferry departs through original boarding-edge contact with uninterrupted visible movement, then source loss and offscreen clear',{skip:!createCanvas},()=>{
 const s=coastFerryStops[0],p=[s.x,s.landY],h=-Math.PI/2,make=scene(p,h),control=scene(p,h);let prev=null,previousX=service.at(10000).x;
 for(let t=10000;t<=10600;t+=100){
  const v=service.at(t);assert.ok(v.x>=previousX&&v.x-previousX<30);previousX=v.x;
  const rows=[source(v)],a=make(rows,t),empty=control([],t);
  assert.ok(diff(a,empty)>7500,'actual departure lost a visible current ferry at phase '+t);
  if(prev)assert.ok(diff(a,prev)>500);prev=a;
 }
 assert.equal(diff(make([],10700),control([],10700)),0);
 const v=service.at(0);
 assert.equal(diff(scene(p,Math.PI/2)([]),scene(p,Math.PI/2)([source(v)])),0);
});
test('shared same hull wall test uses actual ferry and camera coordinates; isolated full-height wall hides, low pier obstacle never erases hull',{
 },()=>{
 // There is no existing full-height building directly in the real signed
 // CG03 berth view. This is an explicitly isolated geometry control,
 // not a claim about a new/persisted coastal map building.
 const eyeSrc=readSource('city2d-perspective.js'),a=eyeSrc.indexOf('  function civilBodyHidden('),b=eyeSrc.indexOf('  function drawCivilRoadVehicle(',a);
 assert.ok(a>=0&&b>a);
 const fnSrc=eyeSrc.slice(a,b),v=service.at(0),s=coastFerryStops[0],p=[s.x,s.landY],c=Math.cos(v.angle),sn=Math.sin(v.angle),corners=[];
 for(const x of [-84,84])for(const y of [-27,27])corners.push([v.x+c*x-sn*y,v.y+sn*x+c*y]);
 const wall={x:v.x-155,y:v.y+130,width:310,depth:60,height:120};
 const query=h=>Function('x','y','eye','civilOccluders',fnSrc+';return civilBodyHidden;')(p[0],p[1],1.56*metre,[{...wall,height:h}]);
 assert.equal(query(120)(v.x,v.y,corners,77),true);
 assert.equal(query(24)(v.x,v.y,corners,77),false);
});
