import assert from 'node:assert/strict';
import {test} from 'node:test';
import {resolve} from 'node:path';
import {readArtifact} from '../artifact.mjs';
import {approved} from './evidence.mjs';
import {intervalChoice,chooseCity} from './intervals.mjs';
import {detectChanges} from './interval-check.mjs';
import {checkedCitySavings} from './portfolio-score.mjs';
import {terrain} from './survey.mjs';
const read=readArtifact(resolve(import.meta.dirname,'../rail-map'),approved);
const row={district:'YD-YJ-04-D04',city:'YD-YJ-04',line:'xlr-yd-yj-04-hamlet-0047',
  protect:[],commute:[{centreM:null},{centreM:1800,workstations:200}],
  employedScale:100,tripScenarios:{projected:136.999,quota:136.999,allBeds:150.7},
  units:124,homes:116,people:210,trainKmPerMotionHour:13.224,
  headwayMs:360000,fleet:1,cycleMs:360000,priority:'consistent-high'};
const shard=read.district(row.district),raw=shard.metro.lines.find(q=>q.id===row.line);
test('a shorter optional hold cannot redirect a neighbouring interchange',()=>{
  const option=intervalChoice(row,raw);
  assert.equal(option.minimumMs,166970);assert.equal(option.headwayMs,310000);
  assert.equal(option.from,option.to);assert(option.releasedKmH<0);
  const decisions=detectChanges(shard,terrain()(row.district),[option]);
  assert.equal(decisions.length,1);
  assert.equal(decisions[0].missing[0].a,'xlr-yd-yj-04-village-0111-to');
  assert.equal(decisions[0].replacement[0].a,row.line+'-to');
  assert.equal(intervalChoice({...row,protect:['transfer']},raw),null);
});
test('reserves cannot be paid for by a different city or hidden by an optimistic population assumption',()=>{
  const more=intervalChoice(row,raw);
  const less={...more,line:'other',releasedKmH:5,headwayMs:380000,waitMs:10000,units:12,
    conservativeMinutes:4,net:{projected:2,quota:3,allBeds:4}};
  const plan=chooseCity([less,more]);
  assert(plan);assert(plan.stats.releasedKmH>0&&plan.stats.conservativeMinutes<0);
  checkedCitySavings({rows:plan.rows,cities:[{city:row.city,...plan.stats}],reinvest:.75});
  assert.equal(chooseCity([less,more],.25),null);
  assert.equal(chooseCity([more,{...less,net:{...less.net,quota:300}}]),null);
  assert.throws(()=>chooseCity([more,{...less,city:'other-city'}]));
  assert.throws(()=>chooseCity([less,less,more]));
});
test('passenger time is reported while the 60-minute reference is not a veto',()=>{
  const q=intervalChoice({...row,priority:'consistent-low',tripScenarios:{projected:300,quota:450,allBeds:380}},raw);
  assert(q&&q.conservativeMinutes>60&&q.to===1&&q.from===1);
  assert(q.waitMs<=30000&&q.releasedKmH>0);
});
