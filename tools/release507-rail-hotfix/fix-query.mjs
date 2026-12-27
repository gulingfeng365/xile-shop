import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
const [input,output,expected,deltaPath,extract]=process.argv.slice(2);
const sha=s=>createHash('sha256').update(s).digest('hex');
const base=readFileSync(input,'utf8');
if(sha(base)!==expected)throw Error('wrong official exact preimage');
const assets=new Map([...base.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]));
const text=k=>gunzipSync(Buffer.from(assets.get(k),'base64')).toString('utf8');
const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique '+a);return s.replace(a,()=>b)};
const names=['/city2d-transit.js','/city2d.js','/open-world.html'],before=new Map(names.map(n=>[n,text(n)]));
const transit=before.get(names[0]);
const dup=[
 "city2d-roam.js?v=w63owner2-r149-pr71?v=r71",
 "city2d-region.js?v=w63owner2-r149-pr71?v=r71",
 "city2d-art.js?v=w63owner2-r326?v=r71"
];
let fixed=transit;for(const d of dup)fixed=replace(fixed,d,d.slice(0,-6));
if(/\?v=[^"'\s]+\?v=/.test(fixed))throw Error('remaining duplicate');
const suffix='-railqueryfix-'+sha(fixed).slice(0,12);
const rotate=(s,name)=>{
 const re=new RegExp(name.replace('.','\\.')+'\\?v=[\\w.-]+','g'),hits=[...s.matchAll(re)];
 if(hits.length!==1)throw Error('cache anchor '+name);
 return replace(s,hits[0][0],hits[0][0]+suffix);
};
const after=[fixed,rotate(before.get(names[1]),'city2d-transit.js'),rotate(before.get(names[2]),'city2d.js')];
const delta=[],changed=[];
for(const [i,k] of names.entries()){
 const old=assets.get(k),data=gzipSync(after[i],{level:9}).toString('base64'),key=JSON.stringify(k)+':',anchor=key+JSON.stringify(old);
 if(base.split(anchor).length!==2)throw Error('asset preimage '+k);
 const pos=base.indexOf(anchor)+key.length+1;
 if(base.slice(pos,pos+old.length)!==old)throw Error('offset '+k);
 delta.push([pos,old.length,data]);changed.push({path:k,before:sha(before.get(k)),after:sha(after[i])})
}
delta.sort((a,b)=>b[0]-a[0]);
let result=base;for(const [pos,len,s] of delta)result=result.slice(0,pos)+s+result.slice(pos+len);
const packed=new Map([...result.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]));
if(packed.size!==assets.size||[...packed].some(([k,v])=>!names.includes(k)&&assets.get(k)!==v))throw Error('unrelated asset change');
let inverse=result;
for(const k of names)inverse=replace(inverse,JSON.stringify(k)+':'+JSON.stringify(packed.get(k)),JSON.stringify(k)+':'+JSON.stringify(assets.get(k)));
if(inverse!==base)throw Error('server change');
writeFileSync(output,result,{flag:'wx'});writeFileSync(deltaPath,JSON.stringify(delta),{flag:'wx'});
mkdirSync(extract,{recursive:true});for(const [k,v] of packed)writeFileSync(resolve(extract,k.slice(1)),gunzipSync(Buffer.from(v,'base64')));
console.log(JSON.stringify({before:expected,after:sha(result),deltaCount:delta.length,assets:assets.size,changed,unchanged:assets.size-names.length,suffix,deltaSHA:sha(JSON.stringify(delta))},null,2))
