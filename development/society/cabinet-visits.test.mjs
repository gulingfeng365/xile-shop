import {test} from 'node:test';
import assert from 'node:assert/strict';
import {act,create} from './model.mjs';
import {cabinetVisit} from '../../site/city2d-jobs.js';
import {sandbox,guest} from './preview.mjs';
import {processWorld} from './worker.mjs';
import {presence} from './presence.mjs';

function loan(origin,choice='borrow'){
 const s=create(0);
 act(s,'helper',{type:'counter',choice,firm:origin});
 const p=s.people.helper,q=p.carried;
 const task=cabinetVisit(q,s.tick);
 const command={type:'counter',choice:'visit',ticket:q.ticket,origin,firm:task.firm,answer:task.index,tick:s.tick};
 return {s,p,q,task,command,f:s.firms[task.firm],visit:(o={})=>act(s,'helper',{...command,...o})};
}
test('Every loan has its own partner, puzzle and on-duty benefit in all 3 cities',()=>{
 const targets=new Set();
 for(let origin=0;origin<36;origin++){
  const {s,p,q,task,visit,f}=loan(origin);
  assert.notEqual(task.firm,origin);
  assert.equal(Math.floor(origin/12),task.city);
  assert.equal(new Set(task.options).size,3);
  targets.add(task.firm);
  const initial=p.energy;
  for(const bad of [{origin:origin+1},{ticket:99},{answer:(task.index+1)%3},{firm:origin},{tick:1}]){
   assert.throws(()=>visit(bad));
  }
  assert.equal(p.energy,initial);
  q.packed=true;
  assert.throws(()=>visit(),/取出/);
  q.packed=false;
  visit();
  assert.equal(f.tuned,true);
  assert.equal(p.energy,initial-4);
  assert.equal(s.npcs[task.firm*5].energy,83);
  assert.equal(p.friends[task.firm*5].trust,1);
  assert.throws(()=>visit(),/本班/);
  act(s,'helper',{type:'counter',choice:'return',firm:origin,ticket:q.ticket});
  assert.equal(s.firms[origin].onShelf,4);
  act(s,'helper',{type:'apply',firm:task.firm,role:0});
  act(s,'helper',{type:'start'});
  const n=f.stock;
  act(s,'helper',{type:'duty'});
  assert.equal(f.stock,n+3);
  assert.equal(f.tuned,false);
 }
 assert.equal(targets.size,36);
});
test('Help goes first to the covering colleague and clears one delay instead of stacking production',()=>{
 const {s,f,p,visit,task}=loan(5);
 const i=task.firm*5+3,n=s.npcs[i];
 n.coverUntil=s.tick+1;n.energy=76;
 f.uncovered=2;
 visit();
 assert.equal(f.uncovered,1);
 assert.ok(!f.tuned);
 assert.equal(n.energy,84);
 assert.equal(p.friends[i].trust,1);
 assert.throws(()=>loan(5,'take').visit(),/登记/);
});
test('Both visits need fresh physical presence and replay has no second effect',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 const {id}=await guest(env.db);
 const ping=firm=>presence(env.XILE_DB,id,{room:'district-0-'+firm+':1',x:166,y:236},Date.now(),3600000);
 await ping(5);
 const start=await processWorld(env,id,{type:'counter',firm:5,choice:'borrow',request:crypto.randomUUID()});
 const {ticket}=start.me.carried;
 const task=cabinetVisit(start.me.carried,start.tick);
 const a={type:'counter',choice:'visit',firm:task.firm,ticket,origin:5,tick:start.tick,answer:task.index,request:crypto.randomUUID()};
 await assert.rejects(processWorld(env,id,a),/一楼/);
 await ping(task.firm);
 const done=await processWorld(env,id,a);
 const replay=await processWorld(env,id,a);
 assert.ok(replay.replay);
 assert.equal(replay.me.energy,start.me.energy-4);
 assert.equal(replay.me.energy,done.me.energy);
 assert.equal(done.account.deposit,start.account.deposit);
 assert.equal(done.firms[task.firm].visitTick,start.tick);
});
