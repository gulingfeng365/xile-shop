import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate,row,column,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';

import * as renderer from '../site/city2d-perspective.js';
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




import {sampleNpcStreetMobility} from '../site/city2d-npc-street-mobility.js';
import {parkingBays,onRoad} from '../site/city2d-streets.js';
import {roadVehicleFootprint} from '../site/city2d-traffic.js';
import {automobile} from '../site/city2d-vehicles.js';
import {arterialHalf} from '../site/city2d-network.js';
import {express,rail} from '../site/city2d-corridors.js';
import {createRequire} from 'node:module';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const {perspectiveView,civilRoadArtwork,civilRoadStyle}=renderer;
const W=390,H=844,d=1.5;globalThis.devicePixelRatio=d;
const lawful=p=>ground.clear(p)&&!blocker('street',...p,world,true);
const at=(i,j)=>world.at(i*width,originY(j));
const host=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function snip(start,end){const a=host.indexOf(start),b=host.indexOf(end,a);assert.ok(a>=0&&b>a,start);return host.slice(a,b+end.length)}
const bodyFactory=Function('world','roadVehicleFootprint','arterialHalf','express','rail',snip('function inTunnel(tile,u,v,angle){','\n}')+'\n'+snip('function localRoadBody(v){','\n}')+'\nreturn localRoadBody;');
const localRoadBody=bodyFactory(world,roadVehicleFootprint,arterialHalf,express,rail);
const nearSource=snip('if(world63OwnerPlay&&Math.abs(npcCar.x-x)<=410&&Math.abs(npcCar.y-y)<=410){','\n   }');
const helper=snip('const appendCivilEye=(body,shape,color,brake,npcOwned=false)=>{','\n  };');
const drawBlock=snip('const farEye=world63OwnerPlay&&!!perspective&&!drawingLandscape','\n   }});');
const invoke=Function('npcCar','x','y','world63OwnerPlay','perspective','drawingLandscape','roadTime','ctx','motor','localRoadBody','actors','visibleRoadScenes','civilEyeExtras',nearSource+'\n'+helper+'\n'+drawBlock);
function frame(actor,p,{time=0,draw=1,eye=true,owner=true,landscape=false}={}){
 const rows=[],near=[],actors=[];
 const cv=createCanvas(420,340),ctx=cv.getContext('2d');if(actor){
  ctx.translate(210-actor.x,170-actor.y);
  invoke(actor,...p,owner,eye?{civilRoadStyle}:null,landscape,time,ctx,automobile,localRoadBody,actors,near,rows);
 }
 for(let k=0;k<draw;k++)for(const a of actors)a.draw();
 let alpha=0;const px=ctx.getImageData(0,0,cv.width,cv.height).data;for(let i=3;i<px.length;i+=4)if(px[i])alpha++;
 return{rows,near,alpha};
}
function sample(tile,ms=0,scope={},stolen=[]){
 assert.ok(!tile.rebuild&&!tile.avenue&&!tile.lake&&parkingBays(tile).length>0);
 return sampleNpcStreetMobility({tiles:[tile],crowd:[],ms,carClock:ms,continuityScope:scope,stolen,clearFootway:(x,y)=>lawful([x,y]),occupied:[]}).cars[0];
}
function scene(p,h){const cv=createCanvas(Math.round(W*d),Math.round(H*d));cv.getBoundingClientRect=()=>({width:W,height:H});cv.dataset={};
 const cam=perspectiveView(cv,{initial:h,figure(){},canSee:()=>true});let tick=100;return (rows,near=[])=>{const t=tick+=50;cam.frame({x:p[0],y:p[1],room:'street',world,people:[],props:[],night:false,t,civilRoadVehicles:near,civilRoadExtras:rows});return cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;}}
