// Existing confirmed Worker revision only. Never uploads. Deployment controller must
// feed *actual* Cloudflare binding metadata of the staged revision, not intended env.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {services} from '../development/society/world63-pop-multi-service-registry.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const r486='a9215692ca453c66a232ccd8bcb606635d1a9e6994e24a30e03ac30ff478c5e5';
export function verifyBindings(actual,expected){
 if(!Array.isArray(actual)||!Object.keys(expected).length)throw Error('observed binding metadata and approved UUIDs required');
 const valid=s=>typeof s==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);
 const ds=actual.filter(b=>b.type==='d1'),names=new Set(ds.map(b=>b.name));if(names.size!==ds.length||!names.has('XILE_DB')||ds.some(b=>!valid(b.id)))throw Error('incomplete or ambiguous D1 metadata');
 for(const [sector,id] of Object.entries(expected)){
  if(!Object.hasOwn(services,sector)||!valid(id))throw Error('invalid sector approval');
  const b=ds.find(b=>b.name===services[sector].db);if(!b||b.id.toLowerCase()!==id.toLowerCase()||ds.filter(v=>v.id.toLowerCase()===id.toLowerCase()).length!==1)throw Error('wrong or aliased physical D1: '+sector);
 }
 return true;
}
export function patch(main,sectors){
 if(!Array.isArray(sectors)||!sectors.length||new Set(sectors).size!==sectors.length||sectors.some(k=>!Object.hasOwn(services,k)))throw Error("select exact sectors");
 const anchor='if(i.pathname===v8)return t(r,o);';
 if(sha(main)!==r486||main.split(anchor).length!==2)throw Error('active main changed; revalidate baseline before patch');
 const routes=sectors.flatMap(k=>[services[k].path,services[k].path+"/ui"]),delta='if('+JSON.stringify(routes)+'.includes(i.pathname)){const m=await import("./pop-multi-service-runtime.mjs");return m.fetchMultiService(r,o,A2)}';
 const candidate=main.replace(anchor,delta+anchor);if(candidate.replace(delta,'')!==main)throw Error('unexpected delta');
 return {candidate,source:sha(main),output:sha(candidate),paths:routes};
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 const [input,out,observed,approved]=process.argv.slice(2);verifyBindings(JSON.parse(readFileSync(observed)),JSON.parse(readFileSync(approved)));
 const {candidate,...report}=patch(readFileSync(input,'utf8'),Object.keys(JSON.parse(readFileSync(approved))));writeFileSync(out,candidate,{flag:'wx'});console.log(JSON.stringify(report));
}
