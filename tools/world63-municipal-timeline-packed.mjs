// #645 formal municipal read-only timeline: existing case data and UI only.
// All packed bytes except four UI/cache slots remain identical; no route, DB or state change.
const cache='municipal-case-timeline-v1';
const check=(yes,msg)=>{if(!yes)throw Error(msg)};
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');
const replace=(s,old,next)=>{check(typeof s==='string'&&s.split(old).length===2,'non-unique anchor');const out=s.replace(old,()=>next);check(out.split(next).length===2&&out.replace(next,()=>old)===s,'non reversible');return out};
const unique=(s,re,name)=>{const m=[...s.matchAll(re)];check(m.length===1&&!m[0][0].includes(cache),'cache-anchor '+name);return m[0][0]};
export function patchMunicipalTimelineCaches(society,city,shell){
 const si=unique(society,/import \{municipalPanel\} from '\.\/city2d-municipal-panel\.js\?v=[^']+';/g,'society');
 const ci=unique(city,/import \{connect\} from '\.\/city2d-society\.js\?v=[^']+';/g,'city');
 const sh=unique(shell,/\/world63-assets\/city2d\.js\?v=[^"']+/g,'shell');
 const sn=si.slice(0,-2)+'-'+cache+"';",cn=ci.slice(0,-2)+'-'+cache+"';",hn=sh+'-'+cache;
 return {society:replace(society,si,sn),city:replace(city,ci,cn),shell:replace(shell,sh,hn),
 changes:[{old:si,next:sn},{old:ci,next:cn},{old:sh,next:hn}]};
}
const pat=/"(\/[A-Za-z0-9._/-]+)":"(H4sI[A-Za-z0-9+/=]+)"/g;
const dec=async s=>await new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
const enc=async t=>{const b=new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
export function undoMunicipalTimelineArtifact(parts,rollback){
 const m=new Map(parts);let main=m.get('worker.js');for(const p of [...rollback].reverse())main=replace(main,p.next,p.old);m.set('worker.js',main);return m;
}
export async function composeMunicipalTimelineArtifact(parts,pin,newPanel){
 check(parts?.size===pin.moduleCount,'module-count');const old=parts.get('worker.js');check(await sha(old)===pin.main,'main-parent');
 const assets=new Map();for(const m of old.matchAll(pat)){check(!assets.has(m[1]),'duplicate-asset');assets.set(m[1],{slot:m[0],gzip:m[2]})}
 check(assets.size===pin.assetCount,'asset-count');
 const panel=await dec(assets.get('/city2d-municipal-panel.js').gzip),society=await dec(assets.get('/city2d-society.js').gzip),city=await dec(assets.get('/city2d.js').gzip),shell=await dec(assets.get('/open-world.html').gzip);
 check(await sha(panel)===pin.panel&&await sha(newPanel)===pin.panelNext&&await sha(society)===pin.society&&await sha(city)===pin.city&&await sha(shell)===pin.shell,'asset-parent');
 const caches=patchMunicipalTimelineCaches(society,city,shell);
 const rollback=[],changes=[];let main=old;
 for(const [path,body]of [['/city2d-municipal-panel.js',newPanel],['/city2d-society.js',caches.society],['/city2d.js',caches.city],['/open-world.html',caches.shell]]){
  const a=assets.get(path),gzip=await enc(body),next='"'+path+'":"'+gzip+'"';check(await dec(gzip)===body,'gzip-roundtrip');
  main=replace(main,a.slot,next);rollback.push({old:a.slot,next});changes.push({path,before:await sha(await dec(a.gzip)),after:await sha(body)});
 }
 const next=new Map(parts);next.set('worker.js',main);const restored=undoMunicipalTimelineArtifact(next,rollback);check(restored.size===parts.size&&[...parts].every(([k,v])=>restored.get(k)===v),'full-inverse');
 const newAssets=new Map([...main.matchAll(pat)].map(m=>[m[1],m[2]]));check(newAssets.size===assets.size,'new-asset-count');
 for(const [path,a]of assets)if(!changes.some(c=>c.path===path))check(newAssets.get(path)===a.gzip,'other-asset-drift:'+path);
 return {next,rollback,proof:{before:pin.main,after:await sha(main),inverse:await sha(restored.get('worker.js')),changes,unchangedAssets:assets.size-4,unchangedModules:parts.size-1,noNewNetwork:true,formalWrites:0,serverStateChanged:false,staticMapChanged:false}};
}
