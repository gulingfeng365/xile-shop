import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sandbox} from './preview.mjs';
import {quoteCar,secondHand} from '../../site/city2d-fleet.js';
import {testMembers} from './world63-family-mobility-fixture.mjs';
import {settleFamilyTrade,familyTradeAuthority} from './world63-family-mobility.mjs';
import {createFamilyCheckout} from './world63-family-mobility-checkout.mjs';
import {checkoutFixture,privateBay} from './world63-family-mobility-checkout-fixture.mjs';

const invoice=quoteCar(1);
async function scene(t){
 const dir=mkdtempSync(join(tmpdir(),'family-checkout-')),path=join(dir,'world.sqlite');
 const a=sandbox(path),b=sandbox(path);
 t.after(()=>{a.db.close();b.db.close();rmSync(dir,{recursive:true,force:true})});
 return {a,b,...await checkoutFixture(a)};
}

test('only a verified closed household period, licensed user, trip gap, dealer and specific legal parking right can produce a quote',async t=>{
 const {a,service,context,balance,title,count,change}=await scene(t);
 assert.equal(createFamilyCheckout({readBasis(){}}),null);
 const q=await context(),quote=async()=>service.quote(a.XILE_DB,q);
 const result=await quote();
 assert.equal(result.type,'purchase-candidate',result.reason);
 assert.deepEqual(Object.keys(result.quote).sort(),['condition','monthlyCost','name','ref','total']);
 assert.equal(result.quote.total,invoice.total);
 assert.equal(result.quote.monthlyCost,240+Math.ceil((invoice.insurance+invoice.service)/12));
 for(const alter of [
  r=>r.verified=false,r=>r.fence='unbound',r=>r.members.pop(),r=>r.worldVersion++,
  r=>r.period.model=true,r=>r.period.periodComplete=false,r=>r.period.receipts[0].committed=false,
  r=>r.period.receipts.push({...r.period.receipts[0]}),r=>r.period.receipts[0].cid='another',
  r=>r.budget.cashLimit=invoice.total,r=>r.budget.monthlyEssential=5000,r=>r.budget.protectedReserve=490000,
  r=>r.need.tripsCoveredByCurrentFleet=30,r=>r.need.tripsCoveredByAlternatives=30,
  r=>r.driver.licensed=false,r=>r.driver.until=r.worldMs,r=>r.offers[0].stockVerified=false,
  r=>r.offers[0].right.verified=false,r=>r.offers[0].right.householdId='moved',
  r=>r.offers[0].right.pose={...privateBay,x:0},r=>r.offers[0].operatingEstimateRef=null,
  r=>r.offers[0].model=-1,r=>r.offers[0].listing=22
 ]){
  change(alter);
  assert.equal((await quote()).type,'no-purchase',String(alter));
 }
 change(()=>{});
 assert.equal((await service.quote(a.XILE_DB,{...q,peers:[privateBay]})).quote,null);
 assert.equal(balance(),500000);assert.equal(count(),0);assert.equal(title(),null);
});

