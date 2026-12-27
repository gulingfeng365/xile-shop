// Run both geometry modes independently: CITY_NATIONAL=0|1 node --test <this file>
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {national} from '../../site/city2d-grid.js';

const source=()=>execFileSync('python3',[
 fileURLToPath(new URL('../../tools/build-city2d-worker.py',import.meta.url)),'--world63-auth-readonly'
],{encoding:'utf8',maxBuffer:32*1024*1024});

test('authenticated 63-city package resolves isolated map assets and rejects legacy routes and mutations',async()=>{
 const generated=source();
 assert.equal(generated,source());
 const files=JSON.parse(generated.split('\n')[0].slice(14,-1));
 assert.ok(Object.keys(files).length>80);
 const escaped=generated.replace("'./world63-auth-entry.mjs'",JSON.stringify(new URL('./world63-auth-entry.mjs',import.meta.url).href));
 const {default:app}=await import('data:text/javascript;base64,'+Buffer.from(escaped).toString('base64'));
 const {db,XILE_DB}=sandbox(),{id,token}=await guest(db);
 const base='https://isolated-world63.invalid',clockRequest=[];
 const sample={worldMs:1700000000000,paused:true,rate:0,revision:2,
  calendar:{revision:'1995-safe',displayInstantMs:788918400000,localIso:'1995-01-01T08:00:00.000+08:00'}};
 const env={SOCIETY:'enabled',XILE_DB,WORLD_CLOCK:{fetch(request){
  clockRequest.push(request.url);
  return Response.json(sample)
 }}};
 const get=(path,cookie='__Host-xile_session='+token,method='GET',bindings=env)=>app.fetch(
  new Request(base+path,{method,headers:cookie?{cookie}:undefined}),bindings
 );
 const network=globalThis.fetch;
 globalThis.fetch=()=>{throw Error('External network not allowed during unit test')};
 try{
  assert.equal(app.scheduled,undefined);
  if(!national){
   assert.equal((await get('/open-world')).status,503);
   assert.equal((await get('/api/world/society')).status,503);
   assert.equal(clockRequest.length,0);
   return
  }
  assert.equal((await get('/open-world','')).status,401);
  assert.equal((await get('/open-world','trial_id='+token)).status,401);
  assert.equal((await get('/open-world',undefined,'GET',{})).status,503);
  const fresh=await get('/api/world/society');
  assert.equal(fresh.status,200);
  const notReady=await fresh.json();
  assert.equal(notReady.admission,'world-not-ready');
  assert.equal(notReady.account.deposit,2000);
  assert.equal(notReady.paused,true);
  assert.equal(notReady.me,undefined);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM society_world').get().n,0);
  const page=await get('/open-world');
  assert.equal(page.status,200);
  assert.match(page.headers.get('content-security-policy'),/connect-src https:\/\/isolated-world63.invalid\/api\/world\/society;/);
  const html=await page.text();
  assert.match(html,/<html data-module="open-world" data-nation="63"/);
  assert.match(html,/<body data-world63-auth-readonly>/);
  assert.doesNotMatch(html,/data-static-map/);
  assert.match(html,/src="\/world63-assets\/city2d\.js\?v=w63r1"/);

  assert.match(page.headers.get('content-security-policy'),/frame-src 'none'; frame-ancestors 'none'/);
  assert.doesNotMatch(html,/worldTransit|四站班表/);
  const map=await get('/world63-assets/city2d.js?v=w63r1','');
  const runtime=await map.text();
  assert.doesNotMatch(runtime,/\/api\/world\/transit|['"]\/transit['"]|fourStationPilot|worldTransit/);
  assert.match(runtime,/openTransit/);
  for(const path of ['/world63-assets/city2d-world-transit-panel.html',
   '/world63-assets/city2d-world-transit-client.js','/world63-assets/city2d-world-transit-style.css']){
   assert.equal((await get(path,'')).status,404,path);
   assert.equal((await get(path)).status,404,path);
  }
  for(const asset of Object.keys(files).filter(n=>!n.endsWith('.html'))){
   const response=await get('/world63-assets'+asset+'?v=w63r1','');
   assert.equal(response.status,200,asset);
   assert.equal(response.headers.get('x-city2d-version'),'world63-auth-r1');
   for(const [,ref] of (await response.text()).matchAll(/(?:from\s*|import\s*\()\s*['"]([./a-z0-9-]+\.m?js)(?:\?[^'"]*)?['"]/g)){
    assert.ok(!ref.startsWith('/city2d'),ref);
    if(asset==='/city2d.js'&&['./city2d-private-motion-ui.js','./city2d-isolated-lake-ui.js','./city2d-isolated-login-ui.js'].includes(ref)){
     // Dynamic imports inside the opt-in owner block are intentionally absent here.
     assert.doesNotMatch(html,/data-world63-private-motion-pilot|data-world63-owner-play/);
     assert.match(runtime,/const privatePilotOptIn=world63OwnerPlay&&privatePilotRequested/);
     const block=runtime.slice(runtime.indexOf('function preparePrivateMotion(){'),runtime.indexOf('const shared={host:',runtime.indexOf('function preparePrivateMotion(){')));
     assert.match(block,/^function preparePrivateMotion\(\)\{\s*if\(!privatePilotOptIn\)return;/);
     assert.ok(block.includes("import('"+ref+"?"));
     assert.equal(runtime.split(ref).length,2);
     assert.ok(!files[ref.slice(1)]);
     assert.equal((await get('/world63-assets'+ref.slice(1))).status,404);
     continue
    }
    assert.ok(files['/'+ref.split('/').pop()],ref)
   }
  }
  // Only create a prepared official-shaped state inside the in-memory harness.
  const state=create(sample.worldMs);
  act(state,id,{type:'shop',firm:6,price:18});
  assert.equal(state.people[id].bag['6'],1);
  db.prepare('INSERT INTO society_world VALUES (1,7,?)').run(JSON.stringify(state));
  db.prepare('UPDATE bank_accounts SET deposit=1982 WHERE user_id=?').run(id);
  const resp=await get('/api/world/society?crew=0,2');
  assert.equal(resp.status,200);
  const snapshot=await resp.json();
  assert.equal(snapshot.worldVersion,7);
  assert.equal(snapshot.paused,true);
  assert.equal(snapshot.readOnly,true);
  assert.equal(snapshot.calendar.localIso,sample.calendar.localIso);
  assert.equal(snapshot.account.deposit,1982);
  assert.equal(snapshot.me.bag['6'],1);
  assert.equal(snapshot.firms.length,756);
  assert.equal(snapshot.officialBackpackAvailable,undefined);
  const newcomer=await guest(db,300);
  db.prepare('DELETE FROM bank_accounts WHERE user_id=?').run(newcomer.id);
  const justJoined=await get('/api/world/society','__Host-xile_session='+newcomer.token);
  const admission=await justJoined.json();
  assert.equal(justJoined.status,200);
  assert.equal(admission.admission,'new-player');
  assert.equal(admission.account,null);
  assert.equal(admission.me,undefined);
  assert.equal(admission.calendar.localIso,sample.calendar.localIso);
  for(const path of ['/life','/city2d','/city2d.js','/city2d-world-transit-panel.html','/city-lab',
   '/city-lab-engine.mjs','/explore','/transit','/api/world/clock','/api/world/transit','/api/world/society/presence',
   '/api/world/society/official-backpack','/world63-assets/_worker.js'])
   assert.equal((await get(path)).status,404,path);
  assert.equal((await get('/api/world/society',undefined,'POST')).status,405);
  assert.equal((await get('/api/world/transit',undefined,'POST')).status,404);
  assert.ok(clockRequest.length>0);
  assert.ok(clockRequest.every(u=>new URL(u).pathname==='/api/world/clock'));
  assert.equal(db.prepare('SELECT COUNT(*) n FROM society_presence').get().n,0);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM society_receipts').get().n,0);
  assert.equal(db.prepare('SELECT version FROM society_world').get().version,7);
  assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit,1982)
 }finally{globalThis.fetch=network;db.close()}
});
