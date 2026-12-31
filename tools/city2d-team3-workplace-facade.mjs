// CITY_NATIONAL=1 node tools/city2d-team3-workplace-facade.mjs
// In a disposable integration with ONE frontage solution and the orbit patch.
// The command recorder verifies the renderer's actual wall transforms and
// hit polygons. The browser companion checks the finished art and controls.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {national} from '../site/city2d-grid.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {byDoor,builds,districtSites} from '../site/city2d-development.js';
import {expand} from '../site/city2d-roam.js';
import {camera,streetBearing,streetscape,footprint,hitFace,rotate} from '../site/city2d-orbit.js';
import {groundPitch} from '../site/city2d-projection.js';

assert.ok(national,'CITY_NATIONAL=1');
const source=readFileSync(new URL('../site/city2d-orbit.js',import.meta.url),'utf8');
const a=source.indexOf('function serviceElevation('),b=source.indexOf('function serviceEntrance(');
assert.ok(a>=0&&a<b,'apply the facade candidate to an isolated copy');
const elevation=runInNewContext(source.slice(a,b)+'\nserviceElevation',{byDoor,builds,footprint});
const faces='SENW';
const facing=['南','东','北','西'];
const samples=new Map();
const pairs=[];
for(const k of [1,2,3])pairs.push([k,null],[null,k]);
for(const i of [0,1,2,3])for(const j of [0,1,2,3])pairs.push([i,j]);
for(const year of [0,12]){
 const counts={year,services:0,other:0,S:0,E:0,N:0,W:0};
 const world=expand(region(simulate(0)),year,()=>{});
 for(const pair of pairs){
  world.syncSites({});
  world.syncSites(Object.fromEntries(districtSites.filter(q=>pair[q.slot-2]!=null)
    .map(q=>[q.id,{phase:'open',kind:pair[q.slot-2]}])));
  for(const q of districtSites){
   const t=world.at(q.i*width,originY(q.j)),l=t.lots[q.slot],kind=pair[q.slot-2];
   const out=elevation(t,l);
   if(!kind){
    assert.equal(out,l);
    counts.other++;
    continue;
   }
   assert.equal(out.serviceWall,faces.indexOf(l.facing));
   assert.ok(out.serviceWall>=0);
   const {serviceWall,...original}=out;
   assert.deepEqual(original,l);
   assert.equal(world.venues.get(q.id),l);
   assert.equal(l.use,builds[kind].use);
   const [x,y]=t.stops[q.id],d=footprint(l);
   const [du,dv]=[[0,1],[1,0],[0,-1],[-1,0]][serviceWall];
   assert.equal(x-du*30,t.x+l.u+du*l.w/2);
   assert.equal(y-dv*30,t.y+l.v+(dv-1)*d/2);
   counts.services++;counts[l.facing]++;
   const key=[l.facing,l.use,l.w,d].join('-');
   if(!samples.has(key))samples.set(key,[t,q]);
  }
 }
 assert.equal(counts.services,3780);
 assert.equal(counts.other,1764);
 for(const face of faces)assert.ok(counts[face]>0);
 console.log(JSON.stringify(counts));
}

