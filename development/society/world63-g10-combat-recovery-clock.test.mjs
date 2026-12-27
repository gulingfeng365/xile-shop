import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {combatRecoverWorldMs,world63NpcCombatPolicy,world63LifeSnapshot,world63LifeUnchanged} from './world63-life-policy.mjs';
import {readState,writeState} from './storage.mjs';
import {bindWorld63CombatRecoveryClock,readWorld63OwnRecovery,world63CombatRecoveryClockAuthority} from './world63-g10-combat-recovery-clock.mjs';
import {markWorld63CombatInjury,markWorld63NpcCombatInjury,progressWorld63CombatRescue,
 recoverWorld63Combatant} from './world63-combat.mjs';

const world=75_000_000,motion=1_200_000;
const pp=(ms,ph,rate=1.5,revision=4,paused=false)=>({
 protocol:dualPhaseV1,worldMs:ms,motionMs:ph,rate:paused?0:rate,revision,paused
});
const seal=p=>bindWorld63CombatRecoveryClock(p,world63CombatRecoveryClockAuthority);
const character=(id='synthetic-current')=>({cid:id,generation:2,
 health:1,vitals:{natural:0},combatKnockdown:{at:world,until:0,reason:'emergency-rescue'}});
const begin=(c,rate=1.5)=>markWorld63CombatInjury(c,world,world63NpcCombatPolicy,seal(pp(world,motion,rate)));
const recover=(actor,clock)=>recoverWorld63Combatant(actor,clock.worldMs,world63NpcCombatPolicy,seal(clock));
const clone=o=>JSON.parse(JSON.stringify(o));

test('1.5× and 50× world rates both use exactly ten unpaused motion seconds',()=>{
 for(const rate of [1.5,50]){
  const c=begin(character(),rate);
  // No legacy deadline rewriting. New admission uses the privately sealed
  // phase instead of interpreting this optional compatibility field.
  assert.equal(c.combatRecoverAt,world+combatRecoverWorldMs);
  assert.equal(c.vitals.combatRecoveryClock.dueMotionMs,motion+10_000);
  assert.equal(recover(c,pp(world+Math.floor(9_999*rate),motion+9_999,rate)).applied,false);
  const result=recover(c,pp(world+10_000*rate,motion+10_000,rate));
  assert.equal(result.applied,true);
  assert.equal(result.actor.health,100);
  assert.equal(result.actor.cid,c.cid);
  assert.equal(result.actor.generation,c.generation);
  assert.equal(result.actor.combatKnockdown,undefined);
  assert.equal(result.actor.vitals.combatRecoveryClock,undefined);
  assert.equal(c.health,1);
 }
});

test('pause, rate revision and reconnect do not convert calendar elapsed time to motion',()=>{
 let c=begin(character());
 const firstFour=pp(world+6_000,motion+4_000);
 assert.equal(recover(c,firstFour).applied,false);
 assert.equal(recover(c,pp(firstFour.worldMs,firstFour.motionMs,1.5,5,true)).applied,false);
 c=clone(c);
 // The provider preserved the phase while paused; resume switches the
 // world multiplier but the remaining unpaused elapsed interval stays 6s.
 assert.equal(recover(c,pp(firstFour.worldMs,firstFour.motionMs,50,6)).applied,false);
 const later=firstFour.worldMs+299_950;
 assert.equal(recover(c,pp(later,motion+9_999,50,6)).applied,false);
 assert.equal(recover(c,pp(later+50,motion+10_000,50,6)).applied,true);
});

test('missing, downgraded, wrong authority or regressed samples cannot release versioned injury',()=>{
 const c=begin(character()),pastDeadline=world+combatRecoverWorldMs+1;
 const raw=pp(pastDeadline,motion+10_001);
 assert.equal(bindWorld63CombatRecoveryClock(raw,Symbol()),null);
 assert.equal(bindWorld63CombatRecoveryClock({...raw,motionMs:-1},world63CombatRecoveryClockAuthority),null);
 assert.equal(bindWorld63CombatRecoveryClock({paused:false,worldMs:pastDeadline,rate:50},world63CombatRecoveryClockAuthority),null);
 assert.equal(recoverWorld63Combatant(c,pastDeadline).applied,false);
 assert.equal(recoverWorld63Combatant(c,pastDeadline,world63NpcCombatPolicy,raw).applied,false);
 assert.equal(recover(c,{...raw,revision:3}).applied,false);
 assert.equal(recover(c,{...raw,motionMs:motion-1}).applied,false);
 assert.equal(recover(c,{...raw,worldMs:world-1}).applied,false);
 assert.equal(recover(c,{...raw,paused:true,rate:0}).applied,false);
 assert.equal(recoverWorld63Combatant(c,pastDeadline+1,world63NpcCombatPolicy,seal(raw)).applied,false);
 const changed={...clone(c),generation:c.generation+1};
 assert.equal(recover(changed,raw).applied,false);
 const wrong={...clone(c),cid:'other-synthetic-fixture'};
 assert.equal(recover(wrong,raw).applied,false);
 assert.equal(c.health,1);
});

