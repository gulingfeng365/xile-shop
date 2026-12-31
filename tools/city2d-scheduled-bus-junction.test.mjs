import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {installation,instruction} from '../site/city2d-junction.js';
import {compileApricotBus,compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {apricotShortSpecs} from '../site/city2d-apricot-short-bus.js';
import {stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {initialScheduledJunctionState,scheduledJunctionBlocksOtherMotion,stepScheduledJunction,surveyScheduledBusJunction}
 from '../site/city2d-scheduled-bus-junction.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const node=installation(world.at(9404*width,originY(11617)));
const six=compileApricotBus(world);
const three=compilePhysicalBus(world,apricotShortSpecs.find(q=>q.name==='杏花北苑 3 路'));
assert.ok(six&&three,'real existing bus circuits must compile');
const s6=surveyScheduledBusJunction(six,node),s3=surveyScheduledBusJunction(three,node),passages=[...s6,...s3];
const [p6,p6return]=s6,[p3]=s3;
const maxAxis=(b,a)=>a?Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth:
 Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth;
const bumper=(p,t)=>{const b=p.body(t);return p.direction*((p.axis?b.y:b.x)-p.bar)+maxAxis(b,p.axis)};
const zone={x:node.x,y:node.y,c:1,s:0,halfLength:node.bars[0]+2,halfWidth:node.bars[1]+2,level:'surface'};
const lamps=ms=>instruction(node,ms*50).lights;
const ready=(p,vehicle)=>({vehicle,passage:p.id,phase:p.hold});
const body=(id,before,after=before)=>({id,from:before,to:after});
const actorsAt=(id,p,phase=p.hold)=>({...body(id,p.body(phase)),route:p.route,routePhase:phase});
const point=(motionMs)=>({motionMs,worldMs:motionMs*50});
const pedestrian=(x,y,level='surface')=>({x,y,c:1,s:0,halfWidth:6,halfLength:6,level});
const coverage=Object.freeze({entrance:true,exit:true,players:true,pedestrians:true,ordinaryVehicles:true,scheduledVehicles:true});
const options=(state,t,seq,occupants,requests=[],other={})=>({node,passages,state,requests,
 clock:{epoch:'world-fixture',revision:'r141-clock',geometryRevision:'r141-apricot',...point(t),paused:false,...other.clock},
 frame:{epoch:'world-fixture',revision:'r141-clock',geometryRevision:'r141-apricot',sequence:seq,from:point(t-60),to:point(t),coverage,occupants,...other.frame},
 orders:other.orders,events:other.events});
const run=(...args)=>stepScheduledJunction(options(...args));
const snap=()=>[actorsAt('six',p6),actorsAt('three',p3)];

test('both actual directions through the contested junction use the painted line and the full physical bus',t=>{
 assert.equal(node.key,'7899360-8364080');
 assert.deepEqual(passages.map(p=>[p.leg,p.axis,p.direction]),[[0,1,1],[1,1,1],[1,0,-1]]);
 for(const p of [p6,p6return,p3]){
  assert.equal(p.bar,(p.axis?node.y:node.x)-p.direction*node.bars[p.axis]);
  assert.ok(bumper(p,p.hold)<-2.99);
  assert.ok(bumper(p,p.ingress)>=-1e-8);
  assert.ok(stationaryRoadOverlap(zone,p.body(p.clear-.01)));
  assert.equal(stationaryRoadOverlap(zone,p.body(p.clear)),false);
  assert.ok(p.protectedPoses.length>=10);
 }
 assert.deepEqual(surveyScheduledBusJunction(six,{...node,signal:false}),[]);
 t.diagnostic(JSON.stringify(passages.map(p=>({route:p.route,leg:p.leg,clearanceMs:Math.round(p.clear-p.ingress)}))));
});

test('the current short green admits the correct approach once; the conflict stays reserved past the next light',t=>{
 const requests=[ready(p6,'six'),ready(p3,'three')];
 let state=initialScheduledJunctionState(),count=0,at=null,threeHeldOnGreen=false;
 let tt=2440;
 const s=run(state,tt,++count,snap(),requests);
 assert.deepEqual(lamps(tt),[0,2]);
 assert.deepEqual(s.events.map(e=>[e.kind,e.vehicle]),[['enter','six']]);
 state=s.state;assert.ok(state.owner);
 assert.equal(scheduledJunctionBlocksOtherMotion({node,passages,state,from:pedestrian(node.x-260,node.y),
  to:pedestrian(node.x,node.y)}),true);
 assert.equal(scheduledJunctionBlocksOtherMotion({node,passages,state,from:pedestrian(node.x-260,node.y,'underpass'),
  to:pedestrian(node.x,node.y,'underpass')}),false);
 for(tt+=60;tt<=6000;tt+=60){
  const old=state.owner;
  if(!old)break;
  assert.equal(old.vehicle,'six');
  const {state:n,events}=run(state,tt,++count,[actorsAt('six',p6,old.phase),actorsAt('three',p3)],requests);
  assert.ok(events.every(e=>e.vehicle==='six'),'other green approach cannot reserve an occupied junction');
  if(lamps(tt)[0]===2&&n.owner)threeHeldOnGreen=true;
  if(events.some(e=>e.kind==='clear'))at=tt;
  state=n;
 }
 assert.ok(threeHeldOnGreen,'the second lamp turned green before the tail was clear');
 assert.ok(at>=2440+2500&&at<2440+3100,JSON.stringify({at}));
 assert.equal(state.owner,null);
 assert.deepEqual(state.waiting.map(x=>x.vehicle),['three']);
 while(tt<=8000){
  const n=run(state,tt,++count,[actorsAt('three',p3)],[ready(p3,'three')]);
  state=n.state;
  if(n.events.some(e=>e.kind==='enter'))break;
  tt+=60;
 }
 assert.equal(state.owner?.vehicle,'three');
 assert.equal(lamps(tt)[0],2);
 t.diagnostic(JSON.stringify({sixEntered:2440,sixCleared:at,threeEntered:tt}));
});

test('red, amber, an incomplete/stale sample, or a fake hold pose cannot issue a slot',()=>{
 const i=initialScheduledJunctionState(),actors=[actorsAt('six',p6)],requests=[ready(p6,'six')];
 for(const t of [100,2630,2700,3050])assert.equal(run(i,t,1,actors,requests).state.owner,null);
 assert.equal(run(i,2440,1,actors,requests,{frame:{coverage:{...coverage,players:false}}}).state,i);
 assert.equal(run(i,2440,1,actors,requests,{frame:{to:point(2380)}}).state,i);
 assert.equal(run(i,2440,1,actors,requests,{clock:{paused:true}}).state,i);
 assert.equal(run(i,2440,1,[{...actorsAt('six',p6,p6.ingress),routePhase:p6.hold}],requests).state.owner,null);
 assert.equal(run(i,2440,1,actors,requests,{orders:[{key:node.key,at:50000,until:250000,mode:'南北放行'}]}).state.owner,null);
 assert.equal(run(i,2440,1,[{...actors[0],route:p3.route}],requests).state.owner,null);
 assert.equal(run(i,2440,1,actors,requests,{frame:{geometryRevision:'old-map'}}).state,i);
 const brief={key:node.key,at:119001,until:119049,mode:'东西放行'};
 assert.equal(run(i,2440,1,actors,requests,{orders:[brief]}).state.owner,null);
 const valid=run(i,2440,1,actors,requests);
 assert.equal(valid.state.owner?.vehicle,'six');
 assert.equal(run(valid.state,2440,1,actors,requests).state,valid.state);
});

test('standing, moving and downstream blockers hold; an already admitted bus never releases on a stale or missing observation',()=>{
 const i=initialScheduledJunctionState(),bus=actorsAt('six',p6),w=[ready(p6,'six')];
 const standing=body('walker',pedestrian(node.x,node.y));
 const swept=body('crossing',pedestrian(node.x-300,node.y),pedestrian(node.x+300,node.y));
 const exit=p6.body(p6.clear);
 // Outside the painted zone, but inside the full exit hull.
 const nearExit=body('exit-vehicle',pedestrian(exit.x,exit.y+exit.halfLength-2));
 assert.equal(stationaryRoadOverlap(zone,nearExit.to),false);
 for(const q of [standing,swept,nearExit])assert.equal(run(i,2440,1,[bus,q],w).state.owner,null);
 const buried=body('underpass',pedestrian(node.x,node.y,'underpass'));
 const ok=run(i,2440,1,[bus,buried],w);assert.equal(ok.state.owner?.vehicle,'six');
 assert.deepEqual(run(ok.state,2500,2,[],[]).state.owner,ok.state.owner);
 assert.equal(run(ok.state,2500,2,[],[],{frame:{coverage:{...coverage,exit:false}}}).state,ok.state);
});

test('a fixed timetable-only approach still crosses on red; the real hull waits without skipping the line',t=>{
 const loops=24,period=six.cycleMs;
 const nonGreen=Array.from({length:loops},(_,i)=>Math.ceil(p6.ingress+period*i)).filter(at=>lamps(at)[p6.axis]!==2);
 assert.ok(nonGreen.length>0&&nonGreen.length<loops);
 for(const nominal of nonGreen){
  let state=initialScheduledJunctionState(),trace=[];
  const sameBus=[actorsAt('six',p6)],request=[ready(p6,'six')];
  const firstTry=run(state,nominal,1,sameBus,request);
  assert.equal(firstTry.state.owner,null);
  state=firstTry.state;
  for(let k=1;k<90;k++){
   const now=nominal+60*k,res=run(state,now,k+1,sameBus,request);
   state=res.state;
   if(res.events.length){trace.push(...res.events);
    assert.equal(lamps(now)[p6.axis],2);assert.equal(lamps(now-60)[p6.axis],2);break}
  }
  assert.deepEqual(trace.map(x=>[x.kind,x.phase]),[['enter',p6.ingress]]);
 }
 t.diagnostic(JSON.stringify({loops,baselineNonGreen:nonGreen.length,heldThenAdmitted:nonGreen.length}));
});

test('missing frames, mismatched clocks and changed junctions cannot consume a held slot',()=>{
 const {state}=run(initialScheduledJunctionState(),2440,1,[actorsAt('six',p6)],[ready(p6,'six')]);
 const bus=actorsAt('six',p6,state.owner.phase);
 const next=options(state,2500,2,[bus]);
 const moved={...node,x:node.x+1};
 for(const change of [
  {frame:{...next.frame,sequence:3}},
  {frame:{...next.frame,from:point(2441)}},
  {frame:{...next.frame,from:{...point(2440),worldMs:121999}}},
  {frame:{...next.frame,occupants:[]}},
  {frame:{...next.frame,occupants:[,bus]}},
  {frame:{...next.frame,occupants:[actorsAt('six',p6)]}},
  {node:moved},{node:{...node,key:node.key+'-other'}},
  {node:{...node,widths:[node.widths[0]+1,node.widths[1]]}},{node:{...node,median:node.median+1}},
  {passages:[...passages,p6]},{passages:s3}
 ]){
  const result=stepScheduledJunction({...next,...change});
  assert.equal(result.state,state);
  assert.deepEqual(result.events,[]);
 }
 const outside=pedestrian(node.x+2000,node.y);
 assert.equal(scheduledJunctionBlocksOtherMotion({state,node:moved,passages,from:outside,to:outside}),true);
 assert.equal(scheduledJunctionBlocksOtherMotion({state,node,passages,from:outside,to:outside}),false);
 assert.equal(scheduledJunctionBlocksOtherMotion({state,node,passages,from:outside,
  to:{...outside,halfLength:3000}}),true);
 const resumed=stepScheduledJunction(next);
 assert.equal(resumed.events[0]?.kind,'advance');
 assert.equal(resumed.state.sequence,2);
 assert.equal(resumed.state.lastWorld,125000);
});
