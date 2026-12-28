import test from 'node:test';
import assert from 'node:assert/strict';
import {act} from '../../society/model.mjs';
import {jobAt,shiftMs} from '../../../site/city2d-jobs.js';
import {ownerFixture} from '../fixtures/owner.mjs';
import {isolated,member} from '../fixtures/connection.mjs';
import {societyReceipt,reconcile} from '../src/receipts.mjs';
import {scopedReceiver} from '../src/scoped-feed.mjs';
import {workSnapshot,workplace} from '../src/workplace.mjs';

const firm=11,spot={room:'district-0-11:1',x:166,y:236,vehicle:false};
const grant={firm,room:spot.room,world:'world63',epoch:'trial'};
const who=i=>member('employee'+i,spot);
const req=(type,fields={})=>({type,...fields,request:crypto.randomUUID()});
async function office(t,options={}){
 const w=await ownerFixture(2,options);
 t.after(()=>w.close());
 const h=isolated(who(0));
 const workers=[];
 for(const [i,u] of w.users.entries()){
  assert.equal((await w.send(i,spot,'/api/world/world63/society/presence')).status,200);
  const c=h.join(who(i)),uid=u.id,orders=new Set();
  const lookup=societyReceipt({db:w.env.XILE_DB,authorize:x=>x===c?uid:null,
   belongs:({actor,id})=>actor.life===1&&actor.epoch===grant.epoch&&orders.has(id)});
  const sub=workplace(h.region,c,{grant,permitted:p=>p.alias===who(i).alias,
   read:async(p,g)=>workSnapshot(await w.read(),uid,p,g)});
  let display;
  const receiver=scopedReceiver({generation:c.generation,...sub,allowed:()=>true,
   render:q=>{display=q},clear:()=>{display=null}});
  async function update(min=0){
   await sub.refresh(min);
   for(const q of c.wire.frames.splice(0))if(q.type.startsWith('feed')){
    assert.ok(!JSON.stringify(q).includes(uid));
    assert.doesNotMatch(JSON.stringify(q),/ticket|actor|carried|pay|stock|request|account|cash/);
    assert.ok(receiver.receive(q));
   }
   return display;
  }
  const send=cmd=>{orders.add(cmd.request);return w.send(i,cmd)};
  const verify=cmd=>reconcile(c,cmd,{lookup,refresh:w.read});
  workers.push({c,sub,update,send,verify,uid});
 }
 return {...w,workers};
}
async function success(response){
 const r=await response,body=await r.json();
 assert.equal(r.status,200,body.error||body.message||'owner refused');
 return body;
}

test('simultaneous camera loans have one holder, another can borrow only after return, old retry is inert',async t=>{
 const w=await office(t);
 const borrow=()=>req('counter',{firm,choice:'borrowTool',tool:'camera'});
 const orders=[borrow(),borrow()];
 for(const p of w.workers)assert.equal((await p.update()).occupied,false);
 const rows=await Promise.all(w.workers.map((p,i)=>p.send(orders[i])));
 const winner=rows.findIndex(x=>x.status===200);
 assert.equal(rows.filter(x=>x.status===200).length,1);
 const [a,b]=[w.workers[winner],w.workers[1-winner]];
 const {me:{carried:{ticket}}}=await success(rows[winner]);
 assert.equal((await success(a.send(orders[winner]))).replay,true);
 const confirmation=await a.verify(orders[winner]);
 assert.equal(confirmation.state,'settled');
 assert.equal((await a.update(confirmation.version)).mine,true);
 assert.deepEqual(await b.update(),{firm,occupied:true,mine:false,duty:'visitor'});
 const giveBack=req('counter',{firm,choice:'returnTool',tool:'camera',ticket});
 assert.notEqual((await b.send(giveBack)).status,200);
 await success(a.send(giveBack));
 for(const p of [a,b])assert.equal((await p.update()).occupied,false);
 const next=await success(b.send(borrow()));
 assert.notEqual(next.me.carried.ticket,ticket);
 assert.equal((await success(a.send(giveBack))).replay,true);
 assert.equal((await a.update()).mine,false);
 assert.equal((await b.update()).mine,true);
 const {state}=await w.read();
 assert.equal(state.firms[firm].loanTool.actor,b.uid);
 assert.equal(state.firms[firm].checkouts,2);
 assert.equal(w.db.prepare('SELECT count(*) AS n FROM society_receipts WHERE actor!=?').get('').n,3);
});

