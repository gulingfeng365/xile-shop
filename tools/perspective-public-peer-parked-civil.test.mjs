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


import {roadVehicleFootprint,replayRoadLevel,flows} from '../site/city2d-traffic.js';
import {automobile,models} from '../site/city2d-vehicles.js';
import {colors} from '../site/city2d-transit.js';
import {parkingBays,onRoad} from '../site/city2d-streets.js';
import {createRequire} from 'node:module';
const {perspectiveView,civilRoadStyle,civilRoadArtwork}=renderer;
let createCanvas;try{({createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas'))}catch{}
const host=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const helper=()=>{
 const anchor='const appendCivilEye=(body,shape,color,brake,npcOwned=false)=>{',i=host.indexOf(anchor);
 assert.ok(i>=0);const end=host.indexOf('\n  };',i);assert.ok(end>i);
 const fn=host.slice(i,end+5),rows=[];
 const add=Function('perspective','civilEyeExtras',fn+';return appendCivilEye;')({civilRoadStyle},rows);
 return{rows,add};
};
const W=390,H=844,d=1.5;globalThis.devicePixelRatio=d;
function body(v){return {...roadVehicleFootprint(v),level:replayRoadLevel(world,v)}}
const tile=world.at(9337*width,originY(11592));
const peerSource=flows(tile,1000,null,new Set(),world).find(v=>v.route==='h11592/9337/1');
assert.ok(peerSource);
const peer={x:peerSource.x,y:peerSource.y,angle:peerSource.angle,style:peerSource.shape,color:colors[0]||'#bc6241',brake:!!peerSource.brake};
const bay={id:'bay/xlb-yd-xl-xlc-dispersed-0001-1/1',camera:[8112477,8514854],centre:[8112402,8514854],rect:[8112372,8514788,60,132]};
const parked={x:bay.centre[0],y:bay.centre[1],angle:Math.PI/2,style:'compact',color:colors[1]||'#bc6241',brake:false};
const peerCamera=[peer.x,peer.y+180];
function lawful(p){return ground.clear(p)&&!blocker('street',...p,world,true)}
function ray(pos,x,y){const n=Math.ceil(Math.hypot(x-pos[0],y-pos[1])/9);for(let k=1;k<n;k++)if(blocker('street',pos[0]+(x-pos[0])*k/n,pos[1]+(y-pos[1])*k/n,world))return false;return true}
function scene(pos,heading){
 const cv=createCanvas(Math.round(W*d),Math.round(H*d));cv.getBoundingClientRect=()=>({width:W,height:H});cv.dataset={};
 const cam=perspectiveView(cv,{initial:heading,figure(){},canSee:(u,v)=>ray(pos,u,v)});
 return (extra,ambient=[],time=100,beam=false,room='street')=>{
  cam.frame({x:pos[0],y:pos[1],room,world,people:[],props:[],night:false,t:time,civilRoadVehicles:ambient,civilRoadExtras:extra,civilRoadLowBeam:beam});
  return cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
 };
}
function diff(a,b){let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;return n}
function overhead(v){const cv=createCanvas(340,300),c=cv.getContext('2d');c.translate(170-v.x,170-v.y);automobile(c,v.x,v.y,v.angle,v.color,v.brake,v.style,{});const a=c.getImageData(0,0,340,300).data;let n=0;for(let i=3;i<a.length;i+=4)if(a[i])n++;return n}
function count(a,hex){const n=parseInt(hex.slice(1),16),r=n>>16,g=n>>8&255,b=n&255;let c=0;for(let i=0;i<a.length;i+=4)if(a[i]===r&&a[i+1]===g&&a[i+2]===b)c++;return c}

test('existing same-frame host uses only existing plotted peer/own registered parked road bodies, never ambient interaction list',()=>{
 assert.match(host,/if\(p\.vehicle&&!tram\)\{\s*const body=addRoadBody\(\{x:u,y:v,style:p\.style,angle:p\.angle\}\);\s*appendCivilEye\(body,p\.style,colors\[p\.paint\]\|\|'#bc6241',p\.brake\);\s*\}/);
 assert.match(host,/if\(world63OwnerPlay&&registeredParked&&!String\(registeredParked\.key\|\|''\)\.startsWith\('combat:'\)&&spot===registeredParked\.spot&&key===registeredParked\.key&&model===registeredParked\.model&&!drivingRegistered\)\s*appendCivilEye\(body,cars\[model\]\[4\],colors\[paintFor\(garage,model\)\],false\)/);
 assert.match(host,/civilRoadVehicles:visibleRoadScenes\.concat\(civilEyeAmbient\),civilRoadLowBeam:night&&\(world63OwnerPlay\|\|world63ReadOnly\),civilRoadExtras:civilEyeExtras/);
 assert.equal((host.match(/civilEyeExtras\.push/g)||[]).length,1);
 assert.equal((host.match(/appendCivilEye\(body,/g)||[]).length,2);
});
test('exact original host helper strips identifiers and excludes unknown, mismatched level or non-visible vehicles',()=>{
 const {rows,add}=helper(),v={...body(peer),alias:'synthetic-qa-private',name:'synthetic-not-forwarded',ownerId:'synthetic-test-owner',depotKey:'synthetic-registered-key',plate:'synthetic-plate',route:'synthetic-route'};
 add(v,peer.style,peer.color,peer.brake);
 assert.deepEqual(Object.keys(rows[0]).sort(),['x','y','c','s','halfLength','halfWidth','level','shape','color','brake'].sort());
 assert.deepEqual(rows[0],{x:peer.x,y:peer.y,c:Math.cos(peer.angle),s:Math.sin(peer.angle),halfLength:models[peer.style][0],halfWidth:models[peer.style][1],level:'surface',shape:peer.style,color:peer.color,brake:peer.brake});
 add(v,'unsupported-test',peer.color,false);add({...v,level:'underpass'},peer.style,peer.color,false);add(null,peer.style,peer.color,false);
 assert.equal(rows.length,1);assert.equal(civilRoadArtwork(rows,false).length,1);
});
test('real signed measured parking bay permits the same compact hull rather than an invented parking rectangle',()=>{
 const t=world.at(...bay.centre),b=parkingBays(t).find(b=>b.id===bay.id);assert.ok(b);assert.deepEqual(b.rect,bay.rect);assert.equal(b.length,132);assert.equal(b.width,60);
 assert.ok(onRoad(t,...bay.centre));assert.ok(world.at(...bay.camera).rebuild.onFootway(...bay.camera));assert.ok(lawful(bay.camera));
 const v=body(parked);assert.ok(2*v.halfLength<132&&2*v.halfWidth<60);assert.equal(v.level,'surface');
 const {rows,add}=helper();add({...v,depotKey:'synthetic-isolated-registration'},parked.style,parked.color,false);
 assert.equal(rows.length,1);assert.equal(rows[0].x,bay.centre[0]);assert.equal(rows[0].y,bay.centre[1]);assert.ok(!('depotKey' in rows[0]));
});
test('isolated ordinary public peer projection and own parked compact both already draw overhead, and same actual body now appears in eye view',{skip:!createCanvas},()=>{
 for(const [v,p,heading] of [[peer,peerCamera,-Math.PI/2],[parked,bay.camera,Math.PI]]){
  assert.ok(lawful(p));assert.ok(overhead(v)>600);
  const {rows,add}=helper();add(body(v),v.style,v.color,v.brake);
  const make=scene(p,heading),base=make([]),live=make(rows,[],200);
  const control=scene(p,heading);assert.ok(diff(control([],[],200),live)>1000);
  assert.equal(diff(control([],[],300),make([],[],300)),0);
 }
});
test('ordinary ambient traffic still uses its own beam flag, while isolated existing peer/parked source follows original no-beam motor state',{skip:!createCanvas},()=>{
 const p=[peer.x-160,peer.y-120],heading=Math.atan2(120,160);assert.ok(lawful(p));
 const {rows,add}=helper();add(body(peer),peer.style,peer.color,false);
 const make=scene(p,heading),a=make(rows,[],100,true),control=scene(p,heading),b=control(rows,[],100,false);
 assert.equal(diff(a,b),0);assert.ok(count(a,'#b94033')+count(a,'#fd8451')>2);
 const x=scene(p,heading),y=scene(p,heading);assert.ok(diff(x([],rows,100,true),y([],rows,100,false))>0);
});
test('same visible public peer body changes pose and leaves source with no cached remnant; illegal level and new scene obey original exclusion',{skip:!createCanvas},()=>{
 const {rows,add}=helper();add(body(peer),peer.style,peer.color,false);
 const p=peerCamera,head=-Math.PI/2,make=scene(p,head),clear=scene(p,head);
 assert.ok(diff(make(rows,[],100),clear([],[],100))>10000);
 const next={...peer,x:peer.x+20};assert.ok(onRoad(world.at(next.x,next.y),next.x,next.y));
 const newFrame=helper();newFrame.add(body(next),next.style,next.color,false);
 const moved=make(newFrame.rows,[],200);assert.ok(diff(moved,scene(p,head)(rows,[],200))>1000);
 assert.equal(diff(make([],[],300),clear([],[],300)),0);
 const excluded=helper();excluded.add({...body(peer),level:'underpass'},peer.style,peer.color,false);assert.equal(excluded.rows.length,0);
 assert.equal(diff(make(excluded.rows,[],400),clear([],[],400)),0);
});
