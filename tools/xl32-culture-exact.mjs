import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {cultureSlice} from './xl32-culture-slice-apply.mjs';
const [input,output,expected]=process.argv.slice(2),hash=x=>createHash('sha256').update(x).digest('hex');
const original=readFileSync(input,'utf8');
if(!expected||hash(original)!==expected)throw Error('unexpected official main');
const entries=[...original.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)];
const assets=new Map(entries.map(m=>[m[1],m[2]]));
if(entries.length!==assets.size)throw Error('duplicate static paths');
const content=k=>gunzipSync(Buffer.from(assets.get(k),'base64')).toString(),once=(s,b,a)=>{if(s.split(b).length!==2)throw Error('nonunique anchor '+b.slice(0,80));return s.replace(b,()=>a)};
const leisure='/city2d-leisure.js',old=content(leisure);
if(hash(old)!=='f260aaa8978662df5bf2e3c0dac4121a479f404866331e621cd18e5066a75695')throw Error('official leisure source changed');
const source=readFileSync(new URL('../site/city2d-leisure.js',import.meta.url),'utf8');
const updates=new Map([[leisure,source],['/city2d.js',cultureSlice(content('/city2d.js'))]]);
function rotate(parent,child){
 const s=updates.get(parent)??content(parent),ref=[...s.matchAll(new RegExp(child.slice(1).replace('.','\\.')+'\\?v=[\\w.-]+','g'))];
 if(ref.length!==1)throw Error('ambiguous child reference '+child+' in '+parent);
 updates.set(parent,once(s,ref[0][0],ref[0][0]+'-culture532-'+hash(updates.get(child)).slice(0,10)));
}
rotate('/city2d.js',leisure);rotate('/open-world.html','/city2d.js');
let result=original;
for(const [k,v] of updates){const b=assets.get(k),a=gzipSync(v,{level:9}).toString('base64');result=once(result,JSON.stringify(k)+':'+JSON.stringify(b),JSON.stringify(k)+':'+JSON.stringify(a))}
const after=new Map([...result.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
if(after.size!==assets.size||[...assets].some(([k,b])=>updates.has(k)===(after.get(k)===b)))throw Error('unexpected resource delta');
let inverse=result;
for(const k of updates.keys())inverse=once(inverse,JSON.stringify(k)+':'+JSON.stringify(after.get(k)),JSON.stringify(k)+':'+JSON.stringify(assets.get(k)));
if(inverse!==original)throw Error('inverse failed');
writeFileSync(output,result,{flag:'wx'});
console.log(JSON.stringify({baseline:expected,candidate:hash(result),resources:assets.size,changed:[...updates].map(([k,v])=>[k,hash(v)]),source:hash(source)}));
