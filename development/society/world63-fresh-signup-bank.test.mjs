// Isolated end-to-end regression: the pinned registrar, original bank routes and
// generated owner package share one real SQLite XILE_DB on a loopback server.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import registrar from '../freedom/shark/single-signup-release/candidate.mjs';
import bank from '../../site/_worker.js';
import {create} from './model.mjs';
import {writeState} from './storage.mjs';
import {national} from '../../site/city2d-grid.js';

test('new single signup reaches the real bank, then buys and reloads in the owner package with that UID',async t=>{
 assert.equal(national,true,'Run with CITY_NATIONAL=1');
 const db=new DatabaseSync(':memory:');
 const schema=name=>readFileSync(new URL('../../database/'+name+'.sql',import.meta.url),'utf8');
 db.exec('PRAGMA foreign_keys=ON');
 for(const migration of ['schema','migrations/public-uid','migrations/youdan-bank','migrations/youdan-debit-checkout','migrations/city2d-society'])
  db.exec(schema(migration));
 // Same isolated civic identity fixture as the independently pinned registrar tests.
 db.exec('CREATE TABLE xile_player_identity_number (user_id TEXT PRIMARY KEY,number INTEGER,sequence_at_assignment INTEGER,npc_floor_at_assignment INTEGER,assigned_at TEXT)');
 const XILE_DB={
  prepare(sql){
   const stmt=db.prepare(sql);
   const statement=(...args)=>({first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>stmt.run(...args),
    batch:()=>/^\s*SELECT\b/i.test(sql)?{results:stmt.all(...args)}:{results:[],meta:stmt.run(...args)}});
   return {...statement(),bind:statement};
  },
  async batch(statements){
   db.exec('BEGIN IMMEDIATE');
   try{const results=statements.map(stmt=>stmt.batch());db.exec('COMMIT');return results}
   catch(e){db.exec('ROLLBACK');throw e}
  }
 };
 const clock={worldMs:1700000000000,paused:false,rate:50};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_DB,
  XILE_CIVIC_IDENTITY_NUMBERS:'enabled',XILE_OWNER_UID:'different-synthetic-owner',
  XILE_WORLD_DB:{prepare(sql){
   assert.match(sql,/xile_c38_civic_births/);
   return {first:()=>({births:0,ordinal:25000000})};
  }},
  WORLD_CLOCK:{fetch:()=>Response.json(clock)},
  ASSETS:{fetch:()=>assert.fail('No external or asset fallback in the commerce fixture')}
 };
 const build=fileURLToPath(new URL('../../tools/build-city2d-worker.py',import.meta.url));
 const built=execFileSync('python',[build,'--world63-owner-rollout'],{encoding:'utf8',maxBuffer:12_000_000})
  .replace("'./world63-owner-entry.mjs'",JSON.stringify(new URL('./world63-owner-entry.mjs',import.meta.url).href));
 const {default:map}=await import('data:text/javascript;base64,'+Buffer.from(built).toString('base64'));
 const registeredRoute='/api/auth/register',bankRoute='/api/bank',world='/api/world/world63/society';
 const ctx={waitUntil(){}};
 let base;
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,base),incoming=[];
   for await(const chunk of req)incoming.push(chunk);
   // The original registrar deliberately accepts only the official host.
   // Simulate the edge hostname in-process, never making a production request.
   const official='https://xn--fjqs1p.shop';
   const headers=new Headers(req.headers);
   if(headers.get('Origin')===base)headers.set('Origin',official);
   headers.set('Host',new URL(official).host);
   const wrapped=new Request(official+url.pathname+url.search,{method:req.method,headers,
    ...(req.method==='POST'?{body:Buffer.concat(incoming)}:{})});
   const target=url.pathname===registeredRoute?registrar:url.pathname===bankRoute?bank:map;
   const reply=await target.fetch(wrapped,env,ctx);
   res.writeHead(reply.status,Object.fromEntries(reply.headers));res.end(Buffer.from(await reply.arrayBuffer()));
  }catch(error){res.writeHead(500);res.end(String(error?.stack||error))}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{await new Promise(resolve=>server.close(resolve));db.close()});
 base='http://127.0.0.1:'+server.address().port;
 let cookie;
 const query=(path,body,more={})=>fetch(base+path,{method:body?'POST':'GET',redirect:'manual',
  headers:{'X-Xile-Map-Mode':'national-63',...(cookie?{Cookie:cookie}:{}),...more,
   ...(body?{Origin:base,'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 async function expect(response,status){
  assert.equal(response.status,status,await response.clone().text());return response.json();
 }
 const count=table=>db.prepare('SELECT COUNT(*) AS n FROM '+table).get().n;
 assert.equal(count('users'),0);assert.equal(count('bank_accounts'),0);
 assert.equal((await query('/open-world',null,{Accept:'text/html'})).headers.get('location'),'/account#desk');

 // Owner/world initialization is a separate prerequisite. Neither signup nor
 // the player's purchase initializes the world or clones any old inventory.
 await XILE_DB.batch(writeState(XILE_DB,create(clock.worldMs),1));
 const signup=await query(registeredRoute,{username:'fresh_63_bank',password:'test-only-long-password',notBijiChu:true});
 const registered=await expect(signup,201),uid=registered.user.id,bonus=registered.welcomeBonus;
 assert.ok(Number.isSafeInteger(bonus)&&bonus>=18);
 assert.equal(registered.user.balance,bonus);
 const raw=signup.headers.get('set-cookie');
 assert.match(raw,/^__Host-xile_session=.*HttpOnly; Secure; SameSite=Lax/);
 cookie=raw.split(';')[0];
 assert.equal(count('users'),1);assert.equal(count('sessions'),1);assert.equal(count('bank_accounts'),0);
 assert.equal(db.prepare("SELECT entity_id FROM society_entities WHERE kind='people'").get().entity_id,uid);
 assert.equal(db.prepare('SELECT version FROM society_world').get().version,1);
 const html=await query('/open-world',null,{Accept:'text/html'});
 assert.equal(html.status,200);assert.match(await html.text(),/data-world63-owner-play/);
 const initial=await expect(await query(world),200);
 assert.equal(initial.account,null);
 assert.deepEqual(initial.me.bag,{});
 const purchase={type:'shop',firm:6,price:18,request:'fresh-owner-first-meal'};
 assert.equal((await query(world,purchase)).status,409);
 assert.equal(count('society_receipts'),0);
 assert.equal(count('bank_accounts'),0);
 const bankOpen={action:'open',requestId:crypto.randomUUID()};
 const opened=await expect(await query(bankRoute,bankOpen),200);
 assert.ok(opened.card);assert.equal(opened.wallet,bonus);assert.equal(opened.deposit,0);
 const transfer={action:'deposit',requestId:crypto.randomUUID(),amount:bonus};
 const deposited=await expect(await query(bankRoute,transfer),200);
 assert.equal(deposited.deposit,bonus);assert.equal(deposited.wallet,0);
 const transferReplay=await expect(await query(bankRoute,transfer),200);
 assert.equal(transferReplay.deposit,bonus);assert.equal(transferReplay.wallet,0);
 assert.equal(count('bank_accounts'),1);
 assert.equal(db.prepare('SELECT COUNT(*) n FROM bank_events WHERE kind=?').get('deposit').n,1);
 const sameWorld=await expect(await query(world),200);
 assert.equal(sameWorld.account.deposit,bonus);assert.deepEqual(sameWorld.me.bag,{});
 const bought=await expect(await query(world,purchase),200);
 assert.equal(bought.account.deposit,bonus-purchase.price);
 assert.equal(bought.me.bag['6'],1);
 const replay=await expect(await query(world,purchase),200);
 assert.equal(replay.replay,true);assert.equal(replay.account.deposit,bought.account.deposit);
 assert.equal(replay.me.bag['6'],1);
 const refresh=await expect(await query(world),200);
 const official=await expect(await query(bankRoute),200);
 assert.equal(refresh.me.bag['6'],1);
 assert.equal(refresh.account.deposit,official.deposit);
 assert.equal(official.deposit,bonus-purchase.price);assert.equal(official.wallet,0);
 assert.equal(count('users'),1);assert.equal(count('sessions'),1);assert.equal(count('bank_accounts'),1);
 assert.equal(db.prepare("SELECT COUNT(*) n FROM wallet_ledger WHERE kind='welcome'").get().n,1);
 assert.deepEqual({...db.prepare("SELECT actor,delta FROM society_receipts").get()},{actor:uid,delta:-purchase.price});
});
