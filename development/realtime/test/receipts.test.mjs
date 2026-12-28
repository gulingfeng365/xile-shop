import test from 'node:test';
import assert from 'node:assert/strict';
import {societyReceipt,reconcile,checkoutPose} from '../src/receipts.mjs';
import {quote} from '../../society/model.mjs';
import {ownerFixture} from '../fixtures/owner.mjs';
import {member} from '../fixtures/connection.mjs';

test('100 R849 owner requests for the last item: original stock, bank, bag and one durable outcome',
 {timeout:90000},async t=>{
 const n=100,firm=6;
 const w=await ownerFixture(n,{configure:s=>{s.firms[firm].stock=1}});
 t.after(()=>w.close());
 const before=await w.read(),price=quote(before.state.firms[firm]);
 const orders=w.users.map((_,i)=>({type:'shop',firm,price,request:'checkout-'+i}));
 const shoppers=w.users.map(({id},i)=>({uid:id,actor:member('shopper'+i,{room:'market:1'})}));
 const current=c=>c.closed?null:c.uid;
 const belongs=({actor,uid,id})=>actor.world==='world63'&&actor.epoch==='trial'&&actor.life===1&&
  shoppers.some((c,i)=>c.uid===uid&&c.actor.alias===actor.alias&&orders[i].request===id);
 const opts={db:w.env.XILE_DB,authorize:current,belongs},lookup=societyReceipt(opts);
 assert.equal((await lookup(shoppers[0],orders[0])).state,'pending');
 assert.equal((await w.send(-1,orders[0])).status,401);
 const queue=(c,i,phase='waiting')=>({...c.actor,phase,version:phase==='waiting'?1:2,at:100,until:3000,price,request:orders[i].request});
 const approved=(viewer,p)=>p.allowed&&viewer.allowed;
 const visible=shoppers.map((c,i)=>checkoutPose(approved,queue(c,i),shoppers[0].actor,125));
 assert.equal(new Set(visible.map(q=>q.alias)).size,n);
 assert.doesNotMatch(JSON.stringify(visible),/price|checkout-|request|uid|lease-|stock/);
 assert.equal(checkoutPose(approved,queue(shoppers[1],1),member(),120),null);
 const results=await Promise.all(orders.map(async(a,i)=>{
  const r=await w.send(i,a);
  return {i,status:r.status,error:r.ok?null:(await r.json()).error};
 }));
 const wins=results.filter(r=>r.status===200);
 const failures=Object.fromEntries([...new Set(results.map(r=>r.error).filter(Boolean))].map(k=>[k,results.filter(r=>r.error===k).length]));
 t.diagnostic(JSON.stringify({wins:wins.length,failures}));
 assert.equal(wins.length,1);
 assert.equal(results.filter(r=>r.status===409&&/库存不足/.test(r.error)).length,n-1);
 const winner=wins[0].i,c=shoppers[winner],order=orders[winner];
 // No client observes the winning body. Reconnect, find the original
 // receipt, require a state at least that recent and replay unchanged.
 c.closed=true;
 assert.equal((await lookup(c,order)).state,'denied');
 const newC={uid:c.uid,actor:{...c.actor,handle:'replacement',owner:2}};
 const mark=await lookup(newC,order);
 assert.equal(mark.state,'settled');assert.equal(mark.actionId,order.request);
 assert.doesNotMatch(JSON.stringify(mark),/price|command|uid|balance|deposit/);
 assert.equal((await lookup(newC,{...order,price:1})).state,'conflict');
 assert.equal((await lookup({...newC,actor:{...newC.actor,life:2}},order)).state,'denied');
 assert.equal((await lookup(shoppers[(winner+1)%n],order)).state,'pending');
 assert.equal((await reconcile(newC,order,{lookup,refresh:async()=>before})).state,'pending');
 const ok=await reconcile(newC,order,{lookup,refresh:w.read});
 assert.equal(ok.state,'settled');
 assert.equal((await w.send(winner,{...order,price:1})).status,409);
 for(const r of await Promise.all([w.send(winner,order),w.send(winner,order)])){
  assert.equal(r.status,200);const body=await r.json();assert.equal(body.account.deposit,2000-price);
 }
 const {state,version}=await w.read();
 assert.equal(mark.version,version);assert.equal(state.firms[firm].stock,0);
 assert.equal(state.firms[firm].cash,before.state.firms[firm].cash+price);
 const bank=w.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?');
 for(const [i,{id}] of w.users.entries()){
  assert.equal(state.people[id].bag[firm]??0,i===winner?1:0);
  assert.equal(bank.get(id).deposit,2000-(i===winner?price:0));
 }
 const receipts=w.db.prepare("SELECT delta,version FROM society_receipts WHERE request_id LIKE 'checkout-%'").all();
 assert.equal(receipts.length,1);assert.equal(receipts[0].delta,-price);
 assert.equal(checkoutPose(approved,queue(c,winner,'leaving'),c.actor,299).phase,'leaving');
 assert.equal(checkoutPose(approved,queue(c,winner,'leaving'),c.actor,3000),null);
 t.diagnostic(JSON.stringify({n,stock:0,debits:receipts.length,price,retries:2,approved:ok.state,version}));
});

test('receipt status never falls through an unavailable service or a rotated lease',async()=>{
 const c={actor:member()},cmd={type:'shop',request:'unresolved-1'};
 for(const failure of ['outage','switch','closed','unknown','invalid']){
  const local={...c,actor:{...c.actor}};
  const lookup=societyReceipt({authorize:()=>local.closed?null:'own',belongs:()=>failure!=='unknown',
   db:{prepare(){return {bind(){return {async first(){
    if(failure==='outage')throw Error('busy');
    if(failure==='closed')local.closed=true;
    if(failure==='switch')local.actor.epoch='revoked';
    return {command:JSON.stringify(cmd),world_ms:1,version:failure==='invalid'?0:1};
   }}}}}}});
  const out=await lookup(local,cmd);
  assert.equal(out.state,['outage','invalid'].includes(failure)?'pending':'denied');
 }
});

test('revalidating an already paid request never delivers into a new life',async()=>{
 const c={actor:member()},cmd={type:'shop',request:'checkout-1'};
 const lookup=async()=>({actionId:cmd.request,state:'settled',version:2});
 const refresh=async()=>{c.actor.life++;return {version:3}};
 assert.equal((await reconcile(c,cmd,{lookup,refresh})).state,'denied');
 assert.equal((await reconcile(c,cmd,{lookup:async()=>{throw Error('unavailable')},refresh})).state,'pending');
});
