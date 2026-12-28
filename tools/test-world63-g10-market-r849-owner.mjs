import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/world63-g10-market-r849-owner.json',import.meta.url),'utf8'));
const {role,action}=fixture.host;
const syncPrefix=fixture.host.sync+'if(busy)return;requests.push(command);return {ok:true}}';
const seller=()=>({id:5,item:6,price:100,mine:true,bids:[{id:1,price:80,accepted:false}]}),buyer=()=>({id:5,item:6,price:100,mine:false,myBid:{id:1,price:80,accepted:true}});
function setup(modern,{offer=seller(),busy=false,bag={},formal=true}={}){
 const requests=[],commandQueue=[],controls=[],inputs=[],scope='a'.repeat(64),me={cid:'fixture-cid',generation:2,bag,offer:null,stall:false};
 const data={me,paused:false,bargaining:true,offers:[offer]};
 const box={requests,commandQueue,controls,inputs,me,data,world63OwnerPlay:formal,world63ReadOnly:false,busy,tab:5,city:0,
 visualReturnScope:scope,sceneWakeEpoch:1,trafficFocusEpoch:1,sessionRejected:false,visualReturnPending:false,sceneWakePending:false,sceneAsleep:false,dialog:{open:true},document:{hidden:false,body:{hasAttribute:()=>false}},roleGeneration:d=>d?.me?.generation,
 towns:Array(63).fill('测试城'),industries:Array.from({length:12},(_,i)=>({product:'物资'+i})),isMarketStock:()=>false,body:{},notice:{},
 card:()=>({isConnected:true}),el:(root,tag)=>{const i={value:'',setAttribute(_k,v){this.label=v},get valueAsNumber(){return Number(this.value)},reportValidity(){return Number(this.value)>0}};if(tag==='input')inputs.push(i);return i},
 button:(root,label,fn,disabled=false)=>{const b={root,label,fn,disabled};controls.push(b);return b},counter:()=>{}
 };
 vm.createContext(box);vm.runInContext(role+'\n'+action+'\n'+syncPrefix+'\n'+(modern?fixture.host.new:fixture.host.old),box);
 return {box,offer,button:label=>controls.find(b=>b.label===label),input:label=>inputs.find(i=>i.label?.includes(label))};
}

const owner=fixture.owner;
const sha=s=>createHash('sha256').update(s).digest('hex');
assert.equal(sha(owner.bids),'40b1562a8d7805888392d3bc7a0e154971c9e8f93613b313f8cd07f0f55b223c');
const code=owner.pe+owner.bids+owner.p1+owner.F+
  'class d0 extends Error{}'+owner.Y+
  'const U=Array.from({length:12},(_,i)=>({product:"fixture-"+i}));'+
  'function ownerMarket(e,t,n,r){let c=e.people[t],b=0,w="";Y(c&&c.bag);switch(n.type){'+owner.cases+
  'default:throw Error("not a market command")}return c.history.unshift(w),c.history.length=Math.min(12,c.history.length),b}'+
  owner.en+owner.d2+owner.f8+';({ownerMarket,d2,F8})';
