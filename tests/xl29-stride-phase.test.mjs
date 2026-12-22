import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {create,act} from '../development/society/model.mjs';
import {endurance,resolveEffort,createEffortDisplay} from '../site/city2d-body.js';
import {readPublicClock} from '../site/city2d-world-calendar.js';
const src=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
const [anchor,project]=Function('readPublicClock',src.slice(src.indexOf('function strideClockAnchor'),src.indexOf('export function connect'))+';return [strideClockAnchor,strideMotionClock]')(readPublicClock);
const t0=1800000000000;
const clock=(motionMs,rate=1.5,revision=1)=>({motionMs,rate,revision,worldMs:t0+motionMs*rate,paused:rate===0,protocol:'world63-dual-phase-v1'});
function setup(rate=1.5){
 const s=create(t0);
 function stride(c,run=true){
  if(c)s.now=c.worldMs;
  act(s,'a',{type:'stride',run,motionMs:999999999,energy:999},null,null,[],null,c,null,true);
  return s.people.a
 }
 const p=stride(clock(0,rate));
 return {p,s,stride}
}
for(const rate of [1.5,50])test('actual 120 s across heartbeat and reload, rate '+rate,()=>{
 const {p,stride,s}=setup(rate);
 const renderer=createEffortDisplay();
 for(let i=1;i<=50;i++){
  const c=clock(i*2400,rate),last=clock((i-1)*2400,rate);
  const a=anchor({trafficClock:last,now:s.now,paused:false},true);
  const local=renderer.sample(p,c.worldMs,i*2400,true,{clock:project(a,0,2400)});
  stride(c);const fresh=JSON.parse(JSON.stringify(p));
  const reload=createEffortDisplay().sample(fresh,s.now,0,true,{clock:c});
  assert.ok(Math.abs(local.reserve-reload.reserve)<1e-6)
 }
 assert.ok(Math.abs(p.runSeconds-120)<1e-6);
 assert.ok(endurance(p,s.now,clock(120000,rate)).ratio<.9)
});
test('long missed heartbeat bounded to six motion seconds with no recovery',()=>{
 const {p,stride}=setup();stride(clock(3600000),false);assert.equal(p.runSeconds,6);
 const rest=endurance(p,t0+5400000,clock(3600000));
 assert.ok(rest.ratio<1);assert.ok(endurance(p,t0+5500000,clock(3660000)).ratio>rest.ratio)
});
test('restored legacy reserve settles once at old scale',()=>{
 const p={};resolveEffort(p,t0,true);
 resolveEffort(p,t0+50000,true,clock(1000));assert.equal(p.runSeconds,1);
 resolveEffort(p,t0+51500,false,clock(2000));assert.equal(p.runSeconds,2)
});
test('calendar jumps cannot debit or grant recovery',()=>{
 const {stride,p}=setup();stride(clock(2400));
 const r=p.effort.reserve;stride({...clock(2400),worldMs:t0+1e10},false);assert.equal(p.effort.reserve,r);
 assert.equal(endurance(p,t0+2e10,clock(2400)).reserve,r)
});
for(const [name,c] of Object.entries({missing:null,back:clock(200),paused:clock(1000,0),revision:clock(2000,1.5,0),legacy:{worldMs:t0+5000}}))
 test('reject '+name+' without changing effort',()=>{
  const {p,stride}=setup();stride(clock(1000));const before=structuredClone(p.effort);
  assert.throws(()=>stride(c));assert.deepEqual(p.effort,before)
 });
test('client projects no more than 30 s, freezes missing and paused samples',()=>{
 const a=anchor({trafficClock:clock(40),now:t0,paused:false},true);
 assert.equal(project(a,0,60000).motionMs,30040);
 assert.equal(project(anchor({trafficClock:clock(40,0),now:t0,paused:true},true),0,1000).motionMs,40);
 assert.equal(project(anchor({trafficClock:clock(40),now:t0,paused:false},false),0,1000),null)
});
test('official session-shaped SQLite service persists phase through stop, replay and reload',async t=>{
 const {sandbox,guest}=await import('../development/society/preview.mjs');
 const {initializePausedNationalWorld}=await import('../development/society/fresh-national-world.mjs');
 const {newBlankPlayer}=await import('../development/society/player-shape.mjs');
 const {existingWorld63}=await import('../development/society/world63-boundary.mjs');
 const {processWorld}=await import('../development/society/worker.mjs');
 const env=sandbox();t.after(()=>env.db.close());
 const c=clock(0,0);
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(c)}});
 const player=await guest(env.db);
 env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(player.id,JSON.stringify(newBlankPlayer()));
 assert.ok((await initializePausedNationalWorld(env,{worldMs:t0,revision:1})).ok);
 env[existingWorld63]=true;
 const issue=async(command=null)=>processWorld(env,player.id,command);
 Object.assign(c,clock(0,1.5,2));
 await issue({type:'stride',run:true,request:crypto.randomUUID()});
 Object.assign(c,clock(2400,1.5,2));
 const stop={type:'stride',run:false,request:crypto.randomUUID()};
 const fresh=await issue(stop);
 assert.equal(fresh.me.effort.motionAt,2400);
 assert.equal(fresh.me.effort.strain,2.4);
 await issue(stop);
 assert.deepEqual((await issue()).me.effort,fresh.me.effort)
});
test('rollback to authenticated legacy rate allows stop then resume without a phantom debit',()=>{
 const {stride,p}=setup();stride(clock(1000));const before=p.effort.reserve;
 const legacy={worldMs:t0+2e6,paused:false,rate:50};
 stride(legacy,false);assert.equal(p.effort.running,false);assert.equal(p.effort.reserve,before);
 stride(legacy,true);assert.ok(p.effort.running);assert.equal(p.effort.reserve,before)
});
test('rest applies to both duelists, and a contest saves the new physical phase',async()=>{
 const {p,s}=setup();
 const {duel,spendEffort}=await import('../site/city2d-body.js');
 const rest={running:false,motionAt:0,motionRevision:1,at:t0,reserve:10,strain:0};
 p.effort={...rest};const other={...p,effort:{...rest}};
 const c=clock(180000);s.now=c.worldMs;
 const q=duel(p,other,'race',s.now,()=>.5,c);
 assert.equal(q.left.stamina,100);assert.equal(q.right.stamina,100);
 spendEffort(other,'steering',s.now,c);
 assert.equal(other.effort.motionAt,c.motionMs);assert.ok(other.effort.reserve>0);
 act(s,'a',{type:'compete',kind:'race',npc:1},null,null,[],null,c,null,true);
 assert.ok(p.effort.reserve>0);assert.equal(p.effort.motionAt,c.motionMs);
 assert.equal(s.npcs[1].effort.motionAt,c.motionMs)
});
