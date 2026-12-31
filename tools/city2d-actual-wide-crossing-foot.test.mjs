import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {openDistrict,readBlock} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {measuredTile,combineRebuildDistricts} from '../site/city2d-rebuild-world.js';
import {streetRow} from '../site/city2d-grid.js';
import {streetX,streetY,contains,overlaps} from '../site/city2d-rebuild-block.js';
import {flows,roadVehicleFootprint,replayRoadLevel,ordinaryApproachGuard,junctionTraffic,createRoadClearance,stationaryRoadOverlap,responseTraffic,responseTrafficGuard} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {crossing,instruction} from '../site/city2d-junction.js';
import {rail,express} from '../site/city2d-corridors.js';

const host=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const fixture=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9402-11561-clock-target.json',import.meta.url)));
const bytes=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(bytes){
 assert.equal(createHash('sha256').update(bytes).digest('hex'),fixture.sourceDigest);
 const raw=JSON.parse(bytes);
 assert.deepEqual(raw.footways,fixture.footways);
 for(const p of fixture.places){
  const actual=raw.places.find(q=>q.id===p.id);
  for(const b of p.blocks)assert.deepEqual(actual.blocks.find(q=>q[0]===b[0]&&q[1]===b[1]),b);
 }
 for(const k of ['specs','legacy'])for(let i=0;i<fixture[k].length;i++)if(fixture[k][i]!=null)assert.deepEqual(fixture[k][i],raw[k][i]);
}
const blocks=fixture.places.flatMap(p=>p.blocks.map(b=>readBlock(fixture,p,b)));
const area=bytes?combineRebuildDistricts([openDistrict(JSON.parse(bytes))]):{district:fixture.district,
 around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,
 metro:{links:fixture.links,gates:new Map()},footways:fixture.footways};
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),ground=streetGround(area,native),cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){
 const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;
 if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}
 return cache.get(k)
}});
const fp=v=>({...roadVehicleFootprint(v),route:v.route,level:replayRoadLevel(world,v),kind:v.bus?'bus':'car'});
const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{
 const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a)
});
const i=9402,j=11561,x=streetX(i),y=streetY(j),tiles=[];
for(let u=i-3;u<=i+3;u++)for(let v=j-2;v<=j+2;v++)tiles.push(world.at(streetX(u),streetY(v)));
const nodes=tiles.map(t=>[t,crossing(t)]).filter(([,n])=>n),view={left:x-2000,right:x+2000,top:y-800,bottom:y+800};
const visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;



