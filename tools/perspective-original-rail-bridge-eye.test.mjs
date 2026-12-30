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




import {railAxes,stationing,railProfile} from '../site/city2d-hubs.js';
import {paintAlignment,deckHeight,beamDepth} from '../site/city2d-terminal.js';
import {camera} from '../site/city2d-orbit.js';
import {createRequire} from 'node:module';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const W=390,H=844,d=1.5;globalThis.devicePixelRatio=d;
const lawful=p=>ground.clear(p)&&!blocker('street',...p,world,true);
function profile(r,p,zoom=.68){
 const scale=Math.max(Math.min(2.15,Math.max(W/840,H/560,.93))*zoom,Math.max(W/1280,H/960));
 const cam=camera(0,...p,W,H,scale,W/2-p[0]*scale,H/2-p[1]*scale,true),blocks=[];
 for(let j=row(Math.max(world.top,cam.top));j<=row(cam.bottom);j++)for(let i=column(Math.max(0,cam.left));i<=column(cam.right);i++){
  const t=world.at(i*width,originY(j));if(t)blocks.push(t)
 }
 const at=stationing(r,...p),prof=railProfile(r,blocks,at-2000,at+2000,true);
 return{...prof,cam,blocks,at};
}
function actualGroundDraw(r,pr,p){
 const cv=createCanvas(W*d|0,H*d|0),c=cv.getContext('2d');c.scale(d,d);pr.cam.apply(c);paintAlignment(c,r,pr.surface,pr.piers,pr.underpasses);const a=c.getImageData(0,0,cv.width,cv.height).data;let visible=0;for(let i=3;i<a.length;i+=4)if(a[i])visible++;return visible;
}

