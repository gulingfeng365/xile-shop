import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker,{processWorld} from './worker.mjs';
import {sandbox,guest} from './preview.mjs';
import {readState} from './storage.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {isolatedMerchantBooks,readOwnMerchantSales} from './merchant-sale-evidence.mjs';
import {quote} from './model.mjs';
const schema=readFileSync(new URL('../../database/migrations/city2d-merchant-sale-pilot.sql',import.meta.url),'utf8');
const url='https://map.invalid/api/world/society';
const opt=(g,body)=>new Request(url,{method:'POST',headers:{Cookie:'trial_id='+g.token,Origin:'https://map.invalid','Content-Type':'application/json'},body:JSON.stringify(body)});
async function setup(){
 const env=sandbox();
 env.db.exec(schema);
 const buyer=await guest(env.db,2000),owner=await guest(env.db,2000),stranger=await guest(env.db,2000);
 await processWorld(env);
 const {state,version}=await readState(env.XILE_DB);
 const f=state.firms[6];f.owner=owner.id;
 env.db.prepare("UPDATE society_entities SET body=? WHERE kind='firms' AND entity_id='6'").run(JSON.stringify(f));
 env.db.prepare("INSERT INTO society_entities VALUES('people',?,?,?)").run(buyer.id,version,JSON.stringify(newBlankPlayer()));
 env[isolatedMerchantBooks]={firm:6,owner:owner.id};
 return {env,buyer,owner,stranger,f,command:{type:'shop',firm:6,price:quote(f),request:'merchant-sale-replay-01'},
  send:(user,body)=>worker.fetch(opt(user,body),env)};
}
test('one actual Worker shop mutation creates one balanced proof without changing the existing money movements',async()=>{
 const {env,buyer,owner,stranger,f,command,send}=await setup();
 try{
  const response=await send(buyer,command);assert.equal(response.status,200,await response.clone().text());
  const result=await response.json();
  assert.equal(result.account.deposit,2000-command.price);
  assert.equal(result.me.bag[f.sector],1);
  assert.equal((await readState(env.XILE_DB)).state.firms[6].cash,f.cash+command.price);
  assert.equal(env.db.prepare("SELECT deposit FROM bank_accounts WHERE user_id=?").get(owner.id).deposit,2000);
  const e=env.db.prepare('SELECT amount, before_cash, after_cash, before_stock, after_stock FROM society_merchant_sale_evidence').get();
  assert.deepEqual({...e},{amount:command.price,before_cash:f.cash,after_cash:f.cash+command.price,before_stock:f.stock,after_stock:f.stock-1});
  const replay=await send(buyer,command);assert.equal((await replay.json()).replay,true);
  assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_merchant_sale_evidence').get().n,1);
  assert.equal((await readState(env.XILE_DB)).state.firms[6].cash,f.cash+command.price);
  const report=await readOwnMerchantSales(env.XILE_DB,owner.id,6,0,Number.MAX_SAFE_INTEGER);
  assert.equal(report.salesPostedSubtotal,command.price);
  assert.equal(report.operatingCashNet,null);assert.equal(report.status,'partial');
  assert.equal(await readOwnMerchantSales(env.XILE_DB,stranger.id,6,0,Number.MAX_SAFE_INTEGER),null);
  const latest=(await readState(env.XILE_DB)).state.firms[6];latest.owner=stranger.id;
  env.db.prepare("UPDATE society_entities SET body=? WHERE kind='firms' AND entity_id='6'").run(JSON.stringify(latest));
  assert.equal(await readOwnMerchantSales(env.XILE_DB,owner.id,6,0,Number.MAX_SAFE_INTEGER),null);
  assert.equal((await readOwnMerchantSales(env.XILE_DB,stranger.id,6,0,Number.MAX_SAFE_INTEGER)).salesPostedSubtotal,null);
 }finally{env.db.close()}
});
test('frozen bank, wrong shop scope or failed final audit proof rolls back all real money and inventory changes',async()=>{
 const {env,buyer,owner,stranger,f,command,send}=await setup();
 try{
  env.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(buyer.id);
  assert.equal((await send(buyer,command)).status,409);
  env.db.prepare('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').run(buyer.id);
  env[isolatedMerchantBooks]={firm:6,owner:stranger.id};
  assert.equal((await send(buyer,command)).status,503);
  env[isolatedMerchantBooks]={firm:6,owner:owner.id};
  env.db.exec("CREATE TRIGGER isolated_bad_audit BEFORE INSERT ON society_merchant_sale_evidence BEGIN SELECT RAISE(ABORT,'fixture evidence failure'); END");
  assert.equal((await send(buyer,command)).status,503);
  env.db.exec('DROP TRIGGER isolated_bad_audit');
  const {state}=await readState(env.XILE_DB);
  assert.equal(state.firms[6].cash,f.cash);
  assert.equal(state.firms[6].stock,f.stock);
  assert.equal(state.people[buyer.id].bag?.[f.sector],undefined);
  assert.equal(env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(buyer.id).deposit,2000);
  assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_merchant_sale_evidence').get().n,0);
  assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE actor=?').get(buyer.id).n,0);
 }finally{env.db.close()}
});
