import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {patchResume} from './patch-resume-local.mjs';
const [input,output,expected,extract,deltaPath]=process.argv.slice(2);
const sha=v=>createHash('sha256').update(v).digest('hex'),before=readFileSync(input,'utf8');if(sha(before)!==expected||!extract)throw Error('wrong exact artifact');
const assets=new Map([...before.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
const unpack=k=>gunzipSync(Buffer.from(assets.get(k),'base64')).toString('utf8');
const map='/city2d.js',html='/open-world.html',mapOld=unpack(map),htmlOld=unpack(html);
const mapNew=patchResume(mapOld),suffix='-resume511-local-'+sha(mapNew).slice(0,12);
const htmlNew=htmlOld.replace(/city2d\.js\?v=[\w.-]+(?=["'])/g,m=>m+suffix);
if(htmlNew===htmlOld)throw Error('map cache anchor missing');
const edits=[[map,mapNew],[html,htmlNew]].map(([key,value])=>{
 const old=JSON.stringify(key)+':'+JSON.stringify(assets.get(key)),next=JSON.stringify(key)+':'+JSON.stringify(gzipSync(value,{level:9}).toString('base64'));
 if(before.split(old).length!==2)throw Error('asset anchor '+key);
 return {key,offset:before.indexOf(old),old,next}
}).sort((a,b)=>b.offset-a.offset);
let out=before;
for(const e of edits){if(out.slice(e.offset,e.offset+e.old.length)!==e.old)throw Error('delta anchor');out=out.slice(0,e.offset)+e.next+out.slice(e.offset+e.old.length)}
let reverse=out;
for(const e of edits.slice().reverse()){if(reverse.slice(e.offset,e.offset+e.next.length)!==e.next)throw Error('inverse anchor');reverse=reverse.slice(0,e.offset)+e.old+reverse.slice(e.offset+e.next.length)}
if(reverse!==before)throw Error('inverse mismatch');
writeFileSync(output,out,{flag:'wx'});mkdirSync(extract,{recursive:true});
for(const [k,p] of assets){const q=k===map?mapNew:k===html?htmlNew:gunzipSync(Buffer.from(p,'base64'));writeFileSync(resolve(extract,k.slice(1)),q)}
const manifest={source:expected,target:sha(out),changed:[{name:map,old:sha(mapOld),new:sha(mapNew)},{name:html,old:sha(htmlOld),new:sha(htmlNew)}],unchanged:assets.size-2,suffix};
if(deltaPath)writeFileSync(deltaPath,JSON.stringify({...manifest,offsetEncoding:'UTF-16',delta:edits.map(({key,offset,old,next})=>({key,offset,length:old.length,oldSha256:sha(old),next}))})+'\n',{flag:'wx'});
console.log(JSON.stringify(manifest,null,2))