function diff(a,b){let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;return n}
const cases=[
 [9336,11593,[7842422.5,8347326],0,true],
 [9337,11592,[7843741,8346166],Math.PI/2,true],
 [9337,11594,[7843797.2545,8348596],-Math.PI/2,false],
 [9337,11595,[7843751.12095,8348116],Math.PI/2,false]
];
test('four same-frame signed original native NPC cars have actual overhead paint and regain only the real far-eye appearance',()=>{
 for(const [i,j,p,h,parked] of cases){
  const actor=sample(at(i,j));assert.ok(actor?.npcOwned&&lawful(p));assert.equal(actor.selfParked,parked);
  assert.equal(Math.round(Math.hypot(actor.x-p[0],actor.y-p[1])),600);
  const f=frame(actor,p);assert.equal(f.near.length,0);assert.equal(f.rows.length,1);assert.ok(f.alpha>200);
  assert.deepEqual(Object.keys(f.rows[0]).sort(),['x','y','c','s','halfLength','halfWidth','level','shape','color','brake','npcOwned'].sort());
  assert.equal(f.rows[0].x,actor.x);assert.equal(f.rows[0].y,actor.y);
  assert.ok(diff(scene(p,h)([]),scene(p,h)(f.rows))>200);
  assert.equal(diff(scene(p,h)([]),scene(p,h)(frame(null,p).rows)),0);
 }
});
test('a same real NPC crosses the 410 boundary without double paint or model changes; only an actual draw admits appearance',()=>{
 const actor=sample(at(9336,11593)),near=[actor.x-400,actor.y],far=[actor.x-420,actor.y];
 const a=frame(actor,near),b=frame(actor,far),x=frame(actor,far,{draw:0}),twice=frame(actor,far,{draw:2});
 assert.equal(a.rows.length,0);assert.equal(a.near.length,1);
 assert.equal(b.rows.length,1);assert.equal(b.near.length,0);
 assert.deepEqual(civilRoadArtwork(a.near),civilRoadArtwork(b.rows));
 assert.equal(x.rows.length,0);assert.equal(twice.rows.length,1);
 assert.equal(frame(actor,far,{time:null}).rows.length,0);
 assert.equal(frame(actor,far,{eye:false}).rows.length,0);
 assert.equal(frame(actor,far,{owner:false}).rows.length,0);
 assert.equal(frame(actor,far,{landscape:true}).rows.length,0);
 for(const a of [{...actor,visualOnly:true},{...actor,historical:true},{...actor,held:true},{...actor,special:true},{...actor,npcOwned:false},{...actor,shape:'unknown-shape'}])assert.equal(frame(a,far).rows.length,0);
 const absent=sample(at(9336,11593),0,{},[actor.route]);assert.equal(absent,undefined);
 assert.equal(frame(absent,far).rows.length,0);
});
test('exact actual native full-height wall, reverse view and original underpass still reject the distant civil body',()=>{
 const actor=sample(at(9337,11592)),p=[7843081,8347426],h=-Math.PI/4;
 assert.ok(lawful(p));const f=frame(actor,p);assert.equal(f.rows.length,1);
 assert.equal(diff(scene(p,h)([]),scene(p,h)(f.rows)),0);
 const open=cases[1][2];assert.equal(diff(scene(open,-Math.PI/2)([]),scene(open,-Math.PI/2)(frame(actor,open).rows)),0);
 const t=at(9405,11583),under={...actor,x:t.x+420,y:t.y+rail.mid,heading:Math.PI/2};
 assert.equal(localRoadBody({...under,style:under.shape,angle:under.heading}).level,'underpass');
 assert.equal(frame(under,[under.x,under.y-600]).rows.length,0);
});
test('same original moving car remains same anonymous source across actual consecutive clock frames and vanishes only after source removal',()=>{
 const tile=at(9337,11594),p=cases[2][2],h=cases[2][3],scope={},paint=scene(p,h),empty=scene(p,h);
 let prior=null,moved=false,id=null;
 for(let k=0;k<8;k++){
  const actor=sample(tile,k*100,scope);assert.ok(actor&&!actor.selfParked);
  if(id===null)id=actor.route;assert.equal(actor.route,id);
  const f=frame(actor,p,{time:k*100});assert.equal(f.rows.length,1);const row=f.rows[0];
  if(prior){const dist=Math.hypot(row.x-prior.x,row.y-prior.y);assert.ok(dist<100);if(dist>0)moved=true;}
  prior=row;assert.ok(diff(empty([]),paint(f.rows))>20);
 }
 assert.ok(moved);assert.deepEqual(paint(frame(null,p).rows),empty([]));
});
