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



import {boulevard,nativeTramPlatformRects} from '../site/city2d-boulevard.js';
import {onRoad} from '../site/city2d-streets.js';
import {createRequire} from 'node:module';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const W=390,H=844,d=1.5;globalThis.devicePixelRatio=d;
const at=i=>world.at(i*width,originY(11596)),station=at(9401),second=at(9404);
const lawful=p=>ground.clear(p)&&!blocker('street',...p,world,true);
function paintEye(src,h){
 const p=[station.x+src[0],station.y+src[1]];assert.ok(lawful(p));
 const cv=createCanvas(Math.round(W*d),Math.round(H*d));cv.getBoundingClientRect=()=>({width:W,height:H});cv.dataset={};
 renderer.perspectiveView(cv,{initial:h,figure(){},canSee:()=>true}).frame({x:p[0],y:p[1],room:'street',world,people:[],props:[],night:false,t:100});
 return cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
}
function sample(data,src,h,target){
 const [dx,dy]=target.map((v,i)=>v-src[i]),side=-Math.sin(h)*dx+Math.cos(h)*dy,depth=Math.cos(h)*dx+Math.sin(h)*dy;
 const lens=Math.min(W*.91,H*1.28),eye=1.56*24;
 const sx=Math.round((W*.5+side*lens/depth)*d),sy=Math.round((H*.45-(.17-eye)*lens/depth)*d);
 const n=(sy*Math.round(W*d)+sx)*4;return [...data.slice(n,n+3)];
}
function count(a,color){let n=0;for(let i=0;i<a.length;i+=4)if(a[i]===color[0]&&a[i+1]===color[1]&&a[i+2]===color[2])n++;return n}
test('only actual native signed station tiles provide forty exact original platform pieces',()=>{
 for(const t of [station,second]){
  const rows=nativeTramPlatformRects(t);assert.equal(rows.length,40);assert.strictEqual(nativeTramPlatformRects(t),rows);
  const rel=rows.map(q=>({...q,rect:[q.rect[0]-t.x,q.rect[1]-t.y,q.rect[2],q.rect[3]]}));
  for(const [index,y,dir] of [[0,274,-1],[20,446,1]]){
   assert.deepEqual(rel[index],{rect:[483,y-10,336,21],color:'#796945',radius:6});
   assert.deepEqual(rel[index+1],{rect:[481,y-12,336,20],color:'#e8d9af',radius:6});
   assert.deepEqual(rel[index+2],{rect:[488,y-dir*6-2,325,4],color:'#efb758',radius:0});
   for(let n=0;n<17;n++)assert.deepEqual(rel[index+3+n],{rect:[489+n*19,y-dir*6-1,12,2],color:'#fff2a7',radius:0});
  }
 }
 for(const t of [at(9397),at(9400),at(9468),{...station,rebuild:true},{...station,water:true},{...station,network:{...station.network,tunnel:true}}])assert.deepEqual(nativeTramPlatformRects(t),[]);
});
test('real platform surfaces retain existing pedestrian ground and original 2D colors',()=>{
 const cv=createCanvas(840,720),ctx=cv.getContext('2d');boulevard(ctx,station,true);
 for(const [p,rgb] of [[[631,446],[232,217,175]],[[600,274],[232,217,175]],[[631,440],[255,242,167]],[[488,440],[239,183,88]]]){
  const v=p.map((n,i)=>n+[station.x,station.y][i]);// Original gold marking's extreme end lies outside the existing legal floor; drawing it must not grant access.
  const endpoint=p[0]===488;assert.equal(lawful(v),!endpoint);assert.equal(onRoad(station,...v),endpoint);
  assert.deepEqual([...ctx.getImageData(...p,1,1).data.slice(0,3)],rgb);
 }
});
test('actual narrow legal first-person view shows same platform and tactile color with real rounded edge',()=>{
 const src=[700,454],h=Math.PI,data=paintEye(src,h);
 assert.deepEqual(sample(data,src,h,[631,446]),[232,217,175]);
 assert.deepEqual(sample(data,src,h,[631,440]),[255,242,167]);assert.ok(count(data,[239,183,88])>100);
 const angle=[520,446],edge=paintEye(angle,h);
 assert.deepEqual(sample(edge,angle,h,[481.2,434.2]),[255,240,201]);
 assert.deepEqual(sample(edge,angle,h,[484,437]),[232,217,175]);
 assert.deepEqual(sample(edge,angle,h,[488,440]),[239,183,88]);
});
test('new optional platform export is guarded and shared by exact versioned modules',()=>{
 const readSource=f=>readFileSync(new URL('../site/'+f,import.meta.url),'utf8');
 const city=readSource('city2d.js'),art=readSource('city2d-art.js'),eye=readSource('city2d-perspective.js');
 const url=s=>s.match(/from '([^']*city2d-boulevard\.js\?v=[^']+)'/)?.[1];
 assert.ok(url(city)?.endsWith('nativeStationPlatform-v1'));assert.equal(url(art),url(city));assert.equal(url(eye),url(city));
 assert.match(city,/city2d-art\.js\?v=[^']*nativeStationPlatform-v1'/);
 assert.match(city,/city2d-perspective\.js\?v=[^']*nativeStationPlatform-v1-civilRailBridgeEye-v1'/);
 assert.match(eye,/const get=nativeTramGroundModule\.nativeTramPlatformRects;\s*if\(typeof get!=='function'\)return;/);
 assert.doesNotMatch(eye,/import \{[^}]*nativeTramPlatformRects[^}]*\} from/);
});
