import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as wait} from 'node:timers/promises';

function run(t,args,env={}){
 const child=spawn(process.execPath,args,{env:{...process.env,...env}});
 t.after(()=>{if(child.exitCode===null&&!child.signalCode)child.kill()});
 return {child,exit:once(child,'exit')};
}
for(const mode of ['success','failure','interrupt','lost parent']){
 test('isolated preview cleanup on '+mode,{timeout:10000},async t=>{
  const script=`
   const url=process.env.CITY_URL;
   if(!(await fetch(url+'/life')).ok)process.exit(2);
   console.log(url);
   ${mode==='success'?'process.exit(0)':mode==='failure'?'process.exit(7)':'setTimeout(()=>{},3000)'}
  `;
  const {child,exit}=run(t,['tools/with-society-preview.mjs',process.execPath,'-e',script]);
  const url=String((await once(child.stdout,'data'))[0]).trim();
  if(mode==='interrupt')child.kill('SIGTERM');
  if(mode==='lost parent')child.kill('SIGKILL');
  const [code,signal]=await exit;
  if(mode==='lost parent')assert.equal(signal,'SIGKILL');
  else assert.equal(code,mode==='success'?0:mode==='failure'?7:143);
  for(let i=0;i<30;i++){
   try{await fetch(url+'/life',{headers:{connection:'close'}})}catch{return}
   await wait(50);
  }
  assert.fail('preview still listening');
 });
}
test('managed preview serves the map entry assets without a candidate pin',{timeout:10000},async t=>{
 const script=`
  const {default:assert}=await import('node:assert/strict');
  const origin=process.env.CITY_URL;
  const entries=await Promise.all(['/city2d','/open-world'].map(async path=>{
   const response=await fetch(origin+path);
   assert.equal(response.status,200,path);
   return response.text();
  }));
  const legacyScript=entries[0].match(/<script type="module" src="([^"]+)"/)[1];
  const legacySource=await (await fetch(origin+legacyScript)).text();
  for(const entry of [entries[1],legacySource]){
   const paths=[...entry.matchAll(/(["'])(\\/world63-assets\\/[^"']+)\\1/gm)].map(match=>match[2]);
   assert.ok(paths.length);
   for(const path of paths){
    const response=await fetch(origin+path);
    assert.equal(response.status,200,path);
    const css=new URL(path,origin).pathname.endsWith('.css');
    assert.match(response.headers.get('content-type'),css?/^text\\/css\\b/:/^text\\/javascript\\b/);
    await response.body.cancel();
   }
  }
  for(const prefix of ['', '/world63-assets']){
   for(const part of ['module','core']){
    const path=prefix+'/three-walk/vendor/three.'+part+'.min.js';
    const response=await fetch(origin+path);
    assert.equal(response.status,200,path);
    assert.match(response.headers.get('content-type'),/^text\\/javascript\\b/);
    await response.body.cancel();
   }
  }
  for(const path of ['/world63-assets/open-world.html','/world63-assets/three-walk/vendor/other.js','/three-walk/assets/ginkgo-walker.glb']){
   assert.equal((await fetch(origin+path)).status,404,path);
  }
 `;
 const {child,exit}=run(t,['tools/with-society-preview.mjs',process.execPath,'--input-type=module','-e',script],{
  CITY_NATIONAL:'1',CITY_REBUILD_BUNDLE:''
 });
 child.stderr.setEncoding('utf8');
 let stderr='';
 child.stderr.on('data',chunk=>{stderr+=chunk});
 assert.equal((await exit)[0],0,stderr);
});
test('manual memory preview expires without requests',{timeout:8000},async t=>{
 const {child,exit}=run(t,['development/society/preview.mjs'],{PORT:'0',TRIAL_DB:':memory:',TRIAL_IDLE_SECONDS:'1'});
 const output=once(child.stdout,'data');
 assert.equal((await exit)[0],0);
 assert.match(String((await output)[0]),/Idle in-memory preview stopped/);
});
