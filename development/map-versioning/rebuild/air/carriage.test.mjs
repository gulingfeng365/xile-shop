import test from 'node:test';
import assert from 'node:assert/strict';
import {airGap} from '../../../../site/city2d-rebuild-air-geometry.js';
import {airSupply,airRun,dutyClose} from '../../../../site/city2d-rebuild-air-dispatch.js';
import {airCarriage,carriageAt} from '../../../../site/city2d-rebuild-air-carriage.js';
import {jetSeats,jetSeat,jet} from '../../../../site/city2d-rebuild-air-plane.js';
import {scheduledJet} from '../../../../site/city2d-rebuild-air-connection.js';
import {metre as m} from '../../../../site/city2d-grid.js';

const runs=airSupply().runs.map(q=>airRun('air/'+q.service+'/1/'+q.direction));
const keys=[...jetSeats.map(s=>s.id),'ground'];
const close=(r,id)=>typeof id==='string'?dutyClose(r):r.boardCloseMs;
const fleet=r=>keys.map(id=>airCarriage(r.runId,id,close(r,id)-1));
const dist=(a,b)=>Math.hypot(airGap(a.point,b.point)*m,m*(a.elevationM-b.elevationM));
const xyz=p=>[...p.point,p.elevationM*m];
const delta=(a,b)=>a.map((n,k)=>n-b[k]);
const dot=(a,b)=>a.reduce((sum,n,k)=>sum+n*b[k],0);
function laneBreaks(lane,start){
  let d=0;
  return lane.path.map((p,i)=>{
    if(i)d+=airGap(lane.path[i-1],p);
    return start+lane.durationMs*d/lane.metres;
  });
}
const steps=(walk,start)=>walk.steps.map(step=>step.stopMs+start);
function milestones(q,leaving){
  const {at,flow:f,run}=q;
  if(leaving)return [run.arriveMs,f.exitMs,...steps(f.exitPath,f.exitMs)];
  const common=laneBreaks(f.enter,at);
  if(q.ground)return [...common,...laneBreaks(f.clear,f.clearMs),
    ...laneBreaks(f.leave,f.exitMs)];
  return [...common,...laneBreaks(f.approach,f.approachMs),f.mergeMs,
    ...steps(f.seatPath,f.aisleMs),run.departMs];
}
function checkDock(q,points,site){
  const [x,y]=site.dock.point,r=site.dock.rect[2]/2;
  const [u,v,w,h]=site.deck;
  for(const t of points){
    const a=carriageAt(q,t).position;
    const [px,py]=a.point;
    assert.ok(px-u>=8&&py-v>=8&&u+w-px>=8&&v+h-py>=8);
    assert.ok(Math.abs(x-px)>8+r||Math.abs(y-py)>8+r);
  }
}
// Once through individual check-in, the shared physical path is linear
// between these breaks. Minimise distance over the whole interval, not
// just animation frames. A seated actor occupies the narrower chair.
function clearance(a,b,leaving){
  const starts=q=>leaving?q.run.arriveMs:q.at+q.flow.enter.durationMs;
  const stops=q=>leaving?q.endMs:q.run.departMs;
  const first=Math.max(starts(a),starts(b)),last=Math.min(stops(a),stops(b));
  const events=[first,last,...milestones(a,leaving),...milestones(b,leaving)]
    .filter(n=>n>=first&&n<=last).sort((x,y)=>x-y);
  const size=(q,t)=>(leaving?t<q.flow.exitMs:t>=q.flow.seatedMs)?4.75:8;
  const gapAt=t=>delta(xyz(carriageAt(a,t).position),xyz(carriageAt(b,t).position));
  let x=gapAt(first),low=Infinity;
  for(let i=1;i<events.length;i++){
    const l=events[i-1],r=events[i],mid=(l+r)/2;
    if(l===r)continue;
    const y=gapAt(r),v=delta(y,x);
    const f=Math.min(1,Math.max(0,-dot(x,v)/(dot(v,v)||1)));
    const d=Math.hypot(...x.map((n,i)=>n+v[i]*f));
    low=Math.min(low,d-size(a,mid)-size(b,mid));x=y;
  }
  return low;
}

