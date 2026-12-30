import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createOverviewScopeGuard} from '../../site/city2d-rebuild-scope-read.js';
import {createCityShopCheckout,currentCityShopPurchase,cityShopOfferGroups} from '../../site/city2d-society.js';
import {create,view,act} from '../society/model.mjs';
import {sandbox,guest} from '../society/preview.mjs';
import {processWorld} from '../society/worker.mjs';

const scope='a'.repeat(64),uid='isolated-online-shop-controller',cid='isolated-role',generation=1;
function fixture(){
 const s=create(0),i=s.firms.findIndex(f=>f.city===0&&f.sector===6),f=s.firms[i];
 const j=s.firms.length;f.open=true;f.sealed=false;f.stock=16;f.cash=6500;
 s.firms.push({...structuredClone(f),name:'other isolated shop',stock:2,cash:100,staff:[]});
 let balance=80;
 const snapshot=()=>{const original=view(s,uid,[0]);return {...original,preview:false,paused:false,visualReturnScope:scope,
  me:{...original.me,cid,generation},account:{deposit:balance}}};
 function apply(command){const delta=act(s,uid,command,null,null);balance+=delta;return snapshot()}
 return {s,i,j,snapshot,apply,get balance(){return balance}};
}
function harness(f,{loss=false}={}){
 const sent=[],reads=[],messages=[];
 let latest=f.snapshot(),active=false,city=0,currentScope=scope,roleCid=cid,held;
 const ticket=()=>({scope:currentScope,cid:roleCid,generation,snapshot:latest,city});
 const current=t=>t.scope===currentScope&&t.cid===roleCid&&t.snapshot===latest&&t.city===city;
 const gate=createCityShopCheckout({current,isBusy:()=>active,send:command=>{
  sent.push(command);
  return new Promise((resolve,reject)=>{held=()=>{
   latest=f.apply(command);
   if(loss)reject(Error('isolated response lost after original commit'));else resolve(latest)
  }});
 },refresh:()=>{reads.push('GET');latest=f.snapshot();return latest},
 confirmed:(t,result)=>!!result&&result===latest&&result.visualReturnScope===t.scope&&result.me.cid===t.cid&&result.me.generation===t.generation,
 feedback:(_t,text)=>messages.push(text)});
 return {gate,sent,reads,messages,ticket,finish:()=>held(),changeScope(v){currentScope=v},changeCity(v){city=v},busy(v){active=v},update(){latest=f.snapshot()}};
}
function offer(t,index){
 const row=cityShopOfferGroups(t.snapshot.firms,t.city).find(q=>q.sector===6).rows.find(q=>q.index===index);
 assert.ok(row.available);return {firm:index,price:row.price}
}
test('real current manual alternate shop selection can be bought once while two rapid callbacks and other in-flight choices are rejected',async()=>{
 const f=fixture(),h=harness(f),t=h.ticket(),args=offer(t,f.j),other=offer(t,f.i);
 assert.equal(args.price,24);assert.equal(other.price,15);
 const first=h.gate.purchase(t,args);assert.equal(h.gate.phase(t),'busy');
 assert.equal(await h.gate.purchase(t,args),false);assert.equal(await h.gate.purchase(t,other),false);
 assert.equal(h.sent.length,1);
 h.finish();await first;
 assert.equal(f.balance,56);assert.equal(f.s.firms[f.j].stock,1);assert.equal(f.s.firms[f.i].stock,16);
 assert.equal(f.s.people[uid].bag[6],1);assert.equal(h.gate.phase(h.ticket()),'ready');
 assert.equal(await h.gate.purchase(t,args),false,'old snapshot button cannot submit');
});
test('actual original commit with lost response is not repeated until a successful read, even with another manually chosen store',async()=>{
 const f=fixture(),h=harness(f,{loss:true}),t=h.ticket(),args=offer(t,f.j);
 const purchase=h.gate.purchase(t,args);h.finish();await purchase;
 assert.equal(f.balance,56);assert.equal(f.s.firms[f.j].stock,1);
 const again=h.ticket();assert.equal(h.gate.phase(again),'verify');
 assert.equal(await h.gate.purchase(again,offer(again,f.i)),false);
 assert.equal(await h.gate.purchase(again,offer(again,f.j)),false);
 assert.equal(h.sent.length,1);assert.equal(h.reads.length,0);assert.match(h.messages[0],/勿重复提交/);
 h.changeScope('b'.repeat(64));assert.equal(h.gate.phase(h.ticket()),'ready');
 h.changeScope(scope);assert.equal(h.gate.phase(h.ticket()),'verify');
 await h.gate.verify(h.ticket());assert.deepEqual(h.reads,['GET']);
 assert.equal(h.sent.length,1);assert.equal(f.balance,56);assert.equal(f.s.people[uid].bag[6],1);
 assert.equal(h.gate.phase(h.ticket()),'ready');
});
test('same authorized current view, city, stock and quoted price are necessary before any underlying purchase dispatch',async()=>{
 const f=fixture(),h=harness(f),t=h.ticket(),args=offer(t,f.i);
 assert.equal(currentCityShopPurchase(t.snapshot,0,args),true);
 h.changeCity(1);assert.equal(await h.gate.purchase(t,args),false);h.changeCity(0);
 h.busy(true);assert.equal(await h.gate.purchase(t,args),false);h.busy(false);
 f.s.firms[f.i].stock=1;h.update();const newer=h.ticket();
 assert.equal(currentCityShopPurchase(newer.snapshot,0,args),false);
 assert.equal(await h.gate.purchase(newer,args),false);
 assert.equal(await h.gate.purchase(newer,{...args,price:null}),false);
 h.changeScope('b'.repeat(64));assert.equal(await h.gate.purchase(newer,offer(newer,f.i)),false);
 assert.equal(h.sent.length,0);assert.equal(f.balance,80);
});

