// Exact R830-only rebase of #1282. No upload, activation, deployment, or DB write.
import {serverClassifierPins,patchR829ServerZebra,staticMapPins} from './city2d-r829-boulevard-zebra-server-pack.mjs';
import {composeR829BoulevardZebra} from './city2d-r829-boulevard-zebra-pack.mjs';
export const R830_PIN=Object.freeze({
  "mainBefore": "ec7fe308e00c0db24911633b22aa0a0959cfc5f6a8e494701301f26035d92d0a",
  "mainServerOnly": "7313c3ccf9a9a78c46f5ebb76e7192b3537c2f80822f9cde1a778b8a07739f15",
  "mainAfter": "678309d07acaec13c7ecfeaab93ec176aa0846570f9db124e7534239621b8c13",
  "assetBefore": "4d0cf160bec88cef00596136e27e2f571a67946cb559ee4649abf54b95e4a265",
  "assetAfter": "bd35cb763beabaa8dcf7188fb155297fae47a1ea8b4816a714116d3f1e16d7e6",
  "assetCount": 266,
  "moduleCount": 37
});
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
export async function composeR830ZebraExact(modules,manifest){
 if(!manifest||manifest.length!==R830_PIN.moduleCount||Object.keys(modules).length!==manifest.length||new Set(manifest.map(x=>x.name)).size!==manifest.length)throw Error('exact R830 manifest required');
 for(const p of manifest){if(typeof modules[p.name]!=='string'||await sha(modules[p.name])!==p.old)throw Error('R830 drift: '+p.name)}
 const out={...modules};
 for(const name of Object.keys(serverClassifierPins)){
  if(name==='worker.js')continue;
  out[name]=(await patchR829ServerZebra(name,modules[name])).source;
 }
 let s=modules['worker.js'];if(await sha(s)!==R830_PIN.mainBefore)throw Error('exact R830 main required');
 const rules=serverClassifierPins['worker.js'].functions;
 for(const rule of rules){if(s.split(rule.old).length!==2||s.includes(rule.next))throw Error('R830 classifier drift '+rule.name);s=s.replace(rule.old,rule.next)}
 let inverse=s;for(const r of [...rules].reverse())inverse=inverse.replace(r.next,r.old);
 if(inverse!==modules['worker.js']||await sha(s)!==R830_PIN.mainServerOnly)throw Error('R830 classifier composition mismatch');
 const packed=await composeR829BoulevardZebra(s,{mainSha:R830_PIN.mainServerOnly,oldAssetSha:R830_PIN.assetBefore,newAssetSha:R830_PIN.assetAfter,assetCount:R830_PIN.assetCount});
 if(packed.mainSha!==R830_PIN.mainAfter||!packed.inverseExact)throw Error('R830 exact compressed artifact mismatch');
 out['worker.js']=packed.candidate;
 let changed=0;for(const m of manifest){if(await sha(out[m.name])!==m.next)throw Error('R830 candidate drift '+m.name);if(m.old!==m.next)changed++}
 if(changed!==12)throw Error('R830 candidate closure mismatch');
 return {modules:out,proof:{moduleCount:37,changedModules:12,unchangedModules:25,changedClassifierCount:14,oldStaticMapRevision:staticMapPins.old,newStaticMapRevision:staticMapPins.next,assetCount:266,unchangedAssets:265,mainSha:packed.mainSha,inverseExact:true,approvalRequired:true,writes:0}};
}
