import test from 'node:test';
import assert from 'node:assert/strict';
import {DAY_MINUTES,WORLD_TIME_MULTIPLIER,activityAt,buildDaySchedule,createSyntheticRoster,normalizeProfile,realMsToWorldMinutes,simulatePopulation,worldMinutesToRealMs} from './schedule.mjs';
function valid(schedule){assert.ok(schedule.length>=5);let end=0;for(const item of schedule){assert.ok(item.start>=0&&item.end<=DAY_MINUTES);assert.ok(item.end>item.start);assert.ok(item.start>=end,`overlap at ${item.kind}`);end=item.end;}assert.ok(schedule.some(item=>item.place==='home'));}
test('150 unique deterministic synthetic NPCs',()=>{const roster=createSyntheticRoster();assert.equal(roster.length,150);assert.equal(new Set(roster.map(x=>x.uid)).size,150);assert.equal(roster[0].uid,'NPC-001');assert.equal(roster.at(-1).uid,'NPC-150');assert.deepEqual(roster,createSyntheticRoster());});
test('weekday and weekend schedules are bounded and non-overlapping',()=>{for(const npc of createSyntheticRoster()){valid(buildDaySchedule(npc,0));valid(buildDaySchedule(npc,5));}});
test('age and occupation produce different behavior',()=>{const child=normalizeProfile({uid:'NPC-201',age:10,occupation:'student'}),adult=normalizeProfile({uid:'NPC-202',age:34,occupation:'designer',workplace:'work'}),elder=normalizeProfile({uid:'NPC-203',age:72,occupation:'retired'});assert.ok(new Set(buildDaySchedule(child,0).map(x=>x.place)).has('school'));assert.ok(new Set(buildDaySchedule(adult,0).map(x=>x.kind)).has('work'));assert.ok(new Set(buildDaySchedule(elder,0).map(x=>x.place)).has('reading'));});
test('activityAt handles UTC+8 local midnight and next-day wrap',()=>{const schedule=buildDaySchedule({uid:'NPC-204',age:36,occupation:'designer',workplace:'work'},0),before=activityAt(schedule,DAY_MINUTES-1),after=activityAt(schedule,DAY_MINUTES);assert.equal(before.dayOffset,0);assert.equal(before.wraps,true);assert.equal(after.dayOffset,1);assert.equal(after.localMinute,0);assert.equal(after.current.kind,schedule[0].kind);assert.equal(after.next.kind,'morning');assert.equal(activityAt(schedule,-1).localMinute,DAY_MINUTES-1);});
test('activityAt exposes an empty gap and still returns the next activity',()=>{const schedule=buildDaySchedule({uid:'NPC-205',age:36,occupation:'designer',workplace:'work'},0),gap=activityAt(schedule,1210);assert.equal(gap.current,null);assert.equal(gap.next.kind,'sleep');});
test('duplicate UIDs are rejected before population aggregation',()=>{const npc=normalizeProfile({uid:'NPC-206',age:36,occupation:'designer'});assert.throws(()=>simulatePopulation([npc,npc],{detail:'far'}),/duplicate_uid/);});
test('50x world-clock conversion is reversible',()=>{for(const value of [0,1,30,1440,12345.5])assert.equal(realMsToWorldMinutes(worldMinutesToRealMs(value,WORLD_TIME_MULTIPLIER),WORLD_TIME_MULTIPLIER),value);assert.equal(worldMinutesToRealMs(50),60000);});
test('far simulation aggregates and near simulation preserves detail',()=>{const roster=createSyntheticRoster(),far=simulatePopulation(roster,{dayIndex:2,minute:720,detail:'far'}),near=simulatePopulation(roster.slice(0,3),{dayIndex:2,minute:720,detail:'near'});assert.equal(far.population,150);assert.equal(Object.values(far.byPlace).reduce((a,b)=>a+b,0),150);assert.equal(near.length,3);assert.ok(near.every(x=>x.uid&&x.next&&Array.isArray(x.schedule)));});
test('weekday and weekend shopping behavior is represented',()=>{const roster=createSyntheticRoster(),weekday=roster.map(n=>buildDaySchedule(n,1).map(x=>x.kind).join(',')),weekend=roster.map(n=>buildDaySchedule(n,6).map(x=>x.kind).join(','));assert.ok(weekday.some((v,i)=>v!==weekend[i]));assert.ok(roster.every(n=>buildDaySchedule(n,6).some(x=>x.kind==='shopping')));});

test('an ageGroup hint never substitutes for a validated synthetic profile',()=>{
  const profile={uid:'NPC-201',age:34,occupation:'designer',ageGroup:'child'};
  for(const input of [{...profile,uid:'bad-id'},{...profile,age:-1},{...profile,occupation:'invalid'}]){
    assert.throws(()=>buildDaySchedule(input),RangeError);
    assert.throws(()=>simulatePopulation([input]),RangeError);
  }
  assert.deepEqual(buildDaySchedule(profile),buildDaySchedule(normalizeProfile(profile)));
});

test('canonical identities deduplicate before either population projection',()=>{
  const npc=normalizeProfile({uid:'NPC-202',age:70});
  for(const detail of ['near','far']){
    assert.throws(()=>simulatePopulation([npc,{...npc,uid:' npc-202 '}],{detail}),/duplicate_uid/);
  }
});

test('near projection returns only normalized fields, even after a profile is copied',()=>{
  const npc=normalizeProfile({uid:'NPC-203',age:9});
  const input={...npc,uid:'npc-203',ageGroup:'adult',other:'unrelated fixture'};
  const [visit]=simulatePopulation([input],{detail:'near'});
  assert.deepEqual(visit.profile,npc);
  assert.equal(visit.uid,npc.uid);
  assert.equal(Object.isFrozen(visit.profile),true);
  input.age=80;
  assert.equal(visit.profile.age,9);
});
