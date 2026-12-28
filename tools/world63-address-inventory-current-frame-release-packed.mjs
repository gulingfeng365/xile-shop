// Source-only exact packed R833 current-frame v2 release preparation. No network or deploy.
import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const sha=x=>createHash('sha256').update(x).digest('hex');
const mainPin='0d2f79b637b2896d848279dec72312b1b1c717485af8cc8128a2531d8f732e6e';
const housingPin='a2a257f1cc127e025b15efcf83b19cda7f074ad1a8817e342308f6700d8dfca3';
const serviceSplices=[
 ['function Ur(e,t,o){','function Ur(e,t,o,addressOnly){'],
 ['return i8(e,t,o,{R:a,I:i,U:r,B:s,geoGzip:',"if(addressOnly===true)return Object.freeze({openCatalogue:raw=>a.openVerifiedResidentialGeometryCatalogue(raw,a.residentialRegistrationAuthority),createRegistryOwner:opts=>{const owner=a.createResidentialRegistrationOwner(opts);return Object.freeze({register:owner.register})},registryAuthority:a.residentialRegistrationAuthority,registrationGrantBytes:a.residentialGrantBytes,readWorldGeometry:(env,pin)=>$0(env,pin,a0),verifyGeometry:r1});return i8(e,t,o,{R:a,I:i,U:r,B:s,geoGzip:"]
];
const serviceExport='\nexport function createAddressInventoryServices(P,C,K){return createInitialHousingRuntime(P,C,K,true)}\n';
const mainSplices=[
 ['let XileOwnerRuralRightsPromise;', 'let XileAddressInventoryPromise;const XileAddressInventory=()=>XileAddressInventoryPromise??=Promise.all([import("./world63-address-inventory-runtime.mjs"),import("./world63-initial-housing-runtime.mjs"),XileFormalPop600k(),XileFormalC38()]).then(([M,H,P,C])=>M.createAddressInventoryRuntime({authorize:A2,services:H.createAddressInventoryServices({...P,resolveGeneratedPopulation:XileFormalPop657.resolveGeneratedPopulation},C,{authorize:A2,readClock:m2})}));let XileOwnerRuralRightsPromise;'],
 ['if(["/api/world/world63/owner-rural-housing/page","/api/world/world63/owner-rural-housing/rights"].includes(i.pathname))','if(["/api/world/world63/owner-address-inventory","/api/world/world63/owner-address-inventory/page","/api/world/world63/owner-address-inventory/panel.js"].includes(i.pathname)){try{return await (await XileAddressInventory()).fetch(r,o)}catch{return new Response(JSON.stringify({ok:false,code:"address-owner-unavailable"}),{status:503,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}})}}if(["/api/world/world63/owner-rural-housing/page","/api/world/world63/owner-rural-housing/rights"].includes(i.pathname))']
];
const once=(s,a,b)=>{assert.equal(s.split(a).length,2,'unique packed anchor');return s.replace(a,b)};
export function patchHousingServices(housing){
 assert.equal(sha(housing),housingPin,'exact R833 housing module');
 let out=housing;for(const [a,b] of serviceSplices)out=once(out,a,b);out+=serviceExport;
 let undo=out.slice(0,-serviceExport.length);for(const [a,b] of serviceSplices.slice().reverse())undo=once(undo,b,a);assert.equal(undo,housing);
 return out;
}
export function patchAddressMain(main){
 assert.equal(sha(main),mainPin,'exact R833 main');let out=main;for(const [a,b] of mainSplices)out=once(out,a,b);
 let undo=out;for(const [a,b] of mainSplices.slice().reverse())undo=once(undo,b,a);assert.equal(undo,main);
 return out;
}
export const newModuleNames=['world63-address-inventory-runtime.mjs','world63-address-inventory-control.mjs','world63-address-inventory-owner-core.mjs','world63-residential-inventory-preflight-core.mjs','world63-residential-inventory-manifest.mjs','world63-address-inventory-current-frame.mjs'];
export function buildAddressRuntimeSource(rawCatalogueGzip,manifest){
 assert.equal(manifest?.manifestSha,'c1c4e67e047f6046d7b0060ca3ae3f965d0608f35b48ae64f8bad418d8217ee3');
 assert(typeof rawCatalogueGzip==='string'&&rawCatalogueGzip.startsWith('H4sI'));
 return `import {createAddressInventoryControl,createAddressGeometryMemo} from './world63-address-inventory-control.mjs';
import {createAddressInventoryOwner,addressInventoryOwnerAuthority,addressInventoryScopeBytes} from './world63-address-inventory-owner-core.mjs';
import {createResidentialInventoryPreflight,residentialInventoryPreflightAuthority} from './world63-residential-inventory-preflight-core.mjs';
import {verifyAddressOnlyGroupReview} from './world63-residential-inventory-manifest.mjs';
import {readAddressInventoryFrameWitness,addressInventoryCurrentFrameAuthority} from './world63-address-inventory-current-frame.mjs';
const manifest=${JSON.stringify(manifest)};
const gzip=${JSON.stringify(rawCatalogueGzip.trim())};
let rawPromise;
const catalogueRaw=()=>rawPromise??=new Response(new Blob([Uint8Array.from(atob(gzip),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
export async function createAddressInventoryRuntime({authorize,services,now=()=>Date.now()}){
 const readFrameWitness=(db,scope)=>readAddressInventoryFrameWitness(db,scope,addressInventoryCurrentFrameAuthority);
 const rawCatalogue=await catalogueRaw();
 const catalogue=await services.openCatalogue(rawCatalogue);
 if(!catalogue)throw Error('verified address catalogue required');
 const verifyGeometry=createAddressGeometryMemo(services.verifyGeometry);
 const preflight=createResidentialInventoryPreflight({openCatalogue:raw=>services.openCatalogue(raw),readWorldGeometry:services.readWorldGeometry,verifyGeometry},residentialInventoryPreflightAuthority);
 return createAddressInventoryControl({authorize,manifest,rawCatalogue,now,readFrameWitness,scopeBytes:addressInventoryScopeBytes,grantBytes:services.registrationGrantBytes,createOwner:opts=>createAddressInventoryOwner({...opts,readFrameWitness,catalogue,registrationGrantBytes:services.registrationGrantBytes,createRegistryOwner:services.createRegistryOwner,registryAuthority:services.registryAuthority,
 readInventoryPreflight:(env,q)=>preflight(env,{...q,rawCatalogue}),readWorldGeometry:services.readWorldGeometry,verifyGeometry,verifyGroupReview:verifyAddressOnlyGroupReview},addressInventoryOwnerAuthority)});
}`;
}
export function prepareAddressInventoryRelease({main,housing,existingModules,rawCatalogueGzip,manifest,control,owner,preflight,review,frame}){
 assert.equal(existingModules.length,37);
 assert(!newModuleNames.some(x=>existingModules.includes(x)),'unexpected existing module');
 const patchedMain=patchAddressMain(main),patchedHousing=patchHousingServices(housing);
 const assets=s=>[...s.matchAll(/"(\/[A-Za-z0-9._/-]+)":"(H4sI[A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]);
 assert.deepEqual(assets(patchedMain),assets(main),'existing static assets unchanged');
 const modules=Object.fromEntries(newModuleNames.map((name,i)=>[name,[buildAddressRuntimeSource(rawCatalogueGzip,manifest),control,owner,preflight,review,frame][i]]));
 return {main:patchedMain,housing:patchedHousing,newModules:modules,mainBefore:mainPin,mainAfter:sha(patchedMain),housingBefore:housingPin,housingAfter:sha(patchedHousing),newModuleHashes:Object.fromEntries(Object.entries(modules).map(([k,v])=>[k,sha(v)])),assets:assets(main).length,originalOtherModulesUnchanged:35,finalModules:43};
}