test('two employees, a completed full shift and a handover resolve once after lost replies',async t=>{
 const w=await office(t,{at:shiftMs,configure:(s,env,users)=>{
  // Prepare only the prior attendance through the original heartbeat rule.
  // Both duty outcomes, the replacement and the bank credit use HTTP.
  s.firms[firm].material=5;s.firms[firm].tuned=false;
  for(const [role,{id}] of users.entries()){
   s.people[id].xp[firm]=9; // two qualified incumbents, already experienced
   act(s,id,{type:'apply',firm,role});
   s.now=0;act(s,id,{type:'start'},null,spot);
   for(let ms=600000;ms<=shiftMs;ms+=600000){
    s.now=ms;act(s,id,{type:'pulse'},null,spot);
   }
   assert.equal(s.people[id].work.elapsed,shiftMs);
  }
 }});
 const [a,b]=w.workers,initial=(await w.read()).state;
 const start=initial.firms[firm],pay=jobAt(start,0).pay;
 for(const p of [a,b])assert.equal((await p.update()).duty,'working');
 const duty=req('duty'),pass=req('handover'),earn=req('pay');
 const twice=async(p,cmd)=>{
  await success(p.send(cmd)); // lose the client's reply
  const verified=await p.verify(cmd);assert.equal(verified.state,'settled');
  assert.equal((await success(p.send(cmd))).replay,true);
  return p.update(verified.version);
 };
 assert.equal((await twice(a,duty)).duty,'completed');
 assert.equal((await twice(b,pass)).duty,'relieved');
 assert.equal((await twice(a,earn)).duty,'off');
 assert.notEqual((await a.send(req('pay'))).status,200);
 const {state,version}=await w.read(),end=state.firms[firm];
 assert.equal(start.material-end.material,1);assert.equal(end.stock-start.stock,2);
 assert.equal(start.cash-end.cash,pay+2);assert.equal(state.treasury-initial.treasury,2);
 const covering=state.npcs.filter(x=>x.coverStart===state.now);
 assert.equal(covering.length,1);assert.equal(covering[0].coverRole,1);
 assert.equal(state.people[b.uid].lastShift.covered,true);
 const bank=w.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?');
 assert.equal(bank.get(a.uid).deposit,2000+pay);assert.equal(bank.get(b.uid).deposit,2000);
 const receipts=w.db.prepare("SELECT delta FROM society_receipts WHERE actor!='' ORDER BY version").all();
 assert.deepEqual(receipts.map(x=>x.delta),[0,0,pay]);
 t.diagnostic(JSON.stringify({material:1,units:2,pay,version,relieved:covering.length}));
});

test('leaving the workplace during a refresh invalidates visible authority and delayed messages',async()=>{
 const h=isolated(who(0)),c=h.join(who(0));
 let render,wait,delayed=false,access=true;
 const sub=workplace(h.region,c,{grant,permitted:()=>access,read:async p=>{
  if(delayed)await new Promise(r=>{wait=r});
  return {...grant,life:p.life,alias:p.alias,version:delayed?4:3,at:20,occupied:false,mine:false,duty:'off'};
 }});
 const receiver=scopedReceiver({generation:c.generation,...sub,allowed:()=>true,
  render:q=>{render=q},clear:()=>{render=null}});
 assert.equal(await sub.refresh(),true);
 const old=c.wire.frames.at(-1);
 assert.ok(receiver.receive(old));assert.equal(render.occupied,false);
 delayed=true;const future=sub.refresh();access=false;wait();
 assert.equal(await future,false);
 assert.ok(receiver.receive(c.wire.frames.at(-1)));
 assert.equal(render,null);receiver.receive(old);assert.equal(render,null);
 assert.throws(()=>workplace(h.region,c,{grant:{...grant,room:'district-0-11:2'}}));
});

test('an overlapping older read cannot clear the minimum committed receipt or leak into a new life',async()=>{
 for(const changed of ['version','generation','actor','life','owner','room']){
  const h=isolated(who(0)),c=h.join(who(0));
  const queue=[];
  const sub=workplace(h.region,c,{grant,permitted:()=>true,
   read:(p,g,required)=>new Promise(go=>queue.push({go,required}))});
  const a=sub.refresh(5),b=sub.refresh();
  assert.equal(queue[1].required,5);
  const row={...grant,life:1,alias:c.actor.alias,version:5,at:0,occupied:false,mine:false,duty:'working'};
  if(changed==='version')row.version=4;
  if(changed==='generation')c.generation='new-lease';
  if(changed==='actor')row.alias='unrelated';
  if(changed==='life')c.actor.life=2;
  if(changed==='owner')c.actor.owner++;
  if(changed==='room')c.actor.room='district-0-11:2';
  queue[1].go(row);queue[0].go({...row,version:5});
  assert.deepEqual(await Promise.all([a,b]),[false,false]);
  assert.ok(!c.wire.frames.some(q=>q.type==='feed'));
 }
});
