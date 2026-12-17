// Direct module smoke only; all data are owned synthetic accounts in memory.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {streetStops} from '../../site/city2d-geometry.js';
import {national} from '../../site/city2d-grid.js';

const base='https://world63-owner-test.invalid';
const api='/api/world/world63/society', pos=api+'/presence';
const purchase={type:'shop',firm:6,price:18,request:'first-scope-purchase'};
const start=1700000000000;
const build=fileURLToPath(new URL('../../tools/build-city2d-worker.py',import.meta.url));

test('owner rollout cannot create a world or new actor and only forwards canonical same-origin writes',async()=>{
 const module=execFileSync('python',[build,'--world63-owner-rollout'],{encoding:'utf8'})
  .replace("'./world63-owner-entry.mjs'",JSON.stringify(new URL('./world63-owner-entry.mjs',import.meta.url).href));
 const {default:app}=await import('data:text/javascript;base64,'+Buffer.from(module).toString('base64'));
 const {db,XILE_DB}=sandbox();
 const owner=await guest(db,2000),fresh=await guest(db,0);
 db.prepare('DELETE FROM bank_accounts WHERE user_id=?').run(fresh.id);
 const clock={worldMs:start,paused:false,rate:50};
 const env={SOCIETY:'enabled',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const audit=()=>({
  worlds:db.prepare('SELECT count(*) n FROM society_world').get().n,
  receipts:db.prepare('SELECT count(*) n FROM society_receipts').get().n,
  positions:db.prepare('SELECT count(*) n FROM society_presence').get().n
 });
 function req(path,{token=owner.token,body,mode='national-63',origin=base,cookie,bindings=env}={}){
  const headers={Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':mode};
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
  if(!national){
   assert.equal((await req('/open-world')).status,503);
   assert.equal((await req(api)).status,503);
   assert.deepEqual(audit(),{worlds:0,receipts:0,positions:0});
   return
  }
  assert.equal((await req('/open-world',{token:''})).status,401);
  assert.equal((await req(api,{cookie:'trial_id='+owner.token})).status,401);
  assert.equal((await req(api,{mode:'legacy-3'})).status,403);
  for(const path of ['/fixture-login','/api/world/society','/api/world/society/presence','/api/world/transit',
   '/api/world/clock','/api/world/world63/society/official-backpack','/city2d','/life','/explore'])
   assert.equal((await req(path)).status,404,path);
  assert.equal((await req(api,{origin:'https://outside.invalid',body:purchase})).status,403);
  assert.equal((await req(api,{body:purchase})).status,409);
  const blank=await (await req(api,{token:fresh.token})).json();
  assert.equal(blank.admission,'world-not-ready');
  assert.equal(blank.account,null);
  assert.ok(!blank.me);
  assert.equal(blank.communications,undefined);
  assert.deepEqual(audit(),{worlds:0,receipts:0,positions:0});
  const page=await req('/open-world');
  assert.equal(page.status,200);
  assert.match(page.headers.get('content-security-policy'),/connect-src https:\/\/world63-owner-test.invalid\/api\/world\/world63\/society https:\/\/world63-owner-test.invalid\/api\/world\/world63\/society\/presence;/);
  const html=await page.text();
  assert.match(html,/<body data-world63-owner-play>/);
  assert.match(html,/<a id="world63PhoneLink" href="\/phone" target="_blank" rel="noopener noreferrer" hidden>/);
  assert.match(html,/<a id="world63NpcLink" href="\/neighbors" target="_blank" rel="noopener noreferrer" hidden>/);
  assert.doesNotMatch(page.headers.get('content-security-policy'),/\/phone|\/neighbors|\/api\/world\/npc/);
  assert.match(html,/\/world63-assets\/city2d.js\?v=w63owner1/);

  const state=create(start);
  act(state,owner.id,{type:'shop',firm:6,price:18}); // actor shape prepared by fixture, not by GET
  delete state.people[owner.id].bag['6'];
  db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify(state));
  const [x,y]=streetStops.home;
  const point={room:'street',x,y};
  const before=await (await req(api,{token:fresh.token})).json();
  assert.equal(before.admission,'new-player');
  assert.equal(before.account,null);
  assert.ok(!before.me);
  assert.equal(before.communications,undefined);
  assert.equal((await req(api,{token:fresh.token,body:purchase})).status,409);
  assert.equal((await req(pos,{token:fresh.token,body:point})).status,409);
  assert.deepEqual(audit(),{worlds:1,receipts:0,positions:0});

  clock.paused=true;clock.rate=0;
  assert.equal((await req(api,{body:purchase})).status,409);
  assert.equal((await req(pos,{body:point})).status,409);
  assert.deepEqual(audit(),{worlds:1,receipts:0,positions:0});
  const snapshot=await (await req(api)).json();
  assert.equal(snapshot.paused,true);
  assert.equal(snapshot.communications,undefined);
  assert.equal(snapshot.account.deposit,2000);
  assert.deepEqual(snapshot.me.bag,{});

  clock.paused=false;clock.rate=50;
  const ready=await (await req(api)).json();
  assert.equal(ready.communications,true);
  assert.equal(ready.readOnly,true);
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
