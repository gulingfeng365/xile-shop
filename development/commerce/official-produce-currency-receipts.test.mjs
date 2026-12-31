import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../society/preview.mjs';
import {processWorld} from '../society/worker.mjs';
import {create} from '../society/model.mjs';
import {newBlankPlayer} from '../society/player-shape.mjs';
import {address,shiftMs} from '../../site/city2d-jobs.js';
import {counters} from '../../site/city2d-market.js';
import {streetStops} from '../../site/city2d-geometry.js';
const oldHistory='历史采购 · 7 元'; // existing stored prior receipt text, never rewrite
async function fixture(t){
 const env=sandbox();t.after(()=>env.db.close());const {id}=await guest(env.db,1000),now=shiftMs*1000;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 const state=create(now);state.people[id]={...newBlankPlayer(),history:[oldHistory]};
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));let serial=0;
 const at=({room,x,y})=>env.db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(id,'fixture-currency-receipt',room,x,y,0,Date.now());
 const read=()=>processWorld(env,id),send=(args,spot)=>{if(spot)at(spot);return processWorld(env,id,{...args,request:'isolated-currency-receipt-'+(++serial)})};
 const buy=row=>send({type:'produce',op:'buy',city:row.city,index:row.index,item:row.item,price:row.price},{room:address(row.city,10).id+':1',x:counters[row.index].x,y:counters[row.index].y});
 const bank=()=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit;
 const receipts=()=>env.db.prepare("SELECT delta,json_extract(command,'$.op') AS op FROM society_receipts WHERE actor=? AND json_extract(command,'$.type')='produce' ORDER BY rowid").all(id).map(q=>[q.op,q.delta]);
 return {read,send,buy,bank,receipts};
}
test('actual new original produce transaction message uses federal coins but exact original amount, inventory and existing older history remain',async t=>{
 const f=await fixture(t),before=await f.read(),row=before.bazaars[0].find(q=>q.available),after=await f.buy(row);
 assert.equal(after.me.history[0],'买到'+row.item+' · '+row.price+' 联邦币');
 assert.ok(after.me.history.includes(oldHistory));assert.equal(after.me.basket[row.item],1);
 assert.equal(f.bank(),1000-row.price);assert.deepEqual(f.receipts(),[['buy',-row.price]]);
 const saved=await f.read();assert.equal(saved.me.history[0],after.me.history[0]);assert.ok(saved.me.history.includes(oldHistory));assert.deepEqual(f.receipts(),[['buy',-row.price]]);
});
test('actual new original shared wheat purchase still transfers exactly 12 and increments one unit; only the new story/history uses federal coins',async t=>{
 const f=await fixture(t),s=await f.read();await f.send({type:'shop',firm:10,price:s.firms[10].price});
 const [x,y]=streetStops.home;await f.send({type:'stall',op:'open',item:10,amount:1,price:500},{room:'street',x,y});
 let q=await f.read();const row=q.bazaars[0][0];await f.buy(row);await f.buy(row);q=await f.read();assert.equal(q.me.marketBonds[row.index],2);assert.equal(q.me.stall.left,1);const balance=f.bank();
 const args={type:'produce',op:'partner',city:0,index:row.index,item:row.item,price:row.price},spot={room:address(0,10).id+':1',x:counters[row.index].x,y:counters[row.index].y};const after=await f.send(args,spot);
 assert.equal(after.me.stall.left,2);const expected=row.name+'帮你拼单，12 联邦币购入一份小麦';assert.equal(after.me.stall.story,expected);assert.equal(after.me.history[0],expected);assert.ok(after.me.history.includes(oldHistory));
 assert.equal(f.bank(),balance-12);assert.equal(f.receipts().at(-1)[1],-12);
 await assert.rejects(f.send(args,spot),/每班限一次拼单/);assert.equal(f.bank(),balance-12);assert.equal((await f.read()).me.stall.left,2);
});
test('exact production compiled return-expression old/new anchors preserve identical amounts and story assignment',()=>{
 const delta=JSON.parse(readFileSync(new URL('./official-produce-currency-receipts-r1051-exact-delta.json',import.meta.url)));
 assert.equal(delta.roundTrip,true);const h=delta.liveHunks;assert.equal(h.length,2);
 const u={price:7,item:'苹果',name:'隔离原摊主'};
 const evalAnchor=(q,b)=>Function('u','b','return '+q)(u,b);
 const a={},b={};assert.deepEqual(evalAnchor(h[0].old,a),[-7,'买到苹果 · 7 元']);assert.deepEqual(evalAnchor(h[0].new,b),[-7,'买到苹果 · 7 联邦币']);
 assert.deepEqual(evalAnchor(h[1].old,a),[-12,u.name+'帮你拼单，12 元购入一份小麦']);assert.deepEqual(evalAnchor(h[1].new,b),[-12,u.name+'帮你拼单，12 联邦币购入一份小麦']);
 assert.equal(a.story,u.name+'帮你拼单，12 元购入一份小麦');assert.equal(b.story,u.name+'帮你拼单，12 联邦币购入一份小麦');
});