// Drop unrelated models while retaining the tested lot's own slot, route
// and registered gate. The real renderer still builds every face polygon.
function isolate(t,q){
 return {...t,trees:[],streetLights:[],omitted:{pole:true,lamp:true},avenue:true,
   lots:t.lots.map((l,i)=>i===q.slot?l:{use:null})};
}
function recorder(){
 const marks=[],signs=[];
 const canvas=()=>{
  const stack=[];
  let plane=null;
  const locate=(x,y)=>{
   assert.ok(plane);
   const [a,b,c,d,e,f]=plane;
   marks.push([a*x+c*y+e,b*x+d*y+f]);
  };
  const ctx=new Proxy({
   save(){stack.push(plane)},restore(){plane=stack.pop()},
   transform(...m){plane=m},
   drawImage(image,x,y,w,h){if(image?.front)locate(x+w/2,y+h)},
   fillRect(x,y,w,h){
    if(this.fillStyle==='#493b30'&&w===36&&h===51)locate(x+w/2,y+h);
   },
   fillText(name){if(name.endsWith('侧入口'))signs.push(name)},
   getTransform(){return {a:1,b:0,c:0,d:1,e:0,f:0}}
  },{get:(o,k)=>o[k]??(()=>{})});
  return {getContext:()=>ctx};
 };
 const renderer=streetscape({treeStamp:canvas,frontStamp:()=>({front:true}),trees:[],fade:()=>false});
 const render=(t,q,direction,night)=>{
  marks.length=signs.length=0;
  const l=t.lots[q.slot],x=t.x+l.u,y=t.y+l.v;
  const angle=streetBearing(direction),w=800,h=720;
  const cam=camera(angle,x,y,w,h,1,w/2-x,h/2-y,true);
  const shapes=renderer(canvas().getContext(),[isolate(t,q)],cam,x,y,night,w,h,[],0);
  assert.ok(shapes.length>0&&shapes.every(shape=>shape.id===q.id));
  return {angle,shapes};
 };
 return {marks,signs,canvas,render};
}
const oldDocument=globalThis.document;
const {marks,signs,canvas,render}=recorder();
globalThis.document={createElement:k=>{assert.equal(k,'canvas');return canvas()}};
let frames=0,picks=0,notices=0;
try{
 for(const [block,q] of samples.values()){
  const l=block.lots[q.slot],idx=faces.indexOf(l.facing);
  const stale={...l};assert.equal(elevation(block,stale),stale);
  for(const night of [false,true])for(let yaw=0;yaw<16;yaw++){
   const {angle,shapes}=render(block,q,yaw,night);
   const side=[Math.cos(angle),Math.sin(angle),-Math.cos(angle),-Math.sin(angle)][idx];
   assert.equal(marks.length,Number(side>1e-8),q.id+' at yaw '+yaw);
   if(marks.length){
    const [dx,dy]=[[0,0],[l.w/2,-l.footprint/2],[0,-l.footprint],[-l.w/2,-l.footprint/2]][idx];
    const [u,y]=rotate(dx,dy,angle),v=y*groundPitch;
    assert.ok(Math.hypot(marks[0][0]-u,marks[0][1]-v)<1e-7);
    assert.equal(hitFace(shapes,u,v-10),q.id);
    picks++;
   }
   for(const label of signs){assert.equal(label,facing[idx]+'侧入口');notices++}
   if(yaw===0&&idx!==0)assert.equal(signs.length,1);
   frames++;
   // A cache hit must not paint the door again or change hit polygons.
   const warm=render(block,q,yaw,night);
   assert.deepEqual(warm.shapes,shapes);
   assert.equal(marks.length,0);
  }
 }
 const [t,q]=[...samples.values()].find(([t,q])=>t.lots[q.slot].facing==='N');
 const l=t.lots[q.slot],id=q.id;
 const point=[...t.stops[id]];
 point[1]+=1;
 const off={...t,stops:{...t.stops,[id]:point}};
 assert.equal(elevation(off,l),l);
 for(const extra of [{site:'building'},{closed:true},{officeCode:1},{firm:0},{schoolIndex:0},
  {tower:{}},{original:true},{city:l.city+1},{levels:5},{name:'同名测试'},{use:'residential'}]){
  const lot={...l,...extra},test={...t,lots:t.lots.map(v=>v===l?lot:v)};
  assert.equal(elevation(test,lot),lot);
 }
 // Same ID, name and geometry; only the real registered wall changes.
 const south={...l,facing:'S'};
 const turned={...t,lots:t.lots.map(v=>v===l?south:v),stops:{...t.stops,
  [id]:[t.x+l.u,t.y+l.v+30,...t.stops[id].slice(2)]}};
 const probe=recorder();
 globalThis.document={createElement:probe.canvas};
 const original=probe.render(t,q,0,false);
 assert.equal(probe.marks.length,0);
 assert.deepEqual(probe.signs,['北侧入口']);
 const next=probe.render(turned,q,0,false);
 assert.equal(probe.marks.length,1);
 assert.deepEqual(next.shapes,original.shapes);
 assert.ok(picks>0&&notices>0);
 console.log(JSON.stringify({samples:samples.size,frames,picks,notices,warm:frames}));
}finally{globalThis.document=oldDocument}
