import test from 'node:test';
import assert from 'node:assert/strict';
import {handleIncident} from './incidents.mjs';
import {create,act,advance,view} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {processWorld} from './worker.mjs';
const warning={type:'challengeRide',city:0,station:0,dir:1};
function story(){
 const s=create(0);
 act(s,'guest',warning);
 const p=s.people.guest;
 const choice=(choice,roll=0,more={})=>handleIncident(s,'guest',p,{
  type:choice==='inherit'?'continueLife':'rideDecision',choice,number:p.incident?.number,
  stage:p.incident?.stage,...more},(ok,reason)=>assert.ok(ok,reason),()=>{},()=>roll);
 return {s,p,choice}
}
test('Player choices survive clock catch-up and custody blocks other activity',()=>{
 const {s,p,choice}=story();
 advance(s,10*14400000);
 assert.equal(p.incident.stage,'warning');
 choice('continue',.999);
 assert.equal(p.incident.stage,'custody');
 assert.throws(()=>act(s,'guest',{type:'keepFit'}));
 assert.throws(()=>choice('finish'));
 advance(s,p.incident.due);
 choice('finish');
 assert.ok(!p.incident);
 act(s,'guest',{type:'keepFit'});
 assert.equal(p.fitness,54);
 assert.throws(()=>act(s,'guest',{type:'keepFit'}))
});
test('The warning, arrival, final order, hospital and release are separate decisions',()=>{
 const {s,p,choice}=story();
 choice('continue');
 assert.throws(()=>choice('refuse'));
 advance(s,p.incident.arrival);
 choice('refuse');
 assert.throws(()=>choice('refuse'));
 advance(s,p.incident.arrival);
 choice('refuse',.4);
 assert.equal(p.incident.stage,'hospital');assert.equal(p.health,35);
 advance(s,p.incident.due);choice('finish');
 assert.equal(p.incident.stage,'custody');assert.equal(p.health,80);
 advance(s,p.incident.due);choice('finish');
 assert.equal(p.incident,undefined)
});
test('Nearby helpers can affect a shared incident without seeing actor IDs',()=>{
 const {s,p,choice}=story();choice('continue');
 const v=view(s,'other');
 assert.equal(v.streetAlerts.length,1);
 assert.ok(!JSON.stringify(v.streetAlerts).includes('guest'));
 const help={type:'interveneRide',number:p.incident.number,help:'aid'};
 act(s,'other',help);assert.throws(()=>act(s,'other',help));
 assert.throws(()=>act(s,'guest',help));
 advance(s,p.incident.arrival);choice('refuse');advance(s,p.incident.arrival);
 choice('refuse',.12);
 assert.equal(p.incident.stage,'hospital')
});
test('A lost life preserves title and liabilities once without passing on a government position',()=>{
 for(const heir of [0,'new']){
  const {s,p,choice}=story();
  p.firm=0;p.role=1;s.firms[0].staff.push('guest');
  s.firms[6].owner='guest';s.firms[6].debt=550;
  p.caravan={plate:'杏·00028'};p.lease={unit:12,until:42};p.bag[6]=3;
  choice('continue');advance(s,p.incident.arrival);choice('refuse');
  advance(s,p.incident.arrival);choice('refuse',.01);
  assert.equal(p.incident.stage,'dead');
  const before=s.treasury;
  assert.throws(()=>choice('inherit',0,{heir:'new',name:' '}));
  choice('inherit',0,{heir,name:'岑溪'});
  assert.equal(p.generation,2);
  assert.equal(view(s,'guest').life.name,heir==='new'?'岑溪':'林夏生');
  assert.equal(s.treasury,before);assert.equal(p.bag[6],3);
  assert.equal(s.firms[6].owner,'guest');assert.equal(s.firms[6].debt,550);
  assert.equal(p.lease.unit,12);assert.equal(p.caravan.plate,'杏·00028');
  assert.equal(p.firm,null);assert.equal(s.firms[0].staff.length,0);
  assert.throws(()=>act(s,'guest',{type:'continueLife',number:1,stage:'dead',heir}))
 }
});
test('Two tabs issue competing decisions against one saved event',async()=>{
 const e=sandbox(),{id}=await guest(e.db);
 const fire=cmd=>processWorld(e,id,{...cmd,request:crypto.randomUUID()});
 const v=await fire(warning);
 const {number,stage}=v.life.report;
 const choices=await Promise.allSettled(['withdraw','continue'].map(choice=>fire({type:'rideDecision',number,stage,choice})));
 assert.equal(choices.filter(r=>r.status==='fulfilled').length,1);
 assert.equal((await processWorld(e,id)).account.deposit,2000)
});
test('Unauthorized special vehicle use can end with a warning or station custody',()=>{
 for(const roll of [.1,.9]){
  const s=create(0);
  act(s,'g',{type:'keepFit'});
  const p=s.people.g;
  handleIncident(s,'g',p,{type:'attemptSpecial',city:0,model:96,roadX:160,roadY:300,row:0},assert.ok,()=>{},()=>roll);
  assert.equal(p.incident.stage,'intercept');
  const finish={type:'rideDecision',stage:'intercept',choice:'finish',number:p.incident.number};
  assert.throws(()=>act(s,'g',finish));
  advance(s,p.incident.due);act(s,'g',finish);
  if(roll===.1)assert.equal(p.incident.stage,'custody');
  else assert.equal(p.incident,undefined)
 }
});
test('Traction is continuous, optional, bounded by the original deadline and visible to peers',async()=>{
 const {encounterPoint}=await import('../../site/city2d-escort.js');
 const {s,p,choice}=story();
 assert.throws(()=>choice('power'));
 choice('continue');
 const e=p.incident,start=structuredClone(e);
 advance(s,e.start+50000);
 choice('power',0,{powerAt:-999999,speed:25000});
 assert.equal(e.powerAt,s.now);
 assert.deepEqual(encounterPoint(e,s.now),encounterPoint(start,s.now));
 assert.throws(()=>choice('power'));
 assert.equal(view(s,'guest').streetAlerts[0].powerAt,s.now);
 advance(s,e.arrival);
 const extra=encounterPoint(e,s.now).x-encounterPoint(start,s.now).x;
 assert.ok(extra>0&&extra<=140);
 assert.equal(e.arrival,start.arrival);
 choice('refuse');assert.throws(()=>choice('power'));
 choice('stop');assert.equal(e.stage,'custody')
});
test('Officers and passengers walk to the same-side car in all three cities and both directions',async()=>{
 const {encounterPoint,escortPair,pickup,transferRoute}=await import('../../site/city2d-escort.js');
 for(const city of [0,1,2])for(const dir of [-1,1])for(const station of [1,4,6]){
  const e={city,dir,station,start:0,stage:'custody',escortAt:250000};
  const q=encounterPoint(e,e.escortAt),unit=pickup(q),leg=transferRoute(e).legs[0];
  assert.equal(leg.x,unit.x);assert.equal(leg.y,unit.y);
  for(let f=0;f<=350;f++){
   const [a,b]=escortPair(q,f/100);
   assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>16);
   for(const p of [a,b]){
    assert.ok((p.y-q.y)*dir>=36);
    assert.ok((unit.y-p.y)*dir>=28);
    if(f===350)assert.ok(Math.hypot(p.x-unit.x,p.y-unit.y)<40)
   }
  }
 }
});
