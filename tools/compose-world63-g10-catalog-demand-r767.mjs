// G10: R767 exact packed readonly demand extension. Pure composer; no network,
// deployment, route management, database writes or secret access.
import {createHash} from 'node:crypto';
export const catalogDemandR767=Object.freeze({"main":"25c7887027cf3bea8d9479550892b422dda0fc431b0bf1b6a834d1ea588c90b6","national":"5fdf664c71f55d0d37d24a85933f8894c0ac733cb2d29fed53dbb386ca5bdfc6","catalog":"d33d8223486d784cdc8230df07876086a72f81d1fc4f8c6007a9ab3475a9f3ca","sources":{"core":"84ff1af2964ead08394cf8e666200ebc16ac0f199ed461e1601534b9b66007ab","gateway":"78238022bd859f610336c6e9ca12ce5921c9e35b174bfa263d8c1c2e4d6f0d43","panel":"bf89af9a1e1792c923ecf8c629c3c1c5b24c6e1f04d2d3f1f87de90eb70ecd27"}});
const sha=s=>createHash('sha256').update(s).digest('hex');
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const hit=(s,k)=>s.split(k).length-1;
export const catalogDemandOldRoute="if([\"/occupation-national-pilot\",\"/occupation-national-pilot/api\",\"/occupation-national-pilot/panel.js\"].includes(i.pathname)){try{const M=await import(\"./pop-national-runtime.mjs\");return await M.fetchNationalPopulationPilot(r,o,A2)}catch{return j0(\"独立全国人口试点暂不可用。\",503)}}";
export const catalogDemandRoute="if([\"/occupation-national-pilot\",\"/occupation-national-pilot/api\",\"/occupation-national-pilot/panel.js\"].includes(i.pathname)&&i.searchParams.getAll(\"view\").includes(\"catalog-demand\")){if(o.WORLD63_POP_NATIONAL_DEMAND_ACTIVE!==\"isolated-readonly-catalog-projection-v1\")return j0(\"独立全国职业供需试点未开放。\",404);try{const M=await import(\"./pop-catalog-demand-runtime.mjs\");return await M.fetchNationalCatalogDemand(r,o,A2)}catch{return j0(\"独立全国职业供需暂不可用。\",503)}}";
const nationalAppend="\n// G10: readonly synthetic lifecycle interface. The old internal authority remains private.\nconst g10CatalogDemandLifecycleEvidence = Symbol(\"g10-readonly-catalog-demand-lifecycle\");\nfunction createG10CatalogDemandLifecycle(career, metadata, evidence) {\n  if(evidence!==g10CatalogDemandLifecycleEvidence)return {ok:false,reason:\"catalog-demand-scope\"};\n  return createPopulationLifecycle(career, metadata, approvedLifecycleEvidence);\n}\nexport { nationalPilot, epoch, yearMs, planAnonymousNationalMarket, createG10CatalogDemandLifecycle, g10CatalogDemandLifecycleEvidence };\n";
const catalogAppend="\n// G10: expose the existing approved quote reader, not the mutation owner.\nfunction createG10CatalogDemandReadEconomy(db, options) {\n  const owner = createD1OccupationEconomy(db, options);\n  return Object.freeze({careerSnapshot: ()=>owner.careerSnapshot()});\n}\nexport { industries, towns, occupationRole, additionalOccupationCatalog, createG10CatalogDemandReadEconomy };\n";
const runtimeHead="import {nationalPilot,epoch,yearMs,planAnonymousNationalMarket,createG10CatalogDemandLifecycle as createPopulationLifecycle,g10CatalogDemandLifecycleEvidence as approvedLifecycleEvidence} from './pop-national-runtime.mjs';\nimport {catalogFixtures,catalogBootstrapConfig,catalogPilotId,catalogEpoch,catalogCity,catalogDistrict,industries,towns,occupationRole,additionalOccupationCatalog,createG10CatalogDemandReadEconomy as createD1OccupationEconomy} from './pop-catalog-staffing-runtime.mjs';\n";
const coreOut=["approvedDemandProjection","occupationKeys","catalogDemandFromNamedMarket","simulateCatalogDemand","projectNationalCatalogDemand"];
const panelOut=["nationalDemandHTML","nationalDemandJS"];
const gateOut=["nationalDemandPath","nationalDemandView","nationalDemandPathMatches","crossScope","fetchNationalCatalogDemand"];
const target='pop-catalog-demand-runtime.mjs';
const entries={main:'worker.js',national:'pop-national-runtime.mjs',catalog:'pop-catalog-staffing-runtime.mjs'};
function moduleBody(source,expectedImports,expectedExports){
 const imports=source.match(/^import [^\r\n]*;\n/gm)??[];
 const exports=[...source.matchAll(/^export (?:async )?(?:function|const) ([A-Za-z0-9_$]+)\b/gm)].map(m=>m[1]);
 if(imports.length!==expectedImports||exports.length!==expectedExports.length||!expectedExports.every(x=>exports.includes(x)))throw Error('catalog-demand source interface drift');
 const body=source.replace(/^import [^\r\n]*;\n/gm,'').replace(/^export /gm,'');
 if(/^import |^export /m.test(body))throw Error('unexpected catalog-demand module syntax');
 return body;
}
const wrap=(src,names)=>'const {'+names.join(',')+'}=(()=>{\n'+src+'\nreturn {'+names.join(',')+'};\n})();\n';
export function assembleCatalogDemandRuntime({core,gateway,panel}={}){
 const source={core,gateway,panel};
 for(const [k,v] of Object.entries(source))if(typeof v!=='string'||sha(v)!==catalogDemandR767.sources[k])throw Error('unverified catalog-demand source '+k);
 const coreBody=moduleBody(core,4,coreOut),panelBody=moduleBody(panel,0,panelOut),gateBody=moduleBody(gateway,10,gateOut);
 return runtimeHead+wrap(coreBody,coreOut)+wrap(panelBody,panelOut)+wrap(gateBody,gateOut)+'export {nationalDemandPath,nationalDemandView,nationalDemandPathMatches,crossScope,fetchNationalCatalogDemand};\n';
}
function sourceModule(modules,k,pin){
 const m=modules[entries[k]];
 if(typeof m!=='string'||!hash(pin)||sha(m)!==pin)throw Error('unverified exact source module '+entries[k]);
 return m;
}
export function composeCatalogDemandR767(modules,{expectedMainSha,sources}={}){
 if(!modules||typeof modules!=='object'||Object.hasOwn(modules,target))throw Error('catalog-demand runtime present or module map invalid');
 const main=sourceModule(modules,'main',expectedMainSha),national=sourceModule(modules,'national',catalogDemandR767.national),catalog=sourceModule(modules,'catalog',catalogDemandR767.catalog);
 if(hit(main,catalogDemandOldRoute)!==1||hit(main,catalogDemandRoute)||main.includes('"./'+target+'"'))throw Error('exact existing national route drift');
 const nEnd='export {\n  fetchNationalPopulationPilot,\n  nationalPath,\n  nationalPathMatches\n};\n';
 const cEnd='export {\n  catalogBootstrapConfig,\n  catalogCity,\n  catalogDistrict,\n  catalogEpoch,\n  catalogFixtures,\n  catalogPilotId,\n  catalogPrincipal,\n  catalogStaffingPage,\n  catalogStaffingPath,\n  createProtectedCatalogStaffing\n};\n';
 if(!national.endsWith(nEnd)||!catalog.endsWith(cEnd))throw Error('existing private runtime exports drift');
 for(const key of ['var nationalPilot =','var epoch =','var yearMs =','function planAnonymousNationalMarket(','function createPopulationLifecycle(','var approvedLifecycleEvidence ='])
  if(hit(national,key)!==1)throw Error('national runtime symbol drift '+key);
 for(const key of ['var industries =','var towns =','function occupationRole(','var additionalOccupationCatalog =','function createD1OccupationEconomy('])
  if(hit(catalog,key)!==1)throw Error('catalog runtime symbol drift '+key);
 if(national.includes('g10CatalogDemandLifecycleEvidence')||catalog.includes('createG10CatalogDemandReadEconomy'))throw Error('catalog-demand private adapters already present');
 const runtime=assembleCatalogDemandRuntime(sources);
 const next={...modules,[entries.main]:main.replace(catalogDemandOldRoute,catalogDemandRoute+catalogDemandOldRoute),[entries.national]:national+nationalAppend,[entries.catalog]:catalog+catalogAppend,[target]:runtime};
 const restored={...next,[entries.main]:next[entries.main].replace(catalogDemandRoute,''),[entries.national]:next[entries.national].slice(0,-nationalAppend.length),[entries.catalog]:next[entries.catalog].slice(0,-catalogAppend.length)};
 delete restored[target];
 if(Object.keys(restored).length!==Object.keys(modules).length||Object.keys(modules).some(k=>restored[k]!==modules[k]))throw Error('catalog-demand exact rollback mismatch');
 const changed=Object.keys(next).filter(k=>next[k]!==modules[k]);
 if(changed.length!==4||!Object.values(entries).concat(target).every(k=>changed.includes(k)))throw Error('unexpected module rewrite');
 return Object.freeze({modules:next,manifest:Object.freeze({changed,unchanged:Object.keys(modules).filter(k=>!changed.includes(k)).length,
  before:Object.fromEntries(Object.entries(modules).map(([k,v])=>[k,sha(v)])),after:Object.fromEntries(Object.entries(next).map(([k,v])=>[k,sha(v)])),exactReverse:true,gate:'WORLD63_POP_NATIONAL_DEMAND_ACTIVE',defaultEnabled:false})});
}
