import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {wards} from '../site/city2d-atlas.js';
import {national,across,streetTop} from '../site/city2d-grid.js';
import {onRoad,followLane,streetSurface,localFootwaySpan,pedestrianRoadPlace} from '../site/city2d-streets.js';
import {driveSurface,clearDriveHull} from '../site/city2d-drive-ground.js';
import {models} from '../site/city2d-vehicles.js';
const opts={skip:!national};
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;
const regs=new Set();expand(w,0,(t,add)=>add?regs.add(t.key):regs.delete(t.key));
function* blocks(){
 for(const a of wards)for(let j=a.j-6;j<a.j+6;j++)for(let i=a.i-6;i<a.i+6;i++){
  const t=w.at(i*840+420,streetTop(j)+440);
  if(t?.fourLane)yield t
 }
}
test('four arms meet the next street and a straight driver merges on pavement',opts,()=>{
 const done=new Set();
 for(const t of blocks()){
  for(const axis of [0,1])for(const d of [-1,1]){
   const key=axis+'/'+d;
   if(done.has(key))continue;
   const link=t.roadLink((axis?across:1)*d);
   if(!link||link.wide||link.network||link.avenue||link.lake||link.place?.promenade)continue;
   const size=axis?720:840;
   const edge=d<0?0:size;
   assert.equal(t.streetSection(axis,edge).half,72);
   assert.ok(t.streetSection(axis,edge).slope===0);
   const center=axis?420:440;
   let a=edge-d*240,b=center+(axis?-d:d)*108;
   for(let n=0;n<240;n++){
    const [u,v]=axis?[b,a]:[a,b];
    const [dx,dy]=followLane(t,u,v,axis?0:d,axis?d:0);
    assert.ok(onRoad(t,t.x+u,t.y+v));
    const h=t.streetSection(axis,a).half;
    const span=localFootwaySpan(t,axis?'vertical':'horizontal',a,1);
    if(span){
     assert.ok(Math.abs(span[0]-center-h-2)<1e-6);
     const [x,y]=axis?[span[0]+8,a]:[a,span[0]+8];
     assert.equal(driveSurface(t,t.x+x,t.y+y),'sidewalk');
     assert.equal(pedestrianRoadPlace(t,t.x+x,t.y+y),null);
    }
    a+=axis?dy:dx;b+=axis?dx:dy
   }
   assert.ok(Math.abs(Math.abs(b-center)-36)<.001);
   done.add(key)
  }
  if(done.size===4)break
 }
 assert.equal(done.size,4)
});
test('canal deck clears both directions and preserves banks, addresses and stops',opts,()=>{
 let tested=0;
 for(const t of blocks()){
  if(!t.place?.canal)continue;
  const banks=t.boxes.filter(b=>b[1]===0&&b[3]===91);
  assert.deepEqual(banks.map(b=>b.slice(0,3)),[[0,0,240],[600,0,240]]);
  for(const side of [-1,1])for(let v=0;v<94;v+=6){
   const x=t.x+420+side*36,y=t.y+v;
   assert.ok(clearDriveHull(w,models.sedan,x,y,side*Math.PI/2))
  }
  for(const p of Object.values(t.stops)){
   assert.equal(onRoad(t,p[0],p[1]),false);
   assert.ok(!blocker('street',p[0],p[1],w,true))
  }
  const coords=[],ctx=new Proxy({},{get:(_,k)=>(...args)=>{for(const x of args)if(typeof x==='number')coords.push(x)}});
  const before=[...regs],venues=w.venues.size;
  streetSurface(ctx,t);
  assert.deepEqual([...regs],before);assert.equal(w.venues.size,venues);
  assert.ok(coords.length>0&&coords.every(Number.isFinite));
  if(++tested===30)break
 }
 assert.equal(tested,30)
});
