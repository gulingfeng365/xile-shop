import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {sandbox,guest} from './preview.mjs';
import {officialEntry} from './entry.mjs';

const base='https://xn--fjqs1p.shop';
const build=fileURLToPath(new URL('../../tools/build-city2d-worker.py',import.meta.url));
async function bundle(integrated,national=false){
 const args=[build,...(integrated?['--integrated']:[]),...(national?['--national-route-candidate']:[])];
 let text=execFileSync('python',args,{encoding:'utf8',maxBuffer:4_000_000});
 // Import the generated module entirely in memory, with no live bindings.
 text=text.replace("'./entry.mjs'",JSON.stringify(new URL('./entry.mjs',import.meta.url).href));
 return (await import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'))).default
}
test('A paused clock, missing bank, anonymous session or incomplete migration preserves the current walking map',async()=>{
 const env=sandbox(),actor=await guest(env.db);
 const assets={fetch:async()=>new Response('new')};
 const gate=officialEntry(assets,()=>new Response('existing'));
 const open=async(cookie='__Host-xile_session='+actor.token)=>await (await gate.fetch(new Request(base+'/city2d',{headers:{cookie}}),env)).text();
 assert.equal(await open(),'existing');
 env.SOCIETY='enabled';
 assert.equal(await open('trial_id='+actor.token),'existing');
 const running=env.WORLD_CLOCK.fetch;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:0,rate:0,paused:true});
 assert.equal(await open(),'existing');
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:0,rate:60});
 assert.equal(await open(),'existing');
 env.WORLD_CLOCK.fetch=running;
 assert.equal(await open(),'new');
 env.db.exec('DROP TRIGGER society_post');
 assert.equal(await open(),'existing');
 assert.equal((await gate.fetch(new Request(base+'/api/world/society'),env)).status,503);
 const fresh=sandbox(),a=await guest(fresh.db);
 fresh.db.exec('DELETE FROM bank_accounts');
 Object.assign(env,fresh,{SOCIETY:'enabled'});
 assert.equal(await open('__Host-xile_session='+a.token),'existing')
});
test('Walking entry serves one complete module graph in static and gated builds',async t=>{
 const privateClients=new Set(['private-motion-ui','isolated-lake-ui','isolated-login-ui']
  .map(name=>'/city2d-'+name+'.js?v=r78'));
 // Optional owner-only imports also appear in the source graph. Verify
 // they are NOT shipped here, with a local 404 origin and no live fetch.
 t.mock.method(globalThis,'fetch',request=>{
  const {pathname,search}=new URL(request.url);
  assert.ok(privateClients.has(pathname+search),'unbundled asset '+request.url);
  return new Response(null,{status:404});
 });
 const env=sandbox(),{token}=await guest(env.db);
 t.after(()=>env.db.close());
 env.SOCIETY='enabled';
 for(const integrated of [false,true]){
  const app=await bundle(integrated);
  const queue=new Set(['/city2d']);
  for(const path of queue){
   const response=await app.fetch(new Request(base+path,{headers:{cookie:'__Host-xile_session='+token}}),env);
   if(privateClients.has(path)){assert.equal(response.status,404,path);continue}
   assert.equal(response.status,200,path);
   const data=await response.text();
   if(path==='/city2d'){
    assert.equal(data.includes('data-static-map'),!integrated);
    if(integrated)assert.equal(response.headers.get('cache-control'),'private, no-store')
   }
   assert.doesNotMatch(data,/(?:from\s*|import\s*\(\s*)['"]\/world63-assets\/city2d-/);
   for(const [,file] of data.matchAll(/["']((?:\.\/|\/)city2d(?:-[a-z0-9]+)*\.(?:js|mjs|css)(?:\?v=r\d+)?)["']/g)){
    assert.match(file,/\?v=r78$/);queue.add(file.replace(/^\./,''))
   }
  }
  assert.ok(queue.size>=26,queue.size+' assets');
  for(const name of ['rural-parcel-mount','rural-housing-manifest','urban-apartment-panel','formal-encounter','g102-cabin','art'])
   assert.ok(queue.has('/city2d-'+name+'.js?v=r78'),name);
  for(const name of ['alignment','rail-cover','rail-land'])assert.ok(queue.has('/city2d-'+name+'.js?v=r78'),name);
  assert.ok(queue.has('/city2d-coachwork.js?v=r78')&&queue.has('/city2d-incident.js?v=r78'))
 }
})

test('national shared candidate identifies /city2d as 63 cities without owner or trial credentials',async t=>{
 const env=sandbox(),{token}=await guest(env.db);
 t.after(()=>env.db.close());
 env.SOCIETY='enabled';
 t.mock.method(globalThis,'fetch',request=>assert.fail('unbundled asset '+request.url));
 const app=await bundle(true,true);
 const get=path=>app.fetch(new Request(base+path,{headers:{cookie:'__Host-xile_session='+token}}),env);
 const html=await (await get('/city2d')).text();
 assert.equal(html.match(/data-nation="63"/g)?.length,1);
 assert.doesNotMatch(html,/data-world63-owner-play|data-static-map|data-world63-fixture-play/);
 assert.equal((await (await get('/open-world')).text()).match(/data-nation="63"/g)?.length,1);
 const ui=await (await get('/city2d-society.js?v=r78')).text();
 assert.match(ui,/朋友去哪儿/);
 assert.match(ui,/const endpoint='\/api\/world\/society'/);
});
