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
export function composeJunctions(input,activeHash){
 if(sha(input)!==activeHash)throw Error('active main hash mismatch');
 const rows=[...input.matchAll(re)],assets=new Map(rows.map(m=>[m[1],m[2]]));
 if(rows.length!==assets.size)throw Error('duplicate packed keys');
 const texts=new Map([...assets].map(([k,v])=>[k,gunzipSync(Buffer.from(v,'base64')).toString('utf8')]));
 const target='/city2d-roam.js',prior=texts.get(target);
 const anchor="if(national&&!record&&!terminal&&!place&&!harbor&&!shops.has(key)&&!school&&!office&&reserve?.name!=='境外水域')widenDistrict(tile);";
 const patch="\n    // A planned pedestrian closure must have its matching opposite end. Preserve explicit construction works.\n    if(national&&!record&&network?.closed){\n      const end=j+network.closed;\n      if(corridor(i,end)||neighborhoods.has(i+','+end))tile.network=undefined\n    }";
 const newMap=once(prior,anchor,anchor+patch);
 const server='if(k&&!D0&&!G2&&!Q&&!J&&!A.has(x)&&!N0&&!k2&&I?.name!=="境外水域")widenDistrict(L);';
 const addition='if(k&&!D0&&x0?.closed){let N=y+x0.closed;if(v4(w,N)||Kr.has(w+","+N))L.network=void 0}';
 if(input.split(server).length!==2)throw Error('formal server generator drift; re-review minifier symbols');
 const changes=new Map([[target,newMap]]),touched=new Set(changes.keys()),tag='-xl32junction514-'+sha(newMap).slice(0,12);
 for(;;){
  const previous=touched.size;
  for(const [k,v]of texts)if(!touched.has(k)&&[...v.matchAll(url)].some(m=>touched.has('/'+m[1])))touched.add(k);
  if(touched.size===previous)break;
 }
 for(const k of touched){
  const s=changes.get(k)??texts.get(k),t=s.replace(url,(full,name)=>touched.has('/'+name)?full+(full.includes('?v=')?'':'?v=xl32junction514')+tag:full);
  if(k!==target&&norm(t)!==norm(texts.get(k)))throw Error('non-target source changed');
  if(t!==texts.get(k))changes.set(k,t);
 }
 let main=once(input,server,server+addition);
 for(const [k,v]of changes)main=once(main,JSON.stringify(k)+':'+JSON.stringify(assets.get(k)),JSON.stringify(k)+':'+JSON.stringify(gzipSync(v,{level:9}).toString('base64')));
 const nextRows=[...main.matchAll(re)],lookup=new Map(nextRows.map(m=>[m[1],m[0]])),next=new Map(nextRows.map(m=>[m[1],m[2]]));
 if(JSON.stringify([...next.keys()])!==JSON.stringify([...assets.keys()])||
    JSON.stringify([...assets.keys()].filter(k=>next.get(k)!==assets.get(k)).sort())!==JSON.stringify([...changes.keys()].sort())||
    input.replace(re,'"$1"')!==once(main,server+addition,server).replace(re,'"$1"'))throw Error('unexpected output drift/server change');
 const delta=[...rows.filter(m=>m[0]!==lookup.get(m[1])).map(m=>[m.index,m[0].length,lookup.get(m[1])]),[input.indexOf(server),server.length,server+addition]].sort((a,b)=>b[0]-a[0]);
 let replay=input;for(const [o,n,v] of delta)replay=replay.slice(0,o)+v+replay.slice(o+n);if(replay!==main)throw Error('delta mismatch');
 return {main,delta,manifest:{prior:activeHash,main:sha(main),assets:assets.size,unchanged:assets.size-changes.size,sourceChanged:[target],cacheOnly:[...changes.keys()].filter(n=>n!==target).sort(),changed:Object.fromEntries([...changes].map(([n,v])=>[n,sha(v)])),serverChanged:"single planned closure generator, signed authority checks untouched"}};
}
if(import.meta.main){
 const [src,hash,out]=process.argv.slice(2);const r=composeJunctions(readFileSync(src,'utf8'),hash);
 writeFileSync(out,r.main);writeFileSync(out.replace(/\.mjs$/,'.delta.json'),JSON.stringify(r.delta)+'\n');writeFileSync(out.replace(/\.mjs$/,'.manifest.json'),JSON.stringify(r.manifest,null,2)+'\n');
 console.log(JSON.stringify(r.manifest))
}
