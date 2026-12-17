import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import official from '../../site/_worker.js';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {initializePausedNationalWorld} from './fresh-national-world.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {fetchOfficialBackpack,officialNutritionURL,readOfficialNutrition,createOfficialBackpackUse} from '../../site/city2d-official-backpack.js';
const origin='https://xn--fjqs1p.shop'; // Requests are in-process for the real route's host check.
const account='/open-world',api='/api/world/world63/society';
const apple='red-fuji-apples',tea='tea';
test('map uses real official food ownership, receipts and nutrition only, with safe lost-response retry',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 for(const m of ['nutrition','practice-rounds'])env.db.exec(readFileSync(new URL('../../database/migrations/'+m+'.sql',import.meta.url),'utf8'));
 const now=1802479753842;
 const clock={worldMs:now,paused:true,rate:0,revision:1};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)},
  ASSETS:{fetch:()=>assert.fail('No production fallback or external site may be used')}});
 const a=await guest(env.db,250),b=await guest(env.db,190);
 env.db.prepare("INSERT INTO society_entities VALUES('people',?,0,?)").run(a.id,JSON.stringify(newBlankPlayer()));
 assert.equal((await initializePausedNationalWorld(env,{worldMs:now,revision:1})).ok,true);
 clock.paused=false;clock.rate=50;
 for(const [p,id,qty,label] of [[a,apple,2,'苹果'],[a,tea,1,'茶'],[a,'notes',1,'笔记本'],[b,apple,1,'苹果']]){
  const orderId=p.id+'-'+id;
  env.db.prepare("INSERT INTO orders VALUES(?,?,?,18,'')").run(orderId,p.id,'order-'+id);
  env.db.prepare('INSERT INTO order_items VALUES(?,?,?,?,18,?,18)').run(orderId,orderId,id,label,qty)
 }
 const assets={'/open-world.html':Buffer.from((await import('node:zlib')).gzipSync('<html></html>')).toString('base64')};
 const map=world63OwnerEntry(assets);
 const deliver=(who,path,options={})=>{
  const headers=new Headers(options.headers);
  if(who)headers.set('Cookie','__Host-xile_session='+who.token);
  if(options.method==='POST')headers.set('Origin',origin);
  if(path===api)headers.set('X-Xile-Map-Mode','national-63');
  const req=new Request(origin+path,{...options,headers});
  return path===officialNutritionURL?official.fetch(req,env,{waitUntil(){}}):map.fetch(req,env);
 };
 const auth=await deliver(a,account);assert.equal(auth.status,200);
 assert.match(auth.headers.get('Content-Security-Policy'),/connect-src[^;]+https:\/\/xn--fjqs1p.shop\/api\/nutrition(?:[ ;]|$)/);
 assert.equal((await deliver(null,officialNutritionURL)).status,401);
 const before=await(await deliver(a,api)).json(),scope=before.visualReturnScope;
 assert.match(scope,/^[a-f0-9]{64}$/);
 const visitor=await(await deliver(b,api)).json();
 assert.equal(visitor.admission,'new-player');
 assert.equal(visitor.paused,false);
 assert.match(visitor.visualReturnScope,/^[a-f0-9]{64}$/);assert.notEqual(visitor.visualReturnScope,scope);
 const ledger=env.db.prepare('SELECT * FROM wallet_ledger').all();
 const mapBefore=env.db.prepare("SELECT * FROM society_entities WHERE kind='people' ORDER BY entity_id").all();
 const cash=env.db.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all();
 const shelf=async who=>(await fetchOfficialBackpack({fetcher:(path,opts)=>deliver(who,path,opts)})).items;
 const itemQuantity=async(who,id)=>(await shelf(who)).find(q=>q.id===id)?.quantity??0;
 const valid=await readOfficialNutrition({fetcher:(...args)=>deliver(a,...args)});
 assert.equal(valid.status.satiation,65);assert.equal(valid.status.thirst,35);
 assert.equal(valid.kinds[apple],'food');assert.equal(valid.kinds[tea],'drink');assert.equal(valid.kinds.notes,undefined);
 let drop=true, ids=[], minted=0;
 const client=createOfficialBackpackUse({makeId:()=>{minted++;return crypto.randomUUID()},fetcher:async(path,opts)=>{
  assert.equal(path,'/api/nutrition');assert.equal(opts.method,'POST');assert.equal(opts.credentials,'same-origin');
  const {productId,quantity,requestId,...other}=JSON.parse(opts.body);
  assert.deepEqual(other,{});assert.equal(quantity,1);ids.push(requestId);
  const r=await deliver(a,path,opts);if(drop){drop=false;assert.equal(r.status,201);throw Error('response lost')}
  return r
 }});
 const click=(productId,kind)=>client.use({scope,productId,kind,allowed:true});
 assert.deepEqual(await client.use({scope,productId:apple,kind:'food',allowed:false}),{state:'unavailable'});
 assert.equal(ids.length,0);
 assert.equal((await click(apple,'food')).state,'ambiguous');
 assert.equal(await itemQuantity(a,apple),1);
 assert.equal((await click(tea,'drink')).state,'ambiguous');
 assert.equal(ids.length,1);
 const retried=await client.use({scope,retry:true,allowed:true});
 assert.equal(retried.state,'used');assert.equal(retried.replayed,true);
 assert.equal(retried.status.satiation,78);assert.equal(retried.status.thirst,30);assert.equal(ids[0],ids[1]);
 assert.equal(minted,1);assert.equal(await itemQuantity(a,apple),1);assert.equal(await itemQuantity(b,apple),1);
 assert.equal((await click(tea,'drink')).state,'used');
 assert.equal(await itemQuantity(a,tea),0);assert.equal(await itemQuantity(a,'notes'),1);
 assert.equal((await click('notes','food')).code,'not_consumable');
 const refreshed=await readOfficialNutrition({fetcher:(...args)=>deliver(a,...args)});
 assert.equal(refreshed.status.satiation,78);assert.equal(refreshed.status.thirst,6);
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM nutrition_consumption WHERE user_id=?').get(a.id).n,2);
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM nutrition_consumption WHERE user_id=?').get(b.id).n,0);
 assert.deepEqual(env.db.prepare("SELECT * FROM society_entities WHERE kind='people' ORDER BY entity_id").all(),mapBefore);
 assert.deepEqual(env.db.prepare('SELECT user_id,deposit FROM bank_accounts ORDER BY user_id').all(),cash);
 assert.deepEqual(env.db.prepare('SELECT * FROM wallet_ledger').all(),ledger);
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_presence').get().n,0);
});
