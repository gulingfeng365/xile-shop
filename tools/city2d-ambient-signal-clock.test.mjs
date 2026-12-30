import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createTrafficClock} from '../site/city2d-traffic-clock.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetX,streetY,overlaps,contains} from '../site/city2d-rebuild-block.js';
import {readBlock} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {signalPhase} from '../site/city2d-streets.js';
import {installation,instruction} from '../site/city2d-junction.js';
import {flows,roadVehicleFootprint,stationaryRoadOverlap,ordinaryApproachGuard} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';

// Execute the real renderer source's nominal flow expression, not a
// duplicate implementation of its time choice.
const renderer=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const expression=renderer.match(/const ambientTargetTime=[^;]+;\s*const traffic=[^;]*?blocks\.flatMap\(tile=>flows\(tile,[^;]+?\);/)?.[0];
assert.ok(expression,'real render loop flow expression');
const sample=Function('blocks','flows','roadTime','ambientTime','world63OwnerPlay','car','garage','wideBlocks','world','society',expression+';return traffic;');
const raw=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9406-11561-road-seam.json',import.meta.url)));
const lots=raw.places.flatMap(p=>p.blocks.map(b=>readBlock(raw,p,b)));
const area={around:rect=>lots.filter(b=>overlaps(b.envelope,rect,.0001)),at:(x,y)=>lots.find(b=>contains(b.envelope,x,y))??null,metro:{links:[]}};
const native=expand(region(simulate(0)),0,()=>{}),ground=streetGround(area,native);
const i=9404,j=11561,tile=ground.lookup(i,j).tile,n=installation(tile);
assert.equal(ground.lookup(i+1,j).changed,true,'real measured neighbour on Xisha Street');
assert.equal(n.signal,true,'retained native signal, not an invented fixture');
const clockSample=(m,{paused=false,revision=1}={})=>({protocol:'world63-dual-phase-v1',motionMs:m,paused,rate:paused?0:50,revision,worldMs:m*50});
const flowAt=(clock,t)=>sample([tile],flows,clock.phase(t),clock.visualPhase(t),true,null,{},new Set([tile.key]),native,{roadClockPaused:()=>clock.paused()});
const footprint=v=>({...roadVehicleFootprint(v),level:'surface',route:v.route});
const visible={left:n.x-600,right:n.x+600,top:n.y-600,bottom:n.y+600};
const motionRule=(phase)=>ordinaryApproachGuard(new Map([[tile,{node:n,lights:Number.isFinite(phase)?instruction(n,phase*50,[],[],phase).lights:[0,0]}]]));
const bodyLead=(car,axis,d)=>{
 const b=footprint(car),extent=axis?Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth:Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth;
 return (car[axis?'y':'x']-n[axis?'y':'x'])*d+extent;
};
test('actual native traffic uses the same authoritative green phase as its displayed lamps even during network smoothing',()=>{
 const clock=createTrafficClock();clock.observe(clockSample(0),0);
 clock.observe(clockSample(3500),2700,2500);
 const strict=clock.phase(2700),visual=clock.visualPhase(2700);
 assert.equal(strict,3500);assert.equal(visual,2700);
 assert.equal(signalPhase(strict)[0],2);assert.equal(signalPhase(visual)[0],0);
 assert.ok(flows(tile,visual).filter(v=>v.axis===0).every(v=>v.stopped&&v.brake));
 const rendered=flowAt(clock,2700).filter(v=>v.axis===0);
 assert.ok(rendered.length===2&&rendered.every(v=>!v.stopped&&!v.brake),'both lawful horizontal streams release on displayed green');
 assert.deepEqual(rendered,flows(tile,strict).filter(v=>v.axis===0));
 assert.match(renderer,/streetInstruction\(node,streetEventsNow,roadTime\)/);
 assert.match(renderer,/animateBlock\(ctx,tile,blockTime,track\?\.dir\?\?cab\?\.direction,actors,rule\?\.lights\)/);
});
test('uncertain phase creates no targets; established road bodies survive pause, outage and recovery without teleporting',()=>{
 const clock=createTrafficClock(),move=createAmbientMotion();
 clock.observe(clockSample(0),0);
 const args={world:native,footprint,isVisible:()=>true,viewport:visible,resumeGround:()=>true};
 const frames=t=>move(flowAt(clock,t),clock.visualPhase(t),{...args,canAdvance:motionRule(clock.phase(t))});
 let prior=frames(2600);
 assert.ok(prior.length);
 clock.observe(clockSample(3500),2700,2500);
 const updated=frames(2700);
 for(const v of updated){const p=prior.find(q=>q.route===v.route);if(p)assert.ok(Math.hypot(v.x-p.x,v.y-p.y)<=49+1e-7,'strict correction is a nominal target, never a rendered teleport')}
 clock.observe(clockSample(3600,{paused:true,revision:2}),2800);
 const paused=frames(2800),still=frames(3000);
 for(const v of paused){const q=still.find(p=>p.route===v.route);assert.ok(q);assert.equal(q.x,v.x);assert.equal(q.y,v.y)}
 clock.observe(null,0);
 assert.deepEqual(flowAt(clock,3200),[]);
 // Even if a callers' visual clock hasn't reset yet, no authority means no
 // new nominal traffic. In-flight already-rendered bodies remain visible.
 assert.deepEqual(sample([tile],flows,null,2700,true,null,{},new Set([tile.key])),[]);
 const frozen=frames(3200);
 for(const v of still){const q=frozen.find(p=>p.route===v.route);if(v.bus)continue;assert.ok(q);assert.equal(q.x,v.x);assert.equal(q.y,v.y)}
 clock.observe(clockSample(5200,{revision:3}),3600);
 const resumed=frames(3600);
 for(const v of frozen){const q=resumed.find(p=>p.route===v.route);assert.ok(q);assert.equal(q.x,v.x);assert.equal(q.y,v.y)}
 for(let i=0;i<resumed.length;i++)for(let k=i+1;k<resumed.length;k++)assert.equal(stationaryRoadOverlap(footprint(resumed[i]),footprint(resumed[k])),false);
});
test('the actual current native signal still prevents new entry on any red approach, allowing only a body already inside to leave',()=>{
 for(const axis of [0,1])for(const d of [-1,1]){
  const car=offset=>({axis,d,route:(axis?'v':'h')+'9404/11561/'+d,shape:'compact',
   x:n.x+(axis?-d*36:d*(-n.bars[axis]+offset)),y:n.y+(axis?d*(-n.bars[axis]+offset):d*36),angle:axis?d*Math.PI/2:d>0?0:Math.PI});
  const from=car(-44),to=car(-24),inside=car(10);
  const red=axis?3500:1800,green=axis?1800:3500;
  assert.ok(bodyLead(from,axis,d)<-n.bars[axis]);
  assert.ok(bodyLead(to,axis,d)>-n.bars[axis]);
  assert.equal(signalPhase(red)[axis],0);assert.equal(signalPhase(green)[axis],2);
  assert.equal(motionRule(red)(from,footprint(from),footprint(to)),false);
  assert.equal(motionRule(green)(from,footprint(from),footprint(to)),true);
  assert.equal(motionRule(red)(to,footprint(to),footprint(inside)),true);
 }
});