// Isolated original SQL owner and real receipt/transaction, with a synthetic
// official-style UI identity only for this test. Never a production login.
test('original SQLite bank, firm stock and receipt are written exactly once after a rapid duplicate and lost paid response',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:0,rate:50,paused:false});
 const {id}=await guest(env.db,80),wrap=q=>({...q,preview:false,visualReturnScope:scope,me:{...q.me,cid,generation}});
 let latest=wrap(await processWorld(env,id)),release,sends=0,reads=0;
 const ticket=()=>({scope,cid,generation,snapshot:latest,city:0});
 const chosen=cityShopOfferGroups(latest.firms,0).find(q=>q.sector===6).rows.find(q=>q.available);
 assert.ok(chosen);
 const args={firm:chosen.index,price:chosen.price},startingStock=chosen.stock;
 const gate=createCityShopCheckout({current:q=>q.snapshot===latest,isBusy:()=>false,send:command=>{
  sends++;
  return new Promise((resolve,reject)=>{release=async()=>{
   try{
    const actual=await processWorld(env,id,{...command,request:'isolated-city-shop-checkout-001'});
    latest=wrap(actual);reject(Error('isolated response lost after real SQL commit'));
   }catch(e){reject(e)}
  }});
 },refresh:async()=>{reads++;return latest=wrap(await processWorld(env,id))},
 confirmed:(q,result)=>result===latest&&result?.visualReturnScope===q.scope&&result.me.cid===q.cid});
 const before=ticket(),first=gate.purchase(before,args);
 assert.equal(await gate.purchase(before,args),false);assert.equal(sends,1);
 await release();await first;
 assert.equal(gate.phase(ticket()),'verify');
 assert.equal(await gate.purchase(ticket(),args),false);assert.equal(sends,1);
 const charge=env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit;
 assert.equal(charge,80-args.price);assert.equal(latest.firms[args.firm].stock,startingStock-1);
 assert.equal(latest.me.bag[6],1);
 const receipts=env.db.prepare("SELECT delta FROM society_receipts WHERE actor=? AND json_extract(command,'$.type')='shop'").all(id);
 assert.deepEqual(receipts.map(q=>q.delta),[-args.price]);
 await gate.verify(ticket());assert.equal(reads,1);assert.equal(sends,1);
 assert.equal(gate.phase(ticket()),'ready');assert.equal(latest.account.deposit,charge);
 assert.equal(latest.firms[args.firm].stock,startingStock-1);
 assert.equal(env.db.prepare("SELECT count(*) AS n FROM society_receipts WHERE actor=? AND json_extract(command,'$.type')='shop'").get(id).n,1);
});
test('unconfirmed result persists through a failed explicit refresh and previous view does not send a new paid command',async()=>{
 const f=fixture();let latest=f.snapshot(),failRead=true,orders=0,reads=0;
 const ticket=()=>({scope,cid,generation,snapshot:latest,city:0});
 const gate=createCityShopCheckout({current:q=>q.snapshot===latest,isBusy:()=>false,
 send:q=>{orders++;latest=f.apply(q);return {error:'isolated no receipt'}},
 refresh:()=>{reads++;if(failRead)throw Error('isolated read unavailable');return latest=f.snapshot()},
 confirmed:(q,r)=>r===latest&&r?.me?.cid===q.cid});
 const old=ticket();await gate.purchase(old,offer(old,f.j));
 assert.equal(gate.phase(ticket()),'verify');assert.equal(orders,1);
 const beforeRead=ticket();
 await gate.verify(beforeRead);assert.equal(reads,1);assert.equal(gate.phase(ticket()),'verify');
 assert.equal(await gate.purchase(ticket(),offer(ticket(),f.i)),false);
 failRead=false;await gate.verify(ticket());
 assert.equal(reads,2);assert.equal(gate.phase(ticket()),'ready');
 assert.equal(await gate.purchase(beforeRead,offer(beforeRead,f.i)),false);
 assert.equal(orders,1);assert.equal(f.balance,56);
});

