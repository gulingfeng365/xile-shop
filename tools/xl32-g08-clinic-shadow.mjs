// QA only. Compile the reviewed patch against the exact original bytes
// through an in-memory ESM loader. Never update the shared owner's file.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {registerHooks} from 'node:module';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const sha=data=>createHash('sha256').update(data).digest('hex');
const original='409678a48568cc3169e90830604772b70880484de3484120491a9d7b4e6cf364';
const candidate='ec3bbfa801ffd547112815f1c888668c7098fc28446a9f59526b04c2cb47273c';
const file=new URL('../development/society/world63-occupation-clinic-pilot.mjs',import.meta.url);

export async function clinicOwnerCandidate(){
 const input=fileURLToPath(new URL('xl32-g08-clinic-origin.patch',import.meta.url));
 const source=readFileSync(file);
 if(sha(source)===candidate)return (await import(file.href)).createPrivateClinicOwner;
 if(sha(source)!==original)throw Error('clinic source changed, review new owner before integration');
 const result=spawnSync('patch',['--batch','--silent','--fuzz=0','--reject-file=-','--output=-',
  '--input='+input,fileURLToPath(file)],{timeout:5000});
 if(result.status!==0||sha(result.stdout)!==candidate||sha(readFileSync(file))!==original)
  throw Error('clinic integration digest mismatch');
 const target=file.href+'?xl32g08=review';
 const hook=registerHooks({load(url,context,next){
  return url===target?{format:'module',source:result.stdout,shortCircuit:true}:next(url,context);
 }});
 try{return (await import(target)).createPrivateClinicOwner}
 finally{hook.deregister()}
}
