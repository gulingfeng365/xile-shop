import test from 'node:test';import assert from 'node:assert/strict';
import {playerHousingFixture,syntheticHousingMap,cityId,districtId} from './xl-choice-01-player-housing-fixture.mjs';
import {homeTerm} from '../society/home-market.mjs';
import {choiceReadAuthority as C} from './xl-choice-01-core.mjs';
const id=(n,op='rent')=>'native-home:'+n+':'+op;
test('actual native all 30 city quotes, separate rent/buy, full minimum across pagination, no legal area or generic confirmation fallback',async t=>{
 const m=syntheticHousingMap(),f=await playerHousingFixture(t,{mapReader:m.reader});
 const rent=await f.search('租房',{limit:1});assert(rent.ok&&rent.complete&&rent.nextCursor);assert.equal(rent.matched,30);assert.equal(rent.lowestTotalCost,54);assert.equal(rent.options[0].metrics.areaM2,null);assert.equal(rent.options[0].metrics.bedCapacity,null);
 const next=await f.search('租房',{limit:1,cursor:rent.nextCursor});assert.equal(next.lowestTotalCost,54);
 const buy=await f.search('买房',{limit:100});assert.equal(buy.matched,30);assert.equal(buy.lowestTotalCost,6480);assert(buy.options.every(x=>x.id.endsWith(':buy')&&x.metrics.totalCost%120===0));
 const c=f.interaction('租房',{prepareNativeHousingSelection:undefined,confirmNativeHousingSelection:undefined,confirmSelection:async()=>{throw Error('generic fallback forbidden')}});
 await c.search();c.select(id(0));await c.validate();assert.equal(c.getState().canConfirm,false);await c.confirm();assert.equal(f.debits(f.user).length,0);
 const old=rent.options[0];m.change();assert.equal((await f.validate('租房',old.id,old.version)).ok,false);assert.equal((await f.search('租房',{limit:1,cursor:rent.nextCursor})).code,'cursor-stale');
});
test('actual owner quote set mismatch, omitted independent rights, frozen or insufficient balance never manufactures availability or lowest',async t=>{
 const m=syntheticHousingMap(),f=await playerHousingFixture(t,{mapReader:m.reader});
 f.omitRights(0);let r=await f.search('租房',{limit:100});assert.equal(r.complete,false);assert.equal(r.lowestTotalCost,null);assert.equal(r.options.find(o=>o.id===id(0)).availability,'unknown');
 f.denyRights(0);r=await f.search('租房',{limit:100});assert.equal(r.complete,true);assert.equal(r.options.find(o=>o.id===id(0)).availability,'unavailable');
 f.dropUnit(1);assert.equal((await f.search()).ok,false);f.dropUnit(null);
 f.env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(f.user.id);r=await f.search();assert.equal(r.lowestTotalCost,null);assert(r.options.every(o=>o.availability==='unavailable'));assert.equal(f.debits(f.user).length,0);
 const low=await playerHousingFixture(t,{mapReader:m.reader,deposit:53}),q=await low.search();assert.equal(q.lowestTotalCost,null);assert(q.options.every(o=>o.availability==='unavailable'));assert.equal(low.balance(low.user),53);
});
test('district scope exact original membership; unresolved A old door or empty district does not turn C geometry into supply',async t=>{
 const m=syntheticHousingMap(),f=await playerHousingFixture(t,{mapReader:m.reader,regionId:districtId});
 let r=await f.search();assert.equal(r.matched,30);assert.equal(r.lowestTotalCost,54);
 m.lose(0);r=await f.search();assert.equal(r.matched,29);assert.equal(r.complete,false);assert.equal(r.lowestTotalCost,null);
 f.changeRegion('YD-XL-XLC-DH');r=await f.search();assert.equal(r.matched,0);assert.equal(r.scopeReason,'original-housing-no-native-listing-in-district');assert.equal(r.complete,false);
 f.changeRegion(cityId);r=await f.search();assert.equal(r.matched,30);assert.equal(r.lowestTotalCost,54);assert.equal(f.debits(f.user).length,0);
});
test('real original rent CAS rejects reprice, explicit other native unit settles one debit and old request replay, active lease prevents replacement',async t=>{
 const m=syntheticHousingMap(),f=await playerHousingFixture(t,{mapReader:m.reader}),c=f.interaction();
 await c.search();c.select(id(0));await c.validate();assert(c.getState().canConfirm);
 f.beforeNativeSubmit(async()=>{for(let i=0;i<3;i++)await f.rentOrBuy(f.rivals[i],i+1)});
 await c.confirm();assert.equal(c.getState().confirmed,false);assert.equal(f.commands[0].status!==200,true);assert.equal(f.debits(f.user).length,0);
 await c.search();const offer=c.getState().result.options.find(o=>o.id===id(14));assert(offer.metrics.totalCost>c.getState().result.lowestTotalCost);c.select(offer.id);await c.validate();assert(c.getState().canConfirm);await c.confirm();assert(c.getState().confirmed);
 const state=await f.state(),lease=state.state.people[f.user.id].lease;assert.equal(lease.unit,14);assert.equal(lease.until,state.state.tick+homeTerm);assert.equal(f.debits(f.user).length,1);assert.equal(f.balance(f.user),100000-offer.metrics.totalCost);
 const body=f.commands[1].body,replay=await f.http(f.user,body);assert.equal(replay.status,200);assert.equal((await replay.json()).replay,true);assert.equal(f.debits(f.user).length,1);
 const blocked=await f.search();assert.equal(blocked.matched,0);assert.equal(blocked.scopeReason,'original-housing-existing-lease');
});
test('real original buy CAS rejects competing occupancy; alternate selected lost reply recovers only original receipt, title remains once',async t=>{
 const m=syntheticHousingMap(),f=await playerHousingFixture(t,{mapReader:m.reader}),c=f.interaction('买房');
 await c.search();c.select(id(0,'buy'));await c.validate();f.beforeNativeSubmit(()=>f.rentOrBuy(f.rivals[0],0));await c.confirm();assert(!c.getState().confirmed);assert.equal(f.debits(f.user).length,0);
 await c.search();assert(!c.getState().result.options.some(o=>o.id===id(0,'buy')));const offer=c.getState().result.options.find(o=>o.id===id(1,'buy'));c.select(offer.id);await c.validate();f.loseNextReply();await c.confirm();assert(c.getState().uncertainOutcome);assert(c.getState().canRecoverReceipt);assert(c.getState().nativeReceiptRecovery);assert.equal(f.commands.length,2);assert.equal(f.debits(f.user).length,1);
 await c.confirm();assert.equal(f.commands.length,2);await c.recoverExactReceipt();assert(c.getState().confirmed);assert.equal(f.commands.length,2);
 const state=await f.state();assert.equal(state.state.people[f.user.id].homeTitle.unit,1);assert.equal(state.state.people[f.rivals[0].id].lease.unit,0);assert.equal(f.balance(f.user),100000-offer.metrics.totalCost);
 const blocked=await f.search('买房');assert.equal(blocked.scopeReason,'original-housing-existing-title');assert.equal(blocked.matched,0);
});
test('original role/current rights change during read prevents stale projection; other actor cannot obtain rows',async t=>{
 const m=syntheticHousingMap(),f=await playerHousingFixture(t,{mapReader:m.reader});
 f.afterRead(n=>{if(n===1)f.env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(f.user.id)});assert.equal((await f.search()).ok,false);
 f.afterRead(null);const wrong=await f.adapter.reader.search({domain:'housing',scope:{...f.scope(),actorScope:'other-isolated-role'},query:'租房'},C);assert(!wrong.ok);assert.equal(f.debits(f.user).length,0);
});
test('original frozen account rejects explicit native CAS and actual closed vendor offers no native quotes, not zero housing',async t=>{
 const m=syntheticHousingMap(),f=await playerHousingFixture(t,{mapReader:m.reader}),r=await f.search();
 const x=r.options[0],q={domain:'housing',scope:f.scope(),query:'租房',id:x.id,version:x.version},prepared=await f.api.prepareNativeHousingSelection(q);assert(prepared.ok);
 f.env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(f.user.id);
 const direct=await f.http(f.user,{type:'homeMarket',op:'rent',unit:Number(x.id.split(':')[1]),price:x.metrics.totalCost,revision:0,request:'isolated-native-frozen-owner-denied'});
 assert.notEqual(direct.status,200);assert.equal(f.debits(f.user).length,0);assert.equal((await f.state()).state.people[f.user.id].lease,undefined);
 f.env.db.prepare('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').run(f.user.id);
 const row=f.env.db.prepare("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='9'").get();
 const current=JSON.parse(row.body);current.open=false;f.env.db.prepare("UPDATE society_entities SET body=? WHERE kind='firms' AND entity_id='9'").run(JSON.stringify(current));
 const closed=await f.search();assert.equal(closed.scopeReason,'original-housing-no-current-native-quotes');assert.equal(closed.matched,0);assert.equal(closed.lowestTotalCost,null);assert.equal(f.balance(f.user),100000);
});
