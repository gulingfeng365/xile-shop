import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8'),city=read('city2d.js'),traffic=read('city2d-traffic.js'),vehicles=read('city2d-vehicles.js');
// Read the served movement functions below. Check the real dispatch
// instead of comparing an archived copy of both functions byte for byte.
assert.match(city,/if\(world63OwnerPlay&&!indoor\(\)\)steerPlannedFoot\(u-x,v-y\);\s*else steer\(u-x,v-y\);/);
const strip=s=>s.replace(/\bexport (const|function)/g,'$1');
const body=strip(traffic.slice(traffic.indexOf('const footHalf='),traffic.indexOf('function rotatingPose(')));
const tram=strip(vehicles.slice(vehicles.indexOf('export const tramSpacing='),vehicles.indexOf('// The shared route supplies')));
const begin=city.indexOf('function steer(a,b,manual=false){'),start=city.indexOf('function steerPlannedFoot(a,b){',begin),end=city.indexOf('\n}',start)+2;
assert(begin>=0&&start>begin&&end>start);const steer=city.slice(begin,end);
function fixture(x0,y0,opts){
 const src=`const rebuilt=null,world63OwnerPlay=true,world63ScopedPlay=true,indoor=()=>false,car=false,coastService=null,world={},rotate=(a,b)=>[a,b],angle=()=>0,currentWetVehicle=()=>null,canvas={dataset:{}},transitSize={'有轨电车':[132,46,61]};${tram}${body}
 let x=${x0},y=${y0},dir=0;const roadBodies=opts.tram?[tramGroundBody(0,0,1)]:[],walkable=opts.walkable??(()=>true),blocker=(r,u,v)=>!walkable(u,v);
 ${steer}
 ({manual:(a,b)=>{steer(a,b,true);return {x,y,blocked:canvas.dataset.blockedByVehicle}},old:(a,b)=>{steer(a,b);return {x,y,blocked:canvas.dataset.blockedByVehicle}},next:(a,b)=>{steerPlannedFoot(a,b);return {x,y,blocked:canvas.dataset.blockedByVehicle}},direct:(a,b)=>pedestrianVehicleBlocked(roadBodies,x,y,x+a,y+b)})`;
 return runInNewContext(src,{opts});
}
test('actual articulated tram corner: planned diagonal keeps its verified linear segment, even in reverse',()=>{
 for(const [x,y,a,b] of [[-214,-30.5,2.8,-2.8],[214,30.5,-2.8,2.8]]){
  const old=fixture(x,y,{tram:true}),next=fixture(x,y,{tram:true}),manual=fixture(x,y,{tram:true});
  assert.equal(old.direct(a,b),false);const prev=old.old(a,b);
  assert.equal(prev.x,x);assert.equal(prev.y,y+b);assert.equal(prev.blocked,'true');
  const hit=next.next(a,b);assert.equal(hit.x,x+a);assert.equal(hit.y,y+b);assert.equal(hit.blocked,'false');
  assert.equal(manual.manual(a,b).x,x); // manual slide unchanged
  const back=next.next(-a,-b);assert.ok(Math.abs(back.x-x)<1e-9&&Math.abs(back.y-y)<1e-9);
 }
});
test('ordinary cardinal and free diagonal speed remain unchanged; blocked dynamic sweep and static midpoint refuse',()=>{
 for(const [x,y,a,b,opts] of [[-260,-45,4,0,{tram:true}],[-260,-45,0,-4,{tram:true}],[-10,-10,2.8,2.8,{tram:false}]]){
  const old=fixture(x,y,opts),next=fixture(x,y,opts);
  assert.equal(JSON.stringify(old.old(a,b)),JSON.stringify(next.next(a,b)));
 }
 const old=fixture(-214,-30.5,{tram:true}),next=fixture(-214,-30.5,{tram:true});
 assert.equal(old.direct(3,0),true);assert.equal(JSON.stringify(old.old(3,0)),JSON.stringify(next.next(3,0)));
 const staticOld=fixture(-10,-10,{tram:false,walkable:x=>x!==-8}),staticNew=fixture(-10,-10,{tram:false,walkable:x=>x!==-8});
 assert.equal(staticOld.old(4,0).x,-6);assert.equal(staticNew.next(4,0).x,-10);
});