test('older saved world deadlines are not reinterpreted as ten accelerated seconds',()=>{
 const c=markWorld63CombatInjury(character(),world);
 assert.equal(c.vitals.combatRecoveryClock,undefined);
 assert.equal(c.combatRecoverAt,world+combatRecoverWorldMs);
 assert.equal(recover(c,pp(world+15_000,motion+10_000)).applied,false);
 assert.equal(recoverWorld63Combatant(c,c.combatRecoverAt-1).applied,false);
 assert.equal(recoverWorld63Combatant(c,c.combatRecoverAt).applied,true);
 const terminal={...c,health:0,lifeStatus:'deceased',incident:{stage:'dead',history:'retained'}};
 const previous=clone(terminal);
 assert.strictEqual(recover(terminal,pp(c.combatRecoverAt,motion+100_000)).actor,terminal);
 assert.deepEqual(terminal,previous);
});

test('latest confirmed injury restarts the motion window; unknown context cannot release it early',()=>{
 const c=begin(character()),lastWorld=world+12_000;
 markWorld63CombatInjury(c,lastWorld,world63NpcCombatPolicy,seal(pp(lastWorld,motion+8_000)));
 assert.equal(recover(c,pp(world+15_000,motion+10_000)).applied,false);
 assert.equal(recover(c,pp(world+27_000,motion+18_000)).applied,true);
 markWorld63CombatInjury(c,lastWorld+1);
 assert.equal(recover(c,pp(world+combatRecoverWorldMs+50_000,motion+510_000)).applied,false);
});

test('normal recovery persists through existing SQLite state I/O for player and NPC records',async t=>{
 const sqlite=new DatabaseSync(':memory:');
 t.after(()=>sqlite.close());
 sqlite.exec('CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id))');
 const db={prepare(sql){const s=sqlite.prepare(sql);
  return {first:async()=>s.get(),all:async()=>({results:s.all()}),bind:(...v)=>({run:()=>s.run(...v)})};
 }};
 const p=begin(character()), clock=seal(pp(world,motion)),
  npc=markWorld63NpcCombatInjury(character('city-npc'),world,world63NpcCombatPolicy,clock),
  unit=markWorld63NpcCombatInjury({...character('station-npc'),id:'station-npc'},world,world63NpcCombatPolicy,clock),
  street=markWorld63NpcCombatInjury(character('street-npc'),world,world63NpcCombatPolicy,clock);
 p.armory={case:{units:[unit]}};
 for(const q of writeState(db,{now:world,people:{fixture:p},npcs:[npc],streetCombat:{'street-fixture':street}},1))q.run();
 const {state}=await readState(db),before=world63LifeSnapshot(state);
 assert.equal(state.people.fixture.vitals.combatRecoveryClock.dueMotionMs,motion+10_000);
 state.now=world+15_000;
 assert.equal(progressWorld63CombatRescue(state),false); // scheduled historical path has no motion proof
 const done=seal(pp(state.now,motion+10_000));
 assert.equal(progressWorld63CombatRescue(state,world63NpcCombatPolicy,done),true);
 assert.equal(state.people.fixture.health,100);
 assert.equal(state.people.fixture.armory.case.units[0].health,100);
 assert.equal(state.npcs[0].health,100);
 assert.equal(state.streetCombat['street-fixture'].health,100);
 assert.equal(world63LifeUnchanged(before,state),true);
 assert.equal(progressWorld63CombatRescue(state,world63NpcCombatPolicy,done),false);
});

