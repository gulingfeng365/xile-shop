import test from 'node:test';import assert from 'node:assert/strict';
import {playerBusWaitingFixture} from './xl-choice-01-player-bus-waiting-fixture.mjs';
import {playerBusWaitingQuery,readOriginalPaidWaitingReceipt,playerBusWaitingAuthority as A} from './xl-choice-01-player-bus-waiting.mjs';
import {createChoiceReader,choiceReadAuthority as C} from './xl-choice-01-core.mjs';
import {F} from './xl-choice-01-original-transit-fixture.mjs';
const current6='paid-bus:apricot-city-v2/6/0',alt1='static-pair:apricot-city-v2/1/0',current1='paid-bus:apricot-city-v2/1/0';
test('actual original exact same platform five line surveys, only existing wait offer, no automatic switch/quote/seat, original CAS and read-only receipt',async t=>{
 const f=await playerBusWaitingFixture(t),before=f.totals(),offers=f.count('bus_wait_offer');
 assert.match(f.source.sourceDigest,/^[a-f0-9]{64}$/);assert.equal(new Set(f.source.rows.map(x=>x.pathDigest)).size,1);assert(f.source.sourceComplete);assert.equal(f.source.rows.length,5);
 assert.deepEqual(f.source.rows.map(x=>x.lineKey),[1,2,4,5,6].map(n=>'apricot-city-v2/'+n));assert(f.source.rows.every(x=>x.staticLegMetres===603.6793169905326&&x.verifiedSamePlatformPair));
 let r=await f.search({limit:1});assert(r.ok&&r.nextCursor);assert.equal(r.matched,5);assert.equal(r.complete,false);assert.equal(r.lowestTotalCost,null);assert.equal(r.options[0].id,current6);assert.equal(r.options[0].availability,'unknown');assert.equal(r.options[0].metrics.totalCost,2);assert.equal(r.options[0].metrics.durationMs,null);
 const next=await f.search({limit:1,cursor:r.nextCursor});assert.equal(next.lowestTotalCost,null);assert.equal(next.options[0].source,'original-apricot-static-pair-review');
 await f.door();r=await f.search();assert.equal(r.options.find(x=>x.id===current6).availability,'available');assert(r.options.filter(x=>x.id!==current6).every(x=>x.availability==='unknown'&&x.metrics.totalCost===null&&x.metrics.durationMs===null&&x.metrics.rideMetres===null&&x.routeStatus==='static-only'));assert.equal(f.count('bus_wait_offer'),offers);
 f.sql.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(f.a.uid);let frozen=await f.search();assert.equal(frozen.options.find(x=>x.id===current6).reason,'paid-waiting-buyer-budget-unavailable');assert.equal(frozen.options.find(x=>x.id===current6).availability,'unavailable');assert.deepEqual(f.totals(),before);f.sql.prepare('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').run(f.a.uid);
 const readNo=f.contextReads();f.afterContext(n=>{if(n===readNo+2)f.sql.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(f.a.uid)});assert.equal((await f.search()).ok,false);f.afterContext(null);f.sql.prepare('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').run(f.a.uid);
 console.log(JSON.stringify({originalStaticPairSourceDigest:f.source.sourceDigest,actualSharedPathDigest:f.source.rows[0].pathDigest,sourceRoutes:f.source.rows.length,staticSurveyColdMs:f.compileMs}));
 const fake=f.interaction({preparePaidWaitingSelection:undefined,confirmPaidWaitingSelection:undefined,confirmSelection:async()=>{throw Error('generic fallthrough forbidden')}});await fake.search();fake.select(current6);await fake.validate();assert(!fake.getState().canConfirm);await fake.confirm();
 const c=f.interaction();await c.search();c.select(alt1);await c.validate();assert(!c.getState().canConfirm);await c.confirm();assert.equal(f.count('bus_wait_offer'),offers);assert.equal((await f.state()).route,f.route);
 c.select(current6);await c.validate();assert(c.getState().canConfirm);await f.fare(3);await c.confirm();assert.equal(f.attempts.length,0);assert.deepEqual(f.totals(),before);assert.equal(f.count('bus_wait_offer'),offers);
 r=await f.search();assert.equal(r.options.find(x=>x.id===current6).metrics.totalCost,null);assert.equal(r.options.find(x=>x.id===current6).reason,'original-active-wait-no-current-offer');
 await f.explicitQuote();await c.search();c.select(current6);await c.validate();f.beforeNativeSubmit(()=>f.fare(4));await c.confirm();assert.equal(f.attempts.length,1);assert.equal(f.attempts[0].result.ok,false);assert.deepEqual(f.totals(),before);
 await f.explicitQuote();await c.search();assert.equal(c.getState().result.options.find(x=>x.id===current6).metrics.totalCost,4);c.select(current6);await c.validate();f.loseNextReply();f.time(f.base+2080);await c.confirm();assert(c.getState().uncertainOutcome&&c.getState().paidReceiptRecovery&&c.getState().canRecoverReceipt);assert.equal(f.attempts.length,2);assert.deepEqual(f.totals(),[96,4,1,1,2,1]);
 await c.confirm();assert.equal(f.attempts.length,2);await c.recoverExactReceipt();assert(c.getState().confirmed);assert.equal(f.attempts.length,2);
 const exact=f.attempts[1].body,rc=await readOriginalPaidWaitingReceipt({request:F.req(f.a.token),env:f.env,scope:await f.scope(),command:exact},A);assert.equal(rc.amount,4);assert.equal(rc.receipt,f.attempts[1].result.leaseId);
 assert.equal(await readOriginalPaidWaitingReceipt({request:F.req(f.b.token),env:f.env,scope:await f.scope(),command:exact},A),null);
 f.recreate();const replay=await f.ticket(f.newToken,exact);assert(replay.ok&&replay.replay);assert.deepEqual(f.totals(),[96,4,1,1,2,1]);
 const protectedTrip=await f.search();assert(protectedTrip.ok);assert.equal(protectedTrip.matched,0);assert.equal(protectedTrip.scopeReason,'original-current-trip-protected');
});
test('two actual original line tariffs sequentially selected through exact original wait, earlier quote invalid after explicit switch, never two concurrently available',async t=>{
 const f=await playerBusWaitingFixture(t,{numbers:[1,6]}),old=f.getQuote(),before=f.totals(),offers=f.count('bus_wait_offer');
 await f.fare(1,'apricot-city-v2/1');let r=await f.search();assert.equal(r.options.find(x=>x.id===current6).metrics.totalCost,2);assert.equal(r.options.find(x=>x.id===alt1).metrics.totalCost,null);
 const oldRow=r.options.find(x=>x.id===current6);const c=f.interaction();await c.search();c.select(alt1);await c.validate();await c.confirm();assert.equal((await f.state()).route,f.route);assert.equal(f.count('bus_wait_offer'),offers);
 // Only the caller's explicit original wait operation changes the route.
 f.time(f.base+2050);const changed=await f.ownerHandle({op:'wait',route:'apricot-city-v2/1/0',sequence:3});assert(changed.ok,JSON.stringify(changed));assert.equal(changed.from,old.from);assert.equal(changed.to,old.to);
 r=await f.search();assert.equal(r.options.find(x=>x.id===current1).metrics.totalCost,null);assert.equal(r.options.find(x=>x.id===current1).reason,'original-active-wait-no-current-offer');assert.equal(f.count('bus_wait_offer'),offers);
 assert.equal((await f.validate(oldRow.id,oldRow.version)).ok,false);
 const q=await f.explicitQuote('apricot-city-v2/1/0',3);assert.equal(q.amount,1);assert.equal(q.from,old.from);assert.equal(q.to,old.to);
 r=await f.search();assert.equal(r.options.find(x=>x.id===current1).metrics.totalCost,1);assert.equal(r.options.find(x=>x.id==='static-pair:apricot-city-v2/6/0').metrics.totalCost,null);assert.equal(r.lowestTotalCost,null);assert.equal(r.options.filter(x=>x.metrics.totalCost!==null).length,1);
 const rejected=await f.ticket(f.a.token,{op:'confirm',route:old.route,sequence:old.sequence,offer:old.offer});assert.equal(rejected.ok,false);assert.equal(rejected.code,'waiting-intent-changed');assert.deepEqual(f.totals(),before);
 assert.equal(f.count('bus_wait_offer'),offers+1);
 f.time(f.base+35000);r=await f.search();assert.equal(r.scopeReason,'original-active-wait-no-current-offer');assert.equal(r.matched,5);assert.equal(r.options.find(x=>x.id===current1).metrics.totalCost,null);assert.equal(f.count('bus_wait_offer'),offers+1);assert.deepEqual(f.totals(),before);
 console.log(JSON.stringify({actualSharedOriginalPair:[q.from,q.to],bothOriginalTariffsExplicitSequential:[old.amount,q.amount],oldWaitRejected:rejected.code,simultaneousCurrentQuotedRoutes:1,staticOtherRoutes:4,actualFarePaid:0,actualTicketCount:0}));
});

