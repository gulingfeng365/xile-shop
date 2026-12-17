import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {physique,endurance} from '../../../site/city2d-body.js';

const fitness=p=>p.fitness??50;
test('only consensual completed friendly contests train both people up to the existing per-shift rule',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'xile-sports-')), opened=[];
 let now=3600000;
 const open=()=>{
  const env=sandbox(join(dir,'sports.sqlite'));opened.push(env);
  env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,revision:1});
  return env;
 };
 let env=open();
 t.after(()=>{for(const e of opened)if(e.db.isOpen)e.db.close();rmSync(dir,{recursive:true,force:true})});
 const host=await guest(env.db),guestPlayer=await guest(env.db),outsider=await guest(env.db);
 const send=(who,body)=>worker.fetch(new Request('http://127.0.0.1/api/world/society',{
  ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
  headers:{origin:'http://127.0.0.1','content-type':'application/json',cookie:'trial_id='+who.token}
 }),env);
 const ok=async(...args)=>{const res=await send(...args);assert.equal(res.status,200,await res.clone().text());return res.json()};
 const actor=x=>ok(x).then(r=>r.me);
 const before=await Promise.all([actor(host),actor(guestPlayer)]);
 const initial=before.map(fitness);
 async function offer(kind,label){
  const result=await ok(host,{type:'issueChallenge',kind,city:0,request:'friendly-issue-'+label});
  const q=result.challenges.find(e=>e.mine);
  return {proposal:{type:'joinChallenge',number:q.number,kind:q.kind,item:q.item,request:'friendly-join-'+label},
   accept:{type:'acceptChallenge',number:q.number,request:'friendly-done-'+label}};
 }
 const race=await offer('race','first');
 assert.equal((await send(host,race.accept)).status,409);
 assert.equal(fitness(await actor(host)),initial[0]);
 await ok(guestPlayer,race.proposal);
 assert.equal(fitness(await actor(guestPlayer)),initial[1]);
 assert.equal((await send(outsider,race.accept)).status,409);
 env.db.exec("CREATE TEMP TRIGGER fail_friendly BEFORE INSERT ON society_receipts WHEN NEW.request_id='friendly-done-first' BEGIN SELECT RAISE(ABORT,'friendly-fail'); END");
 assert.equal((await send(host,race.accept)).status,503);
 for(const [i,who] of [host,guestPlayer].entries()){
  const unchanged=await actor(who);
  assert.equal(fitness(unchanged),initial[i]);assert.equal(unchanged.energy,before[i].energy);
 }
 env.db.exec('DROP TRIGGER fail_friendly');
 await ok(host,race.accept);
 assert.equal((await ok(host,race.accept)).replay,true);
 for(const [i,who] of [host,guestPlayer].entries()){
  const trained=await actor(who),control={...trained,fitness:initial[i]};
  assert.equal(fitness(trained),initial[i]+1);
  assert(trained.energy<before[i].energy,'the actual contest consumes energy');
  // Same immediate condition, so a speed/recovery increase is caused by the
  // persisted fitness, not luck, a better starting body or a readout label.
  assert(physique(trained).run>physique(control).run);
  assert(endurance(trained,now).recovery>endurance(control,now).recovery);
  assert.match(trained.contests[0].summary,/体魄 \+1/);
 }
 now+=2500000;
 const tug=await offer('tug','same-shift');
 await ok(guestPlayer,tug.proposal);await ok(host,tug.accept);
 assert.equal(fitness(await actor(host)),initial[0]+1);
 assert.equal(fitness(await actor(guestPlayer)),initial[1]+1);
 assert.doesNotMatch((await actor(host)).contests[0].summary,/体魄/);
 now+=2400000; // Still in the same world shift.
 await ok(host,{type:'compete',kind:'race',npc:32,request:'friendly-npc-same-shift'});
 assert.equal(fitness(await actor(host)),initial[0]+1);
 env.db.close();env=open();
 assert.equal(fitness(await actor(host)),initial[0]+1);
 assert.equal(fitness(await actor(guestPlayer)),initial[1]+1);
});

test('friendly training respects the existing 90 training cap without lowering high fitness',async()=>{
 const {create,act,view}=await import('../../society/model.mjs');
 const s=create(0);
 for(const actor of ['near-cap','already-above'])act(s,actor,{type:'stride',run:false});
 s.people['near-cap'].fitness=89;
 s.people['already-above'].fitness=95;
 act(s,'near-cap',{type:'issueChallenge',city:0,kind:'tug'});
 const match=view(s,'already-above').challenges[0];
 act(s,'already-above',{type:'joinChallenge',number:match.number,kind:match.kind,item:match.item});
 act(s,'near-cap',{type:'acceptChallenge',number:match.number});
 assert.equal(s.people['near-cap'].fitness,90);
 assert.equal(s.people['already-above'].fitness,95);
 assert.doesNotMatch(s.people['already-above'].contests[0].summary,/体魄/);
});
