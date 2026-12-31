// G10 production candidate only: existing approved gate/account, exact new HTTPS
// routes, no wildcards, zero alternate authorization or database operations.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const count=(s,word)=>s.split(word).length-1;
const W='worker.js',T='pop-catalog-demand-runtime.mjs';
export const exactDemandR776=Object.freeze({"main":"2ba3a772e918ee734d7e86a0a3cd89a7746e32c6db07c27fa7359d737a3e7d82","runtime":"9a65c3ba58541249c88c11fed72a1484c5ff1b70fc719cd5cce8f41b7e364fb2","nextMain":"157ffb676b3cdc3dd2ef500ecffe573778a7d93066bbbe25dcfcfd552299e9b8","nextRuntime":"2c4ddc4c6a6d572998f63821efc750a5a5e42077875a257e42fbeef3ddeb0522","source":"6ac593f52ff95a09d775c9ddfb880288d23b27737104580c6e418bae6c7d70c4","append":"7f44c572436c0f18266a725d3891736291006ee84004da645c8552ae51917736"});
export const oldDemandSelector="if([\"/occupation-national-pilot\",\"/occupation-national-pilot/api\",\"/occupation-national-pilot/panel.js\"].includes(i.pathname)&&i.searchParams.getAll(\"view\").includes(\"catalog-demand\")){if(o.WORLD63_POP_NATIONAL_DEMAND_ACTIVE!==\"isolated-readonly-catalog-projection-v1\")return j0(\"独立全国职业供需试点未开放。\",404);try{const M=await import(\"./pop-catalog-demand-runtime.mjs\");return await M.fetchNationalCatalogDemand(r,o,A2)}catch{return j0(\"独立全国职业供需暂不可用。\",503)}}";
export const exactDemandRoute="if([\"/occupation-national-catalog-demand\",\"/occupation-national-catalog-demand/api\",\"/occupation-national-catalog-demand/panel.js\"].includes(i.pathname)){if(o.WORLD63_POP_NATIONAL_DEMAND_ACTIVE!==\"isolated-readonly-catalog-projection-v1\")return j0(\"独立全国职业供需试点未开放。\",404);try{const M=await import(\"./pop-catalog-demand-runtime.mjs\");return await M.fetchExactNationalCatalogDemand(r,o,A2)}catch{return j0(\"独立全国职业供需暂不可用。\",503)}}";
export const newExactRoutes=Object.freeze(['xn--fjqs1p.shop','qa3.xn--fjqs1p.shop'].flatMap(host=>['','/api','/panel.js'].map(s=>Object.freeze({pattern:'https://'+host+'/occupation-national-catalog-demand'+s,script:'xile-world63-official',request_limit_fail_open:false}))));
export const originalNationalRoutes=Object.freeze(['xn--fjqs1p.shop','qa3.xn--fjqs1p.shop'].flatMap(host=>['','/api','/panel.js'].map(s=>'https://'+host+'/occupation-national-pilot'+s)));
const exported=['exactDemandPath','exactDemandDistrictHeader','exactDemandPathMatches','fetchExactNationalCatalogDemand'];
export function assembleExactDemandAppend(source){
 if(typeof source!=='string'||sha(source)!==exactDemandR776.source)throw Error('exact route source pin');
 const imports=source.match(/^import [^\r\n]*;\n/gm)??[];
 const exports=[...source.matchAll(/^export (?:async )?(?:function|const) ([A-Za-z0-9_$]+)\b/gm)].map(m=>m[1]);
 if(imports.length!==1||imports[0]!=="import {fetchNationalCatalogDemand} from './world63-pop-catalog-demand-gateway.mjs';\n"||exports.length!==exported.length||!exported.every(k=>exports.includes(k)))throw Error('adapter source interface drift');
 const body=source.replace(/^import [^\r\n]*;\n/gm,'').replace(/^export /gm,'');
 if(/^import |^export /m.test(body))throw Error('unexpected module syntax');
 const appendix='\n// G10 exact route adapter; existing projection and authority unchanged.\nconst {'+exported.join(',')+'}=(()=>{\n'+body+'\nreturn {'+exported.join(',')+'};\n})();\nexport {'+exported.join(',')+'};\n';
 if(sha(appendix)!==exactDemandR776.append)throw Error('adapter appendix drift');
 return appendix;
}
export function rollbackExactCatalogDemand(modules,{source,expectedMainAfter,expectedMainBefore}={}){
 const append=assembleExactDemandAppend(source);
 if(typeof expectedMainAfter!=='string'||typeof expectedMainBefore!=='string'||sha(modules[W])!==expectedMainAfter||sha(modules[T])!==exactDemandR776.nextRuntime||count(modules[W],exactDemandRoute)!==1||!modules[T].endsWith(append))throw Error('candidate rollback pin drift');
 const old={...modules,[W]:modules[W].replace(exactDemandRoute,''),[T]:modules[T].slice(0,-append.length)};
 if(sha(old[W])!==expectedMainBefore||sha(old[T])!==exactDemandR776.runtime)throw Error('rollback restored source pin mismatch');
 return old;
}
export function composeExactCatalogDemand(modules,{source,expectedMainSha=exactDemandR776.main}={}){
 const append=assembleExactDemandAppend(source);
 if(!modules||Object.keys(modules).length!==36||typeof modules[W]!=='string'||typeof modules[T]!=='string'||sha(modules[W])!==expectedMainSha||sha(modules[T])!==exactDemandR776.runtime||count(modules[W],oldDemandSelector)!==1||modules[W].includes('/occupation-national-catalog-demand')||modules[T].includes('fetchExactNationalCatalogDemand'))throw Error('verified source drift');
 const next={...modules,[W]:modules[W].replace(oldDemandSelector,exactDemandRoute+oldDemandSelector),[T]:modules[T]+append};
 const nextMain=sha(next[W]);
 if(sha(next[T])!==exactDemandR776.nextRuntime||(expectedMainSha===exactDemandR776.main&&nextMain!==exactDemandR776.nextMain))throw Error('candidate hash drift');
 const back=rollbackExactCatalogDemand(next,{source,expectedMainAfter:nextMain,expectedMainBefore:expectedMainSha});
 if(Object.keys(back).some(k=>back[k]!==modules[k])||Object.keys(back).length!==36)throw Error('exact rollback mismatch');
 const changed=Object.keys(next).filter(k=>next[k]!==modules[k]);if(changed.length!==2||!changed.includes(W)||!changed.includes(T))throw Error('unrelated rewrite');
 return {modules:next,manifest:{before:Object.fromEntries(Object.entries(modules).map(([k,s])=>[k,sha(s)])),after:Object.fromEntries(Object.entries(next).map(([k,s])=>[k,sha(s)])),changed,unchanged:34,reverse:true,gate:'WORLD63_POP_NATIONAL_DEMAND_ACTIVE',defaultEnabled:false,newExactRoutes,originalNationalRoutes}};
}
// Exact-route Cloudflare action contract (root only): preflight list, reject
// any collision (never replace), create six {pattern,script}, record returned
// IDs, list and require request_limit_fail_open:false on all six and original
// six exact routes unchanged. POST schema does not list fail_open as an input;
// never assume if readback differs. Roll back by DELETE only returned new IDs
// whose current pattern/script are still exactly the intended pair. Remove
// created routes before restoring prior Worker when rolling back the full release.
