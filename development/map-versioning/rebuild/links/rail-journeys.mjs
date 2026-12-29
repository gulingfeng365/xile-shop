// CITY_NATIONAL=1 node links/rail-journeys.mjs
// End-to-end replay on the local signed fixture. Neither the in-memory
// price nor the private test checkpoint is an account, grant or saved user.
import assert from 'node:assert/strict';
import {linksFixture} from './fixture.mjs';
import {linkStep} from './host.mjs';
import {createPoseHost} from '../pose-host.mjs';
import {railSite,railSites} from '../../../../site/city2d-rebuild-link-rail.js';

const scope='6'.repeat(64),subject={epochId:'offline-connection',epochAt:0,cid:'test',generation:1};

export async function railwayFixture(fixture,from,nowMs=1_234_567){
  const {view,pin,original}=fixture;
  const first=railSites.find(s=>s.name===from),station=railSite(original,first.siteId);
  const clock=()=>({motionMs:nowMs,worldMs:nowMs*50,rate:50,paused:false,revision:1,protocol:'world63-dual-phase-v1'});
  const make=()=>createPoseHost({pin,view,original,clock,resumeOnly:true});
  let positions=make();
  await positions.restore(scope,{credit:0,revision:1,pose:{pin,seq:1,motionMs:nowMs,scene:'street',
    district:station.district,point:station.point}});
  let record=null,blocked=false,price=1;
  const calls=[],grants=[];
  const decision=q=>({payable:!blocked,currency:'联邦币',amount:q.operatorData.originalTrial?0:price,
    free:q.operatorData.originalTrial});
  const tickets={
    quote(q){calls.push(q);return decision(q)},
    authorize(q){
      assert.ok(!blocked);
      const fare=decision(q);
      grants.push(q);
      return {ok:true,...fare,receipt:{...q,id:'fixture-'+grants.length,amount:fare.amount}};
    }
  };
  const ground=()=>positions.read(scope);
  const advance=t=>{assert.ok(t>=nowMs&&Number.isSafeInteger(t));nowMs=t};
  async function reload(){
    const entry=positions.checkpoint(scope);
    positions=make();
    await positions.restore(scope,structuredClone(entry));
    record=structuredClone(record);
  }
  async function call(id,fields={},override={}){
    const body=id?{seq:record?.seq??0,id,...fields}:null;
    const before=ground();
    const r=await linkStep({...fixture,subject,scope,record:structuredClone(record),ground:before,clock:clock(),
      nowMs,tick:1,tickets,body,...override});
    if(!r.ok){
      assert.equal(r.changed,false);
      assert.deepEqual(r.state,record);
      return r.reply;
    }
    if(r.land){
      assert.equal(id,'ack');
      const result=await positions.handoff(scope,before.seq,r.land);
      assert.ok(result.ok,result.reason);
      assert.deepEqual(ground().point,r.land);
    }else assert.deepEqual(before,ground());
    if(r.changed)record=structuredClone(r.state);
    else assert.deepEqual(r.state,record);
    return r.reply;
  }
  async function success(id,...args){
    const r=await call(id,...args);assert.ok(r.ok,id+': '+r.reason);return r;
  }
  return {first,advance,call,success,reload,ground,calls,grants,now:()=>nowMs,record:()=>record,
    blocked:b=>{blocked=b},price:n=>{price=n}};
}

export async function rideRailStep(c,request,{reload=false}={}){
  const {railPlan,plan}=request,l=railPlan.legs[0],before=c.grants.length;
  const {siteId,to,service}=l,destination=railPlan.to;
  const start=await c.success('waitRail',{siteId,to,service,destination});
  assert.equal(start.pose.readyMs,l.readyMs);
  assert.equal(start.pose.run.departMs,l.departMs);
  assert.equal(start.pose.run.runId,plan.run.runId);
  c.advance(l.boardMs);
  const wait=await c.success(),choice=wait.actions.find(a=>a.id==='board');
  assert.ok(wait.pose.vehicle.canBoard&&choice.offer&&!choice.disabled);
  assert.equal(c.grants.length,before);
  const board=await c.success('board',{runId:choice.runId,offer:choice.offer});
  assert.equal(board.receipt.runId,choice.runId);
  c.advance(Math.floor((l.departMs+l.arriveMs)/2));
  if(reload)await c.reload();
  const ride=await c.success();
  assert.equal(ride.pose.stage,'ride');assert.ok(ride.pose.vehicle.progress>0&&ride.pose.vehicle.progress<1);
  c.advance(l.alightMs);
  const leave=await c.success('alight');
  assert.equal(leave.pose.stageEndsMs,l.exitMs);
  c.advance(l.exitMs);
  const exit=await c.success('exit');
  assert.equal(exit.pose.stageEndsMs,l.streetMs);
  c.advance(l.streetMs);
  const ack=await c.success('ack');
  assert.ok(ack.settled);
  assert.equal(c.grants.length,before+1);
  assert.equal(c.record().trip,null);
  assert.deepEqual(c.ground().point,plan.toPoint);
  if(reload)await c.reload();
  const nextRail=ack.nextRail??null;
  assert.equal(!!nextRail,l.to!==destination);
  if(nextRail)assert.deepEqual(nextRail,{siteId:l.destinationId,from:l.to,to:destination});
  assert.deepEqual(c.record().nextRail??null,nextRail);
  return nextRail;
}

export async function replayConnection(fixture,from,to){
  const c=await railwayFixture(fixture,from);
  const query=id=>c.success('railPlan',{siteId:id,to});
  let q=await query(c.first.siteId);
  const {railPlan:expected}=q;
  assert.equal(c.calls.length,1);assert.equal(c.grants.length,0);
  for(const [i,leg] of expected.legs.entries()){
    assert.equal(q.railPlan.legs[0].service,leg.service);
    assert.equal(q.railPlan.legs[0].departMs,leg.departMs);
    const next=await rideRailStep(c,q,{reload:true});
    assert.equal(c.grants.length,i+1);
    if(!next)break;
    const nearby=await c.success('nearby');
    assert.deepEqual(nearby.nextRail,next);
    q=await query(next.siteId);
  }
  assert.equal(c.now(),expected.streetMs);
  assert.equal(c.grants.length,expected.legs.length);
  assert.equal(new Set(c.grants.map(r=>r.runId)).size,c.grants.length);
  return {from,to,rides:c.grants.length,transfers:expected.transfers,metres:expected.metres,
    walkM:expected.walkM,durationMs:expected.durationMs,services:expected.legs.map(r=>r.service)};
}

if(import.meta.main){
  const fixture=await linksFixture(),rows=[],errors=[];
  for(const {name:from} of railSites){
    for(const {name:to} of railSites){
      if(from===to)continue;
      try{rows.push(await replayConnection(fixture,from,to))}
      catch(error){errors.push({from,to,reason:String(error.message).slice(0,180)})}
    }
    console.error(JSON.stringify({from,verified:rows.length,errors:errors.length}));
  }
  const sum=k=>rows.reduce((n,q)=>n+q[k],0);
  const totals={pairs:rows.length,rides:sum('rides'),transfers:sum('transfers'),metres:sum('metres')};
  console.log(JSON.stringify({pin:fixture.pin,scope:'offline-connections',totals,rows,errors}));
  if(errors.length||rows.length!==railSites.length*(railSites.length-1))process.exitCode=1;
}