test('a confirmed quote posts once, reload and retries survive later sale, the used car retains its original identity',async t=>{
 const {a,b,service,context,balance,title,count,draft,change}=await scene(t);
 const q=await context(),token=await draft(q);
 const send=(db=a.XILE_DB,input=token,ctx=q)=>service.confirm(db,ctx,input);
 for(const input of [{...token,price:1},{...token,model:7},{...token,householdId:q.householdId},{quoteRef:'a'.repeat(64)}])
  await assert.rejects(send(a.XILE_DB,input));
 await assert.rejects(send(a.XILE_DB,token,{...q,consent:false}));
 change(r=>r.budget.revision++);
 await assert.rejects(send());
 change(()=>{});
 assert.equal(count(),0);assert.equal(balance(),500000);
 const results=await Promise.all([send(),send(b.XILE_DB)]);
 assert.deepEqual(results.map(r=>r.replayed).sort(),[false,true]);
 assert.equal(count(),1);assert.equal(balance(),500000-invoice.total);
 const original=title();
 assert.equal(original.vehicleParking.kind,'depot');
 assert.notDeepEqual(original.vehicleParking.pose,privateBay);
 const sale=await settleFamilyTrade(b.XILE_DB,await context(),{type:'sellCar',plate:original.plate,minimum:0},familyTradeAuthority);
 assert.equal(title(),null);
 const before=balance();
 assert.equal(before,500000-invoice.total+sale.delta);
 assert.equal((await send()).replayed,true);
 assert.equal(balance(),before);assert.equal(title(),null);
 await assert.rejects(send(a.XILE_DB,{quoteRef:'b'.repeat(64)}),/订单号/);
 const lot=JSON.parse(a.db.prepare('SELECT body FROM society_world').get().body).districts[0].preowned[0];
 assert.equal(lot.vehicleInstanceId,original.vehicleInstanceId);
 const buyer=await context(2);
 change(r=>{
  r.budget.revision++;r.need.slot='new-service-after-sale';
  r.offers[0].right.ref='parking-right-2';
  r.offers.push({...r.offers[0],stockRef:'dealer-used',listing:lot.listing});
 });
 const quote=(await service.quote(a.XILE_DB,buyer)).quote;
 assert.equal(quote.condition,'used');
 assert.equal(quote.total,secondHand(lot,buyer.worldMs).total);
 await service.confirm(b.XILE_DB,buyer,{quoteRef:quote.ref});
 assert.equal(count(),2);assert.equal(balance(2),500000-quote.total);
 const next=title(2);
 assert.deepEqual(next.vehicleParking.pose,original.vehicleParking.pose);
 assert.equal(next.vehicleInstanceId,original.vehicleInstanceId);
 assert.equal(next.plate,original.plate);
});

