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
import {streetX,streetY,overlaps,contains} from '../site/city2d-rebuild-block.js';
import {flows,roadVehicleFootprint,replayRoadLevel,junctionTraffic,ordinaryApproachGuard,createRoadClearance,
 stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {instruction,crossing} from '../site/city2d-junction.js';
import {sweptDriveGround,clearDriveHull} from '../site/city2d-drive-ground.js';

const fixture=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9555-terminal-turns.json',import.meta.url)));
const bytes=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(bytes){
 assert.equal(createHash('sha256').update(bytes).digest('hex'),fixture.sourceDigest);
 const raw=JSON.parse(bytes);assert.deepEqual(raw.footways,fixture.footways);
 for(const p of fixture.places){const matching=raw.places.find(q=>q.id===p.id);for(const b of p.blocks)
  assert.deepEqual(matching.blocks.find(q=>q[0]===b[0]&&q[1]===b[1]),b);}
 for(const k of ['specs','legacy'])for(let i=0;i<fixture[k].length;i++)if(fixture[k][i]!=null)
  assert.deepEqual(fixture[k][i],raw[k][i]);
}
const blocks=fixture.places.flatMap(p=>p.blocks.map(b=>readBlock(fixture,p,b)));
const area=bytes?combineRebuildDistricts([openDistrict(JSON.parse(bytes))]):{district:fixture.district,
 around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,
 metro:{links:[],gates:new Map()},footways:fixture.footways};
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),
 ground=streetGround(area,native),cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){
 const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;
 if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}
 return cache.get(k);
}});
const legal=(s,d)=>!!s&&!s.restrictions.some(r=>r==='closed'||r==='no-drive'||r===(d>0?'reverse-only':'forward-only'));
function data(i,j,axis,d){
 const [pi,pj]=[i-d*(1-axis),j-d*axis],[ni,nj]=[i+d*(1-axis),j+d*axis];
 const incoming=ground.segment(d>0?pi:i,d>0?pj:j,axis),outgoing=ground.segment(d>0?i:ni,d>0?j:nj,axis);
 const right=axis?-d:d,other=1-axis;
 const exit=ground.segment(right>0?i:i+right*(1-other),right>0?j:j+right*other,other);
 assert.equal(ground.lookup(pi,pj).changed,false);assert.equal(ground.lookup(i,j).changed,true);
 assert.ok(legal(incoming,d)&&!legal(outgoing,d)&&legal(exit,right),'actual signed native inlet, no straight road, legal turn');
 return {right,exit,cx:streetX(i),cy:streetY(j)};
}
function replay(row,{deny=false,block=false,stepMs=50}={}){
 const [i,j,axis,d,start,route]=row,{right,exit,cx,cy}=data(i,j,axis,d);
 const tile=world.at(cx,cy);
 // The denied variant is a conservative in-memory restriction overlay on
 // the actual exit record, not a new signed street or claim of formal data.
 const denied=deny?{...tile,rebuild:{...tile.rebuild,segments:tile.rebuild.segments.map(s=>
  s.id===exit.id?{...s,restrictions:[...s.restrictions,'no-drive']}:s)}}:null;
 const w=deny?Object.assign(Object.create(world),{at(x,y){const t=world.at(x,y);return t===tile?denied:t}}):world;
 const footprint=v=>({...roadVehicleFootprint(v),route:v.route,level:replayRoadLevel(w,v)});
 const move=createAmbientMotion(),queues=junctionTraffic(),clear=createRoadClearance(),tiles=[];
 for(let u=i-2;u<=i+2;u++)for(let v=j-2;v<=j+2;v++)tiles.push(w.at(streetX(u),streetY(v)));
 const crossings=tiles.map(crossing).filter(Boolean),first=tiles.flatMap(q=>flows(q,start,null,null,w)).find(v=>v.route===route);
 assert.ok(first&&!first.bus,'actual analytic ordinary car approaching real map');
 const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{
  const t=w.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(w,[b.halfLength,b.halfWidth],x,y,a);
 });
 // A synthetic local pedestrian on the real receiving lane represents
 // a normal occupied street in the isolated collision run, not a real person.
 const foot=axis===0?{x:cx-d*36,y:cy+right*140}:{x:cx+right*140,y:cy-d*36};
 const obstacle=block==='car'?{...foot,c:Math.cos(axis?right>0?0:Math.PI:right*Math.PI/2),
  s:Math.sin(axis?right>0?0:Math.PI:right*Math.PI/2),halfLength:43,halfWidth:20,kind:'car',route:'stationary-isolated-car',level:'surface'}:
  {...foot,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',roadPlace:'road',level:'surface'};
 let last=null,turn=false,held=0,stalls=0,frames=0,post=0;
 for(let dt=0;dt<=12000;dt+=stepMs){
  const time=start+dt,solid=block&&dt>=3000&&dt<7000?[obstacle]:[];
  const rules=new Map(crossings.map(node=>[node.key,{node,...instruction(node,time*50)}]));
  const target=queues(tiles.flatMap(q=>flows(q,time,null,null,w)).filter(v=>v.route===route),rules,time,w,()=>true);
  const output=move(clear(target,solid,time,footprint,null,w),time,{world:w,footprint,solid,isVisible:()=>true,
   canAdvance:ordinaryApproachGuard(rules),resumeGround});
  const car=output.find(v=>v.route===route);
  assert.ok(car,'one existing identity without disappearance');assert.equal(output.length,1);
  const hull=footprint(car);assert.ok(clearDriveHull(w,[hull.halfLength,hull.halfWidth],car.x,car.y,car.angle),'real body remains on physically clear ground');
  if(solid.length)assert.ok(!stationaryRoadOverlap(hull,obstacle),'the actual receiving lane occupant is never penetrated');
  if(last){
   const step=Math.hypot(car.x-last.x,car.y-last.y);
   assert.ok(step<=245*stepMs/1000+.001,'bounded continuous frame progress');
   assert.ok((car.x-last.x)*Math.cos(last.angle)+(car.y-last.y)*Math.sin(last.angle)>=-.001,'no visible reversal');
   if(step<=40)assert.ok(resumeGround(last,car,hull),'entire movement remains physically safe');
   else{
    const midpoint={x:(last.x+car.x)/2,y:(last.y+car.y)/2,angle:last.angle+Math.atan2(Math.sin(car.angle-last.angle),Math.cos(car.angle-last.angle))/2};
    assert.ok(resumeGround(last,midpoint,hull)&&resumeGround(midpoint,car,hull),'delayed frame swept in bounded parts');
   }
   if(step<.001){stalls++;if(solid.length)held++;}else stalls=0;
   if(car.axis===1-axis&&dt>7000)post+=step;
  }
  if(car.axis!==axis){turn=true;assert.equal(car.axis,1-axis);assert.equal(car.d,right);}
  last=car;frames++;
 }
 const run=(axis?last.x-cx:last.y-cy)*right;
 return {last,run,turn,stalls,frames,held,post};
}
const cases=[[9555,11581,0,-1,0,'h11581/9556/-1'],[9555,11583,0,-1,0,'h11583/9556/-1'],
 [9556,11573,1,-1,400,'v9556/11574/-1'],[9557,11584,0,1,0,'h11584/9556/1'],
 [9558,11582,1,1,3400,'v9558/11580/1']];
for(const row of cases)test('actual surveyed T-junction '+row[0]+'·'+row[1]+' '+row[5]+' safely leaves via the real right-hand arm',()=>{
 const q=replay(row);assert.ok(q.turn&&q.run>350&&q.stalls<5&&q.frames===241,'does not stop forever at the measured dead end');
});
test('actual T-junction with its receiving exit explicitly unavailable never fabricates a right turn',()=>{
 const q=replay(cases[0],{deny:true});assert.equal(q.turn,false);assert.ok(q.stalls>20);
});
test('a real receiving lane occupied by a pedestrian holds the turning car, then the same vehicle clears',()=>{
 const q=replay(cases[0],{block:true});assert.ok(q.held>5&&q.turn&&q.post>150);
});

test('vehicle-occupied receiving lane prevents a turn through another vehicle, then safely clears',()=>{
 const q=replay(cases[0],{block:'car'});assert.ok(q.held>5&&q.turn&&q.post>150);
});

test('a 200ms delayed render cannot overshoot the real turn tangent, stop forever, or jump backward',()=>{
 const q=replay(cases[0],{stepMs:200});assert.ok(q.turn&&q.run>350&&q.stalls<5&&q.frames===61);
});