const owner=c=>({verified:true,cid:c.cid,generation:c.generation??1});
const ownAt=(c,clock,identity=owner(c))=>readWorld63OwnRecovery(c,clock.worldMs,seal(clock),identity);

test('only a known owner and admitted motion can see their precise private countdown, and pause holds it',()=>{
 const c=begin(character()),bytes=JSON.stringify(c),at4000=pp(world+6000,motion+4000);
 assert.deepEqual(ownAt(c,pp(world,motion)),{state:'counting',remainingMs:10_000});
 assert.deepEqual(ownAt(c,at4000),{state:'counting',remainingMs:6000});
 const pausedA=pp(at4000.worldMs,at4000.motionMs,1.5,5,true);
 const pausedB=pp(at4000.worldMs,at4000.motionMs,1.5,6,true);
 assert.deepEqual(ownAt(c,pausedA),{state:'paused',remainingMs:6000});
 assert.deepEqual(ownAt(c,pausedB),{state:'paused',remainingMs:6000});
 assert.deepEqual(ownAt(clone(c),pp(at4000.worldMs+300_000-50,motion+9_999,50,7)),
  {state:'counting',remainingMs:1});
 for(const identity of [{...owner(c),verified:false},{...owner(c),cid:'other-life'},{...owner(c),generation:c.generation+1},null]){
  assert.deepEqual(ownAt(c,at4000,identity),{state:'unknown',remainingMs:null});
 }
 assert.deepEqual(readWorld63OwnRecovery(c,at4000.worldMs,at4000,owner(c)),{state:'unknown',remainingMs:null});
 assert.equal(JSON.stringify(c),bytes);
});

test('elapsed motion at zero still awaits commit and does not imply recovery or expose the private timer',()=>{
 const c=begin(character()),elapsed=pp(world+15_000,motion+10_000),token=seal(elapsed);
 const info=readWorld63OwnRecovery(c,elapsed.worldMs,token,owner(c));
 assert.deepEqual(info,{state:'awaiting-commit',remainingMs:0});
 assert.equal(c.health,1);
 assert.deepEqual(Object.keys(info).sort(),['remainingMs','state']);
 assert.equal(info.dueMotionMs,undefined);
 assert.deepEqual(ownAt(c,pp(elapsed.worldMs,elapsed.motionMs,1.5,6,true)),{state:'awaiting-commit',remainingMs:0});
 const committed=recoverWorld63Combatant(c,elapsed.worldMs,world63NpcCombatPolicy,token);
 assert.equal(committed.applied,true);
 assert.deepEqual(readWorld63OwnRecovery(committed.actor,elapsed.worldMs,token,owner(c)),{state:'inactive',remainingMs:null});
});

test('legacy keeps its separate rule and missing, regressed, terminal or malformed evidence stays unavailable',()=>{
 const old=markWorld63CombatInjury(character(),world),sample=pp(world+30_000,motion+20_000);
 assert.deepEqual(ownAt(old,sample),{state:'legacy-world-deadline',remainingMs:null});
 const c=begin(character());
 assert.deepEqual(ownAt(c,{...sample,revision:3}),{state:'unknown',remainingMs:null});
 assert.deepEqual(ownAt(c,{...sample,motionMs:motion-1}),{state:'unknown',remainingMs:null});
 assert.deepEqual(ownAt(c,{...sample,worldMs:world-1}),{state:'unknown',remainingMs:null});
 assert.deepEqual(ownAt({...clone(c),deceased:true},sample),{state:'unknown',remainingMs:null});
 assert.deepEqual(ownAt({...clone(c),generation:3},sample),{state:'unknown',remainingMs:null});
 assert.deepEqual(ownAt({...clone(c),cid:'currently-owned-other-life'},sample),{state:'unknown',remainingMs:null});
 assert.deepEqual(ownAt({...clone(c),health:0},sample),{state:'unknown',remainingMs:null});
 const bad=clone(c);
 bad.vitals.combatRecoveryClock.dueMotionMs++;
 assert.deepEqual(ownAt(bad,sample),{state:'unknown',remainingMs:null});
 const nope={...actorWithoutTimer(c),vitals:{natural:0},combatKnockdown:{until:null}};
 assert.deepEqual(ownAt(nope,sample),{state:'unknown',remainingMs:null});
});
function actorWithoutTimer(actor){
 const {combatRecoverAt,...rest}=actor;
 return rest;
}
