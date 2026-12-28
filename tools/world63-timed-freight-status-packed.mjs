// #996 timed freight only: existing public status row, no physical route claims.
// All packed bytes except three UI/cache slots remain identical; no route, DB or state change.
const cache='timed-freight-status-v1';
const check=(yes,msg)=>{if(!yes)throw Error(msg)};
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');
const replace=(s,old,next)=>{check(typeof s==='string'&&s.split(old).length===2,'non-unique anchor');const out=s.replace(old,()=>next);check(out.split(next).length===2&&out.replace(next,()=>old)===s,'non reversible');return out};
const unique=(s,re,name)=>{const m=[...s.matchAll(re)];check(m.length===1&&!m[0][0].includes(cache),'cache-anchor '+name);return m[0][0]};
const pat=/"(\/[A-Za-z0-9._/-]+)":"(H4sI[A-Za-z0-9+/=]+)"/g;
const dec=async s=>await new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
const enc=async t=>{const b=new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
const oldRow="   if(f.freight)el(r,'p',firms[f.freight.carrier].name+' 承运 · '+(f.freight.delayed?'延误':'在途')+' · 预计 '+(f.freight.due-data.tick)+' 班后送达');",nextRow="   if(f.freight!=null){\n    // Existing freight is a scheduled business record, not a physical vehicle pose.\n    function describeTimedFreight(order,firms,tick){\n     if(order==null)return '';\n     const nat=n=>Number.isSafeInteger(n)&&n>=0;\n     if(typeof order!=='object'||Array.isArray(order)||!Array.isArray(firms)||!nat(tick)||!nat(order.carrier)||!nat(order.due)||typeof order.delayed!=='boolean')\n      return '货运记录待核实 · 未确认承运或预计送达 · 非实体路线证明';\n     const carrier=firms[order.carrier];\n     if(carrier?.sector!==8||typeof carrier.name!=='string'||!carrier.name.trim())\n      return '货运记录待核实 · 承运站未确认 · 非实体路线证明';\n     const timing=order.due<=tick?'预计时间已到，尚未确认到货':'预计 '+(order.due-tick)+' 班后处理送达';\n     return carrier.name+' 承运 · '+(order.delayed?'计时延误':'计时在途')+' · '+timing+' · 非实体路线证明';\n    }\n    el(r,'p',describeTimedFreight(f.freight,firms,data.tick));\n   }";
export function patchTimedFreightStatus(society,city,shell){
 const ci=unique(city,/import \{connect\} from '\.\/city2d-society\.js\?v=[^']+';/g,'city');
 const sh=unique(shell,/\/world63-assets\/city2d\.js\?v=[^"']+/g,'shell');
 return {society:replace(society,oldRow,nextRow),city:replace(city,ci,ci.slice(0,-2)+'-'+cache+"';"),shell:replace(shell,sh,sh+'-'+cache)};
}
export function undoTimedFreightArtifact(parts,rollback){
 const m=new Map(parts);let main=m.get('worker.js');for(const p of [...rollback].reverse())main=replace(main,p.next,p.old);m.set('worker.js',main);return m;
}
export async function composeTimedFreightArtifact(parts,pin){
 check(parts?.size===pin.moduleCount,'module-count');const old=parts.get('worker.js');check(await sha(old)===pin.main,'main-parent');
 const assets=new Map();for(const m of old.matchAll(pat)){check(!assets.has(m[1]),'duplicate-asset');assets.set(m[1],{slot:m[0],gzip:m[2]})}
 check(assets.size===pin.assetCount,'asset-count');
 const society=await dec(assets.get('/city2d-society.js').gzip),city=await dec(assets.get('/city2d.js').gzip),shell=await dec(assets.get('/open-world.html').gzip);
 check(await sha(society)===pin.society&&await sha(city)===pin.city&&await sha(shell)===pin.shell,'asset-parent');
 const patched=patchTimedFreightStatus(society,city,shell);
 const rollback=[],changes=[];let main=old;
 for(const [path,body]of [['/city2d-society.js',patched.society],['/city2d.js',patched.city],['/open-world.html',patched.shell]]){
  const a=assets.get(path),gzip=await enc(body),next='"'+path+'":"'+gzip+'"';check(await dec(gzip)===body,'gzip-roundtrip');
  main=replace(main,a.slot,next);rollback.push({old:a.slot,next});changes.push({path,before:await sha(await dec(a.gzip)),after:await sha(body)});
 }
 const next=new Map(parts);next.set('worker.js',main);const restored=undoTimedFreightArtifact(next,rollback);check(restored.size===parts.size&&[...parts].every(([k,v])=>restored.get(k)===v),'full-inverse');
 const newAssets=new Map([...main.matchAll(pat)].map(m=>[m[1],m[2]]));check(newAssets.size===assets.size,'new-asset-count');
 for(const [path,a]of assets)if(!changes.some(c=>c.path===path))check(newAssets.get(path)===a.gzip,'other-asset-drift:'+path);
 return {next,rollback,proof:{before:pin.main,after:await sha(main),inverse:await sha(restored.get('worker.js')),changes,unchangedAssets:assets.size-3,unchangedModules:parts.size-1,noNewNetwork:true,formalWrites:0,serverStateChanged:false,staticMapChanged:false}};
}