import {groundPitch} from '../site/city2d-projection.js';
import {skylineReach} from '../site/city2d-towers.js';
const orbit=await readFile(new URL('../site/city2d-orbit.js',import.meta.url),'utf8');
const cameraBody=orbit.slice(orbit.indexOf('export function rotate'),orbit.indexOf('export function hitFace')).replace(/export function/g,'function');
const camera=Function('groundPitch','skylineReach',cameraBody+';return camera;')(groundPitch,skylineReach);
const fn=name=>{
 const start=host.indexOf('function '+name+'(');assert.ok(start>=0);
 const end=host.indexOf('\n}',start);assert.ok(end>start);
 return host.slice(start,end+2)
};
const collect=Function(fn('visibleAmbientCrossing')+';return visibleAmbientCrossing;')();
const crossings=Function(fn('crossingWalkers')+';return crossingWalkers;')();
const w=1280,h=720;
function viewAt(x,y,zoom=.68,a=0){
 const scale=Math.max(Math.min(2.15,Math.max(w/840,h/560,.93))*zoom,Math.max(w/1280,h/960));
 return camera(a,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,!a)
}
const cases=[
 {x:7895736,y:8324396,d:1,id:'h11561/9399/1',px:7895136,py:8324501},
 {x:7895416,y:8324324,d:-1,id:'h11561/9399/-1',px:7896016,py:8324219}
];
const placeAt=(x,y)=>pedestrianRoadPlace(world.at(x,y),x,y);
test('real host adds a current anonymous visible 2D ambient foot only, not a wider player interaction list or historical actor',()=>{
 assert.ok(/outerCrossings\.length\|\|wideTrafficCrossings\.length\?roadWalkers\.concat\(outerCrossings,wideTrafficCrossings\):roadWalkers/.test(host));
 assert.ok(/roadBodies=\[\];visibleRoadScenes=\[\];roadWalkers=\[\];outerCrossings=\[\];wideTrafficCrossings=\[\];/.test(host));
 assert.ok(/if\(world63OwnerPlay&&!indoor\(\)&&!perspective&&!isLocalStreetArtworkModel\(p\)\)\{\s*const foot=visibleAmbientCrossing/.test(host));
 assert.ok(/if\(world63OwnerPlay&&!indoor\(\)&&!perspective&&!p\.vehicle\)\{\s*const foot=visibleAmbientCrossing/.test(host));
 // No extra far visible list is used by driving, navigation or interaction.
 assert.equal(host.split('wideTrafficCrossings').length-1,6);
 assert.ok(/Math\.abs\(u-x\)<225&&Math\.abs\(v-y\)<225\?roadWalkers:outerCrossings/.test(host));
});
test('actual camera at legal zoom and rotated view accepts only screen-present distant signed road feet, and not near duplicates or off-screen/sidewalk feet',t=>{
 const q=cases[0],cam=viewAt(q.px,q.py);
 assert.equal(placeAt(q.x,q.y),'zebra');assert.equal(placeAt(q.px,q.py),null);
 const f=collect(q.x,q.y,q.px,q.py,cam,w,h,placeAt);
 assert.ok(f&&Math.abs(f.x-q.px)===600);assert.ok(!('id'in f));
 const sx=cam.sx+(q.x-q.px)*cam.scale;assert.ok(sx>0&&sx<w);
 t.diagnostic(JSON.stringify({sx,scale:cam.scale,worldDistance:600}));
 assert.equal(collect(q.x,q.y,q.px,q.py,viewAt(q.px,q.py,1.55),w,h,()=>assert.fail('offscreen must not read a road foot')),null);
 // Rotating the actual camera makes this same x displacement mostly
 // vertical; this rotated view moves that foot outside the viewport.
 const rot=viewAt(q.px,q.py,.68,Math.PI/2);
 const r=collect(q.x,q.y,q.px,q.py,rot,w,h,placeAt);
 assert.equal(r!==null,false,'this actual rotated position lies outside the physical viewport');
 const near=viewAt(q.x-550,q.py);
 assert.equal(collect(q.x,q.y,q.x-550,q.py,near,w,h,()=>assert.fail('original near list must remain the only near capture')),null);
 const n=collect(q.x,q.y,q.px-90,q.py,viewAt(q.px-90,q.py),w,h,()=>assert.fail('offscreen must not inspect a foot'));
 assert.equal(n,null);
 // A real marked stripe is accepted only while the feet are on it.
 assert.equal(collect(q.x,q.y+96,q.px,q.py,cam,w,h,placeAt),null);
 assert.deepEqual(crossings([f],50,placeAt,false),[],'previous other scene has no authority');
});
for(const q of cases)test('actual signed zebra and ordinary crossing direction '+q.d+' previously at 600 units visible, now yields only to the actual foot',t=>{
 const cam=viewAt(q.px,q.py),f=collect(q.x,q.y,q.px,q.py,cam,w,h,placeAt);
 assert.ok(f);assert.equal(placeAt(q.x,q.y),'zebra');
 const body={...f,halfLength:8.25,halfWidth:8.25};
 const ts=[];for(let i=Math.floor(cam.left/840)-2;i<=Math.floor(cam.right/840)+2;i++)
  for(let j=streetRow(cam.top)-2;j<=streetRow(cam.bottom)+2;j++)ts.push(world.at(streetX(i),streetY(j)));
 const ruleNodes=ts.map(n=>[n,crossing(n)]).filter(([,n])=>n);
 const vis=v=>v.x>cam.left-120&&v.x<cam.right+120&&v.y>cam.top-120&&v.y<cam.bottom+120;
 function run(candidate){
  const move=createAmbientMotion(),queue=junctionTraffic(),clear=createRoadClearance();
  let count=0,first=null,near=0,other=0,prior=null,waiting=null,release=null;
  for(let time=0;time<=4100;time+=50){
   const rules=new Map(ruleNodes.map(([tile,node])=>[tile,{node,...instruction(node,time*50)}]));
   const nominal=ts.flatMap(t=>flows(t,time,null,null,world));
   // The original screen-present foot was excluded solely by its radius.
   // The candidate adds that one actual foot on the very next render, and
   // drops it when the isolated visible pedestrian clears.
   const solid=candidate&&time>0&&time<2300?crossings([f],50,placeAt,true):[];
   const out=move(clear(queue(nominal,rules,time,world,vis),solid,time,fp,null,world),time,{
    world,footprint:fp,solid,canAdvance:ordinaryApproachGuard(rules),resumeGround,viewport:cam,isVisible:vis});
   const v=out.find(v=>v.route===q.id);
   if(v&&time<2300&&stationaryRoadOverlap(fp(v),body)){count++;first??={time,x:v.x,y:v.y}}
   if(v&&time<2300&&v.brake&&(q.x-v.x)*q.d>0)near++;
   if(v&&time===2200)waiting=v;
   if(v&&time===4000)release=v;
   if(out.some(p=>p.route!==q.id&&!p.stopped&&!p.brake))other++;
   if(candidate&&v&&prior)assert.ok(Math.hypot(v.x-prior.x,v.y-prior.y)<=31);
   if(v)prior=v
  }
  return {count,first,near,other,waiting,release}
 }
 const old=run(false),next=run(true);
 assert.ok(old.count>0,'actual original ordinary vehicle contacts visible unprotected zebra foot');
 assert.equal(next.count,0);assert.ok(next.near>10&&next.waiting&&next.waiting.brake&&next.waiting.stopped);
 assert.ok(next.release&&(next.release.x-next.waiting.x)*q.d>20,'same body resumes after real foot is removed');
 assert.ok(next.other>0);
 t.diagnostic(JSON.stringify({direction:q.d,oldContactFrames:old.count,newContactFrames:next.count,first:old.first,waiting:next.waiting.x,release:next.release.x,otherMoving:next.other}));
});
