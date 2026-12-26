import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {address,towns,industries,jobAt} from '../../site/city2d-jobs.js';
import {overlayDutyScene,readDutySceneMemberAsync,scheduleIntent,civicWorksite,readDutySceneMember,projectDutyViewport,summarizeShiftGroups} from './world63-occupation-duty-scene.mjs';
assert.equal(process.env.CITY_NATIONAL,'1');
const map=expand(region(simulate(0)),0,()=>{}),day=864e5,min=6e4,at=(date,minute)=>Date.UTC(2026,11,date,0,minute)-8*3600000;
const three=[{startMinute:0,durationMinutes:480},{startMinute:480,durationMinutes:480},{startMinute:960,durationMinutes:480}];
test('overnight shift belongs to starting weekday; day-only teacher calendar, leave, three shifts, and part-time',()=>{
 const s=[{startMinute:1320,durationMinutes:480}];
 assert.equal(scheduleIntent(s,0,at(26,5*60),{days:[5]}).scheduled,true);
 assert.equal(scheduleIntent(s,0,at(26,6*60),{days:[5]}).scheduled,false);
 assert.equal(scheduleIntent(s,0,at(25,21*60+50),{days:[5],commuteMinutes:30}).intent,'go-to-work');
 for(let m=0;m<1440;m+=5)assert.equal(three.filter((_,i)=>scheduleIntent(three,i,at(25,m)).scheduled).length,1);
 const pt=[{startMinute:9*60,durationMinutes:180}];
 assert.equal(scheduleIntent(pt,0,at(25,11*60),{days:[1,3,5]}).scheduled,true);
 assert.equal(scheduleIntent(pt,0,at(25,12*60),{days:[1,3,5]}).scheduled,false);
 assert.equal(scheduleIntent(pt,0,at(25,11*60),{days:[1,3,5],onLeave:true}).intent,'leave');
 assert.equal(scheduleIntent(pt,0,at(25,11*60),{days:[7]}),null);
});
test('63-city geography: physically constructed work lots, real floor and precise sector; no synthetic bus or alternate map',()=>{
 let found=0,missing=0;const flagged=[];
 for(let city=0;city<towns.length;city++)for(let sector=0;sector<industries.length;sector++){
  const a=address(city,sector),s=civicWorksite(map,{city,sector,plotId:a.id,floor:1});
  if(s){assert.equal(s.city,city);assert.equal(s.room,a.id+':1');found++}else{missing++;flagged.push([city,sector])}
  assert.equal(civicWorksite(map,{city,sector,plotId:a.id,floor:100}),null);
 }
 for(const sector of [1,4,5,8])assert.ok(civicWorksite(map,{city:0,sector,plotId:address(0,sector).id,floor:1}));
 assert.equal(found+missing,756);assert.ok(found>=740);console.log('national-map built worksites='+found+' blocked='+JSON.stringify(flagged));
});
function fixture(sector,index=sector*5,city=0) {
 const worldMs=at(25,9*60),q={index,epochId:'test-world',expectedVersion:12,worldMs};
 const base={epochId:q.epochId,worldVersion:q.expectedVersion},p={id:'civic-'+index,cid:'isolated:person:'+index,generation:2};
 const a={...base,...p,confirmed:true,identityRevision:3,active:true,employerId:'office:'+city+':'+sector,revision:8,employerRevision:11,roleKey:'base:0',city,sector,shiftGroup:1,verifiedHomeRoom:'home:'+index,homeCity:city};
 const loc={city,sector,plotId:address(city,sector).id,floor:1},room=loc.plotId+':1';
 const e={...base,id:a.employerId,revision:11,open:true,roles:['base:0'],city,sector,shifts:three,site:loc};
 const id={...base,...p,ok:true,index,revision:3,blocked:false};
 const atWork={...base,...p,source:'authoritative-scene',sampleWorldMs:worldMs,sceneRevision:4,city,room,position:[350,270]};
 const att={...base,...p,source:'employer-attendance',active:true,employerId:e.id,assignmentRevision:a.revision,employerRevision:e.revision,shiftStart:at(25,8*60),checkedInAt:at(25,8*60+1)};
 const j={...base,...p,source:'active-world-journey',active:true,sceneRevision:4,city,room:'street',at:[350,270],employerId:e.id,assignmentRevision:a.revision,journeyId:'j:01',mode:'walk',destinationCity:city,destinationRoom:room};
 const r={readIdentity:()=>id,readAssignment:()=>a,readEmployer:()=>e,readPresence:()=>atWork,readAttendance:()=>att,readJourney:()=>null};
 return {q,p,a,e,id,atWork,att,j,r,read:(updates={})=>readDutySceneMember(map,q,{...r,...updates})};
}
test('police, medicine, teaching, transport: at-home → verified commuting → arrived → actual check-in → leaving → commute home, no teleport or pay',()=>{
 for(const sector of [1,4,5,8]){
  const f=fixture(sector),{atWork,att,a,j}=f,street={...atWork,room:'street'};
  assert.ok(jobAt({sector},0).title);
  assert.equal(f.read({readPresence:()=>({...atWork,room:a.verifiedHomeRoom})}).state,'at-home');
  assert.equal(f.read({readPresence:()=>street}).state,'away','no route or real movement evidence: not automatically arrived');
  assert.equal(f.read({readPresence:()=>street,readJourney:()=>j}).state,'commuting-to-work');
  assert.equal(f.read({readPresence:()=>street,readJourney:()=>({...j,mode:'public-transport'})}).state,'transport-unverified');
  assert.equal(f.read({readPresence:()=>street,readJourney:()=>({...j,mode:'public-transport',vehicleId:'isolated-real-roster-vehicle',occupationReceipt:'seat:7'})}).state,'commuting-to-work');
  assert.equal(f.read({readAttendance:()=>null}).state,'arrived-not-checked-in');
  assert.equal(f.read().state,'working');assert.equal(f.read().confirmedOnDuty,true);assert.equal(f.read().dispatchEligible,false);
  for(const patch of [{active:false},{assignmentRevision:1},{employerRevision:1},{shiftStart:att.shiftStart-day},{checkedInAt:att.shiftStart-1},{worldVersion:11}]){
   assert.equal(f.read({readAttendance:()=>({...att,...patch})}).confirmedOnDuty,false);
  }
  f.q.worldMs+=8*3600000;atWork.sampleWorldMs=f.q.worldMs;
  assert.equal(f.read().state,'leaving-work');
  assert.equal(f.read({readPresence:()=>({...atWork,room:'street'}),readJourney:()=>({...j,destinationRoom:a.verifiedHomeRoom})}).state,'commuting-home');
  a.calendar={onLeave:true};assert.equal(f.read().state,'leave');
 }
});
test('blocked identity, wrong generation, state versions or position, closed employer and missing map never project scheduled attendance',()=>{
 const f=fixture(4),{id,atWork,a,e,j}=f;
 for(const patch of [{ok:false},{blocked:true},{cid:null},{generation:0},{worldVersion:11}])assert.equal(f.read({readIdentity:()=>({...id,...patch})}).ok,false);
 for(const patch of [{confirmed:false},{generation:1},{cid:'wrong'},{identityRevision:4}])assert.equal(f.read({readAssignment:()=>({...a,...patch})}).ok,false);
 assert.equal(f.read({readEmployer:()=>({...e,open:false})}).ok,false);
 assert.equal(f.read({readEmployer:()=>({...e,site:{...e.site,plotId:'no-building'}})}).code,'no-mapped-worksite');
 for(const patch of [{source:'predicted-routine'},{sampleWorldMs:1},{epochId:'previous'},{generation:1},{sceneRevision:0},{position:[Infinity,10]}])assert.equal(f.read({readPresence:()=>({...atWork,...patch})}).ok,false);
 assert.equal(f.read({readPresence:()=>({...atWork,room:'street'}),readJourney:()=>({...j,at:[10,20]})}).state,'travel-unverified');
});
test('neighborhood spatial filter, duplicate claimant fail closed; far population summaries never instantiate scene actors',()=>{
 const f=fixture(4),v={...f.q,city:0,room:f.atWork.room,bounds:[0,0,500,500]};
 assert.equal(projectDutyViewport(map,v,[f.q.index,f.q.index],f.r).length,1);
 assert.equal(projectDutyViewport(map,{...v,room:'street'},[f.q.index],f.r).length,0);
 assert.equal(projectDutyViewport(map,{...v,bounds:[350.1,270,360,280]},[f.q.index],f.r).length,0);
 assert.deepEqual(projectDutyViewport(map,v,Array(49).fill(f.q.index),f.r),[]);
 const other=f.q.index+1;
 const r={...f.r,readIdentity:(i)=>({...f.id,index:i})};
 assert.equal(projectDutyViewport(map,v,[f.q.index,other],r).length,0);
 const groups=[{key:'hospital/shift0',count:8000000,shifts:three,group:0},{key:'hospital/shift1',count:9000000,shifts:three,group:1},{key:'hospital/shift2',count:7999800,shifts:three,group:2},{key:'no-schedule',count:200}];
 const res=summarizeShiftGroups(groups,f.q.worldMs);
 assert.deepEqual(res,{total:25000000,scheduled:9000000,leave:0,unclassified:200,offShift:15999800,actualAttendance:null,sceneEntities:0});
 assert.equal(summarizeShiftGroups([...groups,groups[0]],f.q.worldMs),null);
});

