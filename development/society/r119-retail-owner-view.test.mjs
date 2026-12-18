import test from 'node:test';
import assert from 'node:assert/strict';
import {createRetailGrossView} from './r119-retail-owner-view.mjs';

const at=Date.parse('2026-12-18T06:00:00.000Z'),path='https://example.invalid/api/account-tools?view=retail-gross';
const env={XILE_OWNER_UID:'uid-1',XILE_DB:Object.freeze({})};
const row={sku:'store-sku',orders:2,quantity:3,evidenced_gross:80,user_id:'never-send',order_id:'never-send'};
function fixture(user,options={}){
 const calls=[];
 const handler=createRetailGrossView({currentUser:async()=>({user}),now:()=>at,
  selectGross:async(...args)=>{calls.push(args);return {status:'ok',results:options.rows??[row]}},...options});
 return {calls,read:(url=path,init,settings=env)=>handler(new Request(url,init),settings)};
}
test('guest, member and ordinary shop administrator do not reach the sales reader',async()=>{
 for(const [session,status] of [[null,401],[{id:'uid-2'},403],[{id:'uid-5',role:'admin'},403]]){
  const f=fixture(session);
  assert.equal((await f.read()).status,status);assert.deepEqual(f.calls,[]);
 }
});
test('owner-only, no-store response supplies receipt-backed SKU totals and no identities',async()=>{
 const f=fixture({id:'uid-1'}),r=await f.read();
 assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');
 assert.equal(r.headers.get('Access-Control-Allow-Origin'),null);
 assert.deepEqual(await r.json(),{coverage:'receipt-matched-checkout-gross',
  from:'2026-12-11T06:00:00.000Z',until:'2026-12-18T06:00:00.000Z',
  rows:[{sku:'store-sku',orders:2,quantity:3,gross:80}]});
 assert.deepEqual(f.calls,[[env.XILE_DB,{from_iso:'2026-12-11T06:00:00.000Z',until_iso:'2026-12-18T06:00:00.000Z'}]]);
});
test('no custom windows, foreign origins, cross-site loads or POSTs',async()=>{
 const f=fixture({id:'uid-1'});
 assert.equal((await f.read(path+'&from=anything')).status,400);
 assert.equal((await f.read(path,{headers:{Origin:'https://unrelated.invalid'}})).status,403);
 assert.equal((await f.read(path,{headers:{'Sec-Fetch-Site':'cross-site'}})).status,403);
 assert.equal((await f.read(path,{method:'POST'})).status,405);
 assert.deepEqual(f.calls,[]);
});
test('missing site-owner configuration or database is closed',async()=>{
 const f=fixture({id:'uid-1'});
 assert.equal((await f.read(path,{},{XILE_DB:{}})).status,503);
 assert.equal((await f.read(path,{},{XILE_OWNER_UID:'uid-1'})).status,503);
 assert.deepEqual(f.calls,[]);
});
test('empty is distinguished from invalid or unavailable underlying evidence',async()=>{
 const empty=await fixture({id:'uid-1'},{rows:[]}).read();
 assert.equal(empty.status,200);assert.deepEqual((await empty.json()).rows,[]);
 for(const bad of [[row,row],[{...row,evidenced_gross:-50}],[{...row,sku:'<b>'}]]){
  assert.equal((await fixture({id:'uid-1'},{rows:bad}).read()).status,503);
 }
 const failure=await fixture({id:'uid-1'},{selectGross:async()=>{throw Error('private driver details')}}).read();
 assert.deepEqual(await failure.json(),{error:'report-unavailable'});
});

test('over budget rejects the entire report, even if the reader returns stray partial rows',async()=>{
 const f=fixture({id:'uid-1'},{selectGross:async()=>({status:'over-budget',results:[row]})});
 const response=await f.read();
 assert.equal(response.status,422);
 assert.deepEqual(await response.json(),{error:'report-over-budget'});
});
