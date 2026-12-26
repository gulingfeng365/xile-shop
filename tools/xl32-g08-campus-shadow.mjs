// Compile the three reviewed edits entirely in memory for the shared
// owner's integration test. Never change source files or default imports.
import {readFileSync,mkdtempDisposableSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {registerHooks} from 'node:module';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const digests=[
 ['duty-scene','eb1d0a0e84cb689b69cdc150c1c0e9b0d3ca0b1de224ab05984423f47506ed3c','8e6ece7e45eaf5787a80cfc31d09f2a2b5e9144aea14502ff5ec229b9348a41a'],
 ['duty-d1','3b536d3e89c2f126aeab0d60d9730778655354c054c27603b800f8ca52b5078c','111a28e1e49600bd40b5df627a79e6adeaf52de2bd06f5da1cbef91a1e90d557'],
 ['pilot-scene','63d2f3a5399ff0db758c2422fa6c858526599ff681497a1303131d840c55a301','084867b0add05c7e5bc6fc253caf0155d00d339ea39dfc87b7c4bd4119e5e710']
];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const tag='?xl32-campus=review';
const base=name=>new URL('../development/society/world63-occupation-'+name+'.mjs',import.meta.url);
export async function reviewCampusOwner(){
 const changes=readFileSync(new URL('xl32-g08-campus-station.patch',import.meta.url),'utf8').split(/(?=^--- a\/)/m);
 if(changes.length!==digests.length)throw Error('unexpected campus patch set');
 const sources=new Map();
 using temp=mkdtempDisposableSync(join(tmpdir(),'xl32-campus-review-'));
 for(const [i,[name,old,expected]] of digests.entries()){
  const url=base(name),path=fileURLToPath(url),original=readFileSync(path);
  if(sha(original)===expected){sources.set(url.href+tag,original);continue}
  if(sha(original)!==old)throw Error('shared owner changed, review integration');
  const input=join(temp.path,name+'.patch');
  writeFileSync(input,changes[i],{mode:0o600,flag:'wx'});
  const p=spawnSync('patch',['--silent','--batch','--reject-file=-','--fuzz=0','--output=-','--input='+input,path],
   {timeout:5000});
  if(p.status!==0||sha(p.stdout)!==expected||sha(readFileSync(path))!==old)throw Error('candidate digest mismatch');
  sources.set(url.href+tag,p.stdout);
 }
 const hooks=registerHooks({
  resolve(id,context,next){
   const value=next(id,context);
   if(sources.has(context.parentURL)&&sources.has(value.url+tag))return {...value,url:value.url+tag};
   return value;
  },
  load(url,context,next){
   if(sources.has(url))return {format:'module',source:sources.get(url),shortCircuit:true};
   return next(url,context);
  }
 });
 try{return (await import(base('pilot-scene').href+tag)).createPilotSceneOwner}
 finally{hooks.deregister()}
}
