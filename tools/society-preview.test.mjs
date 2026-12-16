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
test('manual memory preview expires without requests',{timeout:8000},async t=>{
 const {child,exit}=run(t,['development/society/preview.mjs'],{PORT:'0',TRIAL_DB:':memory:',TRIAL_IDLE_SECONDS:'1'});
 const output=once(child.stdout,'data');
 assert.equal((await exit)[0],0);
 assert.match(String((await output)[0]),/Idle in-memory preview stopped/);
});