test('asynchronous persisted identity/assignment/position snapshots: scoped reads, stable head, no output on version or scene races',async()=>{
 const f=fixture(4),head={epochId:f.q.epochId,worldVersion:f.q.expectedVersion,sceneRevision:4,worldMs:f.q.worldMs};
 const readers={...f.r,readHead:async()=>head,readIdentity:async()=>({...f.id,blocked:[]}),readAssignment:async()=>f.a,readPresence:async()=>f.atWork};
 assert.equal((await readDutySceneMemberAsync(map,f.q,readers)).state,'working');
 let lookups=0;
 assert.equal((await readDutySceneMemberAsync(map,f.q,{...readers,readIdentity:async()=>({...f.id,blocked:['residence-unverified']}),readAssignment:async()=>{lookups++;return f.a}})).code,'identity-unverified');assert.equal(lookups,0);
 let n=0;
 assert.equal((await readDutySceneMemberAsync(map,f.q,{...readers,readHead:async()=>n++?{...head,worldVersion:13}:head})).code,'snapshot-changed');
 n=0;assert.equal((await readDutySceneMemberAsync(map,f.q,{...readers,readHead:async()=>n++?{...head,sceneRevision:5}:head})).code,'snapshot-changed');
 assert.equal((await readDutySceneMemberAsync(map,f.q,{...readers,readPresence:()=>{throw Error('offline')}})).code,'read-unavailable');
});

test('existing routines merge once and remove stale street/other-room twins; unverifiable baseline visuals are preserved without changing saves',()=>{
 const f=fixture(4),q={...f.q,city:0,room:f.atWork.room,bounds:[0,0,500,500]},old={id:f.id.id,room:'street',name:'演示医生',action:'obsolete'},stranger={id:'other',name:'原有行人'},base=[old,old,stranger];
 const merged=overlayDutyScene(map,q,[f.q.index],f.r,base),doctor=merged.find(v=>v.id===f.id.id);
 assert.equal(merged.length,2);assert.equal(doctor.name,'演示医生');assert.equal(doctor.action,undefined);assert.equal(doctor.state,'working');
 assert.deepEqual(overlayDutyScene(map,{...q,room:'street'},[f.q.index],f.r,base),[stranger]);
 assert.deepEqual(overlayDutyScene(map,q,[f.q.index],{...f.r,readPresence:()=>null},base),[old,stranger]);
 assert.equal(old.room,'street');assert.equal(base.length,3);
});
