// Exact independent patch of active static map (not deployment).
// The formal world server consumes plot identity and committed development
// status, not client-reported street doors; this candidate does not modify it.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';

const sha=s=>createHash('sha256').update(s).digest('hex');
const re=/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g;
const url=/(city2d(?:-[\w]+)*\.(?:js|mjs|css))(?:\?v=[\w.-]+)?(?=["'])/g;
const norm=s=>s.replace(/(city2d(?:-[\w]+)*\.(?:js|mjs|css))\?v=[\w.-]+/g,'$1');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('ambiguous packed field');return s.replace(a,()=>b)};
export function composeFurniture(input,activeHash){
 if(sha(input)!==activeHash)throw Error('active main hash mismatch');
 const rows=[...input.matchAll(re)],assets=new Map(rows.map(m=>[m[1],m[2]]));
 if(rows.length!==assets.size)throw Error('duplicate packed keys');
 const texts=new Map([...assets].map(([k,v])=>[k,gunzipSync(Buffer.from(v,'base64')).toString('utf8')]));
 const target='/city2d-home-interior.js',host='/city2d.js',prior=texts.get(target),app=texts.get(host);
 const from=prior.indexOf('export function homeInterior('),to=prior.indexOf('export function openHomeEditor(');
 const oldBody=prior.slice(from,to);
 const src=readFileSync(new URL('../site/city2d-home-interior.js',import.meta.url),'utf8');
 const replacement=src.slice(src.indexOf('function paintTelevision('),src.indexOf('export function openHomeEditor('));
 if(sha(oldBody)!=='a20491f5b07383383990a2915ba9d4aef71eb2b56d98933860043e992388a2e1'||from<0||to<0||!replacement.startsWith('function paintTelevision('))throw Error('home adapter baseline drift; recheck');
 const action='const seated=!bounce&&!item&&!!benchPosture.active(benchScope(),x,y,benchOnFoot());';
 const pose='const seated=!bounce&&!item&&(!!benchPosture.active(benchScope(),x,y,benchOnFoot())||\n    !!officialHomeBuild&&officialHomeBuild.room===room&&officialHomeBuild.view.seated(x,y));';
 const newMap=prior.slice(0,from)+replacement+prior.slice(to);
 const changes=new Map([[target,newMap],[host,once(app,action,pose)]]),touched=new Set(changes.keys()),tag='-xl32furniture532-'+sha(newMap).slice(0,12);
 for(;;){
  const previous=touched.size;
  for(const [k,v]of texts)if(!touched.has(k)&&[...v.matchAll(url)].some(m=>touched.has('/'+m[1])))touched.add(k);
  if(touched.size===previous)break;
 }
 for(const k of touched){
  const s=changes.get(k)??texts.get(k),t=s.replace(url,(full,name)=>touched.has('/'+name)?full+(full.includes('?v=')?'':'?v=xl32furniture532')+tag:full);
  if(k!==target&&k!==host&&norm(t)!==norm(texts.get(k)))throw Error('non-target source changed');
  if(t!==texts.get(k))changes.set(k,t);
 }
 let main=input;
 for(const [k,v]of changes)main=once(main,JSON.stringify(k)+':'+JSON.stringify(assets.get(k)),JSON.stringify(k)+':'+JSON.stringify(gzipSync(v,{level:9}).toString('base64')));
 const nextRows=[...main.matchAll(re)],lookup=new Map(nextRows.map(m=>[m[1],m[0]])),next=new Map(nextRows.map(m=>[m[1],m[2]]));
 if(JSON.stringify([...next.keys()])!==JSON.stringify([...assets.keys()])||
    JSON.stringify([...assets.keys()].filter(k=>next.get(k)!==assets.get(k)).sort())!==JSON.stringify([...changes.keys()].sort())||
    input.replace(re,'"$1"')!==main.replace(re,'"$1"'))throw Error('unexpected output drift/server change');
 const delta=rows.filter(m=>m[0]!==lookup.get(m[1])).map(m=>[m.index,m[0].length,lookup.get(m[1])]).sort((a,b)=>b[0]-a[0]);
 return {main,delta,manifest:{prior:activeHash,main:sha(main),assets:assets.size,unchanged:assets.size-changes.size,sourceChanged:[target,host],cacheOnly:[...changes.keys()].filter(n=>n!==target&&n!==host).sort(),changed:Object.fromEntries([...changes].map(([n,v])=>[n,sha(v)])),serverUnchanged:true}};
}
if(import.meta.main){
 const [src,hash,out]=process.argv.slice(2);const r=composeFurniture(readFileSync(src,'utf8'),hash);
 writeFileSync(out,r.main);writeFileSync(out.replace(/\.mjs$/,'.delta.json'),JSON.stringify(r.delta)+'\n');writeFileSync(out.replace(/\.mjs$/,'.manifest.json'),JSON.stringify(r.manifest,null,2)+'\n');
 console.log(JSON.stringify(r.manifest))
}
