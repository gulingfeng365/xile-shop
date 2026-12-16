import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {presence} from './presence.mjs';
import {processWorld} from './worker.mjs';
import {create,act,view} from './model.mjs';
import {residentProfile,proportions,playerProfile} from '../../site/city2d-avatar.js';

const first={age:9,height:130,gender:'女',build:0,hair:4};
const year=365*86400000;
test('one virtual year ages profiles and adjusts childhood proportions without changing adults',()=>{
 const s=create(0);
 const submit=patch=>act(s,'guest',{type:'avatar',...first,...patch});
 submit({since:1e5,energy:1e9,generation:7});
 const before=view(s,'guest');
 assert.deepEqual(before.avatar,first);
 assert.equal(before.me.avatar.since,0);
 assert.equal(before.me.energy,70);
 assert.equal(before.life.generation,1);
 for(const patch of [{height:213},{age:0},{age:9.4},{gender:0},{hair:-1},{build:8},{age:'21'}]){
  assert.throws(()=>submit(patch))
 }
 s.now=year-1;assert.deepEqual(view(s,'guest').avatar,first);
 submit({hair:2});
 s.now=year;assert.deepEqual(view(s,'guest').avatar,{...first,age:10,height:135,hair:2});
 s.now=year*20;assert.equal(view(s,'guest').avatar.height,175);
 const adult=playerProfile('guest',null,1,0);
 assert.equal(playerProfile('guest',null,1,year).age,adult.age+1);
 assert.notDeepEqual(playerProfile('guest',null,2,year),adult)
});
test('street identities vary and stay stable when regenerated',()=>{
 const ages=new Set(),shapes=new Set();
 for(let n=0;n<5000;n++){
  const id='local-15-3-'+n,q=residentProfile(id,0,n<500);
  assert.deepEqual(q,residentProfile(id,0,n<500));
  assert.equal(q.age<18,n<500);
  for(const v of ['size','width','legs','head','shoulders','stride'])assert(proportions(q)[v]>0);
  ages.add(q.age);shapes.add(q.build+'-'+q.gender+'-'+q.hair)
 }
 assert(ages.size>70);assert.equal(shapes.size,56)
});
test('nearby users see saved virtual data, never a forged presence payload',async()=>{
 const env=sandbox();env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:0,rate:50});
 const a=await guest(env.db),b=await guest(env.db);
 await processWorld(env,a.id,{type:'avatar',...first,request:crypto.randomUUID()});
 const loc={room:'street',x:300,y:250};
 await presence(env.XILE_DB,a.id,{...loc,avatar:{age:1000}},1000,0);
 const peer=await presence(env.XILE_DB,b.id,loc,1100,0);
 assert.deepEqual(peer.nearby[0].avatar,first);
 assert(!JSON.stringify(peer).includes(a.id))
});
test('age bands for the six school stages do not change identities on the next shift',()=>{
 for(const [stage,[low,high]] of [[6,11],[12,14],[15,17],[18,22],[22,27],[24,35]].entries()){
  for(let id=0;id<100;id++){
   const person=residentProfile(id,0,true,stage);
   assert(person.age>=low&&person.age<=high);
   assert.deepEqual(person,residentProfile(id,14400000,true,stage))
  }
 }
});
test('family members keep the appearance shown before succession',()=>{
 const s=create(0);
 act(s,'a',{type:'avatar',...first,age:28,height:175});
 const next=view(s,'a').life.family[0];
 assert.equal(next.avatar.age,31);
 assert.equal(next.avatar.gender,'女');
 s.people.a.incident={number:1,stage:'dead'};
 act(s,'a',{type:'continueLife',number:1,stage:'dead',heir:0});
 const result=view(s,'a');
 assert.deepEqual(result.avatar,next.avatar);
 assert.equal(result.life.name,next.name);
 assert.equal(result.life.generation,2)
});
test('clothing persists through growth without resetting age or changing stature',()=>{
 const s=create(0);
 act(s,'a',{type:'avatar',...first,outfit:2});
 s.now=year-1;
 act(s,'a',{type:'avatar',...first,outfit:5});
 for(const outfit of [-1,6,null,'2',1.5])assert.throws(()=>act(s,'a',{type:'avatar',...first,outfit}));
 s.now++;
 const q=view(s,'a').avatar;
 assert.equal(q.outfit,5);
 assert.equal(q.height,135);
 assert.equal(q.age,10)
});