const {ownerMarket,d2,F8}=vm.runInNewContext(code);
const plain=x=>JSON.parse(JSON.stringify(x));
function database(){
 const sql=new DatabaseSync(':memory:');
 sql.exec('PRAGMA foreign_keys=ON;');
 for(const object of fixture.schema)sql.exec(object.sql);
 const api={prepare(q){const bind=(...args)=>{const statement=sql.prepare(q);return {
   first:async()=>statement.get(...args),all:async()=>({results:statement.all(...args)}),run:()=>statement.run(...args)
 }};return {bind,...bind()}},async batch(commands){sql.exec('BEGIN IMMEDIATE');try{for(const c of commands)c.run();sql.exec('COMMIT')}catch(e){sql.exec('ROLLBACK');throw e}}};
 for(const [id,deposit] of [['seller',100],['buyer',200],['buyer2',200],['poor',30]]){
  sql.prepare('INSERT INTO users(id,username,password_salt,password_hash,balance,created_at) VALUES(?,?,?,?,?,?)').run(id,id,'fixture-not-a-credential','fixture-not-a-credential',0,'fixture');
  sql.prepare('INSERT INTO bank_accounts(user_id,deposit,card_token,frozen,created_at,npc_principal_key) VALUES(?,?,?,?,?,NULL)').run(id,deposit,'fixture-card-'+id,0,'fixture');
 }
 const state={now:100000,tick:0,nextSale:5,people:Object.fromEntries(['seller','buyer','buyer2','poor'].map(t=>[t,{bag:t==='seller'?{6:2}:{},history:[]}]))};
 // Persist an isolated fixture baseline through the exact F8 owner serializer.
 return api.batch(F8(api,state,1)).then(()=>({sql,api,
  async read(){return await d2(api)},
  async reserve(actor,command){
   const snapshot=await d2(api);
   const prior=await api.prepare(owner.receiptSql).bind(actor,command.request).first();
   if(prior){assert.equal(prior.command,JSON.stringify(command),'request-id reused with different command');assert.ok(snapshot.version>=prior.version);return {replay:true};}
   let sale;
   const amount=ownerMarket(snapshot.state,actor,command,(K,Y0,n1)=>{sale={actor:K,amount:Y0,offer:n1}});
   const version=snapshot.version+1,u=snapshot.state.now;
   return {replay:false,amount,sale,commit:()=>api.batch([
    api.prepare(owner.insertSql).bind(actor,command.request,JSON.stringify(command),amount,version,u),
    ...(sale?[api.prepare(owner.insertSql).bind(sale.actor,'sale:'+version,'sale',sale.amount,version,u)]:[]),
    ...F8(api,snapshot.state,version,snapshot.previous)])};
  },
  async execute(actor,command){const result=await this.reserve(actor,command);if(!result.replay)await result.commit();return result},
  bank(actor){return sql.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(actor).deposit},
  receipts(){return sql.prepare('SELECT actor,request_id,command,delta,version FROM society_receipts ORDER BY version,actor').all().map(plain)},
  async snapshot(){return JSON.stringify([plain(await d2(api)),this.receipts(),sql.prepare('SELECT user_id,deposit,frozen FROM bank_accounts ORDER BY user_id').all()])},
  close(){sql.close()}
 }));
}
const payload=(x,request)=>({...plain(x),request});
const saleCommand={type:'sell',item:6,price:100,request:'sell-1'};
const bidCommand={type:'offerBargain',sale:5,previousPrice:100,price:80,request:'bid-1'};
const acceptance={type:'acceptBargain',sale:5,previousPrice:100,price:80,bid:1,request:'accept-1'};
const purchase={type:'purchase',sale:5,price:80,bid:1,request:'purchase-1'};
test('exact R849 stale button and old busy queue reproduction; new current actor and bid checks reject before sync',async()=>{
 const old=setup(false);old.offer.price=120;old.input('新单价').value=110;await old.button('保存新价格').fn();assert.equal(old.box.requests[0].previousPrice,120);
 const modern=setup(true);modern.offer.price=120;modern.input('新单价').value=110;assert.equal(modern.button('保存新价格').fn(),false);assert.equal(modern.box.requests.length,0);
 const oldBusy=setup(false,{offer:{id:5,item:6,price:100,mine:false},busy:true});oldBusy.input('还价单价').value=80;oldBusy.button('提交还价').fn();assert.equal(oldBusy.box.commandQueue.length,1);
 const busy=setup(true,{offer:{id:5,item:6,price:100,mine:false},busy:true});busy.input('还价单价').value=80;assert.equal(busy.button('提交还价').fn(),false);assert.equal(busy.box.commandQueue.length,0);
 for(const change of [s=>{s.box.data.me.generation=3},s=>{s.offer.bids[0].accepted=true},s=>{s.box.data.offers.push({...s.offer})},s=>{s.box.document.hidden=true},s=>{s.button('同意 80 联邦币还价').root.isConnected=false}]){const s=setup(true);change(s);assert.equal(s.button('同意 80 联邦币还价').fn(),false);assert.equal(s.box.requests.length,0)}
});
test('current UI + actual owner: sell/bargain/accept/purchase, exact receipts and inventory conservation, replay unchanged',async()=>{
 const db=await database();try{
 const s=setup(true,{bag:{6:2}});s.input('挂单单价').value=100;await s.button('上架一份').fn();assert.deepEqual(plain(s.box.requests[0]),{type:'sell',item:6,price:100});await db.execute('seller',payload(s.box.requests[0],'sell-1'));
 const b=setup(true,{offer:{id:5,item:6,price:100,mine:false}});b.input('还价单价').value=80;await b.button('提交还价').fn();await db.execute('buyer',payload(b.box.requests[0],'bid-1'));
 const v=setup(true);await v.button('同意 80 联邦币还价').fn();await db.execute('seller',payload(v.box.requests[0],'accept-1'));
 assert.equal(db.bank('seller'),100);assert.equal(db.bank('buyer'),200);
 const p=setup(true,{offer:buyer()});await p.button('按议价 80 联邦币买下').fn();await db.execute('buyer',payload(p.box.requests[0],'purchase-1'));
 const f=await db.read();assert.equal(f.state.people.seller.bag[6],1);assert.equal(f.state.people.seller.offer,undefined);assert.equal(f.state.people.buyer.bag[6],1);assert.equal(db.bank('seller'),180);assert.equal(db.bank('buyer'),120);
 assert.deepEqual(db.receipts().map(r=>r.delta),[0,0,0,-80,80]);
 const old=await db.snapshot();assert.equal((await db.execute('buyer',purchase)).replay,true);assert.equal(await db.snapshot(),old);
 await assert.rejects(db.execute('buyer',{...purchase,price:81}),/request-id reused/);assert.equal(await db.snapshot(),old);
 }finally{db.close()}
});
test('stale competing direct buyer candidates: real society_guard rejects second version, no duplicate debit or stock',async()=>{
 const db=await database();try{await db.execute('seller',saleCommand);
 const first=await db.reserve('buyer',{type:'purchase',sale:5,price:100,request:'race-a'});
 const second=await db.reserve('buyer2',{type:'purchase',sale:5,price:100,request:'race-b'});
 assert.equal(first.amount,-100);assert.equal(second.amount,-100);await first.commit();const settled=await db.snapshot();await assert.rejects(second.commit(),/society_conflict/);assert.equal(await db.snapshot(),settled);
 await assert.rejects(db.execute('buyer2',{type:'purchase',sale:5,price:100,request:'race-b'}));assert.equal(db.bank('buyer2'),200);
 const f=await db.read();assert.equal(f.state.people.buyer.bag[6],1);assert.equal(f.state.people.buyer2.bag[6],undefined);assert.equal(db.bank('seller'),200);assert.equal(db.bank('buyer'),100);
 }finally{db.close()}
});
test('actual bank guard: insufficient buyer and frozen seller abort complete atomic sale including buyer receipt',async()=>{
 const db=await database();try{await db.execute('seller',saleCommand);const before=await db.snapshot();await assert.rejects(db.execute('poor',{type:'purchase',sale:5,price:100,request:'poor-attempt'}),/society_bank/);assert.equal(await db.snapshot(),before);
 db.sql.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run('seller');const frozen=await db.snapshot();await assert.rejects(db.execute('buyer',{type:'purchase',sale:5,price:100,request:'frozen-attempt'}),/society_bank/);assert.equal(await db.snapshot(),frozen);
 assert.equal(db.bank('buyer'),200);assert.equal((await db.read()).state.people.seller.offer.price,100);assert.equal(db.receipts().length,1);
 }finally{db.close()}
});
test('actual CAS: accepted bid stale after reprice; stale reprice denied; valid withdraw restores exactly one item',async()=>{
 const db=await database();try{await db.execute('seller',saleCommand);await db.execute('buyer',bidCommand);await db.execute('seller',acceptance);
 const fresh=setup(true,{offer:{...seller(),bids:[{id:1,price:80,accepted:true}]}});fresh.input('新单价').value=120;await fresh.button('保存新价格').fn();await db.execute('seller',payload(fresh.box.requests[0],'reprice-1'));
 const old=await db.snapshot();await assert.rejects(db.execute('buyer',purchase));await assert.rejects(db.execute('seller',{type:'repriceOffer',sale:5,previousPrice:100,price:90,request:'stale-change'}));assert.equal(await db.snapshot(),old);
 const w=setup(true,{offer:{id:5,item:6,price:120,mine:true,bids:[]}});await w.button('撤单').fn();await db.execute('seller',payload(w.box.requests[0],'withdraw-1'));const f=await db.read();assert.equal(f.state.people.seller.offer,undefined);assert.equal(f.state.people.seller.bag[6],2);assert.equal(db.bank('seller'),100);
 }finally{db.close()}
});
test('preview unchanged; actual source candidate includes guard and no new financial owner path',async()=>{
 const t=setup(true,{formal:false});t.offer.price=120;t.input('新单价').value=110;await t.button('保存新价格').fn();assert.equal(t.box.requests[0].previousPrice,120);
 assert.match(fixture.host.new,/playerMarketGate/);assert.doesNotMatch(fixture.host.old,/playerMarketGate/);
 assert.equal(fixture.proofCounts.assets-fixture.proofCounts.unchangedAssets,3);assert.equal(fixture.proofCounts.modules-fixture.proofCounts.unchangedModules,1);assert.equal(fixture.proofCounts.productionWrite,0);
});
