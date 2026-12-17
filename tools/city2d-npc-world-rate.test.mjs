import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const {createWorldSceneClock}=await import('../site/city2d-world-calendar.js');
const {createTrafficClock}=await import('../site/city2d-traffic-clock.js');
const {npcAgeElapsed,residentProfile}=await import('../site/city2d-avatar.js');
const {identity,locate,npcSceneSample,householdNote}=await import('../site/city2d-routine.js');
const {outsideCrowd,indoorCrowd}=await import('../site/city2d-crowd.js');
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {address}=await import('../site/city2d-jobs.js');
const {stations}=await import('../site/city2d-corridors.js');

const world=()=>expand(region(simulate(0)),0,()=>{});
const hour=3600000,day=24*hour,origin=1802479753842,motion=250000;
const signed=(rate,worldMs,motionMs=motion,revision=8)=>({protocol:'world63-dual-phase-v1',
 rate,worldMs,motionMs,revision,paused:rate===0});
const at=(map,i,j)=>map.at(i*width,originY(j));
function clock(rate,worldMs,calendar=null){
 const c=createWorldSceneClock();assert.ok(c.observe(signed(rate,worldMs),calendar,1000));return c;
}

test('50× and 1.5× give the same shift, home, age and private errand at the same worldwide instant',()=>{
 const map=world(),person=identity('civic-61'),reported='local-9334-11594-11';
 const midnight=Math.floor(origin/day)*day-8*hour+day;
 const old=clock(50,midnight),slow=clock(1.5,midnight);
 const locations=new Map();
 for(let h=0;h<24;h++){
  const elapsed=hour*h,a=old.worldMs(1000+elapsed/50),b=slow.worldMs(1000+elapsed/1.5);
  assert.equal(a,b);
  assert.deepEqual(npcSceneSample(a),npcSceneSample(b));
  const ra=locate(map,person,a,[]),rb=locate(map,person,b,[]);assert.deepEqual(ra,rb);
  locations.set(ra.activity,ra.room);
  assert.deepEqual(householdNote(person,a),householdNote(person,b));
  assert.equal(residentProfile(reported,npcAgeElapsed(a,origin)).age,residentProfile(reported,npcAgeElapsed(b,origin)).age);
 }
 assert.equal(locations.get('在岗'),'district-1-0:1');
 assert.ok(locations.get('在家休息')&&locations.get('在家休息')!=='street');
 assert.notEqual(locations.get('在家休息'),locations.get('在岗'));
 assert.equal(residentProfile(reported,npcAgeElapsed(origin,origin)).age,66);
 console.log(JSON.stringify({actor:person.id,work:locations.get('在岗'),home:locations.get('在家休息'),equivalentHourlySamples:24}));
});

test('In-place switch and display date reset do not replay a Cloud Port guest visit or reset the age origin',()=>{
 const oldRate=50,newRate=1.5,map=world(),{i,j,id}=address(1,8);
 const lot=at(map,i,j).lots.find(p=>p.plotId===id);
 const midnight=(Math.floor(origin/day)+1)*day-8*hour;
 const events=(c,when)=>{const t=npcSceneSample(c.worldMs(when));return indoorCrowd(lot,t.artMs,t.hour,1).find(p=>p.activity)??null};
 const standard=clock(oldRate,midnight);
 // One real local day at 1.5× is 16 wall-clock hours, not 28m48s.
 const rateChange=5*hour,point=1000+rateChange/oldRate,switched=clock(oldRate,midnight);
 const localIso='1995-01-01T21:00:00.000+08:00';
 assert.ok(switched.observe(signed(newRate,midnight+rateChange,motion+Math.round(point-1000),9),
  {revision:'calendar-reference-only',localIso,displayInstantMs:Date.parse(localIso)},point));
 assert.notEqual(switched.hour(point),npcSceneSample(switched.worldMs(point)).hour);
 assert.equal(switched.worldMs(point),midnight+rateChange);
 assert.equal(npcAgeElapsed(switched.worldMs(point),origin),midnight+rateChange-origin);
 let last=null,starts=0,ids=new Set();const phases=[];
 for(let elapsed=0;elapsed<day;elapsed+=15000){
  const wall1=1000+elapsed/oldRate,wall2=elapsed>=rateChange?point+(elapsed-rateChange)/newRate:wall1;
  const original=events(standard,wall1);
  // Before the switch use a pre-change read projection, never project
  // backwards from the newly sampled anchor.
  const replay=events(elapsed>=rateChange?switched:standard,wall2);
  assert.deepEqual(original,replay);
  if(replay&&!last)starts++;
  if(replay){ids.add(replay.id);if(phases.at(-1)!==replay.activity)phases.push(replay.activity);}
  last=replay;
 }
 assert.equal(starts,1);assert.equal(ids.size,1);
 assert.deepEqual(phases,['前往问询处','询问货运流程','走向大厅出口']);
 console.log(JSON.stringify({venue:lot.name,dayAt15WallHours:day/newRate/hour,visits:starts,phases}));
});

test('Platform boarding consumes actual physical phase, not the slowed civilian day',()=>{
 const map=world(),station=stations[0],tile=at(map,station.i,station.j);
 const city=clock(1.5,origin),road=createTrafficClock();
 assert.ok(road.observe(signed(1.5,origin,motion),1000));
 for(let elapsed=0;elapsed<16000;elapsed+=250){
  const f=npcSceneSample(city.worldMs(1000+elapsed)),physical=road.phase(1000+elapsed);
  const railGuests=outsideCrowd(tile,f.artMs,f.hour,false,true,physical).filter(p=>p.travel);
  const normal=outsideCrowd(tile,physical,f.hour,false,true,physical).filter(p=>p.travel);
  assert.deepEqual(railGuests,normal);
  assert.equal(physical,motion+elapsed);
 }
});
