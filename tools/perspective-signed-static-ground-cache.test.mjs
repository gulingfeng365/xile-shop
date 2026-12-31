import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate,row,column} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {perspectiveView} from '../site/city2d-perspective.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const root=new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url);
const read=f=>JSON.parse(readFileSync(new URL(f,root),'utf8'));
assert.equal(read('pin.json').manifestDigest,'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
const immutable=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.freeze(x);for(const v of Object.values(x))immutable(v)}return x};
const doors=new Set(read('directory.json').flatMap(d=>d.doors));
function signedWorld(sealed){
 const files=['districts/YD-XL-XLC-YX.json','districts/YD-XL-XLC-NW.json'];
 // Production map-reader passes the same recursive seal after validation.
 const districts=files.map(f=>openDistrict(sealed?immutable(read(f)):read(f),sealed?{seal:immutable}:{}));
 const original=nativeProjection({isLegacy:id=>doors.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
 const area=combineRebuildDistricts(districts),ground=streetGround(area,original),cache=new Map();
 const world=Object.assign(Object.create(original),{at(x,y){const i=column(x),j=row(y),k=i+'/'+j;if(!cache.has(k))cache.set(k,measuredTile(ground,area,i,j)??ground.lookup(i,j).tile??original.at(x,y));return cache.get(k)}});
 return{world,ground,cache};
}
globalThis.devicePixelRatio=1;
function paint(heading){
 let ops=[],path=[],color;
 const ctx={
  set fillStyle(v){color=v},get fillStyle(){return color},
  createLinearGradient(){return{addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},ellipse(){},
  beginPath(){path=[]},closePath(){path.push(['close'])},lineTo(...p){path.push(['line',...p])},moveTo(...p){path.push(['move',...p])},
  fill(){ops.push({color,points:path.slice()})},stroke(){},
 };
 const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({width:390,height:844}),dataset:{}};
 const cam=perspectiveView(canvas,{initial:heading,figure(){},canSee:()=>true});
 return (world,p,t)=>{ops=[];cam.turn(.002);cam.frame({x:p[0],y:p[1],room:'street',world,people:[],props:[],night:false,t});return ops};
}
for(const [name,p,heading] of [['signed hospital corner',[7901040,8324258],-Math.PI/2],['signed dense housing',[7901650,8324270],-Math.PI/2]])test(name+': cached frozen geometry agrees with existing unsealed painter, and reload invalidates old tile identity',()=>{
 const a=signedWorld(true),b=signedWorld(false),drawA=paint(heading),drawB=paint(heading);
 assert.ok(a.ground.clear(p)&&!blocker('street',...p,a.world,true));
 for(const t of [50,90,130])assert.deepEqual(drawA(a.world,p,t),drawB(b.world,p,t));
 const originalTiles=[...a.cache.values()].filter(tile=>tile.rebuild?.blocks.length);
 assert.ok(originalTiles.length>0&&originalTiles.every(tile=>tile.rebuild.blocks.every(Object.isFrozen)));
 a.cache.clear();
 assert.deepEqual(drawA(a.world,p,170),drawB(b.world,p,170));
 assert.ok([...a.cache.values()].filter(tile=>tile.rebuild?.blocks.length).every(tile=>!originalTiles.includes(tile)));
});
