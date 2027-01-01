import test from 'node:test';
import assert from 'node:assert/strict';
import {auditRailSlots} from './rail-slots.mjs';

test('a full timetable repeat leaves time after all eight coaches clear a crossing or terminal',()=>{
  const report=auditRailSlots();
  assert.equal(report.periodS,1200);
  assert.equal(report.directions,22);assert.equal(report.allDepartures,80);
  assert.deepEqual([report.cars,report.lengthM,report.widthM],[8,200,3.35]);
  assert.ok(report.radiusM>=3.35/2+.5&&report.radiusM<2.5);
  assert.ok(report.pairs>400000);
  const ordered=(a,b)=>[a,b].sort().join(' ');
  const windows=new Map(report.crossings.map(s=>[ordered(s.a,s.b),s]));
  assert.equal(windows.size,report.crossings.length);
  for(const [service,times] of report.services){
    assert.ok(windows.has(ordered(service,service)));
    assert.equal(times.length,service.startsWith('G102')?3:service.startsWith('K102')?1:4);
    if(times.length===4)assert.ok(times.every((s,i)=>s===times[0]+i*300));
  }
  for(const pair of [['G113/A','G101/B'],['G101/A','G102/B'],['G121/B','G102/A'],
    ['G102/A','K102/A'],['G102/B','K102/B']])assert.ok(windows.has(ordered(...pair)));
  assert.ok(report.crossings.every(r=>r.gap>=8),JSON.stringify(report.crossings[0]));
});
