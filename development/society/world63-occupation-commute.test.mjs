import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {address} from '../../site/city2d-jobs.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {planLastMile,advanceApproach,observeRegionalApproach} from './world63-occupation-commute.mjs';
assert.equal(process.env.CITY_NATIONAL,'1');
const map=expand(region(simulate(0)),0,()=>{}),worldMs=3600000,worldVersion=7,epochId='isolated-epoch',sceneRevision=3;
const obs=request=>({source:'regional-owner',request,complete:true,clear:true});
function fixture(city,sector){
 const a=address(city,sector),tile=map.at(a.i*width,originY(a.j)),door=tile.stops[a.id].slice(0,2),id='civic-'+5*(city*12+sector);
 let start;
 // Choose a real existing outdoor offset, not an interpolated arrival; the
 // test does NOT claim an entire home-to-work trip or an authored residence.
 for(const [dx,dy] of [[0,36],[-36,0],[36,0],[0,-36],[-30,30],[30,30],[-16,0],[0,16]]){
  const p=[door[0]+dx,door[1]+dy],walk=!blocker('street',...p,map,true)&&pedestrianRoadPlace(map.at(...p),...p)!=='road';if(walk){start=p;break}
 }
 if(!start)start=door;
 const member={ok:true,epochId,worldVersion,sampleWorldMs:worldMs,sceneRevision,assignmentRevision:2,employerRevision:11,shiftStart:worldMs-600000,roleKey:'base:0',id,cid:'isolated-test:'+id,generation:1,city,room:'street',x:start[0],y:start[1],employerId:'firm:'+city+':'+sector,intent:'work',state:'away'};
 const source={source:'authoritative-scene',epochId,worldVersion,id,cid:member.cid,generation:1,city,room:'street',position:start.slice(),sampleWorldMs:worldMs,motionMs:10000,sceneRevision};
 const station={employerId:member.employerId,city,sector,plotId:a.id,floor:1,assignmentRevision:2};
 const a0={member,station,source,worldMs,worldVersion,assignmentRevision:2,journeyId:'trip:'+city+':'+sector};
 return {member,station,source,a0,door,plan:planLastMile(map,a0)};
}
function cmd(s,member,elapsed=1000,extra={}){
 return {clock:{worldMs:s.worldMs+elapsed,motionMs:s.motionMs+elapsed,worldVersion,epochId,sceneRevision,paused:false},member:{...member,sampleWorldMs:s.worldMs+elapsed,x:s.position[0],y:s.position[1]},assignmentRevision:2,observe:obs,expectedSeq:s.seq,...extra};
}
test('mapped last-mile approaches: static and dynamic swept motion, true door, no fake upstairs or actual check-in',()=>{
 let movable=0,blocked=0;const denied=[];
 for(const city of [0,1,2,10,31,62])for(const sector of [1,4,5,8]){
  const f=fixture(city,sector);if(!f.plan.ok){blocked++;denied.push([city,sector,f.plan.code]);continue}
  let s=f.plan.state;assert.deepEqual(s.position,f.source.position);
  if(s.status==='walking')movable++;
  while(s.status==='walking'){
   const r=advanceApproach(map,s,cmd(s,f.member));
   assert.ok(r.ok);assert.ok(Math.hypot(r.state.position[0]-s.position[0],r.state.position[1]-s.position[1])<=32.000001);
   assert.equal(r.attendanceGranted,false);assert.equal(r.formalPresence,false);s=r.state;
  }
  assert.deepEqual(s.position,f.door);assert.equal(s.room,'street');assert.equal(s.status,'at-door');
 }
 console.log('24 real mapped approaches; exercised moving='+movable+' blocked='+blocked,denied);
 assert.ok(movable>=15);assert.ok(movable+blocked<=24);
});
test('traffic/closed route cannot pass, lag only reanchors, stale generation and moved feet rejected',()=>{
 const f=fixture(0,4),s=f.plan.state;assert.equal(s.status,'walking');
 for(const observe of [undefined,req=>({source:'regional-owner',request:req,clear:false,complete:true}),req=>({source:'regional-owner',request:{...req,cid:'unrelated'},clear:true,complete:true}),req=>({source:'regional-owner',request:req,clear:true,complete:false})]){
  const r=advanceApproach(map,s,cmd(s,f.member,1000,{observe}));assert.equal(r.ok,false);
 }
 const hold=advanceApproach(map,s,cmd(s,f.member,300000));assert.equal(hold.ok,true);assert.equal(hold.outcome,'reanchored-without-moving');assert.deepEqual(hold.state.position,s.position);assert.equal(hold.state.cursor,0);
 assert.equal(advanceApproach(map,s,cmd(s,f.member,1000,{expectedSeq:8})).ok,false);
 assert.equal(advanceApproach(map,s,cmd(s,f.member,1000,{member:{...f.member,generation:2}})).ok,false);
 assert.equal(advanceApproach(map,s,cmd(s,f.member,1000,{member:{...f.member,x:f.member.x+1}})).ok,false);
 assert.equal(advanceApproach(map,s,cmd(s,f.member,1000,{member:{...f.member,intent:'leave'}})).ok,false);
 assert.equal(advanceApproach(map,s,cmd(s,f.member,1000,{clock:{worldMs:s.worldMs+1000,worldVersion:8,epochId,sceneRevision,paused:false}})).ok,false);
});
test('no verified home or unavailable transit => do not invent a trip, provider cannot substitute model lot or old epoch',()=>{
 const f=fixture(0,5),i=f.a0;
 for(const update of [{member:{...f.member,room:'home:3'}},{source:{...f.source,room:'home:3'}},{source:{...f.source,source:'routine-estimate'}},{source:{...f.source,sampleWorldMs:1}},{station:{...f.station,plotId:'fiction'}},{station:{...f.station,employerId:'wrong'}},{member:{...f.member,intent:'off-shift'}}]){
  assert.equal(planLastMile(map,{...i,...update}).ok,false);
 }
 const x=f.source.position[0]+15000;assert.equal(planLastMile(map,{...i,member:{...f.member,x},source:{...f.source,position:[x,f.source.position[1]]}}).code,'no-local-access-route');
});

