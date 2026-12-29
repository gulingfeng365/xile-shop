import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {checked} from '../evidence.mjs';
import {load} from '../../artifact.mjs';
import {requirements,pressureCase} from './pressure.mjs';

test('a fractional extra bus cannot cover a rolling-hour peak',()=>{
  const projected=55,load=projected*.5*.6,period=23*60_000;
  const average=requirements(load,period,period,false)[0];
  const full=requirements(load,period,period,false,true)[0];
  assert.equal(average.count,1);
  assert.equal(full.count,2);
  assert.equal(full.limit,20*60_000);
  assert(Math.floor(3_600_000/full.limit)*8>=load);
  assert(Math.floor(3_600_000/(full.limit+1000))*8<load);
});
test('fixed-path capacity bound independently respects time, seats and vehicle width',()=>{
  const time=1_760_999,head=1_800_000;
  assert.deepEqual([pressureCase.share,pressureCase.busiest,pressureCase.usable],[.5,.6,1]);
  const narrow=requirements(17,time,head,false),both=requirements(17,time,head,true);
  assert.deepEqual(both.map(q=>[q.fleet,q.count]),[['v-port',1],['v-taxibus',2]]);
  assert.deepEqual(narrow,both.slice(1));
  for(const [load,period] of [[16,1_800_000],[32,1_800_000],[32.001,1_800_000],[123.3,3_425_114]]){
    for(const q of requirements(load,period,head,true)){
      const seats=q.fleet==='v-port'?16:8;
      assert(q.limit<=head&&q.limit%1000===0&&seats*3_600_000/q.limit>=load);
      assert(q.limit===head||seats*3_600_000/(q.limit+1000)<load);
      assert(q.limit*q.count>=period&&q.limit*(q.count-1)<period);
    }
  }
});

const {RURAL_BASE:base,RURAL_PRESSURE:root,RURAL_PRESSURE_SHA256:digest}=process.env;
test('originally adequate groups are byte-identical and pressurised duties keep ordered old station anchors',
  {skip:!base||!root||!digest},()=>{
    const scan=checked(join(root,'survey.json'),digest);
    const next=load(join(root,'study.json'),scan.study),p=next.pressure;
    const old=checked(join(base,'survey.json'),p.baseDigest);
    const prior=load(join(base,'study.json'),old.study);
    const refs=(root,pin)=>load(join(root,pin.key),pin).routes;
    const lookup=new Map(refs(root,scan.ruralTablePin).map(q=>[q.group,q]));
    const seats=new Map(prior.fleet.map(q=>[q.key,q.seats]));
    const crowded=new Set(prior.rows.filter(q=>p.window?
      q.projected*p.share*p.busiest>seats.get(q.key)*Math.floor(3_600_000/q.headwayMs):q.peaks[2].exceedsSeats).map(q=>q.key));
    const kept=new Set(next.retained.map(r=>r.line));
    for(const before of refs(base,old.ruralTablePin)){
      const after=lookup.get(before.group);
      if(!crowded.has(before.group))assert.deepEqual(after,before);
      else if(!after)assert(before.lines.every(q=>kept.has(q)));
      else{
        assert.deepEqual(after.lines,before.lines);
        assert.notEqual(after.tag,before.tag);
      }
    }
    assert.equal(p.affected,crowded.size);
    assert.equal(next.summary.worstOverHourLines,0);
    assert.equal(next.summary.demand[2].aboveSeats,0);
    assert.equal(p.actual-p.lower,p.gap);assert(p.gap>=0);
    assert(p.adjustments.every(q=>q.vehicles>=q.minimum&&q.headwayMs<=q.priorHeadwayMs));
    assert.equal(next.rows.length+next.retained.length,3526);
  });