test('all original gates admit exactly eight seats and the approved roles at the right cutoff',()=>{
  let count=0;
  for(const run of runs){
    for(const q of fleet(run)){
      const {id,flight,at,flow:f}=q;
      assert.throws(()=>airCarriage(run.runId,id,run.boardOpenMs-1));
      assert.throws(()=>airCarriage(run.runId,id,at+1));
      const early=airCarriage(run.runId,id,run.boardOpenMs);
      const start=carriageAt(early,early.at);
      assert.equal(airGap(start.position.point,flight.a.gate),0);
      const end=carriageAt(q,q.endMs);
      assert.ok(end.done&&end.phaseLeftMs===0&&end.remainingMs===0);
      assert.ok(airGap(end.position.point,(q.ground?flight.a:flight.b).gate)<1e-6);
      assert.deepEqual(carriageAt(q,q.endMs+airSupply().cycleMs*5),end);
      for(const leaving of q.ground?[false]:[false,true]){
        const times=milestones(q,leaving);
        checkDock(q,times,leaving?flight.to:flight.from);
        for(const t of times){
          const a=carriageAt(q,Math.max(at,t-.1)),b=carriageAt(q,Math.min(q.endMs,t+.1));
          assert.ok(dist(a.position,b.position)<.015,[id,run.runId,t]);
        }
      }
      if(q.ground){
        assert.ok(f.clearMs+f.clear.durationMs<run.departMs);
        assert.equal(end.siteId,run.from);
      }else{
        const at=carriageAt(q,run.departMs);
        assert.deepEqual(at.position.local,jetSeat(id).point);
        assert.ok(f.seatedMs<run.departMs-15000&&q.endMs<run.arriveMs+60000);
        assert.equal(end.siteId,run.to);
      }
      count++;
    }
    for(const bad of [0,9,null,'2','unknown'])assert.throws(()=>airCarriage(run.runId,bad,run.boardOpenMs));
  }
  assert.equal(count,54*12);
});

test('both ramp orientations preserve positive stair, aisle and exit clearance at full occupancy',()=>{
  const seen=new Set();let minimum=Infinity;
  for(const run of runs){
    const party=fleet(run),flight=party[0].flight;
    for(const leaving of [false,true]){
      const field=leaving?flight.to:flight.from,key=[leaving,field.sign,field.side].join('/');
      if(seen.has(key))continue;
      seen.add(key);
      const list=party.filter(q=>!(leaving&&q.ground));
      for(let i=0;i<list.length;i++)for(const q of list.slice(i+1))
        minimum=Math.min(minimum,clearance(list[i],q,leaving));
    }
  }
  assert.ok(seen.size>=4);
  assert.ok(minimum>.7,'minimum separation '+minimum);
});

test('every traveller follows the assigned moving tail, with a non-banking, unobstructed cabin round',()=>{
  for(const run of runs){
    const group=fleet(run).filter(q=>!q.ground);
    const cabin=group.find(q=>q.id==='cabin'),{first,back,walkMs,row}=cabin.patrol;
    for(let t=first;t<back;t+=1250){
      const {plane,position}=carriageAt(cabin,t);
      assert.ok(plane.airborne&&plane.gear===0&&Math.abs(plane.bank)<.005&&Math.abs(plane.pitch)<.07);
      if(t>first+walkMs&&t<back-walkMs)assert.ok(airGap(position.local,[jetSeat(row*2).point[0],0])<1e-8);
      for(const n of jetSeats.filter(q=>q.id!=='cabin'))assert.ok(airGap(n.point,position.local)*m>12.75);
    }
    for(const elapsed of Object.values(group[0].flight.marks).filter(x=>Number.isInteger(x))){
      const t=run.departMs+elapsed;if(t>=run.arriveMs)continue;
      const fleet=scheduledJet(run.aircraftId,t);
      for(const q of group){
        const {plane,position}=carriageAt(q,t);
        assert.equal(fleet.runId,run.runId);
        assert.deepEqual(plane.point,fleet.point);
        assert.ok(Math.abs(dist(position,plane)-Math.hypot(...position.local,jet.floor))<1e-6);
      }
    }
  }
});
