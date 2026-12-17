import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {sandbox,guest} from './preview.mjs';

const build=fileURLToPath(new URL('../../tools/build-city2d-worker.py',import.meta.url));
const workerSource=()=>execFileSync('python',[build,'--world63-readonly'],{encoding:'utf8'});
const origin='https://isolated-world63.invalid';

test('the namespaced artifact never falls through, synthesizes no state, and exposes only an authenticated read-only snapshot',async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=()=>{throw Error('Unexpected external fetch')};
 try{
  const source=workerSource();
  assert.equal(source,workerSource());
  const tree=JSON.parse(source.split('\n')[0].slice(14,-1));
  assert.ok(Object.keys(tree).length>75);
  assert.ok(!tree['/city2d.html']&&!tree['/city-lab.html']&&!tree['/explore.html']);
  const rewritten=source.replace("'./world63-entry.mjs'",JSON.stringify(new URL('./world63-entry.mjs',import.meta.url).href));
  const {default:app}=await import('data:text/javascript;base64,'+Buffer.from(rewritten).toString('base64'));
  assert.equal(app.scheduled,undefined);
  const {db,XILE_DB}=sandbox(),{id,token}=await guest(db);
  const env={SOCIETY:'enabled',XILE_DB,WORLD_CLOCK:{fetch(request){
   assert.ok(request instanceof Request);
   return Response.json({worldMs:1700000000000,paused:true,rate:0,revision:2})
  }}};
  const run=(path,cookie='__Host-xile_session='+token,method='GET',bindings=env)=>
   app.fetch(new Request(origin+path,{method,headers:{cookie}}),bindings);
  assert.equal((await run('/open-world','')).status,401);
  assert.equal((await run('/open-world','trial_id='+token)).status,401);
  assert.equal((await run('/api/world/society','__Host-xile_session=expired')).status,401);
  assert.equal((await run('/api/world/society')).status,503);
  assert.equal((await run('/open-world')).status,503);
  assert.equal((await run('/open-world',undefined,'GET',{})).status,503);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM society_world').get().n,0);
  db.prepare('INSERT INTO society_world VALUES (1,8,?)').run(JSON.stringify({now:1700000000000,lawRevision:3}));
  db.prepare('UPDATE bank_accounts SET deposit=1843, frozen=1 WHERE user_id=?').run(id);
  const read=(await run('/api/world/society'));
  assert.equal(read.status,200);
  const state=await read.json();
  assert.deepEqual(state,{readOnly:true,worldMs:1700000000000,paused:true,rate:0,worldVersion:8,account:{deposit:1843,frozen:true}});
  assert.equal(read.headers.get('cache-control'),'private, no-store');
  for(const path of ['/','/open-world/','/open-world.html','/life','/city2d','/city2d.js','/city-lab',
    '/city-lab-engine.mjs','/explore','/_labs/city-scene.html','/api/world/society/presence',
    '/world63-assets/presence','/world63-assets/open-world.html','/world63-assets/_worker.js'])
   assert.equal((await run(path)).status,404,path);
  for(const method of ['POST','PUT','HEAD','DELETE'])assert.equal((await run('/api/world/society',undefined,method)).status,405);
  const page=await run('/open-world');
  assert.equal(page.status,200);
  assert.equal((await run('/open-world',undefined,'HEAD')).status,200);
  assert.match(page.headers.get('content-security-policy'),/frame-src 'none'/);
  assert.match(page.headers.get('content-security-policy'),/connect-src https:\/\/isolated-world63.invalid\/api\/world\/society;/);
  const html=await page.text();
  assert.match(html,/<html data-module="open-world" data-nation="63"/);
  assert.match(html,/<body data-static-map>/);
  assert.match(html,/src="\/world63-assets\/city2d\.js\?v=r78"/);
  assert.match(html,/href="\/world63-assets\/city2d\.css\?v=r78"/);
  for(const asset of Object.keys(tree).filter(key=>key!=='/open-world.html')){
   const r=await run('/world63-assets'+asset+'?v=r78','');
   assert.equal(r.status,200,asset);
   assert.equal(r.headers.get('x-city2d-version'),'world63-readonly-r1');
   const body=await r.text();
   for(const [,target] of body.matchAll(/(?:from\s*|import\s*\()\s*['"]([./a-z0-9-]+\.m?js)(?:\?[^'"]*)?['"]/g)){
    assert.ok(!target.startsWith('/city2d'),target);
    assert.ok(tree['/'+target.split('/').pop()],target)
   }
  }
  env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:1699999999999,paused:true,rate:0,revision:2});
  assert.equal((await run('/api/world/society')).status,503);
  env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:1700000000000,paused:null,rate:0,revision:2});
  assert.equal((await run('/open-world')).status,503);
  assert.equal(db.prepare('SELECT version FROM society_world WHERE singleton=1').get().version,8);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM society_receipts').get().n,0);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM society_presence').get().n,0);
  assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit,1843);
  db.close();
 }finally{globalThis.fetch=original}
});
