import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {create,act,view} from './model.mjs';
import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {newBlankPlayer} from './player-shape.mjs';

const now=1700000000000,idx=30,origin='https://contact-proof.invalid';
const clock={worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:33000000000};
const app=world63OwnerEntry({});
const marker='合成旧档独立回执';
const rows=db=>['society_world','society_entities','society_receipts','bank_accounts','society_presence'].map(
 table=>db.prepare('SELECT * FROM '+table+' ORDER BY rowid').all());

for(const legacy of [false,true])test('helper, established friend and stranger across signed reads '+(legacy?'legacy':'fresh'),async t=>{
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 assert.equal(db.prepare('PRAGMA database_list').get().file,'');
 const people=await Promise.all([0,1,2].map(()=>guest(db,100))),[mine,friend,other]=people,s=create(now);
 for(const [i,a] of people.entries())s.people[a.id]={...newBlankPlayer(),cid:'fixture-role-'+i,generation:2};
 for(const a of [mine,friend])act(s,a.id,{type:'introduce',resident:idx});
 const task=view(s,mine.id,[0]).contacts.find(c=>c.index===idx);
 const command={type:'helpNeighbor',resident:idx,day:task.day,kind:task.kind};
 act(s,mine.id,command);
 const letter=s.people[mine.id].letters[0];
 assert.match(letter,/谢谢帮忙，.+。$/u);
 const detail=letter.split('谢谢帮忙，')[1].slice(0,-1);
 assert.throws(()=>act(s,friend.id,command));
 if(legacy)Object.assign(s.npcs[idx],{memory:marker,thanks:'谢谢帮忙，'+marker+'。'});
 s.routines??={};s.routines['civic-'+idx]={label:marker,until:now+25000,end:now+40000,delay:25000};
 XILE_DB.batch([XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(now),...writeState(XILE_DB,s,7)]);
 const get=async a=>{
  const headers={origin,'X-Xile-Map-Mode':'national-63',...(a?{cookie:'__Host-xile_session='+a.token}:{})};
  const result=await app.fetch(new Request(origin+'/api/world/world63/society?crew=0',{headers}),env);
  assert.equal(result.status,a?200:401);
  return result.json()
 };
 const before=rows(db);
 for(const actor of [mine,friend,other]){
  const data=await get(actor),contact=data.contacts.find(c=>c.index===idx);
  if(actor===other)assert.equal(contact,undefined);
  else{
   assert.equal(contact.done,true);assert.equal(contact.activity,'待命');
   assert.equal(contact.thanks,'今天这件家事已经办妥。');
   assert.equal(contact.memory,'今天有件家事办妥了。')
  }
  for(const secret of [marker,detail]){
   assert.ok(!JSON.stringify(data.contacts).includes(secret));
   if(actor!==mine)assert.ok(!JSON.stringify(data.me.letters??[]).includes(secret));
   if(process.env.CREW_MINIMAL==='1'&&actor!==mine)assert.ok(!JSON.stringify(data).includes(secret));
  }
  assert.equal((data.me.letters??[]).filter(q=>q===letter).length,actor===mine?1:0);
  assert.equal(data.account.deposit,100)
 }
 assert.equal((await get(null)).contacts,undefined);
 assert.deepEqual(rows(db),before);
 t.diagnostic('3 authenticated views, anonymous denied, 5 tables unchanged')
});
test('next day cannot return the previous task or a dormant legacy receipt',()=>{
 const s=create(now),id='friend';
 s.people[id]={...newBlankPlayer(),cid:'fixture-other',generation:2};
 act(s,id,{type:'introduce',resident:idx});
 Object.assign(s.npcs[idx],{memory:marker,thanks:'谢谢帮忙，'+marker+'。',helped:Math.floor(s.tick/6)-1});
 const item=view(s,id,[0]).contacts.find(c=>c.index===idx);
 assert.equal(item.done,false);assert.ok(item.story);
 assert.equal(item.thanks,undefined);
 assert.equal(JSON.stringify(item).includes(marker),false);
 assert.equal(s.npcs[idx].memory,marker)
});
