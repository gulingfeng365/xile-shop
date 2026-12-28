import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import signup from '../freedom/shark/single-signup-release/candidate.mjs';
import website from '../../site/_worker.js';
import {national} from '../../site/city2d-grid.js';
import {playerWalletLabel} from '../../site/city2d-player-wallet.js';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {create} from './model.mjs';
import {writeState} from './storage.mjs';

const origin='https://xn--fjqs1p.shop',now=1700000000000;
const credentials={username:'wallet_test',password:'local-only-test-password',notBijiChu:true};
const cookie=response=>response.headers.get('Set-Cookie').split(';')[0];
async function ok(response,status=200){
 assert.equal(response.status,status,await response.clone().text());
 return response;
}

// Run both real registration handlers and the national entry on the same
// synthetic database, including the existing bank's transfer triggers.
function fixture(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec('PRAGMA foreign_keys=ON');
 for(const name of ['schema','migrations/public-uid','migrations/youdan-bank','migrations/youdan-debit-checkout','migrations/city2d-society']){
  db.exec(readFileSync(new URL('../../database/'+name+'.sql',import.meta.url),'utf8'));
 }
 const XILE_DB={prepare(sql){
  const s=db.prepare(sql);
  const bind=(...a)=>({first:()=>s.get(...a),all:()=>({results:s.all(...a)}),run:()=>({meta:s.run(...a)})});
  return {bind,...bind()};
 },async batch(commands){
  db.exec('BEGIN IMMEDIATE');
  try{
   const values=commands.map(c=>c.all());
   db.exec('COMMIT');
   return values;
  }catch(e){db.exec('ROLLBACK');throw e}
 }};
 const env={XILE_DB,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now+1000,rate:50,revision:2})},
  ASSETS:{fetch:()=>assert.fail('unexpected asset fetch')}};
 const seed=async()=>{
  db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now,format:2}));
  db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','national-initial-world.formal.v2','initial-national-world',0,2,now-1);
  await XILE_DB.batch(writeState(XILE_DB,create(now),2));
 };
 const post=(path,payload,session='',worker=website)=>worker.fetch(new Request(origin+'/api/'+path,{
  method:'POST',headers:{origin,'content-type':'application/json',cookie:session},body:JSON.stringify(payload)
 }),env,{waitUntil(){},passThroughOnException(){}});
 const entry=world63OwnerEntry({});
 const read=async(session='')=>{
  db.exec('PRAGMA query_only=ON');
  try{return await entry.fetch(new Request(origin+'/api/world/world63/society',{
   headers:{cookie:session,'X-Xile-Map-Mode':'national-63'}}),env)}
  finally{db.exec('PRAGMA query_only=OFF')}
 };
 const view=async session=>{
  const r=await ok(await read(session));
  assert.match(r.headers.get('Cache-Control'),/no-store/);
  assert.match(r.headers.get('Vary'),/Cookie/i);
  return r.json();
 };
 return {db,post,seed,read,view};
}

test('formal signup pays only once, and national entry follows real wallet and bank transfers across sessions',
 {skip:!national},async t=>{
 const {db,post,seed,read,view}=fixture(t);
 await seed();
 await ok(await read(),401);
 const register=()=>post('auth/register',credentials,'',signup);
 const response=await ok(await register(),201);
 const session=cookie(response),{user}=await response.json();
 const actor=()=>db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(user.id).body;
 const body=actor();
 assert.equal(JSON.parse(body).generation,1);
 assert.equal(user.balance,100);
 const first=await view(session);
 assert.ok(first.me);
 assert.equal(first.account,null);
 assert.deepEqual(first.wallet,{balance:100,welcome:100});
 assert.equal(playerWalletLabel(first),'官网钱包 100 元（注册时获 100 元） · ');
 await ok(await register(),409);
 const bank=(action,amount,requestId=crypto.randomUUID())=>post('bank',{action,amount,requestId},session);
 await ok(await bank('open'));
 const requestId=crypto.randomUUID();
 await ok(await bank('deposit',40,requestId));
 await ok(await bank('deposit',40,requestId));
 const after=await view(session);
 assert.deepEqual(after.wallet,{balance:60,welcome:100});
 assert.deepEqual(after.account,{deposit:40,frozen:false});
 await ok(await bank('deposit',60));
 await ok(await bank('freeze'));
 await ok(await post('auth/logout',{},session));
 await ok(await read(session),401);
 const loggedIn=cookie(await ok(await post('auth/login',credentials)));
 const again=await view(loggedIn);
 assert.deepEqual(again.wallet,{balance:0,welcome:100});
 assert.deepEqual(again.account,{deposit:100,frozen:true});
 assert.equal(actor(),body);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM wallet_ledger WHERE kind='welcome'").get().n,1);
});

test('website-only admission always scopes funds to the session and never invents a welcome receipt',
 {skip:!national},async t=>{
 const {db,post,seed,view}=fixture(t);
 const session=cookie(await ok(await post('auth/register',credentials),201));
 const waiting=await view(session);
 assert.equal(waiting.admission,'world-not-ready');
 assert.deepEqual(waiting.wallet,{balance:100,welcome:100});
 await seed();
 const other=cookie(await ok(await post('auth/register',{...credentials,username:'second_wallet'}),201));
 db.exec("UPDATE users SET balance=17 WHERE username='wallet_test'; UPDATE wallet_ledger SET reference_id='unrelated' WHERE user_id=(SELECT id FROM users WHERE username='wallet_test')");
 const pending=await view(session);
 assert.equal(pending.admission,'new-player');
 assert.equal(pending.account,null);
 assert.deepEqual(pending.wallet,{balance:17,welcome:null});
 assert.deepEqual((await view(other)).wallet,{balance:100,welcome:100});
 db.exec('DROP TABLE wallet_ledger');
 assert.deepEqual((await view(other)).wallet,{balance:100,welcome:null});
 db.exec('ALTER TABLE users RENAME COLUMN balance TO legacy_balance');
 const legacy=await view(other);
 assert.equal(legacy.wallet,null);
 assert.equal(playerWalletLabel(legacy),'官网钱包待核实 · ');
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM society_entities WHERE kind='people'").get().n,0);
});

test('missing wallets are distinct from zero, and previews and commands never reuse balances',()=>{
 const official={readOnly:true,preview:false};
 assert.equal(playerWalletLabel(official),'官网钱包待核实 · ');
 const view={...official,wallet:{balance:0,welcome:null}};
 assert.equal(playerWalletLabel(view),'官网钱包 0 元 · ');
 assert.equal(playerWalletLabel({...view,preview:true}),'');
 assert.equal(playerWalletLabel({...view,readOnly:false}),'');
});
