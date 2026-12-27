// Explicit operator-only fixture (not a URL or deployment).
// G10_CATALOG_PACKED_DIR=<private exact Worker module directory> G10_CATALOG_EXPECTED_MAIN_SHA=<current pinned main> node --test tools/world63-g10-catalog-demand-r767-packed.integration.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {composeCatalogDemandR767,catalogDemandR767} from './compose-world63-g10-catalog-demand-r767.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const dir=process.env.G10_CATALOG_PACKED_DIR;
if(!dir)throw Error('private packed module fixture directory required');
const path='../development/society/world63-pop-catalog-demand';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const sources={core:read(path+'.mjs'),gateway:read(path+'-gateway.mjs'),panel:read(path+'-panel.mjs')};
const all=readdirSync(dir,{withFileTypes:true});
if(all.some(x=>!x.isFile()))throw Error('explicit flat text module directory required');
const modules=Object.fromEntries(all.filter(x=>/\.(js|mjs)$/.test(x.name)).map(x=>[x.name,readFileSync(join(dir,x.name),'utf8')]));
const mainPin=process.env.G10_CATALOG_EXPECTED_MAIN_SHA??catalogDemandR767.main;
test('exact existing module pack composes only requested route, two private adapters and new readonly runtime; exact reverse',()=>{
 const r=composeCatalogDemandR767(modules,{expectedMainSha:mainPin,sources});
 assert.equal(r.manifest.exactReverse,true);assert.equal(r.manifest.defaultEnabled,false);
 assert.equal(r.manifest.gate,'WORLD63_POP_NATIONAL_DEMAND_ACTIVE');
 assert.equal(r.manifest.unchanged,Object.keys(modules).length-3);
 assert.equal(Object.keys(r.modules).length,Object.keys(modules).length+1);
 assert.deepEqual(new Set(r.manifest.changed),new Set(['worker.js','pop-national-runtime.mjs','pop-catalog-staffing-runtime.mjs','pop-catalog-demand-runtime.mjs']));
 assert.equal(r.manifest.after['pop-catalog-demand-runtime.mjs'],'9a65c3ba58541249c88c11fed72a1484c5ff1b70fc719cd5cce8f41b7e364fb2');
 if(mainPin===catalogDemandR767.main){
  assert.equal(Object.keys(modules).length,35);
  for(const x of [{"name":"pop-catalog-staffing-runtime.mjs","newSha":"9c130cccb3cdf2b4d7a457a539f33c915bf7712f99216a90c73fd9c32ee64bb8"},{"name":"worker.js","newSha":"289514c1a559bee246125c1dcc43bf286c16fe46e071b77d09ac9f6ca878b0de"},{"name":"pop-national-runtime.mjs","newSha":"6663b6b5e64decc2c7ab77ef7cad4ee9fe2447a06e9b621c3598969deb5d108f"},{"name":"pop-catalog-demand-runtime.mjs","newSha":"9a65c3ba58541249c88c11fed72a1484c5ff1b70fc719cd5cce8f41b7e364fb2"}])assert.equal(r.manifest.after[x.name],x.newSha);
 }
 for(const k of Object.keys(modules))if(!r.manifest.changed.includes(k))assert.equal(sha(r.modules[k]),sha(modules[k]));
});
