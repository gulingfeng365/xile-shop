import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {load} from '../../artifact.mjs';
import {approved,checked} from '../evidence.mjs';
import {allPhases,allDutyBounds,boardingPlans} from './work-headways.mjs';
import {updatedPlans,widerVehicle} from './work-fleet.mjs';
import {ruralDirectory,ruralSiteId} from './reader.mjs';
import {phaseBook,activeStudy,sum} from './weekly.mjs';
import {weeklyProfiles} from './work-walk.mjs';
import {passengerAPI} from './work-network.mjs';

test('right endpoints include the exact boarding deadline but exclude the preceding departure',()=>{
  const rows=[{t:100,n:3},{t:0,n:5},{t:100,n:2}];
  assert.deepEqual(allPhases([],10),{peak:0,at:null});
  assert.deepEqual(allPhases(rows,100),{peak:5,at:0});
  assert.deepEqual(allPhases(rows,100.5),{peak:10,at:100});
  assert.throws(()=>allPhases(rows,0));
  assert.throws(()=>allPhases([{t:0.2,n:5}],10));
  assert.throws(()=>allPhases([{t:2,n:0}],10));
});

test('maximizing phase agrees with independent enumeration for every small clock and repeated time',()=>{
  for(let i=1;i<=33;i++){
    const rows=Array.from({length:i},(_,j)=>({t:(i*17+j*j*11)%71-33,n:1+j%5}));
    for(let k=3;k<130;k++){
      const headway=k/3;
      let peak=0;
      for(let x=-33;x<=37;x++){
        const occupied=rows.filter(r=>x*3-k<3*r.t&&3*r.t<=x*3);
        peak=Math.max(peak,sum(occupied,r=>r.n));
      }
      assert.equal(allPhases(rows,headway).peak,peak);
    }
  }
});

test('a shared vehicle remains the same run across a fractional slot and the cycle seam',
  {skip:!process.env.CORRIDOR_LINK_ROOT},async()=>{
    const {busCall}=await passengerAPI(),dispatchTag='d0123456789abcdef';
    const point={platform:[0,0],door:[0,24]};
    const sections=new Map([['a',{key:'g',id:'a',period:40001,offset:0,from:'q',to:'p',travel:11000,dispatchTag}],
      ['b',{key:'g',id:'b',period:40001,offset:20000,from:'p',to:'q',travel:11001,dispatchTag}]]);
    function plan(segments,arrival,n){
      const first=sections.get(segments[0]);
      const timetable={mode:'bus',period:40001,offset:first.offset,service:first.id,dispatchTag,
        travelMs:segments.length===2?31001:first.travel,vehicleId:'v1',vehicles:['v1','v2'],
        origin:point,destination:point};
      return {arm:{segments,service:first.id,timetable,seats:8},stream:[{arrival,n}]};
    }
    const batch=[plan(['b','a'],100000,4),plan(['a'],120001,3),plan(['a'],140001,2),plan(['a'],140002,7)];
    const rows=allDutyBounds(batch,sections,busCall);
    assert.equal(rows.find(q=>q.id==='a').peak,9);
    assert.equal(rows.find(q=>q.id==='b').peak,4);
    assert(rows.every(q=>Number.isInteger(q.offsetMs)));
    assert.throws(()=>allDutyBounds([plan(['b','b'],100000,2)],sections,busCall));
  });

const {CORRIDOR_WORK_30:base,CORRIDOR_WORK_30_SHA256:original,CORRIDOR_WORK_FLEET:root,
  CORRIDOR_WORK_FLEET_SHA256:digest,CORRIDOR_WORK_WALK30:path,CORRIDOR_WORK_WALK30_SHA256:walk,
  CORRIDOR_PHASES:phases,CORRIDOR_LINK_ROOT:links}=process.env;
test('anonymous stress version changes precisely the affected duties, clocks and addresses are stable',
  {skip:!(base&&original&&root&&digest&&path&&walk&&phases&&links)},async()=>{
    const before=activeStudy(base,original),after=activeStudy(root,digest),report=checked(path,walk);
    assert.deepEqual(before.scan.ruralTablePin,report.ruralTablePin);
    const api=await passengerAPI();
    const plans=boardingPlans(report,weeklyProfiles(phaseBook(phases),report),'settlement',1.5);
    const info=new Map(report.sections.map(q=>[q.id,q]));
    const expected=new Set();
    for(const [key,batch] of plans){
      if(allDutyBounds(batch,info,api.busCall).some(q=>q.peak>q.seats))expected.add(key);
    }
    const {commuting}=after.study;
    assert.equal(commuting.baseDigest,original);assert.equal(commuting.walkDigest,walk);
    assert.equal(commuting.purchases,null);assert.equal(commuting.actualPassengers,null);
    assert.equal(commuting.formalWrites,0);assert.equal(commuting.groups,expected.size);
    assert.deepEqual(new Set(commuting.adjustments.map(v=>v.key)),expected);
    assert.equal(sum(after.study.fleet,v=>v.groupPrice)-sum(before.study.fleet,v=>v.groupPrice),commuting.value);
    assert.deepEqual(before.study.retained,after.study.retained);
    assert.equal(before.study.summary.vehicleCount,after.study.summary.vehicleCount);
    assert.equal(after.study.overHour.length,0);
    const reader=(dir,{scan})=>ruralDirectory({pin:approved,view:{pin:approved},
      ruralTablePin:scan.ruralTablePin,read:key=>readFileSync(join(dir,key))});
    const a=reader(base,before),b=reader(root,after);
    const refs=(dir,{scan:{ruralTablePin:q}})=>load(join(dir,q.key),q).routes;
    const first=refs(base,before),last=refs(root,after);
    assert.equal(first.length,last.length);
    for(const [i,v] of first.entries()){
      assert.equal(last[i].group,v.group);
      if(!expected.has(v.group)){assert.deepEqual(v,last[i]);continue}
      const stop=ruralSiteId(v.group,0),prior=await a.group(stop),next=await b.group(stop);
      assert.deepEqual(next,await widerVehicle(prior));
      assert.notEqual(prior.dispatchTag,next.dispatchTag);
      assert.deepEqual(prior.calls,next.calls);
      assert.deepEqual(prior.stations.map(s=>s.street),next.stations.map(s=>s.street));
      assert(updatedPlans(api,next,plans.get(v.group),info).every(q=>q.peak<=q.seats));
      await assert.rejects(widerVehicle({...prior,dispatchTag:next.dispatchTag}));
    }
  });
