// Existing confirmed Worker revision only. Never uploads. Deployment controller must
// feed *actual* Cloudflare binding metadata of the staged revision, not intended env.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {services} from '../development/society/world63-pop-multi-service-registry.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const r488='a12698665a0b8a28eece0537c60fdf0d95965832737a02f15d109e6803a5421d';
export const r492='9cbb0ef7624da19794ece9fc9ee22a94d92177712950ecde600ddf3f703b43b5';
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
// Keep both historical pins independent. No automatic version fallback.
const industry=k=>['utility','hospitality','research'].includes(k);
export function patch(main,sectors){
 if(!Array.isArray(sectors)||sectors.some(industry))throw Error('R488 does not include R492 sectors');
 return compose(main,sectors,r488);
}
export function patchThreeIndustry(main,sectors){
 if(!Array.isArray(sectors)||!sectors.every(industry))throw Error('R492 industry scope required');
 return compose(main,sectors,r492);
}
function compose(main,sectors,pin){
 if(!Array.isArray(sectors)||!sectors.length||new Set(sectors).size!==sectors.length||sectors.some(k=>typeof k!=='string'||!Object.hasOwn(services,k)))throw Error("select exact sectors");
 const anchor='if(i.pathname===v8)return t(r,o);';
 if(sha(main)!==pin||main.split(anchor).length!==2)throw Error('active main changed; revalidate baseline before patch');
 const routes=sectors.flatMap(k=>[services[k].path,services[k].path+"/ui"]),delta='if('+JSON.stringify(routes)+'.includes(i.pathname)){const m=await import("./pop-multi-service-runtime.mjs");return m.fetchMultiService(r,o,A2)}';
 const candidate=main.replace(anchor,delta+anchor);if(candidate.replace(delta,'')!==main)throw Error('unexpected delta');
 return {candidate,source:sha(main),output:sha(candidate),paths:routes};
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 const [input,out,observed,approved]=process.argv.slice(2);
 const expected=JSON.parse(readFileSync(approved));
 verifyBindings(JSON.parse(readFileSync(observed)),expected);
 const sectors=Object.keys(expected);
 const apply=sectors.every(industry)?patchThreeIndustry:patch;
 const {candidate,...report}=apply(readFileSync(input,'utf8'),sectors);
 writeFileSync(out,candidate,{flag:'wx'});console.log(JSON.stringify(report));
}