test('unrelated world advance need not cancel commute; require preserved principal, assignment, employer and fresh observation',()=>{
 const f=fixture(0,4),s=f.plan.state,base=cmd(s,f.member);
 const newer={clock:{...base.clock,worldVersion:8,sceneRevision:4},member:{...base.member,worldVersion:8,sceneRevision:4}};
 const accepted=advanceApproach(map,s,{...base,...newer});assert.ok(accepted.ok);assert.equal(accepted.state.worldVersion,8);assert.equal(accepted.state.sceneRevision,4);
 for(const patch of [{worldVersion:7},{sceneRevision:3},{roleKey:'base:1'},{employerRevision:12},{epochId:'other'}]){
  assert.equal(advanceApproach(map,s,{...base,...newer,member:{...newer.member,...patch}}).ok,false);
 }
});

test('physical motion uses server motionMs, not 50× world clock; changed shift needs a new physical assignment',()=>{
 const f=fixture(0,4),s=f.plan.state,b=cmd(s,f.member,1000);const fast={...b.clock,worldMs:s.worldMs+50000};
 const a=advanceApproach(map,s,{...b,clock:fast,member:{...b.member,sampleWorldMs:fast.worldMs}});assert.ok(a.ok);assert.ok(a.state.cursor>0&&a.state.cursor<=32);assert.equal(a.state.motionMs,s.motionMs+1000);
 assert.equal(advanceApproach(map,s,{...b,member:{...b.member,shiftStart:s.shiftStart+5000}}).ok,false);
 assert.equal(advanceApproach(map,s,{...b,clock:{...b.clock,motionMs:s.motionMs}}).ok,false);
 assert.equal(planLastMile(map,{...f.a0,source:{...f.source,motionMs:undefined}}).ok,false);
});

