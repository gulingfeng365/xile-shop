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


const id='h11561/9402/1',opposite='h11561/9404/-1';
function runReplay(){
 const make=()=>({move:createAmbientMotion(),queue:junctionTraffic(),clear:createRoadClearance()}),a=make(),b=make();
 let initial=null,oldMax=0,newMax=0,oldHazard=0,newHazard=0,stopFrames=0,pairs=0,redCrossings=0,otherDistance=0,prior=null,final=null;
 for(let t=0;t<=9000;t+=50){
  // Same already-existing local presentation token and duration. This is
  // an isolated contact scenario at the actual rendered original body,
  // not an official crash, injury, vehicle ownership or police record.
  const stop=t>=5050&&t<6100?id:null;
  const rules=new Map(nodes.map(([tile,node])=>[tile,{node,...instruction(node,t*50)}]));
  const nominal=tiles.flatMap(q=>flows(q,t,null,null,world));
  const run=(s,newGuard)=>s.move(s.clear(s.queue(nominal,rules,t,world,visible),[],t,fp,stop,world),t,{world,footprint:fp,
   canAdvance:ordinaryApproachGuard(rules),resumeGround,viewport:view,isVisible:visible,...(newGuard?{contactStop:stop}:{})});
  const old=run(a,false),now=run(b,true),cur=new Map(now.map(v=>[v.route,v]));
  if(t<=5000)assert.deepEqual(now,old);
  if(t===5000){initial=cur.get(id);assert.ok(initial&&visible(initial)&&!initial.stopped);}
  if(stop){
   const v=old.find(v=>v.route===id),q=cur.get(id);assert.ok(v&&q,'same actual rendered route held');
   oldMax=Math.max(oldMax,Math.hypot(v.x-initial.x,v.y-initial.y));newMax=Math.max(newMax,Math.hypot(q.x-initial.x,q.y-initial.y));
   oldHazard+=Number(!!v.hazard);newHazard+=Number(!!q.hazard);stopFrames++;
   assert.deepEqual(q,{...initial,stopped:true,brake:true,hazard:true},'actual body/identity/spin remain fixed, not just its target');
   const other=cur.get(opposite),prev=prior?.get(opposite);
   if(other&&prev){otherDistance+=Math.hypot(other.x-prev.x,other.y-prev.y);assert.equal(other.hazard,false)}
  }
  if(prior)for(const v of now){
   const p=prior.get(v.route);if(!p)continue;
   assert.ok(Math.hypot(v.x-p.x,v.y-p.y)<=31,'no jump after the existing contact time expires');
   if(v.route===id&&t>6100)assert.ok(v.x>=p.x-.001,'no backwards nominal catchup');
   if(p.axis!==v.axis||p.d!==v.d||p.parkTurn||v.parkTurn)continue;
   const f=fp(p),g=fp(v);if(f.level==='underpass'||g.level==='underpass')continue;
   const u=v.axis?'y':'x',w=v.axis?'x':'y',extent=q=>v.axis?Math.abs(q.s)*q.halfLength+Math.abs(q.c)*q.halfWidth:Math.abs(q.c)*q.halfLength+Math.abs(q.s)*q.halfWidth;
   for(const {node,lights} of rules.values()){
    if(lights[v.axis]===2)continue;
    const x=(f[u]-node[u])*v.d+extent(f),z=(g[u]-node[u])*v.d+extent(g),side=(g[w]-node[w])*v.d*(v.axis?-1:1);
    if(side<Math.max(2,v.axis?2:node.median||0)||side>node.widths[v.axis]+2)continue;
    if(x<=-node.bars[v.axis]+1e-7&&z> -node.bars[v.axis]+1e-7)redCrossings++;
   }
  }
  for(let k=0;k<now.length;k++)for(let n=k+1;n<now.length;n++)if(stationaryRoadOverlap(fp(now[k]),fp(now[n])))pairs++;
  prior=cur;
  if(t===9000)final=cur.get(id)
 }
 return {initial,final,oldMax,newMax,oldHazard,newHazard,stopFrames,pairs,redCrossings,otherDistance}
}
test('real host reuses existing local contact stop duration and separately preserves formal service and manual collision contracts',()=>{
 assert.ok(/const forcedStop=trafficContact&&t<trafficContact\.until\?trafficContact\.route:null/.test(host));
 assert.ok(/keepRoadClear\(scheduled,closureFrame\.solid,ambientTime,localRoadBody,forcedStop,world,berths,portalTrafficSolid\)/.test(host));
 assert.ok(/closurePermit:closureFrame\.permit,contactStop:forcedStop/.test(host));
 assert.ok(/moving\.push\(\.\.\.localBuses\)/.test(host));
 assert.ok(/contactUntil=now\+1050/.test(host));
 const imports=host.split('\n').filter(l=>l.includes("from './city2d-ambient-motion.js"));
 assert.equal(imports.length,2);assert.ok(imports.every(l=>l.includes('-actualContactHoldR1015v1')))
});
let result;
test('actual naturally delayed West Sand car holds at the last accepted body during all 21 contact frames and resumes safely',t=>{
 result=runReplay();
 assert.ok(result.oldMax>200);assert.equal(result.newMax,0);assert.equal(result.oldHazard,0);assert.equal(result.newHazard,result.stopFrames);assert.equal(result.stopFrames,21);
 assert.ok(result.final.x>result.initial.x+500);assert.ok(result.otherDistance>100);assert.equal(result.pairs,0);assert.equal(result.redCrossings,0);
 t.diagnostic(JSON.stringify({oldDrift:result.oldMax,newDrift:result.newMax,oldHazardFrames:result.oldHazard,newHazardFrames:result.newHazard,oppositeMoved:result.otherDistance,finalX:result.final.x,pairs:result.pairs,redCrossings:result.redCrossings}));
});
test('active contact authorizes no new body on cold view, and missing clock retains the actual previously accepted contact pose',()=>{
 assert.ok(result?.initial);
 const nom=tiles.flatMap(q=>flows(q,5000,null,null,world));
 assert.ok(nom.some(v=>v.route===id),'known same existing nominal route');
 const args={world,footprint:fp,resumeGround,viewport:view,isVisible:visible};
 const cold=createAmbientMotion();
 const initial=cold(nom,5000,{...args,contactStop:id});assert.ok(!initial.some(v=>v.route===id));assert.ok(initial.length>0);
 const warm=createAmbientMotion();const [v]=warm([result.initial],5000,args);assert.ok(v);
 const lost=warm([],NaN,{...args,contactStop:id}).find(p=>p.route===id);
 assert.ok(lost&&lost.stopped&&lost.brake&&lost.hazard);assert.deepEqual([lost.x,lost.y,lost.angle,lost.spin],[v.x,v.y,v.angle,v.spin]);
 const recovered=warm(nom,5200,{...args,contactStop:id}).find(p=>p.route===id);
 assert.ok(recovered&&recovered.hazard);assert.deepEqual([recovered.x,recovered.y,recovered.angle,recovered.spin],[v.x,v.y,v.angle,v.spin]);
 const next=warm(tiles.flatMap(q=>flows(q,5250,null,null,world)),5250,args).find(p=>p.route===id);
 assert.ok(next&&Math.hypot(next.x-v.x,next.y-v.y)<=31);
});
