import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
const [input,output,expected]=process.argv.slice(2),hash=x=>createHash('sha256').update(x).digest('hex');
const original=readFileSync(input,'utf8');
if(!expected||hash(original)!==expected)throw Error('unexpected official main');
const entries=[...original.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)];
const assets=new Map(entries.map(m=>[m[1],m[2]]));
if(entries.length!==assets.size)throw Error('duplicate static paths');
const content=k=>gunzipSync(Buffer.from(assets.get(k),'base64')).toString();
const once=(s,b,a)=>{if(s.split(b).length!==2)throw Error('nonunique anchor '+b.slice(0,80));return s.replace(b,()=>a)};
const art='/city2d-build-art.js',old=content(art),importRef=old.match(/\.\/city2d-build-model\.js\?v=[\w.-]+/)?.[0];
const normalized=old.replace(importRef,'./city2d-build-model.js');
if(!importRef||hash(normalized)!=='b048d17c2149d8524a581b5b65668d1a20dbe7e1b63e6c2de102a3b49304b9d3')throw Error('official art source changed');
const source=readFileSync(new URL('../site/city2d-build-art.js',import.meta.url),'utf8');
const updates=new Map([[art,once(source,'./city2d-build-model.js',importRef)]]);
function rotate(parent,child){
 const s=content(parent),ref=[...s.matchAll(new RegExp(child.slice(1).replace('.','\\.')+'\\?v=[\\w.-]+','g'))];
 if(ref.length!==1)throw Error('ambiguous child reference '+child+' in '+parent);
 if(!updates.has(child))throw Error('child absent');
 updates.set(parent,once(s,ref[0][0],ref[0][0]+'-art514-'+hash(updates.get(child)).slice(0,10)));
}
rotate('/city2d-home-interior.js',art);
rotate('/city2d.js','/city2d-home-interior.js');
rotate('/open-world.html','/city2d.js');
let result=original;
for(const [k,v] of updates){const b=assets.get(k),a=gzipSync(v,{level:9}).toString('base64');result=once(result,JSON.stringify(k)+':'+JSON.stringify(b),JSON.stringify(k)+':'+JSON.stringify(a))}
const after=new Map([...result.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
if(after.size!==assets.size||[...assets].some(([k,b])=>updates.has(k)===(after.get(k)===b)))throw Error('unexpected resource delta');
let inverse=result;
for(const k of updates.keys())inverse=once(inverse,JSON.stringify(k)+':'+JSON.stringify(after.get(k)),JSON.stringify(k)+':'+JSON.stringify(assets.get(k)));
if(inverse!==original)throw Error('inverse failed');
writeFileSync(output,result,{flag:'wx'});
console.log(JSON.stringify({baseline:expected,candidate:hash(result),resources:assets.size,changed:[...updates].map(([k,v])=>[k,hash(v)]),source:hash(source)}));
