import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {assembleCatalogDemandRuntime,catalogDemandR767,catalogDemandOldRoute,catalogDemandRoute,composeCatalogDemandR767} from './compose-world63-g10-catalog-demand-r767.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const path='../development/society/world63-pop-catalog-demand';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const sources={core:read(path+'.mjs'),gateway:read(path+'-gateway.mjs'),panel:read(path+'-panel.mjs')};
test('exact source-only demand runtime assembled; existing secret authority stays outside and GET-only gate remains explicit',()=>{
 const runtime=assembleCatalogDemandRuntime(sources);
 assert.equal(sha(runtime),'9a65c3ba58541249c88c11fed72a1484c5ff1b70fc719cd5cce8f41b7e364fb2');assert.equal(Buffer.byteLength(runtime),33376);
 assert.match(runtime,/createG10CatalogDemandReadEconomy as createD1OccupationEconomy/);
 assert.match(runtime,/g10CatalogDemandLifecycleEvidence as approvedLifecycleEvidence/);
 assert.match(runtime,/req\.method!=='GET'/);
 assert.match(runtime,/read-only catalog projection/);
 assert.match(runtime,/\/occupation-national-pilot\/panel\.js\?view=catalog-demand/);
 assert.match(catalogDemandRoute,/searchParams\.getAll\("view"\)\.includes\("catalog-demand"\)/);
 assert.match(catalogDemandRoute,/WORLD63_POP_NATIONAL_DEMAND_ACTIVE/);
 assert.match(catalogDemandOldRoute,/fetchNationalPopulationPilot/);
 assert.equal(catalogDemandR767.sources.core,sha(sources.core));
});
test('fail closed on source or exact packed pin drift; no duplicate runtime or silent old release upload',()=>{
 assert.throws(()=>assembleCatalogDemandRuntime({...sources,gateway:sources.gateway+'\n'}),/unverified catalog-demand source gateway/);
 assert.throws(()=>assembleCatalogDemandRuntime({...sources,core:null}),/unverified catalog-demand source core/);
 assert.throws(()=>composeCatalogDemandR767({'worker.js':'fixture'},{expectedMainSha:'0'.repeat(64),sources}),/unverified exact source module/);
 assert.throws(()=>composeCatalogDemandR767({'pop-catalog-demand-runtime.mjs':'existing'},{expectedMainSha:catalogDemandR767.main,sources}),/runtime present/);
});
