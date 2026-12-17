import assert from 'node:assert/strict';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {createWorldSceneClock,nightLighting}=await import('../site/city2d-world-calendar.js');
const {identity,locate,npcSceneSample}=await import('../site/city2d-routine.js');
const {region,simulate}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');

const start=Date.parse('2027-02-12T05:54:50.000+08:00');
const label=Date.parse('1995-01-01T05:54:50.000+08:00');
const signed=(rate,worldMs,motionMs,revision)=>({
 protocol:'world63-dual-phase-v1',rate,paused:rate===0,worldMs,motionMs,revision
});
const calendar=worldMs=>{
 const displayInstantMs=label+(worldMs-start);
 return {localIso:new Date(displayInstantMs+28800000).toISOString().slice(0,-1)+'+08:00',
  displayInstantMs,revision:'official-test-local-day'}
};
const map=expand(region(simulate(0)),0,()=>{});
const npc=identity('civic-61'), firstFrame=1000, returnFrame=firstFrame+3*3600000;
function pose(clock,at){
 const raw=clock.worldMs(at),scene=npcSceneSample(raw),resident=locate(map,npc,raw,[]);
 return {raw,hour:scene.hour,daylight:nightLighting(clock.preciseHour(at)),
  id:resident.id,room:resident.room,activity:resident.activity,x:resident.x,y:resident.y}
}
function firstSample(){
 const c=createWorldSceneClock();
 assert.ok(c.observe(signed(1.5,start,100000,20),calendar(start),firstFrame));
 return c
}

test('real resident and dawn agree on a pause learned after the tab was hidden',()=>{
 const oldTab=firstSample(),newTab=createWorldSceneClock();
 // Outside the foreground browser, the service stopped the world 10 seconds
 // into the observed morning. The raw and physical phases both stop there.
 const paused=signed(0,start+10000,106667,21);
 const staleGuess=pose(oldTab,returnFrame);
 assert.notEqual(staleGuess.raw,paused.worldMs);assert.ok(staleGuess.hour>=10);
 assert.ok(oldTab.observe(paused,null,returnFrame)); // Clock-only foreground reply retains date label.
 assert.ok(newTab.observe(paused,calendar(paused.worldMs),29));
 const authoritative=pose(newTab,29);
 assert.equal(authoritative.hour,5);
 assert.equal(authoritative.activity,'在岗');
 assert.equal(authoritative.room,'district-1-0:1');
 assert.notEqual(staleGuess.room,authoritative.room);
 assert.ok(authoritative.daylight>0);
 assert.deepEqual(pose(oldTab,returnFrame),authoritative);
 assert.deepEqual(pose(oldTab,returnFrame+90000),authoritative);
 // A late receipt queued before the pause cannot move the same citizen again.
 assert.equal(oldTab.observe(signed(1.5,start+12000,108000,20),null,returnFrame+100000),false);
 assert.deepEqual(pose(oldTab,returnFrame+100000),authoritative);
});

test('a tab that missed the complete pause and restart resumes at 1.5× from the same official scene as a fresh tab',()=>{
 const hidden=firstSample(),fresh=createWorldSceneClock();
 const resumed=signed(1.5,start+40000,126667,22);
 assert.ok(hidden.observe(resumed,calendar(resumed.worldMs),returnFrame));
 assert.ok(fresh.observe(resumed,calendar(resumed.worldMs),33));
 assert.deepEqual(pose(hidden,returnFrame),pose(fresh,33));
 for(const elapsed of [1000,20000,179999,180000,600000])
  assert.deepEqual(pose(hidden,returnFrame+elapsed),pose(fresh,33+elapsed));
 assert.equal(hidden.worldMs(returnFrame+600000),resumed.worldMs+900000);
 assert.equal(hidden.hour(returnFrame+179999),5);
 assert.equal(hidden.hour(returnFrame+180000),6);
});

test('ordinary same-revision response latency still cannot jerk a running scene backward',()=>{
 const clock=firstSample(),at=firstFrame+1000;
 const displayed=clock.worldMs(at);
 assert.ok(clock.observe(signed(1.5,start+1350,100900,20),null,at));
 assert.equal(clock.worldMs(at),displayed);
 assert.equal(clock.worldMs(at+150),start+1575);
});