test('real pedestrian hulls + separate full own-fleet sweep; missing owner or stale frame blocks the same physical move',()=>{
 const f=fixture(0,4),s=f.plan.state,b=cmd(s,f.member),req=[];
 const probe=advanceApproach(map,s,{...b,observe:q=>{req.push(q);return null}});assert.equal(probe.ok,false);
 const q=req[0],base={epoch:q.epochId+':500',revision:9,worldVersion:q.worldVersion,worldMs:q.worldMs,motionMs:q.motionMs,version:q.sceneRevision};
 const surface={...base,vehicleId:null,complete:true,bodies:[],occupiedSeats:[],coverage:{vehicles:true,parked:true,pedestrians:true,closures:true}};
 const regional={...base,city:q.city,fromMotionMs:q.fromMotionMs,source:'regional-owner',coverage:{fleet:true,movingHulls:true,pedestrianExclusion:true,closures:true},exclusion:{id:q.id,cid:q.cid,generation:q.generation},sweptBodies:[]};
 const run=(ss=surface,rr=regional)=>advanceApproach(map,s,{...b,observe:req=>observeRegionalApproach(map,req,{epochAt:500,clockRevision:9,surface:ss,regional:rr})});
 assert.equal(run().ok,true);
 const middle=q.swept[Math.floor(q.swept.length/2)],hull={x:middle[0],y:middle[1],s:Math.SQRT1_2,c:Math.SQRT1_2,halfLength:51,halfWidth:15,level:'surface'};
 assert.equal(run({...surface,bodies:[hull]}).ok,false);assert.equal(run(surface,{...regional,sweptBodies:[hull]}).ok,false);
 assert.equal(run(surface,{...regional,sweptBodies:[{...hull,level:'underpass'}]}).ok,true);
 assert.equal(run(surface,null).ok,false);assert.equal(run(surface,{...regional,exclusion:{...regional.exclusion,cid:'different'}}).ok,false);
 assert.equal(run({...surface,version:q.sceneRevision-1}).ok,false);assert.equal(run(surface,{...regional,fromMotionMs:q.fromMotionMs-1}).ok,false);
 assert.equal(run(surface,{...regional,coverage:{...regional.coverage,movingHulls:false}}).ok,false);
});

test('mapped lit zebra: a perpendicular vehicle green, changeover, ungranted or expired clearance must hold the walker',()=>{
 const member=fixture(0,4).member,p=[7891266,8347894],t=map.at(...p);assert.equal(pedestrianRoadPlace(t,...p),'zebra');assert.equal(pedestrianRoadPlace(t,p[0],p[1]+1),'zebra');
 const q={scope:'isolated-occupation-approach-v1',...member,city:0,worldMs:3600000,motionMs:2500,fromMotionMs:2400,swept:[p,[p[0],p[1]+1]]};
 const common={epoch:q.epochId+':0',revision:7,worldVersion:q.worldVersion,worldMs:q.worldMs,motionMs:q.motionMs,version:q.sceneRevision};
 const surface={...common,vehicleId:null,complete:true,bodies:[],occupiedSeats:[],coverage:{vehicles:true,parked:true,pedestrians:true,closures:true}};
 const key=t.x+'-'+t.y,grant={key,axis:1,walk:true,fromMotionMs:2200,untilMotionMs:2600},order={key,at:3000000,until:4000000,mode:'南北放行'};
 const regional={...common,city:0,fromMotionMs:q.fromMotionMs,source:'regional-owner',coverage:{fleet:true,movingHulls:true,pedestrianExclusion:true,closures:true,signals:true},exclusion:{id:q.id,cid:q.cid,generation:q.generation},sweptBodies:[],crossings:[grant],orders:[order],events:[]};
 const run=(patch={})=>observeRegionalApproach(map,q,{epochAt:0,clockRevision:7,surface,regional:{...regional,...patch}});
 assert.equal(run().clear,true);
 for(const patch of [{orders:[{...order,mode:'东西放行'}]},{orders:[{...order,at:q.worldMs-5}]},{crossings:[]},{crossings:[{...grant,untilMotionMs:2400}]},{crossings:[grant,grant]},{coverage:{...regional.coverage,signals:false}}])assert.equal(run(patch).clear,false);
});
