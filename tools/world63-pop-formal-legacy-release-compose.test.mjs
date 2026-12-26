import {test} from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';import {gzipSync,gunzipSync} from 'node:zlib';
import {composeFormalLegacyPop,dispatcherAnchor,readerAnchor,runtimeModule,runtimeSha,schemaSha} from './world63-pop-formal-legacy-release-compose.mjs';
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const runtime=file('development/society/world63-pop-formal-legacy-registry.mjs'),panel=file('site/city2d-formal-population-panel.js');
const stem=panel.indexOf('  const legacy=r.formal.legacyRegistry;'),marker=panel.indexOf("  add(doc,node,'small','经济槽位不等于实际到岗；正式身份与生成基础人口不能相加。本人任职：'");
const oldPanel=panel.slice(0,stem)+panel.slice(marker),sha=x=>createHash('sha256').update(x).digest('hex');
const assets={'/open-world.html':'<script src="/world63-assets/city2d.js?v=old"></script>',
 '/city2d.js':"import './city2d-society.js?v=old';",'/city2d-society.js':"import('./city2d-occupation-panel.js?v=world63-pop-ui-v3');",
 '/city2d-occupation-panel.js':"import {mountFormalPopulationPanel} from './city2d-formal-population-panel.js?v=world63-formal-pop-v1';",
 '/city2d-formal-population-panel.js':oldPanel,'/untouched.js':'existing production source'};
const packed=Object.fromEntries(Object.entries(assets).map(([k,v])=>[k,gzipSync(v).toString('base64')]));
const main='const files='+JSON.stringify(packed)+';const XileFormalPop657={};async function A2(r,o){};async function qc(r,o,i){'+dispatcherAnchor+'}async function Gh(e,t){let result=null;'+readerAnchor+'};';
test('exact narrow composer route/read/query + only five packed cache or UI assets, reverse delta bytes preserved',()=>{
 assert.equal(sha(runtime),runtimeSha);assert.equal(sha(file('development/society/world63-pop-formal-durable-candidate.sql')),schemaSha);
 const c=composeFormalLegacyPop(main,runtime,sha(main),panel);
 assert.equal(c.proof.reversible,true);assert.equal(c.proof.unchangedAssets,1);assert.equal(c.proof.changedAssets.length,5);assert.equal(c.proof.runtimeModule,runtimeModule);assert.equal(c.delta.target,sha(c.out));
 const next=JSON.parse(c.out.slice('const files='.length,c.out.indexOf(';const XileFormalPop657')));
 assert.equal(next['/untouched.js'],packed['/untouched.js']);assert.equal(gunzipSync(Buffer.from(next['/city2d-formal-population-panel.js'],'base64')).toString(),panel);
 assert.ok(c.out.includes('world63LegacyNpcRegistration(r,o,A2)'));assert.ok(c.out.includes('legacyRegistry:legacy?.sourceRecords'));
 let applied=main;for(const d of c.delta.delta)applied=applied.slice(0,d.offset)+d.next+applied.slice(d.offset+d.length);assert.equal(applied,c.out);
 assert.throws(()=>composeFormalLegacyPop(main,runtime,'f'.repeat(64),panel),/official main SHA mismatch/);
 assert.throws(()=>composeFormalLegacyPop(main+dispatcherAnchor,runtime,sha(main+dispatcherAnchor),panel),/ambiguous/);
 assert.throws(()=>composeFormalLegacyPop(c.out,runtime,sha(c.out),panel),/unexpected host lifecycle/);
 assert.throws(()=>composeFormalLegacyPop(main,runtime+'\n',sha(main),panel),/runtime not exact/);
});
