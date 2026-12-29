import test from 'node:test';
import assert from 'node:assert/strict';
import {drawHops} from '../../../../site/city2d-rebuild-air-hops-view.js';
import {tracedCanvas} from './ui-fixture.mjs';
import {metre} from '../../../../site/city2d-grid.js';
import {helicopterSites as sites} from '../../../../site/city2d-rebuild-air-sites.js';
import {rotorGuide} from '../../../../site/city2d-rebuild-air-hops.js';
import {rotorPlan,flightClear,maxRotorM} from '../../../../site/city2d-rebuild-air-space.js';
import {projectRotor} from '../../../../site/city2d-rebuild-air-trip.js';

const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/metre;
const distance=(a,b)=>gap(a.center,b.center);
const n=sites.length;
function expected(){
  // Independent all-pairs relaxation over physical centres. A change of
  // aircraft is more important than a small difference in total length.
  const steps=Array.from({length:n},()=>new Uint16Array(n).fill(n));
  const metres=Array.from({length:n},()=>new Float64Array(n).fill(Infinity));
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const d=distance(sites[i],sites[j]);
    if(d<=85000){steps[i][j]=i===j?0:1;metres[i][j]=d}
  }
  for(let k=0;k<n;k++)for(let i=0;i<n;i++){
    if(steps[i][k]===n)continue;
    for(let j=0;j<n;j++){
      const hops=steps[i][k]+steps[k][j],length=metres[i][k]+metres[k][j];
      if(hops<steps[i][j]||hops===steps[i][j]&&length<metres[i][j]){
        steps[i][j]=hops;metres[i][j]=length;
      }
    }
  }
  return {steps,metres};
}

test('all 87,320 ordered rooftop pairs minimize legs and then distance',()=>{
  assert.equal(n,296);assert.equal(maxRotorM,85000);
  const {steps,metres}=expected();
  const counts=new Array(n).fill(0);
  let max=0;
  for(const [i,from] of sites.entries()){
    const guide=rotorGuide(from.id);
    assert.equal(guide.targets,n-1);
    for(const [j,to] of sites.entries()){
      const result=guide.summary(to.id);
      if(i===j){assert.equal(result,null);continue}
      assert.equal(result.hops,steps[i][j]);
      assert.ok(Math.abs(result.distanceM-metres[i][j])<1e-5);
      counts[result.hops]++;
      max=Math.max(max,result.hops);
    }
    const j=steps[i].indexOf(Math.max(...steps[i]));
    const path=guide.path(sites[j].id);
    assert.equal(path.legs.length,steps[i][j]);
    assert.equal(path.from,from);assert.equal(path.to,sites[j]);
    const seen=new Set([from]);
    let prior=from,travel=0;
    for(const leg of path.legs){
      assert.equal(leg.from,prior);
      assert.ok(!seen.has(leg.to)&&distance(prior,leg.to)<=85000);
      seen.add(leg.to);prior=leg.to;travel+=leg.distanceM;
    }
    assert.ok(Math.abs(travel-metres[i][j])<1e-5);
  }
  assert.equal(counts.reduce((x,y)=>x+y),87320);assert.equal(counts[1],5292);
  assert.equal(max,11);
});

test('all direct projections use public pads and clear the corridor before leaving the roof',()=>{
  let total=0;
  for(const from of sites){
    const guide=rotorGuide(from.id);
    for(const to of sites){
      if(to===from||distance(from,to)>85000)continue;
      total++;
      const {legs:[leg],flightMs,durationMs}=guide.path(to.id);
      const plan=rotorPlan(from.id,to.id);
      assert.equal(leg.from,from);assert.equal(leg.to,to);
      assert.equal(leg.levelM,plan.levelM);
      assert.ok(flightMs>0&&durationMs>flightMs);
      assert.ok(leg.heading>=0&&leg.heading<360);
      assert.ok(flightClear(plan,from.center,from.topM));
      assert.ok(flightClear(plan,to.center,to.topM));
      if(from.reserve)assert.ok(!flightClear(plan,from.reserve,from.topM));
      if(to.reserve)assert.ok(!flightClear(plan,to.reserve,to.topM));
    }
  }
  assert.equal(total,5292);
});

test('the displayed elapsed time replays the existing instructor commands without altering a trip',()=>{
  const guide=rotorGuide(sites[0].id),to=sites.find(s=>guide.summary(s.id)?.hops>=5);
  const path=guide.path(to.id);
  let duration=0;
  for(const leg of path.legs){
    const {from,to}=leg;
    const trip={from:from.id,to:to.id,siteId:from.id,purpose:'practice',at:0};
    const wait=stage=>projectRotor({...trip,stage},0).remainingMs;
    duration+=wait('board')+wait('start');
    let origin=projectRotor({...trip,stage:'start'},wait('start')).aircraft;
    for(const command of ['lift','navigate','land']){
      const action={...trip,stage:'flight',origin,command};
      Object.freeze(action);
      const time=projectRotor(action,0).remainingMs;
      const last=projectRotor(action,time);
      assert.ok(time>0&&last.complete);
      duration+=time;origin=last;
    }
    assert.equal(origin.stage,'touchdown');
    assert.equal(origin.siteId,to.id);
    assert.ok(gap(origin.point,to.center)<1e-6);
    trip.siteId=to.id;
    duration+=wait('stop')+wait('alight');
  }
  assert.equal(duration,path.durationMs);
});

test('an unavailable or restricted first leg cannot be promoted by a route suggestion',()=>{
  const from=sites[0],open=rotorGuide(from.id);
  const first=sites.find(t=>open.summary(t.id)?.hops===1);
  const other=sites.find(t=>t!==first&&open.summary(t.id)?.hops===1);
  assert.ok(first&&other);
  assert.equal(rotorGuide('not-a-door'),null);
  assert.equal(rotorGuide(from.id,'invalid'),null);
  assert.equal(open.path('no-such-site'),null);
  assert.equal(open.path(from.id),null);
  const revoked=rotorGuide(from.id,[]);
  assert.equal(revoked.targets,0);
  assert.equal(revoked.path(first.id),null);
  const restricted=rotorGuide(from.id,[first.id]);
  const reroute=restricted.path(other.id);
  assert.ok(reroute&&reroute.legs.length>1);
  assert.equal(reroute.legs[0].to,first);
  assert.equal(reroute.to,other);
  assert.equal(open.path(other.id).legs.length,1);
});

test('the north-up chart keeps every numbered waypoint and both terminal labels',()=>{
  const charts=new Set();
  for(const site of sites){
    const guide=rotorGuide(site.id);
    for(const goal of sites){
      const count=guide.summary(goal.id)?.hops;
      if(!count||charts.has(count))continue;
      const plan=guide.path(goal.id),{ctx,state}=tracedCanvas();
      drawHops(ctx,plan);
      assert.equal(state.depth,0);
      assert.ok(state.words.some(s=>s.includes(site.districtName)));
      assert.ok(state.words.some(s=>s.includes(goal.districtName)));
      for(let i=1;i<=count;i++)assert.ok(state.words.includes(String(i)));
      charts.add(count);
    }
    if(charts.size===11)break;
  }
  assert.equal(charts.size,11);
});
