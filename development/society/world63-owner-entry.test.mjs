// Direct module smoke only; all data are owned synthetic accounts in memory.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {streetStops} from '../../site/city2d-geometry.js';
import {national} from '../../site/city2d-grid.js';
import {ruralDistrictShards} from '../../site/city2d-rural-shard-index.js';
import {createRuralDistrictShardLoader} from '../../site/city2d-rural-district-shard-loader.js';

const base='https://world63-owner-test.invalid';
const api='/api/world/world63/society', pos=api+'/presence',bag=api+'/official-backpack';
const purchase={type:'shop',firm:6,price:18,request:'first-scope-purchase'};
const start=1700000000000;
const build=fileURLToPath(new URL('../../tools/build-city2d-worker.py',import.meta.url));

test('owner rollout cannot create a world or new actor and only forwards canonical same-origin writes',async()=>{
 const module=execFileSync('python3',[build,'--world63-owner-rollout'],{encoding:'utf8',maxBuffer:12_000_000})
  .replace("'./world63-owner-entry.mjs'",JSON.stringify(new URL('./world63-owner-entry.mjs',import.meta.url).href));
 const {default:app}=await import('data:text/javascript;base64,'+Buffer.from(module).toString('base64'));
 const {db,XILE_DB}=sandbox();
 const owner=await guest(db,2000),fresh=await guest(db,0),member=await guest(db,100);
 db.prepare('DELETE FROM bank_accounts WHERE user_id=?').run(fresh.id);
 const clock={worldMs:start,paused:false,rate:50};
 const env={SOCIETY:'enabled',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const audit=()=>({
  worlds:db.prepare('SELECT count(*) n FROM society_world').get().n,
  receipts:db.prepare('SELECT count(*) n FROM society_receipts').get().n,
  positions:db.prepare('SELECT count(*) n FROM society_presence').get().n
 });
 function req(path,{token=owner.token,body,mode='national-63',origin=base,cookie,accept,bindings=env}={}){
  const headers={Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':mode};
  if(accept)headers.Accept=accept;
  if(cookie)headers.Cookie=cookie;
  else if(token)headers.Cookie='__Host-xile_session='+token;
  return app.fetch(new Request(base+path,{method:body?'POST':'GET',headers,...(body?{body:JSON.stringify(body)}:{})}),bindings)
 }
 const savedFetch=globalThis.fetch;
 globalThis.fetch=()=>{throw Error('External network not allowed')};
 try{
  assert.equal(app.scheduled,undefined);
  for(const path of ['/open-world',api,pos,'/world63-assets/city2d.js']){
   assert.equal((await req(path)).status,404,path);
   assert.equal((await req(path+'?WORLD63_OWNER_ROLLOUT=owner-approved-v1')).status,404,path)
  }
  env.WORLD63_OWNER_ROLLOUT='owner-approved-v1';
  env.XILE_OWNER_UID=owner.id;
  for(const migration of ['nutrition','practice-rounds'])
   db.exec(readFileSync(new URL('../../database/migrations/'+migration+'.sql',import.meta.url),'utf8'));

  if(!national){
   assert.equal((await req('/open-world')).status,503);
   assert.equal((await req(api)).status,503);
   assert.deepEqual(audit(),{worlds:0,receipts:0,positions:0});
   return
  }
  assert.equal((await req('/open-world',{token:''})).status,401);
  const signup=await req('/open-world',{token:'',accept:'text/html'});
  assert.equal(signup.status,303);
  assert.equal(signup.headers.get('Location'),'/account#desk');
  assert.equal((await req(bag,{token:'',accept:'text/html'})).status,401);
  assert.deepEqual(await (await req(bag+'?uid='+owner.id,{token:fresh.token})).json(),
   {source:'official-owned-sku',access:'read-only',items:[],truncated:false});
  assert.equal((await req(bag,{body:{}})).status,405);
  assert.equal((await req(api,{cookie:'trial_id='+owner.token})).status,401);
  assert.equal((await req(api,{mode:'legacy-3'})).status,403);
  for(const path of ['/fixture-login','/api/world/society','/api/world/society/presence','/api/world/transit',
   '/api/world/clock','/city2d','/life','/explore'])
   assert.equal((await req(path)).status,404,path);
  assert.equal((await req(api,{origin:'https://outside.invalid',body:purchase})).status,403);
  assert.equal((await req(api,{body:purchase})).status,409);
  const blank=await (await req(api,{token:fresh.token})).json();
  assert.equal(blank.admission,'world-not-ready');
  assert.equal(blank.account,null);
  assert.ok(!blank.me);
  assert.equal((await (await req(api)).json()).ownerEquipment,undefined);
  assert.equal(blank.communications,undefined);
  assert.deepEqual(audit(),{worlds:0,receipts:0,positions:0});
  const page=await req('/open-world');
  assert.equal(page.status,200);
  const allowedConnections=page.headers.get('content-security-policy').split('; ').filter(x=>x.startsWith('connect-src '));
  assert.deepEqual(allowedConnections,['connect-src '+[
   '/api/world/world63/society','/api/world/world63/society/presence','/api/world/world63/society/official-backpack',
   '/api/world/world63/home-build','/api/world/npc','/api/nutrition',
   ...ruralDistrictShards.map(row=>row.asset).sort(),
  ].map(path=>new URL(path,base).href).join(' ')]);
  // Check each request through the packaged route and the real loader. CSP
  // matches the path independently of the integrity query string.
  const allow=new Set(allowedConnections[0].split(' ').slice(1));
  const terrain=createRuralDistrictShardLoader(ruralDistrictShards,{origin:base,fetchImpl:async(url,options)=>{
   assert.equal(url.origin,base);assert.ok(allow.has(url.origin+url.pathname));
   assert.equal(options.credentials,'same-origin');assert.equal(options.cache,'force-cache');
   assert.equal(options.redirect,'error');
   const response=await req(url.pathname+url.search);
   assert.equal(response.status,200);
   assert.match(response.headers.get('content-security-policy'),/connect-src 'none';/);
   return response;
  }});
  for(const row of ruralDistrictShards)assert.equal((await terrain.load(row.district)).verifiedDigest,row.sha256);
  assert.equal(terrain.metrics().requests,ruralDistrictShards.length);
  assert.equal((await req(ruralDistrictShards[0].asset,{body:{}})).status,405);
  assert.equal((await req('/world63-assets/rural-parcel-shard-YD-XX-XX-XX.js')).status,404);
  const html=await page.text();
  assert.doesNotMatch(html,/data-world63-coast-pilot/);
  const marker={...env,WORLD63_COAST_PILOT:'authorized-north-coast-v1',WORLD63_COAST_PILOT_UID:owner.id};
  const publicPilot={...env,WORLD63_COAST_PILOT:'authorized-north-coast-v1',WORLD63_COAST_PILOT_AUDIENCE:'public-free-pilot-v1'};
  assert.equal((await req('/open-world',{token:'',bindings:publicPilot})).status,401);
  assert.doesNotMatch(await(await req('/open-world',{bindings:publicPilot})).text(),/data-world63-coast-pilot/);
  assert.doesNotMatch(await(await req('/open-world?coastPilot=1',{token:fresh.token,bindings:marker})).text(),/data-world63-coast-pilot/);

  assert.match(html,/<body data-world63-owner-play data-world63-map-loading>/);
  assert.match(html,/<a id="world63PhoneLink" href="\/phone" target="_blank" rel="noopener noreferrer" aria-label="手机（新标签页）"><span class="mapHeaderWide">手机 ↗<\/span><span class="mapHeaderShort" aria-hidden="true">手机<\/span><\/a>/);
  assert.match(html,/<a id="world63NpcLink" href="\/neighbors" target="_blank" rel="noopener noreferrer" aria-label="官方街坊名册（新标签页）" hidden>/);
  assert.doesNotMatch(page.headers.get('content-security-policy'),/\/phone|\/neighbors/);
  assert.match(html,/<button id="npcOpen" hidden [^>]* disabled>/);
  assert.equal((await req('/api/world/npc?uid=NPC-150')).status,404); // official Pages route is not proxied by the map package
  assert.match(html,/\/world63-assets\/city2d.js\?v=w63owner2/);
  assert.match(page.headers.get('content-security-policy'),/frame-src 'none'; frame-ancestors 'none'/);
  assert.doesNotMatch(html,/worldTransit|四站班表/);
  for(const p of ['/world63-assets/city2d-world-transit-panel.html','/world63-assets/city2d-world-transit-client.js',
   '/world63-assets/city2d-world-transit-style.css','/transit','/api/world/transit?from=nw'])
   assert.equal((await req(p)).status,404,p);

  const state=create(start);
  act(state,owner.id,{type:'shop',firm:6,price:18}); // actor shape prepared by fixture, not by GET
  delete state.people[owner.id].bag['6'];
  Object.assign(state.people[owner.id],{health:83,cid:'test-swimmer',generation:2,
   vitals:{natural:17,protection:{key:'fixture-gear',max:12,durability:4}},
   sceneHazard:{cid:'proof-private-fixture',generation:1,processedAt:start},
   swimming:{actorCid:'test-swimmer',generation:1,trained:true,certifiedAt:start-50},
   serverDrive:{privatePoseOnly:true}});
  act(state,member.id,{type:'shop',firm:6,price:18});
  state.people[owner.id].farmTrial={startedAt:start-100,readyAt:start+719900,site:'plot-ginkgo-1440'};
  db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify(state));
  for(const actor of [owner.id,member.id])db.prepare("INSERT INTO society_entities VALUES('people',?,7,?)").run(actor,JSON.stringify(state.people[actor]));
  const balancesBefore=db.prepare('SELECT user_id,deposit,frozen FROM bank_accounts ORDER BY user_id').all();
  assert.match(await(await req('/open-world',{bindings:publicPilot})).text(),/data-world63-coast-pilot/);
  assert.match(await(await req('/open-world',{token:member.token,bindings:publicPilot})).text(),/data-world63-coast-pilot/);
  assert.equal((await (await req(api,{token:member.token,bindings:publicPilot})).json()).ownerEquipment,undefined);
  assert.match(await(await req('/open-world',{bindings:marker})).text(),/data-world63-coast-pilot/);
  assert.doesNotMatch(await(await req('/open-world',{token:member.token,bindings:marker})).text(),/data-world63-coast-pilot/);
  assert.doesNotMatch(await(await req('/open-world',{bindings:{...publicPilot,WORLD63_COAST_PILOT:undefined}})).text(),/data-world63-coast-pilot/);
  assert.doesNotMatch(await(await req('/open-world',{token:fresh.token,bindings:publicPilot})).text(),/data-world63-coast-pilot/);
  assert.deepEqual(db.prepare('SELECT user_id,deposit,frozen FROM bank_accounts ORDER BY user_id').all(),balancesBefore);
  assert.deepEqual(audit(),{worlds:1,receipts:0,positions:0});
  for(const [actor,quantity] of [[owner.id,4],[fresh.id,8]]){
   db.prepare("INSERT INTO orders VALUES(?,?,?,18,'')").run('order-'+actor,actor,'order');
   db.prepare("INSERT INTO order_items VALUES(?,?, 'apple','苹果',18,?,18)").run(actor,'order-'+actor,quantity);
  }
  db.prepare("INSERT INTO nutrition_consumption(user_id,request_id,product_id,food_kind,quantity,satiation_delta,thirst_delta,satiation_after,thirst_after,created_at) VALUES(?,?, 'apple','food',1,1,0,1,1,'')").run(owner.id,crypto.randomUUID());
  const [x,y]=streetStops.home;
  const point={room:'street',x,y};
  const before=await (await req(api,{token:fresh.token})).json();
  assert.equal(before.admission,'new-player');
  assert.equal(before.account,null);
  assert.ok(!before.me);
  assert.equal(before.communications,undefined);
  assert.equal(before.officialFarm,undefined);
  assert.equal((await req(api,{token:fresh.token,body:purchase})).status,409);
  assert.equal((await req(pos,{token:fresh.token,body:point})).status,409);
  assert.deepEqual(audit(),{worlds:1,receipts:0,positions:0});

  clock.paused=true;clock.rate=0;
  assert.equal((await req(api,{body:purchase})).status,409);
  assert.equal((await req(pos,{body:point})).status,409);
  assert.deepEqual(audit(),{worlds:1,receipts:0,positions:0});
  const snapshot=await (await req(api)).json();
  assert.equal(snapshot.paused,true);
  assert.equal(snapshot.ownerEquipment,undefined);
  assert.deepEqual(snapshot.me.sceneCondition,{health:{value:83,max:100},shield:{value:21,max:42},shieldDetails:{base:{value:17,max:30},torso:{value:4,max:12}},swimTrained:false,injury:'minor',protection:{value:4,max:12}});
  for(const key of ['vitals','swimming','lakeExposure','sceneHazard','serverDrive'])assert.equal(snapshot.me[key],undefined);
  assert.match(html,/id="world63Condition"/);
  assert.match(await (await req('/world63-assets/city2d.js')).text(),/function manualLakeFooting/);
  assert.equal((await req(api,{body:{type:'swim',trained:true}})).status,409);

  assert.deepEqual(snapshot.trafficClock,{worldMs:start,paused:true});
  const crop=await (await req(api+'?uid='+fresh.id)).json();
  assert.deepEqual(crop.officialFarm,{source:'official-farm-read',status:'recorded',worldMs:start,paused:true,
   plot:{startedAt:start-100,readyAt:start+719900},site:'plot-ginkgo-1440'});
  assert.equal(crop.farmTrial,undefined);
  assert.equal(crop.me.farmTrial,undefined);
  assert.deepEqual(audit(),{worlds:1,receipts:0,positions:0});
  assert.equal(snapshot.officialBackpackAvailable,true);
  // A different command can advance the head between the authority probe and
  // the consistent snapshot read. GET may retry authority once, never write.
  const prepare=XILE_DB.prepare;
  let probes=0, busyHead=false;
  XILE_DB.prepare=sql=>{
   const stmt=prepare(sql);
   if(!sql.includes('AS processed_ms'))return stmt;
   return {...stmt,bind(...args){
    const bound=stmt.bind(...args);
    return {...bound,first(){
     probes++;
     if(probes>1&&busyHead)db.prepare('UPDATE society_world SET version=version+1 WHERE singleton=1').run();
     const row=bound.first();
     if(probes===1)db.prepare('UPDATE society_world SET version=version+1 WHERE singleton=1').run();
     return row;
    }};
   }};
  };
  const concurrent=await (await req(api)).json();
  assert.equal(concurrent.worldVersion,8);assert.equal(probes,2);
  assert.equal(concurrent.account.deposit,2000);
  probes=0;busyHead=true;
  assert.equal((await req(api)).status,503);
  assert.equal(probes,2);
  XILE_DB.prepare=prepare;
  const inventory=await (await req(bag+'?uid='+fresh.id)).json();
  assert.deepEqual(inventory,{source:'official-owned-sku',access:'read-only',items:[{id:'apple',name:'苹果',quantity:3}],truncated:false});
  assert.deepEqual(await (await req(bag+'?uid='+owner.id,{token:fresh.token})).json(),
   {source:'official-owned-sku',access:'read-only',items:[{id:'apple',name:'苹果',quantity:8}],truncated:false});
  assert.equal(snapshot.communications,undefined);
  assert.equal(snapshot.account.deposit,2000);
  assert.deepEqual(snapshot.me.bag,{});

  clock.paused=false;clock.rate=50;
  clock.worldMs=start+18000;
  const road=await (await req(api)).json();
  assert.equal(road.now,start); // candidate read did not advance the persisted world or deadlines
  assert.deepEqual(road.trafficClock,{worldMs:start+18000,paused:false});
  clock.worldMs=start;
  const ready=await (await req(api)).json();
  assert.equal(ready.communications,true);
  assert.deepEqual(ready.ownerEquipment,['super-walk']);
  assert.equal((await (await req(api+'?uid='+owner.id+'&ownerEquipment=super-walk',{token:fresh.token})).json()).ownerEquipment,undefined);
  assert.equal((await (await req(api,{bindings:{...env,XILE_OWNER_UID:undefined}})).json()).ownerEquipment,undefined);
  assert.equal((await (await req(api,{bindings:{...env,XILE_OWNER_UID:fresh.id}})).json()).ownerEquipment,undefined);
  assert.equal(ready.me.sceneCondition.health.value,83);
  const ordinary=await (await req(api+'?uid='+owner.id+'&ownerEquipment=super-walk',{token:member.token})).json();
  assert.ok(ordinary.me);
  assert.equal(ordinary.ownerEquipment,undefined);
  assert.deepEqual(ordinary.me.sceneCondition,{health:{value:100,max:100},shield:{value:30,max:30},swimTrained:false});
  const asset=await req('/world63-assets/city2d-super-walk.js');
  assert.equal(asset.status,200);
  assert.doesNotMatch(await asset.text(),new RegExp(owner.id));

  assert.equal(ready.readOnly,true);
  const highwayBoard=await req(api,{body:{type:'highway',op:'board',request:'official-door-required'}});
  assert.equal(highwayBoard.status,409);
  assert.match((await highwayBoard.json()).error,/车门/);
  assert.equal((await req(api,{body:{type:'farmTrial',site:'plot-ginkgo-1440',op:'harvest',request:'test-official-farm'}})).status,409);
  assert.deepEqual(audit(),{worlds:1,receipts:0,positions:0});
  // Role alone is insufficient to grant or mutate equipment through a command.
  const rejected=await req(api,{body:{type:'equip',item:'super-walk',request:'not-a-world-command'}});
  assert.ok(rejected.status>=400);
  for(const type of ['swim','sceneContact','sceneCare']){
   assert.ok((await req(api,{body:{type,proof:{cid:'proof-private-fixture',health:1,trained:true},request:'forged-vitals-'+type}})).status>=400);
  }
  assert.deepEqual(audit(),{worlds:1,receipts:0,positions:0});
  const oldSampler=env.WORLD_CLOCK.fetch;
  let samples=0;
  env.WORLD_CLOCK.fetch=()=>Response.json(++samples===1?clock:{...clock,paused:true,rate:0});
  assert.equal((await req(api,{body:purchase})).status,409);
  assert.deepEqual(audit(),{worlds:1,receipts:0,positions:0});
  env.WORLD_CLOCK.fetch=oldSampler;
  assert.equal((await req(pos,{body:point})).status,200);
  const bought=await (await req(api,{body:purchase})).json();
  assert.equal(bought.account.deposit,1982);
  assert.equal(bought.me.bag['6'],1);
  const replay=await (await req(api,{body:purchase})).json();
  assert.equal(replay.replay,true);
  assert.equal(replay.account.deposit,1982);
  assert.equal(audit().receipts,1);
  assert.equal(audit().positions,1);
  assert.equal(db.prepare("SELECT count(*) n FROM society_entities WHERE kind='people' AND entity_id=?").get(fresh.id).n,0);
 }finally{globalThis.fetch=savedFetch;db.close()}
});
