import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {connections} from '../site/city2d-hubs.js';
import {railwayPassengerBinding,railwayElapsed,railMotionProtocol} from '../site/city2d-rail-resume.js';

const scope='a'.repeat(64),other='b'.repeat(64);
const lines=connections.filter(r=>['G102','K102'].includes(r.name));
assert.deepEqual(lines.map(l=>l.name),['G102','K102']);
const make=(line,reverse=false)=>{
 const [a,b]=line.path;
 return {line:line.name,id:'official:'+line.name,from:reverse?b:a,to:reverse?a:b,generation:11,
  departMotion:17000,arriveMotion:17000+line.seconds*1000,departedAt:1890000000,motionProtocol:railMotionProtocol}
};

test('both actual services and directions restore only the current role/world and exact motion receipt',()=>{
 for(const line of lines)for(const reverse of [false,true]){
  const journey=make(line,reverse),me={generation:11,railJourney:journey};
  const read=(newScope=scope,newMe=me)=>railwayPassengerBinding(journey,line,scope,newScope,newMe);
  assert.equal(read().kind,'aboard');
  assert.equal(railwayElapsed(read().current,journey.departMotion+1000),1000);
  assert.equal(read(other),null,'same generation across two accounts never proves scope');
  assert.equal(read(''),null);
  assert.equal(read(scope,{...me,generation:12}),null);
  for(const changed of [{id:'other'},{from:journey.to,to:journey.from},{departMotion:17001,arriveMotion:journey.arriveMotion+1},{departedAt:0}]){
   assert.equal(read(scope,{...me,railJourney:{...journey,...changed}}),null)
  }
  const row={id:journey.id,generation:11,line:line.name,from:journey.from,to:journey.to,departedAt:journey.departedAt};
  assert.equal(read(scope,{generation:11,railHistory:[row]}).kind,'arrived');
  assert.equal(read(scope,{generation:11,railHistory:[{...row,from:journey.to}]}),null);
  assert.equal(read(scope,{...me,railJourney:{...journey,id:'later'},railHistory:[row]}),null,'old arrival does not override an active different run');
 }
});
test('actual refresh entry refuses stale snapshots and leaves follow/position untouched',async()=>{
 const transit=await readFile(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
 const start=transit.indexOf(' open.resumeRail=me=>{'),end=transit.indexOf(' open.legacyRailChoice=',start);
 assert.ok(start>=0&&end>start);
 for(const line of lines){
  const auth=make(line),me={generation:11,railJourney:auth};
  let active=null,received=null,painting=0;
  const c=vm.createContext({open:{},trip:null,ordinaryPending:false,pendingFlight:false,enforcePlatforms:true,
   clockReady:()=>true,clock:()=>auth.departMotion+3200,railScope:()=>active,railRecord:()=>received,
   connections,railwayPassengerBinding,railwayElapsed,verifiedRail:new WeakMap(),
   ride({resumed}){assert.equal(resumed,true);painting++}
  });
  vm.runInContext(transit.slice(start,end),c);
  assert.equal(c.open.resumeRail(me),false);
  active=scope;received={...me,railJourney:{...auth,id:'new-current-trip'}};
  assert.equal(c.open.resumeRail(me),false);assert.equal(painting,0);assert.equal(c.trip,null);
  received=me;assert.equal(c.open.resumeRail(me),true);assert.equal(painting,1);
  assert.deepEqual([c.trip[0].from,c.trip[0].to],[auth.from,auth.to]);
 }
});