test('static original bus source cannot be promoted to available price, current traversal or duration by a malformed projection',async()=>{
 const scope={epochId:'isolated-static-source-policy',worldVersion:1,worldMs:100,regionId:'fixture',actorScope:'isolated-role'};
 const row={id:'static-pair:apricot-city-v2/1/0',version:'fixture-static',source:'original-apricot-static-pair-review',label:'original static pair',scope,updatedAt:100,expiresAt:200,availability:'available',routeStatus:'current-verified',reason:'paid-waiting-quote',metrics:{totalCost:1,durationMs:2,rideMetres:3,staticRouteMetres:4}};
 const reader=createChoiceReader({readSnapshot:async({query})=>({authorized:true,scope,query,complete:true,version:'static',options:[row]}),readCurrentOption:async()=>({authorized:true,option:row})},C);
 const r=await reader.search({domain:'transport',scope,query:'static'},C);assert.equal(r.lowestTotalCost,null);assert.equal(r.options[0].availability,'unknown');assert.equal(r.options[0].routeStatus,'unverified');assert.equal(r.options[0].metrics.totalCost,null);assert.equal(r.options[0].metrics.durationMs,null);assert.equal(r.options[0].metrics.rideMetres,null);assert.equal(r.options[0].confirmationPolicy,'review-only');
});