function collect(r,pr,withEye){
 const cv=createCanvas(W*d|0,H*d|0),c=cv.getContext('2d');c.scale(d,d);pr.cam.apply(c);
 const rows=[];paintAlignment(c,r,pr.surface,pr.piers,pr.underpasses,withEye?rows:null);
 return{rows,data:c.getImageData(0,0,cv.width,cv.height).data};
}
function image(p,h,rows){
 const cv=createCanvas(W*d|0,H*d|0);cv.getBoundingClientRect=()=>({width:W,height:H});cv.dataset={};
 renderer.perspectiveView(cv,{initial:h,figure(){},canSee:()=>true}).frame({x:p[0],y:p[1],room:'street',world,people:[],props:[],night:false,t:100,civilRailBridge:rows});
 return{data:cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data,cv};
}
function diff(a,b){let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;return n}
const cases=[
 ['G102',74520,[7829667.595744939,8307384.858217325],-1.0140233248952728,19,0,244765],
 ['G101',79880,[7958275.984948979,8300426.932859923],-2.1970253802283457,16,0,69866],
 ['G102',77720,[7827262.696056139,8305192.928323679],2.1275716626094523,29,2,98820]
];
function originalRows(r,pr){
 const result=[];
 for(const [lo,hi]of pr.surface){let previousBridge=false;for(let a=lo,b;a<hi;a=b){
  b=Math.min(hi,(Math.floor(a/144)+1)*144);const mid=(a+b)/2,p=r.at(mid),grade=r.grade(mid),bridge=grade.type==='bridge';
  if(bridge){const next=Math.min(hi,(Math.floor(b/144)+1)*144),cs=Math.cos(p.axis),sn=Math.sin(p.axis),local=pr.piers.filter(t=>t>=a&&t<b).map(t=>t-mid);
   result.push({x:p.x,y:p.y,axis:p.axis,span:[a-mid-.8,b-mid+.8],half:139,innerHalf:132,top:deckHeight*grade.rise,bottom:deckHeight*grade.rise-beamDepth,
    capStart:!previousBridge,capEnd:b===hi||r.grade((b+next)/2).type!=='bridge',piers:local.map(t=>({x:p.x+t*cs,y:p.y+t*sn}))})
  }previousBridge=bridge
 }}return result
}
test('actual original G102 and G101 signed bridge painter yields only the original grade spans and existing pier positions; optional output changes no 2D pixels',()=>{
 for(const [name,pos,p,h,count,piers]of cases){
  const r=railAxes.find(q=>q.name===name),pr=profile(r,p);assert.ok(lawful(p));assert.equal(r.grade(pos).type,'bridge');
  assert.ok(pr.surface.some(([a,b])=>a<=pos&&b>=pos));const a=collect(r,pr,false),b=collect(r,pr,true);
  assert.deepEqual(b.rows,originalRows(r,pr));assert.equal(b.rows.length,count);assert.equal(b.rows.flatMap(q=>q.piers).length,piers);
  assert.ok(actualGroundDraw(r,pr,p)>1000);assert.equal(diff(a.data,b.data),0);assert.deepEqual(a.rows,[]);
 }
});
test('actual three legal signed first-person scenes regain original beam shape and the existing two pier appearances only',()=>{
 for(const[name,pos,p,h,count,piers,pixels]of cases){
  const r=railAxes.find(q=>q.name===name),pr=profile(r,p),rows=collect(r,pr,true).rows,a=image(p,h,[]),b=image(p,h,rows);
  assert.ok(diff(a.data,b.data)>pixels*.8);
  const q=r.at(pos),lens=Math.min(W*.91,H*1.28),depth=Math.hypot(q.x-p[0],q.y-p[1]),eye=1.56*24;
  const at=[Math.round(W*d/2),Math.round((H*.45-(deckHeight-eye)*lens/depth)*d)];
  assert.deepEqual([...b.cv.getContext('2d').getImageData(...at,1,1).data.slice(0,3)],[115,102,84]);
  const noPiers=image(p,h,rows.map(r=>({...r,piers:[]})));
  assert.equal(diff(b.data,noPiers.data)>1000,piers>0);
  assert.deepEqual(image(p,h,[]).data,a.data);
 }
});
test('true original covered intervals and out-of-view original approach remain unchanged; real foreground tree occludes bridge',()=>{
 for(const [name,pos,p]of [
  ['G102',2160,[7891120.519569377,8345588.395311698]],['G101',27047.5,[7915276.449101647,8331128.589462197]],
  ['G101',78180,[7956745.98553285,8301212.46018602]]
 ]){
  const r=railAxes.find(q=>q.name===name),pr=profile(r,p),q=r.at(pos),h=Math.atan2(q.y-p[1],q.x-p[0]),out=collect(r,pr,true).rows;
  assert.ok(lawful(p));assert.notEqual(r.grade(pos).type,'bridge');
  if(!pr.surface.length)assert.deepEqual(out,[]);else assert.equal(out.length,4);
  assert.equal(diff(image(p,h,[]).data,image(p,h,out).data),0);
 }
 const [name,pos,p,h]=cases[2],r=railAxes.find(q=>q.name===name),out=collect(r,profile(r,p),true).rows;
 const a=image(p,h,[]).cv.getContext('2d'),b=image(p,h,out).cv.getContext('2d');
 for(const [x,y,rgb]of [[480,300,[244,196,107]],[440,385,[244,196,107]],[540,430,[237,172,85]],[412,350,[244,196,107]],[470,640,[170,204,119]]]){
  assert.deepEqual([...a.getImageData(x,y,1,1).data.slice(0,3)],rgb);assert.deepEqual([...b.getImageData(x,y,1,1).data.slice(0,3)],rgb)
 }
});
test('host current public actor only accepts optional same actual bridge painter output; old module caches can ignore new argument',()=>{
 const read=f=>readFileSync(new URL('../site/'+f,import.meta.url),'utf8'),city=read('city2d.js'),terminal=read('city2d-terminal.js'),transit=read('city2d-transit.js'),eye=read('city2d-perspective.js');
 const q=x=>x.match(/from '([^']*city2d-terminal\.js\?v=[^']+)'/)?.[1];
 assert.ok(q(city)?.endsWith('civilRailBridgeEye-v1'));assert.equal(q(city),q(transit));
 assert.match(city,/city2d-transit\.js\?v=[^']*civilRailBridgeEye-v1'/);assert.match(city,/city2d-perspective\.js\?v=[^']*civilRailBridgeEye-v1'/);
 assert.match(city,/const eyeBridge=world63OwnerPlay&&perspective&&!drawingLandscape\?\[\]:null;\s*paintAlignment\(ctx,r,surface,piers,underpasses,eyeBridge\)/);
 assert.match(city,/civilRailBridge:railLayers\.flatMap\(q=>q\.eyeBridge\|\|\[\]\)/);
 assert.match(terminal,/export function paintAlignment\(c,r,surface,piers,underpasses=\[\],eyeBridge=null\)/);
 assert.match(terminal,/if\(bridge&&Array\.isArray\(eyeBridge\)\)/);
 assert.match(eye,/civilRailBridge=\[\]/);assert.match(eye,/civilBodyHidden\(middle\[0\],middle\[1\],groundCorners,high\)/);
 assert.doesNotMatch(city,/import \{[^}]*civilRailBridge[^}]*\} from/);
});
