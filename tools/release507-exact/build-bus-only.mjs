// #507 independently releasable bus schedule/continuation/manual cancellation.
// Only updates four unchanged-relative-to-R499 source modules and cache graph.
// Does NOT activate rail time/expansion, taxi billing, or any Worker business logic.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {resolve} from 'node:path';
const [livePath,candidatePath,baseDir,sourceDir,expected,extractDir]=process.argv.slice(2);
if(![livePath,candidatePath,baseDir,sourceDir,expected,extractDir].every(Boolean))throw Error('usage: INPUT OUT R499_BASE_SITE PATCHED_SITE EXPECTED_HASH EXTRACT_DIR');
const sha=s=>createHash('sha256').update(s).digest('hex');
const live=readFileSync(livePath,'utf8');
if(sha(live)!==expected)throw Error('wrong live baseline');
const assets=new Map([...live.matchAll(/"\/(?:[\w.-]+)":"[A-Za-z0-9+/=]+"/g)].map(m=>JSON.parse('{'+m[0]+'}')).flatMap(o=>Object.entries(o)));
const text=new Map([...assets].filter(([k])=>/\.(?:js|mjs|html)$/.test(k)).map(([k,b])=>[k,gunzipSync(Buffer.from(b,'base64')).toString('utf8')]));
const original=new Map(text);
const targets=['city2d-bus-continuation.js','city2d-bus-ride-resume.js','city2d-journey-guide.js','city2d-bus-shared-timetable.js'];
const url=/(city2d(?:-[a-z]+)*\.(?:js|mjs|css))\?v=[\w.-]+/g;
const norm=s=>s.replace(url,'$1');
for(const name of targets){
 const k='/'+name,previous=text.get(k);
 const rawBase=readFileSync(resolve(baseDir,name),'utf8');
 if(norm(previous)!==norm(rawBase))throw Error('source drift '+name);
 let next=readFileSync(resolve(sourceDir,name),'utf8');
 const versions=new Map([...previous.matchAll(url)].map(m=>[m[1],m[0]]));
 for(const [dep,v] of versions){if(next.includes(v))throw Error('already versioned');next=next.replaceAll(dep,v);}
 if(norm(next)!==norm(readFileSync(resolve(sourceDir,name),'utf8')))throw Error('dep normalization');
 text.set(k,next);
}
const touched=new Set(targets.map(x=>'/'+x));
const pattern=key=>new RegExp('(?<![\\w-])'+key.slice(1).replace(/[.]/g,'\\.')+'(?:\\?v=[\\w.-]+)?(?=["\\\'])','g');
for(;;){
 let grew=false;
 for(const [k,s] of text)if(!touched.has(k)&&[...touched].some(dep=>pattern(dep).test(s))){touched.add(k);grew=true}
 if(!grew)break;
}
const suffix='-xl32bus507-'+sha(targets.map(n=>text.get('/'+n)).join('')).slice(0,12);
for(const k of touched){
 let s=text.get(k);
 for(const dep of touched){
  const re=pattern(dep);
  s=s.replace(re,x=>x.includes('?v=')?x+suffix:x+'?v=xl32bus507'+suffix);
 }
 text.set(k,s);
}
let out=live;const changed=[];
for(const k of touched){
 const after=text.get(k),before=original.get(k),old=assets.get(k);
 if(after===before)continue;
 const newb=gzipSync(after,{level:9}).toString('base64');
 const anchor=JSON.stringify(k)+':'+JSON.stringify(old),replacement=JSON.stringify(k)+':'+JSON.stringify(newb);
 if(out.split(anchor).length!==2)throw Error('nonunique '+k);
 out=out.replace(anchor,()=>replacement);
 changed.push({name:k,old:sha(before),new:sha(after)});
}
const packed=new Map([...out.matchAll(/"\/(?:[\w.-]+)":"[A-Za-z0-9+/=]+"/g)].map(m=>JSON.parse('{'+m[0]+'}')).flatMap(o=>Object.entries(o)));
if(packed.size!==assets.size)throw Error('asset count changed');
let reconstructed=out;
for(const {name:k} of changed){
 const a=JSON.stringify(k)+':'+JSON.stringify(packed.get(k)),b=JSON.stringify(k)+':'+JSON.stringify(assets.get(k));
 reconstructed=reconstructed.replace(a,()=>b);
}
if(reconstructed!==live)throw Error('non-asset bytes changed');
if(changed.filter(x=>!targets.includes(x.name.slice(1))).some(({name:k})=>norm(text.get(k))!==norm(original.get(k))))throw Error('did more than cache-reference changes');
writeFileSync(candidatePath,out,{flag:'wx'});
mkdirSync(extractDir,{recursive:true});
for(const [k,b] of packed)writeFileSync(resolve(extractDir,k.slice(1)),gunzipSync(Buffer.from(b,'base64')));
console.log(JSON.stringify({base:expected,candidate:sha(out),bytes:Buffer.byteLength(out),assets:assets.size,changed,unchanged:assets.size-changed.length,suffix},null,2));