test('R958 shared read classification denies checkout on transient or genuine revoked scope, including uncertain receipts',async()=>{
 const source=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
 assert.match(source,/cityShopRoleCurrent=ticket=>mapScopeReadState==='confirmed'&&volunteerCurrent\(ticket\)/);
 assert.match(source,/confirmed:\(ticket,reply\)=>mapScopeReadState==='confirmed'&&reply\?\.me/);
 const f=fixture(),observe=createOverviewScopeGuard();let snapshot=f.snapshot(),state=observe(200,true,scope,true),calls=0,reads=0;
 const ticket=()=>({scope,cid,generation,snapshot,city:0});
 const gate=createCityShopCheckout({current:q=>state==='confirmed'&&q.snapshot===snapshot,isBusy:()=>false,
 send:command=>{calls++;snapshot=f.apply(command);return {error:'missing receipt'}},
 refresh:()=>{reads++;return snapshot=f.snapshot()},
 confirmed:(q,r)=>state==='confirmed'&&r===snapshot&&r?.visualReturnScope===q.scope});
 const first=ticket();state=observe(503,false,null,false);
 assert.equal(state,'transient');assert.equal(await gate.purchase(first,offer(first,f.j)),false);
 state=observe(200,true,scope,true);assert.equal(state,'confirmed');
 await gate.purchase(ticket(),offer(ticket(),f.j));assert.equal(calls,1);
 state=observe(503,false,null,false);assert.equal(await gate.verify(ticket()),false);assert.equal(reads,0);
 state=observe(200,true,scope,true);await gate.verify(ticket());assert.equal(reads,1);
 assert.equal(gate.phase(ticket()),'ready');assert.equal(f.balance,56);
 state=observe(403,false,null,false);assert.equal(state,'rejected');
 state=observe(200,true,scope,true);assert.equal(state,'rejected','old view stays revoked until original session recovery');
 assert.equal(await gate.purchase(ticket(),offer(ticket(),f.i)),false);assert.equal(calls,1);
});
