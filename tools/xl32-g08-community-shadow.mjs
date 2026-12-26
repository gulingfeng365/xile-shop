// Test the two-file community delta on top of the reviewed campus bridge.
// Never apply a patch to a shared source file or to a live Worker.
import {readFileSync,mkdtempDisposableSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {registerHooks} from 'node:module';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const digests=[
 ['duty-scene','eb1d0a0e84cb689b69cdc150c1c0e9b0d3ca0b1de224ab05984423f47506ed3c',
  '8e6ece7e45eaf5787a80cfc31d09f2a2b5e9144aea14502ff5ec229b9348a41a',
  '92e9ee910bad81d5705d2711dd20a7bfae1b52d3035c13b30a1f068cee502a3c'],
 ['duty-d1','3b536d3e89c2f126aeab0d60d9730778655354c054c27603b800f8ca52b5078c',
  '111a28e1e49600bd40b5df627a79e6adeaf52de2bd06f5da1cbef91a1e90d557'],
 ['pilot-scene','63d2f3a5399ff0db758c2422fa6c858526599ff681497a1303131d840c55a301',
  '084867b0add05c7e5bc6fc253caf0155d00d339ea39dfc87b7c4bd4119e5e710',
  '9d00d1f02d4998381351d7848c181c23d1b9244267631c868136c78c7a2b00e7']
];
const sha=data=>createHash('sha256').update(data).digest('hex');
const base=name=>new URL('../development/society/world63-occupation-'+name+'.mjs',import.meta.url);
const tag='?xl32g08=community-review';

export async function reviewCommunityOwner(){
 const campus=readFileSync(process.env.XILE_G08_CAMPUS_STATION_PATCH??new URL('xl32-g08-campus-station.patch',import.meta.url),'utf8');
 if(sha(campus)!=='f8ceb474fe5573ed66331f488b55200cdb8fd821834413ca2d9a69457a479efc')throw Error('unreviewed campus candidate');
 const updates=[campus,readFileSync(new URL('xl32-g08-community-station.patch',import.meta.url),'utf8')];
 const sources=new Map();
 using temp=mkdtempDisposableSync(join(tmpdir(),'xl32-community-review-'));
 for(const [name,...versions] of digests){
  const url=base(name),path=fileURLToPath(url),original=readFileSync(path);
  let data=original;
  const version=versions.indexOf(sha(data));
  if(version<0)throw Error('shared owner changed, review integration');
  for(let i=version;i<versions.length-1;i++){
   const patch=updates[i].split(/(?=^--- a\/)/m).find(s=>s.startsWith('--- a/development/society/world63-occupation-'+name+'.mjs\n'));
   if(!patch)throw Error('missing station patch');
   const source=join(temp.path,name+'-'+i+'.mjs'),input=source+'.patch';
   writeFileSync(source,data,{mode:0o600,flag:'wx'});writeFileSync(input,patch,{mode:0o600,flag:'wx'});
   const p=spawnSync('patch',['--silent','--batch','--reject-file=-','--fuzz=0','--output=-','--input='+input,source],
    {timeout:5000});
   if(p.status!==0||sha(p.stdout)!==versions[i+1]||sha(readFileSync(path))!==sha(original))
    throw Error('community candidate digest mismatch');
   data=p.stdout;
  }
  sources.set(url.href+tag,data);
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
