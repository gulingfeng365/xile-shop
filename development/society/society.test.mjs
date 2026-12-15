import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import worker,{processWorld} from './worker.mjs';
import {advance,create,act,view} from './model.mjs';
import {industries,towns,cities,address,shiftMs} from '../../site/city2d-jobs.js';
import {region,simulate,originY,width} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
function setup(){
 const env=sandbox();env.now=0;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:env.now,rate:env.paused?0:50,paused:env.paused});
 return env
}
const send=(e,id,a)=>processWorld(e,id,{request:crypto.randomUUID(),...a});
const total=s=>s.treasury+s.npcs.reduce((n,x)=>n+x.funds,0)+s.firms.reduce((n,f)=>n+f.cash,0);
test('63-city catalog and 36 walkable workplaces',()=>{
 assert.equal(cities.length,63);assert.deepEqual(towns,['喜乐城','云埠市','松泽市']);
 const world=expand(region(simulate(0)),0,()=>{});
 for(let c=0;c<3;c++)for(let k=0;k<12;k++){
  const {id,i,j,name}=address(c,k),tile=world.at(i*width,originY(j));
  assert.equal(tile.stops[id][2],name);
  for(const [key,[x,y]] of Object.entries(tile.stops)){
   assert.ok(!tile.boxes.some(([a,b,w,h])=>x-tile.x>=a-8&&x-tile.x<=a+w+8&&y-tile.y>=b-8&&y-tile.y<=b+h+8),key);
  }
 }
});
test('60 roles require qualifications, work, paid time, and upstream supply',()=>{
 assert.equal(new Set(industries.flatMap(s=>s.jobs.map(j=>j.title))).size,60);
 for(const [firm,s] of industries.entries())for(const [role,j] of s.jobs.entries()){
  const w=create(0),before=total(w),p=a=>act(w,'player',a);
  p({type:'apply',firm,role:0});
  if(j.requires){
   assert.throws(()=>p({type:'apply',firm,role}));
   w.people.player.xp[firm]=j.requires
  }
  if(role)p({type:'apply',firm,role});p({type:'start'});p({type:'duty'});
  assert.equal(w.firms[s.input].stock,7);assert.throws(()=>p({type:'duty'}));assert.throws(()=>p({type:'pay'}));
  for(let i=1;i<=48;i++){advance(w,i*300000);p({type:'pulse'})}
  assert.equal(p({type:'pay'}),j.pay);assert.equal(total(w)+j.pay,before);
  assert.throws(()=>p({type:'pay'}))
 }
});
test('CAS competition, atomic deposits, freeze, receipts and replay',async()=>{
 const e=setup(),{id}=await guest(e.db),other=(await guest(e.db)).id;
 const results=await Promise.allSettled([id,other].map(uid=>send(e,uid,{type:'apply',firm:0,role:0})));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 const command={type:'found',request:crypto.randomUUID(),city:1,sector:6,name:'测试烘焙坊'};
 e.db.exec('UPDATE bank_accounts SET frozen=1');
 await assert.rejects(processWorld(e,id,command),/冻结/);
 assert.equal((await processWorld(e,id)).firms.length,36);
 e.db.exec('UPDATE bank_accounts SET frozen=0');
 await Promise.all([processWorld(e,id,command),processWorld(e,id,command)]);
 const v=await processWorld(e,id,command);
 assert.equal(v.replay,true);assert.equal(v.account.deposit,1500);assert.equal(v.firms.length,37);
 assert.equal(v.ledger.length,1);await assert.rejects(processWorld(e,id,{...command,name:'改名'}));
 await assert.rejects(send(e,other,{type:'draw',firm:36}));
 assert.equal((await processWorld(e,other)).firms[36].mine,false)
});
test('clock pause, offline shifts, NPC production and independent contract liabilities',async()=>{
 const e=setup(),{id}=await guest(e.db),go=a=>send(e,id,a);
 await go({type:'found',city:0,sector:6,name:'松饼屋'});
 await go({type:'loan',firm:36});await go({type:'contract',firm:36,source:7});
 await go({type:'apply',firm:0,role:0});await go({type:'start'});
 e.paused=true;await assert.rejects(go({type:'duty'}),/暂停/);
 e.paused=false;e.now=shiftMs*6;await processWorld(e);
 const v=await go({type:'pulse'});
 assert.equal(v.me.work.elapsed,0);assert.ok(v.firms[36].contracts>0);assert.equal(v.firms[36].debt,440);
 assert.equal(v.account.deposit,1500);assert.ok(v.firms[0].orders>0);
 await go({type:'expand',firm:36});await go({type:'expand',firm:36});
 e.now+=shiftMs*30;
 const next=await processWorld(e,id);
 assert.equal(next.firms[36].open,false);assert.equal(next.account.deposit,1500);
});
test('orders await the assigned human, evidence and appeals restrict the official',()=>{
 const w=create(0);
 act(w,'chief',{type:'apply',firm:0,role:0});w.people.chief.xp[0]=3;
 act(w,'chief',{type:'apply',firm:0,role:2});act(w,'deputy',{type:'apply',firm:1,role:0});
 act(w,'founder',{type:'found',name:'公司',city:0,sector:6});
 act(w,'chief',{type:'order',firm:36,large:true,formal:false});
 advance(w,shiftMs*20);
 assert.equal(view(w,'founder').cases.length,0);assert.equal(w.cases[0].reply,undefined);
 assert.throws(()=>act(w,'founder',{type:'reply',caseId:1,choice:'执行'}));
 act(w,'deputy',{type:'retain',caseId:1});act(w,'deputy',{type:'reply',caseId:1,choice:'通知老板'});
 act(w,'founder',{type:'appeal',caseId:1,lawyer:true});
 advance(w,shiftMs*23);
 assert.equal(w.people.chief.suspended,true);assert.equal(w.firms[36].open,true);assert.match(w.cases[0].result,/赔偿 40/);
 assert.throws(()=>act(w,'chief',{type:'quit'}));
 act(w,'chief',{type:'hearing'});assert.equal(w.people.chief.firm,null)
});
test('API requires session, same origin JSON, ignores client clocks and actors',async()=>{
 const e=setup(),{token,id}=await guest(e.db),origin='https://test.invalid',url=origin+'/api/world/society';
 const post=(o,cookie)=>worker.fetch(new Request(url,{method:'POST',headers:{origin:o,cookie,'content-type':'application/json'},body:JSON.stringify({request:'12345678',type:'apply',firm:1,role:2,actor:'other',now:80000})}),e);
 assert.equal((await post(origin,'')).status,401);
 assert.equal((await post('https://bad.invalid','trial_id='+token)).status,403);
 assert.equal((await post(origin,'trial_id='+token)).status,200);
 const v=await processWorld(e,id);assert.equal(v.now,0);assert.equal(v.me.role,2)
});
test('frozen payroll rolls back the pay receipt, replay credits just once',async()=>{
 const e=setup(),{id}=await guest(e.db),go=a=>send(e,id,a);
 await go({type:'apply',firm:6,role:0});await go({type:'start'});await go({type:'duty'});
 const delivery=await go({type:'deliver',firm:4});
 assert.equal(delivery.firms[4].stock,10);
 await assert.rejects(go({type:'deliver',firm:4}));
 for(let i=1;i<=48;i++){e.now=i*300000;await go({type:'pulse'})}
 const salary={type:'pay',request:crypto.randomUUID()};
 e.db.exec('UPDATE bank_accounts SET frozen=1');
 await assert.rejects(processWorld(e,id,salary),/冻结/);
 assert.ok((await processWorld(e,id)).me.work.done);
 e.db.exec('UPDATE bank_accounts SET frozen=0');
 await processWorld(e,id,salary);
 const v=await processWorld(e,id,salary);
 assert.equal(v.ledger.length,1);assert.equal(v.account.deposit,2012);assert.equal(v.me.xp[6],1);
 assert.equal(e.db.prepare('SELECT balance FROM users').get().balance,0)
});
test('company loses cash and trading rights during enforcement, no automatic personal actions',()=>{
 const s=create(0);
 act(s,'deputy',{type:'apply',firm:1,role:0});
 act(s,'owner',{type:'found',city:0,sector:7,name:'工坊'});
 act(s,'owner',{type:'evade',firm:36});act(s,'neighbor',{type:'complain',firm:36});
 assert.equal(view(s,'owner').cases.length,0);
 act(s,'deputy',{type:'reply',caseId:1,choice:'执行'});
 advance(s,shiftMs);
 assert.equal(s.firms[36].sealed,1);
 assert.throws(()=>act(s,'owner',{type:'draw',firm:36}));
 advance(s,shiftMs*3);
 assert.match(s.cases[0].result,/罚款 400/);
 assert.equal(s.firms[36].sealed,0);
 assert.equal(s.people.owner.history.length,2)
});
test('NPC companies open and streets retain their addresses through expansion and closure',()=>{
 const s=create(0),before=total(s);
 advance(s,shiftMs*2);
 assert.equal(total(s),before);assert.equal(s.firms.length,39);
 const world=expand(region(simulate(0)),0,()=>{});
 world.at(60*width,originY(8));
 world.syncFronts(view(s,'visitor').firms);
 const tile=world.at(60*width,originY(8)),key='front-0-0';
 assert.equal(tile.stops[key][2],s.firms[36].name);
 const door=tile.stops[key].slice(0,2);
 s.firms[36].sealed=1;world.syncFronts(view(s,'visitor').firms);
 assert.equal(world.venues.get(key).closed,true);
 assert.deepEqual(world.at(60*width,originY(8)).stops[key].slice(0,2),door);
});
