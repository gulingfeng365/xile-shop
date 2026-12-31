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
const district=openDistrict(read('districts/YD-XL-XLC-YX.json')),south=openDistrict(read('districts/YD-XL-XLC-NW.json'));
const doors=new Set(read('directory.json').flatMap(d=>d.doors));
const original=nativeProjection({isLegacy:id=>doors.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
const area=combineRebuildDistricts([district,south]),ground=streetGround(area,original),cache=new Map();
const world=Object.assign(Object.create(original),{at(x,y){
  const i=column(x),j=row(y),k=i+'/'+j;
  if(!cache.has(k))cache.set(k,measuredTile(ground,area,i,j)??ground.lookup(i,j).tile??original.at(x,y));
  return cache.get(k);
}});









import {createHash} from 'node:crypto';
// Visible facade path digests from the exact previous renderer on the
// same actual signed YX/NW map and 390x844 view. No people or interactive
// equipment in these public civil geometry-only frames.
const fixtures=[
 {p:[7900756,8323500],heading:0,baseline:899,max:291,visible:282,hash:'399d46c60f5c4f716e8b60c0fec4f160d372358e284ac45abde7eced4337a582'},
 {p:[7900768,8323910],heading:.45,baseline:1193,max:381,visible:364,hash:'cfc12f078596900de4c40042400892a47fceb68df7c67ef5f12ef592576c712a'},
 {p:[7901040,8324258],heading:-Math.PI/2,baseline:543,max:339,visible:336,hash:'fe3f9d59dce8e80d9bb7ba67a1630d030d3feb7bf41679e5a2284b1df9d0317b'},
 {p:[7901650,8324270],heading:-Math.PI/2,baseline:972,max:588,visible:550,hash:'a47d1dfc9697a2494ebab361f2d3ea8c9575e09da099f4432c7685262174a3c4'},
 {p:[7910460,8327855],heading:-Math.PI/2,baseline:413,max:413,visible:242,hash:'943fd675c7d278807e2d9aedfcf5fe0e700e85fbbc88893966c1073a5b2dfd08'},
 {p:[7900756,8323500],heading:0,night:true,baseline:899,max:291,visible:282,hash:'78fdc2e67b141694538b69fd3f51052e1342dea43fe2b46e6869969c0e956bb1'}
];
function capture(make,f){
 globalThis.devicePixelRatio=1.5;const rows=[];let color,path=[];
 const palette=new Set(['#76a4a4','#f7d59b','#ffedca','#f8e9c9','#f6d39e']);
 const brush={set fillStyle(v){color=v},get fillStyle(){return color},
  createLinearGradient(){return {addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[]},closePath(){},lineTo(...q){path.push(q)},moveTo(...q){path.push(q)},
  fill(){if(palette.has(color))rows.push([color,path.slice()])},stroke(){}
 };
 const canvas={getContext:()=>brush,getBoundingClientRect:()=>({width:390,height:844}),dataset:{}};
 make(canvas,{initial:f.heading,figure(){},canSee:()=>true}).frame({x:f.p[0],y:f.p[1],room:'street',world,people:[],props:[],night:!!f.night,t:100});
 return [rows.length,createHash('sha256').update(JSON.stringify(rows)).digest('hex')];
}

const sourceUrl=new URL('../site/city2d-perspective.js',import.meta.url);
const raw=readFileSync(sourceUrl,'utf8');
const marker='const panel=(l,r,lo,hi,tint,edge)=>face([point(l,lo),point(r,lo),point(r,hi),point(l,hi)],tint,edge,false,distance);';
assert.equal(raw.split(marker).length,2);
// Instrument only the actual facade panel call site in a separate test
// module. Its original math, imports and all other source remain equal.
// The production module is also invoked directly, uninstrumented.
const instrumented=raw.replace(marker,'const panel=(l,r,lo,hi,tint,edge)=>{globalThis.__civilPaneAttempts++;return face([point(l,lo),point(r,lo),point(r,hi),point(l,hi)],tint,edge,false,distance)};')
 .replace(/from '([.][/][^']+)'/g,(_,ref)=>"from '"+new URL(ref,sourceUrl).href+"'");
const {perspectiveView:counted}=await import('data:text/javascript;base64,'+Buffer.from(instrumented).toString('base64'));
for(const f of fixtures)test('real signed facade retains prior complete visible geometry while skipping only offscreen panes '+f.p.join('/')+' '+f.heading+(f.night?' night':''),()=>{
 assert.ok(ground.clear(f.p));
 assert.deepEqual(capture(perspectiveView,f),[f.visible,f.hash]);
 globalThis.__civilPaneAttempts=0;
 try{
  assert.deepEqual(capture(counted,f),[f.visible,f.hash]);
  assert.ok(globalThis.__civilPaneAttempts<=f.max,'actual facade attempts '+globalThis.__civilPaneAttempts+' exceed reduced budget '+f.max+' (prior '+f.baseline+')');
 } finally {delete globalThis.__civilPaneAttempts}
});
