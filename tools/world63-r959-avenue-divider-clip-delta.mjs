// Source-candidate utility only: exact byte-pinned narrow edits on five
// already deployed module bodies. Never fetch, upload or execute Workers.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const manifest=JSON.parse(readFileSync(new URL('./fixtures/world63-r959-avenue-divider-clips.json',import.meta.url)));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export function patchClipModule(bytes,patch,reverse=false){
 const input=Buffer.from(bytes),inputHash=reverse?patch.candidate:patch.original,outputHash=reverse?patch.original:patch.candidate;
 if(digest(input)!==inputHash)throw Error('unexpected original SHA '+patch.name);
 const old=Buffer.from(reverse?patch.replacement:patch.old),replacement=Buffer.from(reverse?patch.old:patch.replacement);
 const offset=input.indexOf(old);
 if(offset<0||input.indexOf(old,offset+old.length)>=0||input.includes(replacement))throw Error('non-unique clip anchor '+patch.name);
 const output=Buffer.concat([input.subarray(0,offset),replacement,input.subarray(offset+old.length)]);
 if(digest(output)!==outputHash)throw Error('unexpected candidate SHA '+patch.name);
 const restored=Buffer.concat([output.subarray(0,offset),old,output.subarray(offset+replacement.length)]);
 if(!restored.equals(input))throw Error('non-reversible clip edit '+patch.name);
 return output;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const input=resolve(process.argv[2]??''),output=resolve(process.argv[3]??'');
 if(!process.argv[2]||!process.argv[3]||input===output)throw Error('require distinct input and output directories');
 const reverse=process.argv[4]==='--reverse',prepared=[];
 for(const patch of manifest.patches){
  const candidate=patchClipModule(readFileSync(resolve(input,patch.name)),patch,reverse);
  prepared.push({name:patch.name,candidate});
 }
 mkdirSync(output,{recursive:true});
 for(const {name,candidate} of prepared)writeFileSync(resolve(output,name),candidate,{flag:'wx'});
 console.log(JSON.stringify({source:manifest.source,reverse,files:prepared.map(({name,candidate})=>({name,bytes:candidate.length,sha256:digest(candidate)}))}));
}
