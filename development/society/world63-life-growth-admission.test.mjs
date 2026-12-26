import test from 'node:test';
import assert from 'node:assert/strict';
import {recruit} from './workforce.mjs';
import {world63LifeSnapshot,world63LifeUnchanged} from './world63-life-policy.mjs';
import {beginWorld63LifeCommit as begin,noteWorld63EnterpriseGrowth as note,finishWorld63LifeCommit as finish} from './world63-life-growth-admission.mjs';
function fixture(){
 const s={people:{u:{cid:'same',generation:3,health:79},history:{cid:'dead-id',generation:2,health:0,incident:{stage:'dead'},recordLife:['record']}},
  firms:[{city:0,sector:6}],npcs:[]};recruit(s);return s;
}
function add(s,name='new'){
 const index=s.firms.length,start=s.npcs.length,f={city:0,sector:6,name,owner:'u',cash:500,stock:0,staff:[],open:true,hiring:true,privateOwner:true,sites:[0]};
 s.firms.push(f);recruit(s);return note(s,f,index,start);
}
test('one authorized company and subsequent economic/NPC knockout mutations commit; witness is one shot',()=>{
 const s=fixture(),t=begin(s);assert.ok(add(s));s.npcs[5].funds=10;s.npcs[5].memory='work';s.npcs[5].health=0;s.npcs[5].knockedOutUntil=1;
 assert.equal(finish(t,s),true);assert.equal(finish(t,s),false);
});
test('all 63 same-transaction local company witnesses can append exactly 315 positions',()=>{
 const s=fixture(),t=begin(s);for(let i=0;i<63;i++)assert.ok(add(s,'new'+i));assert.equal(s.npcs.length,320);assert.equal(s.firms.length,64);assert.ok(finish(t,s));
});
test('direct company/recruit, old missing slots and a witnessed business after backfill all fail closed',()=>{
 let s=fixture(),t=begin(s);s.firms.push({city:0,sector:6});recruit(s);assert.equal(finish(t,s),false);
 s=fixture();s.npcs.pop();t=begin(s);recruit(s);assert.equal(finish(t,s),false);
 s=fixture();s.npcs.pop();t=begin(s);recruit(s);assert.equal(add(s),false);assert.equal(finish(t,s),false);
});
test('same implicit null NPC IDs do not allow reordering; existing nonfatal health can change',()=>{
 let s=fixture(),t=begin(s),prior=world63LifeSnapshot(s);s.npcs.reverse();
 assert.equal(world63LifeUnchanged(prior,s),true);assert.equal(finish(t,s),false);
 s=fixture();t=begin(s);s.npcs[0].health=0;s.npcs[0].knockedOutUntil=5;s.people.u.health=10;assert.equal(finish(t,s),true);
});
test('negative replacements, positions, identity, historical terminal state and arbitrary growth',()=>{
 const negatives=[
  ['old reorder',s=>[s.npcs[0],s.npcs[1]]=[s.npcs[1],s.npcs[0]]],
  ['old replacement',s=>s.npcs[0]={...s.npcs[0]}],
  ['new reorder',s=>[s.npcs[5],s.npcs[6]]=[s.npcs[6],s.npcs[5]]],
  ['new replacement',s=>s.npcs[5]={...s.npcs[5]}],
  ['new death',s=>s.npcs[5].lifeStatus='deceased'],
  ['new ID',s=>s.npcs[5].cid='forged'],
  ['new generation',s=>s.npcs[5].generation=2],
  ['old death',s=>s.npcs[0].deceased=true],
  ['old removal',s=>s.npcs.shift()],
  ['firm reorder',s=>s.firms.reverse()],
  ['new city mutation',s=>s.firms[1].city=3],
  ['uid added',s=>s.people.intruder={}],
  ['cid changed',s=>s.people.u.cid='different'],
  ['heir',s=>s.people.u.generation++],
  ['dead historical revival',s=>delete s.people.history.incident],
  ['new unauthorized record',s=>s.npcs.push({})]
 ];
 for(const [name,mutate] of negatives){const s=fixture(),t=begin(s);assert.ok(add(s));mutate(s);assert.equal(finish(t,s),false,name)}
});
test('tokens are attempt-local and not accepted in another fresh CAS attempt',()=>{
 const a=fixture(),b=fixture(),x=begin(a),y=begin(b);assert.equal(finish(x,b),false);assert.equal(finish(y,b),true);assert.equal(finish(x,a),true);
});
test('witness only admits the exact repository-generated fresh recruits, not arbitrary client-shaped values',()=>{
 const s=fixture(),t=begin(s),f={city:0,sector:6,name:'filled',owner:'u',cash:500,stock:0,staff:[],open:true,hiring:true,privateOwner:true,sites:[0]};
 s.firms.push(f);recruit(s);s.npcs[5].funds=999;
 assert.equal(note(s,f,1,5),false);assert.equal(finish(t,s),false);
});
