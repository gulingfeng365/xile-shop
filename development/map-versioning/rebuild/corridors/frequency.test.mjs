// CITY_NATIONAL=1 node corridors/frequency.test.mjs
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {resolve} from 'node:path';
import {readArtifact} from '../artifact.mjs';
import {approved} from './evidence.mjs';
import {frequencies,lineWithInterval,release,stress} from './frequency.mjs';
import {compileMetroLine} from '../../../../site/city2d-rebuild-metro.js';

const row={protect:[],commute:[{centreM:null},{centreM:1900,workstations:30}],employedScale:4,
  priority:'consistent-low',tripScenarios:{projected:3,quota:5,allBeds:9},fleet:1,cycleMs:180000,
  headwayMs:180000,trainKmPerMotionHour:35};
test('one train may wait longer at the terminus. It cannot be counted as a released train',()=>{
  const option=release(row);
  assert.equal(option.to,1);assert.equal(option.from,1);
  assert.equal(option.headwayMs,205000);assert.equal(option.waitMs,12500);
  assert(option.passengerMinutes<=option.budgetMinutes);
  assert.equal(release({...row,protect:['transfer']}),null);
  assert.equal(release({...row,commute:[{centreM:500}]}),null);
  assert.equal(release({...row,priority:'scenario-low'}),null);
});
test('worker sensitivity, approved quotas and bed capacity compete without double counting',()=>{
  assert.equal(stress(row),9);
  const busy={...row,employedScale:30};
  assert.equal(stress(busy),60);
  assert.equal(release(busy),null);
  assert(release(busy,frequencies.wider));
  assert.throws(()=>release({...row,tripScenarios:{unknown:null}}));
});
test('a real circulating fleet is trimmed in whole vehicles, with identical gate geometry',()=>{
  const map=readArtifact(resolve(import.meta.dirname,'../rail-map'),approved);
  const raw=map.district('YD-BC-04-D01').metro.lines.find(l=>l.id==='xlr-yd-bc-04-village-0003');
  assert(raw);
  const line=compileMetroLine(raw);
  const option=release({...row,line:line.id,district:raw.district,cycleMs:line.cycleMs,
    headwayMs:line.headwayMs,fleet:line.vehicles.length});
  assert.equal(option.from,8);assert.equal(option.to,7);
  const result=lineWithInterval(raw,option);
  assert.equal(result.stations,raw.stations);assert.equal(result.track,raw.track);
  assert.equal(compileMetroLine(result).vehicles.length,7);
  assert.throws(()=>lineWithInterval(raw,{...option,to:6}));
});
