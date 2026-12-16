import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {sandbox,guest} from './preview.mjs';
import {officialEntry} from './entry.mjs';

const base='https://xn--fjqs1p.shop';
const build=fileURLToPath(new URL('../../tools/build-city2d-worker.py',import.meta.url));
async function bundle(integrated){
 let text=execFileSync('python',[build,...(integrated?['--integrated']:[])],{encoding:'utf8'});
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
test('Walking entry serves one complete module graph in static and gated builds',async()=>{
 const env=sandbox(),{token}=await guest(env.db);
 env.SOCIETY='enabled';
 for(const integrated of [false,true]){
  const app=await bundle(integrated);
  const queue=new Set(['/city2d']);
  for(const path of queue){
   const response=await app.fetch(new Request(base+path,{headers:{cookie:'__Host-xile_session='+token}}),env);
   assert.equal(response.status,200,path);
   const data=await response.text();
   if(path==='/city2d'){
    assert.equal(data.includes('data-static-map'),!integrated);
    if(integrated)assert.equal(response.headers.get('cache-control'),'private, no-store')
   }
   for(const [,file] of data.matchAll(/["']((?:\.\/|\/)city2d(?:-[a-z]+)*\.(?:js|mjs|css)(?:\?v=r\d+)?)["']/g)){
    assert.match(file,/\?v=r78$/);queue.add(file.replace(/^\./,''))
   }
  }
  assert.ok(queue.size>=26,queue.size+' assets');
  for(const name of ['alignment','rail-cover','rail-land'])assert.ok(queue.has('/city2d-'+name+'.js?v=r78'),name);
  assert.ok(queue.has('/city2d-coachwork.js?v=r78')&&queue.has('/city2d-incident.js?v=r78'))
 }
})