test('a concurrent bank edit after the quote rolls back the posting and title, acknowledgement loss recovers the same receipt',async t=>{
 const {a,b,service,context,balance,title,count,draft,head,ids}=await scene(t);
 const q=await context(),token=await draft(q);
 const inj=f=>({prepare:sql=>a.XILE_DB.prepare(sql),batch:f});
 const set=sql=>b.db.prepare(sql+' WHERE user_id=?').run(ids[0]);
 const pay=db=>service.confirm(db,q,token);
 await assert.rejects(pay(inj(rows=>{
  set('UPDATE bank_accounts SET frozen=1');
  return a.XILE_DB.batch(rows);
 })),/society_bank/);
 assert.equal(balance(),500000);assert.equal(count(),0);
 assert.equal((await service.quote(a.XILE_DB,q)).quote,null);
 set('UPDATE bank_accounts SET frozen=0');
 await assert.rejects(pay(inj(rows=>{
  set('UPDATE bank_accounts SET deposit='+(invoice.total+1));
  return a.XILE_DB.batch(rows);
 })),/NOT NULL/);
 assert.equal(title(),null);assert.equal(count(),0);assert.equal(balance(),invoice.total+1);
 assert.equal(head().worldVersion,q.worldVersion);
 assert.equal(a.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=? AND request_id=?').get(q.uid,q.request).n,0);
 set('UPDATE bank_accounts SET deposit=500000');
 const saved=await pay(inj(async rows=>{await a.XILE_DB.batch(rows);throw Error('acknowledgement lost')}));
 assert.equal(saved.replayed,true);
 assert.equal(balance(),500000-invoice.total);assert.equal(count(),1);
 assert.equal((await pay(b.XILE_DB)).version,q.worldVersion+1);
 assert.equal((await pay(b.XILE_DB)).replayed,true);
 assert.throws(()=>a.db.exec('DELETE FROM world63_family_vehicle_checkout_v1'),/history/);
 assert.throws(()=>a.db.exec('INSERT OR REPLACE INTO world63_family_vehicle_checkout_v1 SELECT * FROM world63_family_vehicle_checkout_v1'),/history/);
});

test('two household payers at different dealers cannot spend one budget, need or parking approval twice',async t=>{
 const {a,b,service,context,balance,title,count,draft,change}=await scene(t);
 change(r=>r.offers[0].right.ref='parking-'+r.city);
 const q=[await context(0),await context(1)],tokens=await Promise.all(q.map(draft));
 assert.notEqual(tokens[0].quoteRef,tokens[1].quoteRef);
 const attempts=await Promise.allSettled(q.map((ctx,i)=>service.confirm([a,b][i].XILE_DB,ctx,tokens[i])));
 assert.equal(attempts.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(balance(0)+balance(1),1000000-invoice.total);
 const i=attempts.findIndex(r=>r.status==='rejected');
 assert.equal(title(i),null);
 const other=await context(i);
 await assert.rejects(service.confirm(a.XILE_DB,other,tokens[i]));
 const inspect=async fn=>{
  change(fn);
  assert.equal((await service.quote(b.XILE_DB,other)).reason,'already-settled');
 };
 await inspect(r=>{r.need.slot='distinct';r.offers[0].right.ref='fresh'});
 await inspect(r=>{r.budget.revision++;r.offers[0].right.ref='fresh'});
 await inspect(r=>{r.budget.revision++;r.need.slot='distinct';r.offers[0].right.ref='parking-'+(1-other.city)});
 assert.equal(count(),1);assert.equal(balance(i),500000);
});

test('a move even without a clock tick prevents checkout on the old household evidence',async t=>{
 const {a,service,context,balance,title,count,draft,event}=await scene(t);
 const q=await context(),token=await draft(q);
 const db={prepare:sql=>a.XILE_DB.prepare(sql),async batch(statements){
  await event(testMembers[1],'household',{householdId:'moved'});
  return a.XILE_DB.batch(statements);
 }};
 await assert.rejects(service.confirm(db,q,token),/NOT NULL/);
 assert.equal(title(),null);assert.equal(count(),0);assert.equal(balance(),500000);
 await assert.rejects(service.confirm(a.XILE_DB,q,token),/变化/);
});

test('a distant parked fleet permits checkout but late occupation of the future home bay stops the debit',async t=>{
 const {a,b,service,context,balance,count,title,draft}=await scene(t);
 a.db.exec(`WITH RECURSIVE rows(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM rows WHERE n<400)
  INSERT INTO society_entities(kind,entity_id,revision,body)
  SELECT 'people','index-only-'||n,2,json_object('caravan',json_object('city',0,
    'vehicleParking',json_object('key','far-'||n,'pose',json_object('x',100000000+n*100,'y',-100)))) FROM rows`);
 const q=await context(),token=await draft(q);
 const update=b.db.prepare("UPDATE society_entities SET body=json_set(body,'$.caravan.vehicleParking.pose',json(?)) WHERE entity_id='index-only-1'");
 update.run(JSON.stringify({...privateBay,x:privateBay.x-1}));
 assert.equal((await service.quote(a.XILE_DB,q)).quote,null);
 await assert.rejects(service.confirm(a.XILE_DB,q,token));
 assert.equal(count(),0);assert.equal(title(),null);assert.equal(balance(),500000);
 update.run(JSON.stringify({x:100000100,y:-100}));
 await service.confirm(a.XILE_DB,q,token);
 assert.equal(count(),1);assert.equal(balance(),500000-invoice.total);
});

test('only in-flight duplicates share verification, failures do not poison later retries',async t=>{
 const {a,context,service,draft,change,balance,count}=await scene(t);
 const q=await context(),input=await draft(q);
 let calls=0;
 const burst=()=>Promise.allSettled(Array.from({length:4},()=>service.confirm(a.XILE_DB,q,input)));
 change(r=>{calls++;r.budget.protectedReserve=500000});
 assert.ok((await burst()).every(v=>v.status==='rejected'));
 assert.equal(calls,1);assert.equal(count(),0);
 change(()=>{calls++});
 const finished=await burst();
 assert.equal(calls,2);
 assert.deepEqual(finished.map(v=>v.value.replayed),[false,true,true,true]);
 assert.equal(count(),1);assert.equal(balance(),500000-invoice.total);
 const altered=await service.confirm(a.XILE_DB,q,input);
 assert.equal(altered.replayed,true);assert.equal(calls,2);
});

test('a missing title slot invalidates an existing quote before any payment',async t=>{
 const {a,b,ids,service,context,draft,balance,count}=await scene(t);
 const q=await context(),input=await draft(q),before=balance();
 b.db.prepare("UPDATE society_entities SET body=json_remove(body,'$.caravan') WHERE kind='people' AND entity_id=?").run(ids[0]);
 assert.equal((await service.quote(a.XILE_DB,q)).quote,null);
 await assert.rejects(service.confirm(a.XILE_DB,q,input));
 assert.equal(balance(),before);
 assert.equal(count(),0);
});
