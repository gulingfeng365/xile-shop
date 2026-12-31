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
import {createAmbientMotion,taperConflict} from '../site/city2d-ambient-motion.js';
import {instruction,crossing} from '../site/city2d-junction.js';
import {sweptDriveGround,clearDriveHull} from '../site/city2d-drive-ground.js';

const fixture=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9468-native-avenue-lane-seams.json',import.meta.url)));
const signedFootways=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9555-terminal-turns.json',import.meta.url)));
assert.equal(signedFootways.sourceDigest,fixture.sourceDigest);
const bytes=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(bytes){
 assert.equal(createHash('sha256').update(bytes).digest('hex'),fixture.sourceDigest);
 const raw=JSON.parse(bytes);assert.deepEqual(raw.footways,signedFootways.footways);
 for(const p of fixture.places){const matching=raw.places.find(q=>q.id===p.id);for(const b of p.blocks)
  assert.deepEqual(matching.blocks.find(q=>q[0]===b[0]&&q[1]===b[1]),b);}
 for(const k of ['specs','legacy'])for(let i=0;i<fixture[k].length;i++)if(fixture[k][i]!=null)
  assert.deepEqual(fixture[k][i],raw[k][i]);
}
const blocks=fixture.places.flatMap(p=>p.blocks.map(b=>readBlock(fixture,p,b)));
const area=bytes?combineRebuildDistricts([openDistrict(JSON.parse(bytes))]):{district:fixture.district,
 around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,
 metro:{links:fixture.links??[],gates:new Map()},footways:signedFootways.footways};
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),
 ground=streetGround(area,native),cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){
 const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;
 if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}
 return cache.get(k);
}});
const fp=v=>({...roadVehicleFootprint(v),route:v.route,level:replayRoadLevel(world,v),kind:v.bus?'bus':'car'});
const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{
 const tile=world.at(x,y);return tile&&!tile.place?.bend&&!tile.avenue&&!tile.network?.tunnel&&!tile.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a);
});
const cases=[[11583,'文昌快速路',['a11583/71/1/1','a11583/70/0/1','a11583/70/2/1']],
 [11596,'杏林大道',['a11596/69/1/1','a11596/70/0/1']]];
function run([j,name,targets],{only=false}={}){
 const i=9468,t=world.at(streetX(i),streetY(j)),x=t.x+840,y=streetY(j),tile=world.at(streetX(i+1),y);
 assert.equal(t.avenue.road,name);assert.equal(t.avenue.edge,1);assert.ok(!t.rebuild&&tile.rebuild);
 const node=[streetX(i+1),y],arms=tile.rebuild.segments.filter(s=>s.points.some(p=>p.every((v,k)=>v===node[k])));
 assert.equal(arms.length,3,'actual signed T junction, not new roads');
 assert.ok(arms.some(s=>s.points[0][0]<node[0]&&s.points.at(-1)[0]===node[0])&&
  arms.some(s=>s.points[0][1]===node[1]&&s.points.at(-1)[1]>node[1]&&!s.restrictions.length));
 const tiles=[];for(let u=i-2;u<=i+2;u++)for(let v=j-1;v<=j+1;v++)tiles.push(world.at(streetX(u),streetY(v)));
 const crossings=tiles.map(crossing).filter(Boolean),view={left:x-1400,right:x+1400,top:y-300,bottom:y+300};
 const visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;
 const overlapView=v=>{const b=fp(v),wx=Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth,
  wy=Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth;
  return b.x+wx>view.left&&b.x-wx<view.right&&b.y+wy>view.top&&b.y-wy<view.bottom;};
 const move=createAmbientMotion(),mq=junctionTraffic(),clear=createRoadClearance(),tracked=new Map();
 for(let phase=0;phase<=24000;phase+=50){
  const rules=new Map(crossings.map(node=>[node.key,{node,...instruction(node,phase*50)}]));
  const nominal=tiles.flatMap(q=>flows(q,phase,null,null,world)).filter(v=>!only||targets.includes(v.route));
  const output=move(clear(mq(nominal,rules,phase,world,visible),[],phase,fp,null,world),phase,{world,footprint:fp,
   canAdvance:ordinaryApproachGuard(rules),resumeGround,viewport:view,isVisible:visible});
  for(const id of targets){
   const v=output.find(q=>q.route===id),prior=tracked.get(id);
   if(!v){if(prior?.last&&!prior.exited){assert.ok(!overlapView(prior.last),'no missing visible vehicle');prior.exited=true;}continue}
   assert.ok(!v.bus);const b=fp(v);
   for(const other of output)if(other.route!==id&&fp(other).level===b.level)
    assert.ok(!stationaryRoadOverlap(b,fp(other)),'no bodies overlap in the merger or terminal');
   assert.ok(clearDriveHull(world,[b.halfLength,b.halfWidth],v.x,v.y,v.angle),'whole physical car is clear');
   if(prior?.last){
    const old=prior.last,step=Math.hypot(v.x-old.x,v.y-old.y);
    assert.ok(step<=25.201,'bounded 50ms road movement');
    assert.ok((v.x-old.x)*Math.cos(old.angle)+(v.y-old.y)*Math.sin(old.angle)>=-.001,'no backward jump');
    const wait=step<.01?prior.wait+1:0;
    Object.assign(prior,{last:v,wait,maxWait:Math.max(prior.maxWait,wait),seam:prior.seam||v.x>x,
     turned:prior.turned||v.axis===1&&v.d===1,cleared:prior.cleared||v.axis===1&&v.y>y+350});
   }else tracked.set(id,{last:v,wait:0,maxWait:0,seam:v.x>x,turned:false,cleared:false,exited:false});
  }
 }
 for(const id of targets){const r=tracked.get(id);assert.ok(r,'actual route entered observation');
  assert.ok(r.seam&&r.turned&&r.cleared,'existing avenue body merges, takes real receiving arm and clears: '+id);
  assert.ok(r.maxWait<121,'no indefinite >6s mutual hard-contact deadlock at the taper: '+id);
 }
 return [...tracked].map(([id,v])=>({id,waitMs:v.maxWait*50,turned:v.turned,cleared:v.cleared}));
}
for(const row of cases)test('real '+row[1]+' signed two-lane terminal releases its previously deadlocked same-direction cars without overlap',t=>{
 t.diagnostic(JSON.stringify(run(row)));
});
test('parallel and opposing existing straight avenue lanes are not falsely treated as a merging queue',()=>{
 const q=world.at(streetX(9467),streetY(11583));assert.ok(q.avenue&&!q.avenue.edge);
 let compared=0;
 for(let t=0;t<10000;t+=500){
  const rows=flows(q,t,null,null,world).filter(v=>!v.bus&&v.route.startsWith('a'));
  for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
   if(rows[i].lane===rows[j].lane&&rows[i].d===rows[j].d)continue;
   assert.equal(taperConflict(fp(rows[i]),fp(rows[j])),false);assert.equal(taperConflict(fp(rows[j]),fp(rows[i])),false);compared++;
  }
 }
 assert.ok(compared>20,'actual straight lane samples');
});

test('the genuine outer-lane water truck takes the legal terminal turn when it is already admitted and alone, not invented into a full lane',t=>{
 t.diagnostic(JSON.stringify(run([11583,'文昌快速路',['a11583/71/2/1']],{only:true})));
});
