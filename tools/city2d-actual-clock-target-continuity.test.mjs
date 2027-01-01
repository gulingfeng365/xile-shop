import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createTrafficClock} from '../site/city2d-traffic-clock.js';
import {openDistrict,readBlock} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {measuredTile,combineRebuildDistricts} from '../site/city2d-rebuild-world.js';
import {streetRow} from '../site/city2d-grid.js';
import {streetX,streetY,contains,overlaps} from '../site/city2d-rebuild-block.js';
import {flows,roadVehicleFootprint,replayRoadLevel,ordinaryApproachGuard,junctionTraffic,createRoadClearance,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {crossing,instruction} from '../site/city2d-junction.js';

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
const push=(map,v,t)=>{let trace=map.get(v.route);if(!trace){trace=new Map();map.set(v.route,trace)}trace.set(t,v)};
const anchor=(motionMs,paused=false,revision=1)=>({worldMs:motionMs*50,motionMs,rate:paused?0:50,paused,revision,protocol:'world63-dual-phase-v1'});
const targetTime=(strict,visual,paused)=>paused===false&&Number.isFinite(visual)?Math.max(strict,visual):strict;
function replay({foot=null}={}){
 const make=()=>({move:createAmbientMotion(),queue:junctionTraffic(),clear:createRoadClearance()}),a=make(),b=make();
 const clock=createTrafficClock();assert.equal(clock.observe(anchor(0),0,0),true);
 const traces=[new Map(),new Map()];let prior=null,redSteps=0,redBlocked=0,pairs=0,footContacts=0;
 for(let t=0;t<=10500;t+=50){
  // A response sampled before transmission and received 3000ms later.
  // This is an isolated replay of the actual public clock protocol,
  // not a claim about the production network's observed latency.
  if(t===4000)assert.equal(clock.observe(anchor(1000),t,1000),true);
  if(t===9000)assert.equal(clock.observe(anchor(6000,true,2),t,t),true);
  if(t===10000)assert.equal(clock.observe(null,0),false);
  if(t===10400)assert.equal(clock.observe(anchor(6400,false,3),t,t),true);
  const strict=clock.phase(t),visual=clock.visualPhase(t);
  if(t>=4000&&t<=6900){assert.equal(strict,4000);assert.ok(visual>=4000)}
  if(t===6900)assert.ok(visual>6600);
  const rules=new Map(nodes.map(([tile,node])=>[tile,{node,...instruction(node,(strict??0)*50)}]));
  const solid=foot&&t<7000?[foot]:[];
  const run=(s,phase)=>s.move(s.clear(s.queue(Number.isFinite(strict)&&Number.isFinite(phase)?
   tiles.flatMap(q=>flows(q,phase,null,null,world)):[],rules,visual,world,visible),solid,visual,fp,null,world),
   visual,{world,footprint:fp,solid,canAdvance:ordinaryApproachGuard(rules),resumeGround,viewport:view,isVisible:visible});
  const before=run(a,strict),after=run(b,targetTime(strict,visual,clock.paused()));
  if(t<=4000)assert.deepEqual(after,before,'no change before the real clock disagreement');
  if(solid.length)for(const v of after)if(stationaryRoadOverlap(fp(v),foot))footContacts++;
  const cur=new Map(after.map(v=>[v.route,v]));
  if(prior&&Number.isFinite(strict))for(const v of after){
   const p=prior.get(v.route);if(!p)continue;
   assert.ok(Math.hypot(v.x-p.x,v.y-p.y)<=31,'no large body movement even during anchor reconcile');
   if(p.axis!==v.axis||p.d!==v.d||p.parkTurn||v.parkTurn)continue;
   const from=fp(p),to=fp(v),u=v.axis?'y':'x',w=v.axis?'x':'y';
   if(from.level==='underpass'||to.level==='underpass')continue;
   const extent=q=>v.axis?Math.abs(q.s)*q.halfLength+Math.abs(q.c)*q.halfWidth:Math.abs(q.c)*q.halfLength+Math.abs(q.s)*q.halfWidth;
   for(const {node,lights} of rules.values()){
    if(lights[v.axis]===2)continue;
    const x=(from[u]-node[u])*v.d+extent(from),z=(to[u]-node[u])*v.d+extent(to),side=(to[w]-node[w])*v.d*(v.axis?-1:1);
    if(side<Math.max(2,v.axis?2:node.median||0)||side>node.widths[v.axis]+2)continue;
    assert.ok(!(x<=-node.bars[v.axis]+1e-7&&z> -node.bars[v.axis]+1e-7),'actual strict red line crossed by '+v.route);
    if(x<=-node.bars[v.axis]+1e-7&&z>=-node.bars[v.axis]-5&&z<=-node.bars[v.axis]&&v.brake)redBlocked++;
   }
   redSteps++
  }
  for(let k=0;k<after.length;k++)for(let n=k+1;n<after.length;n++)if(stationaryRoadOverlap(fp(after[k]),fp(after[n])))pairs++;
  prior=cur;
  for(const [k,list] of [before,after].entries())for(const car of list.filter(visible))push(traces[k],car,t);
 }
 assert.ok(redBlocked>100&&redSteps>1000);assert.equal(pairs,0);assert.equal(footContacts,0);
 return {traces,redSteps,redBlocked}
}
test('owner ordinary target only uses existing display phase while authoritative traffic controls retain strict phase',()=>{
 assert.ok(/const ambientTargetTime=world63OwnerPlay&&society\?\.roadClockPaused\(\)===false&&Number\.isFinite\(ambientTime\)\?Math\.max\(roadTime,ambientTime\):roadTime;/.test(host),"owner host phase binding must retain exact contract");
 assert.ok(/!Number\.isFinite\(roadTime\)\|\|!Number\.isFinite\(ambientTargetTime\)\?\[\]:blocks\.flatMap\(tile=>flows\(tile,ambientTargetTime,/.test(host),"owner host phase binding must retain exact contract");
 assert.ok(/streetInstruction\(node,streetEventsNow,roadTime\)/.test(host),"owner host phase binding must retain exact contract");
 assert.ok(/busPhase=world63OwnerPlay\?society\?\.trafficTime\(\):null/.test(host),"owner host phase binding must retain exact contract");
 assert.ok(/const blockTime=tile\.avenue\?\.tram&&Number\.isFinite\(roadTime\)\?roadTime:streetTime/.test(host),"owner host phase binding must retain exact contract");
 assert.ok(/canAdvance:ordinaryApproachGuard\(rules\)/.test(host),"owner host phase binding must retain exact contract");
});
const movement=(trace,a,b)=>Math.hypot(trace.get(a).x-trace.get(b).x,trace.get(a).y-trace.get(b).y);
test('actual signed ordinary West Sand vehicles continue through a long-response clock floor without entering red or jumping',t=>{
 const {traces:[before,after],redSteps,redBlocked}=replay();
 for(const [id,min] of [['h11561/9399/1',500],['v9401/11561/1',100]]){
  const a=before.get(id),b=after.get(id);
  assert.ok(movement(a,3900,4000)>5);assert.equal(movement(a,4000,6900),0);
  assert.ok(movement(b,4000,6900)>min);
  for(const [u,v] of [[9000,9950],[9950,10000],[10000,10400]]){
   assert.equal(movement(a,u,v),0);assert.equal(movement(b,u,v),0)
  }
  t.diagnostic(JSON.stringify({id,oldDistance:movement(a,4000,6900),newDistance:movement(b,4000,6900)}));
 }
 t.diagnostic(JSON.stringify({redSteps,redBlocked,pairs:0,redCrossings:0}));
});
test('same real lane retains physical pedestrian yield during clock reconciliation and resumes only after its clearance',t=>{
 const foot={x:7896800,y:8324396,c:1,s:0,halfLength:8.25,halfWidth:8.25,kind:'pedestrian',level:'surface',roadPlace:'road'};
 assert.equal(pedestrianRoadPlace(world.at(foot.x,foot.y),foot.x,foot.y),'road');
 const {traces:[,after]}=replay({foot});
 const q=after.get('h11561/9399/1'),a=q.get(6900),b=q.get(8900);
 assert.ok(a.brake&&a.stopped);assert.ok(a.x<foot.x);
 assert.ok(b.x>foot.x);assert.equal(stationaryRoadOverlap(fp(a),foot),false);
 t.diagnostic(JSON.stringify({waitingAt:a.x,afterClearing:b.x,footContacts:0}));
});
