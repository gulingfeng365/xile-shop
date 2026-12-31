import assert from 'node:assert/strict';
import {test} from 'node:test';
import {patchRuralShardCsp,undoRuralShardCsp} from '../world63-rural-shard-csp-packed.mjs';
import proof from './world63-rural-shard-csp-r783.json' with {type:'json'};
const {oldCsp,newCsp,paths}=proof;
const names=['h','G','t','n','r','o','i','A','y','v8','p','m','_xlServiceKind','_xileServicePilotContract','_xlRetailPage','_xlMarketPage','_xlCatalogPage','_xlLifecyclePage','_xileLifecycleContract','_xlFormalEncounterPage'];
const policy=(expression,G,h=true,flags=false,catalog=false)=>{
 const p=new URL(G+'/open-world?pop-pilot=1'+(catalog?'&pop-catalog-staffing=1':''));
 return Function(...names,'return '+expression)(h,G,'/api/world/world63/society',flags?'/api/world/world63/presence':null,flags?'/api/world/world63/backpack':null,flags?'/api/world/world63/home-build':null,flags,flags,flags,'/api/world/world63/society/owner-ak47-display',p,flags?{WORLD63_POP_PILOT_ACTIVE:'isolated-nonplayer-v1'}:{},flags?'fixture-service':null,{serviceEndpoint:()=>'/api/world/world63/pop-service-fixture'},flags,flags,flags,flags,{lifecycleEndpoint:'/api/world/world63/pop-lifecycle'},flags)
};
const directives=s=>new Map(s.split('; ').map(x=>{const [key,...v]=x.trim().split(/\s+/);return[key,v]}));
const has=(sources,url)=>sources.some(s=>{try{const u=new URL(s),v=new URL(url);return u.origin===v.origin&&u.pathname===v.pathname}catch{return false}});
test('exact R783 CSP point repair and inverse, fail closed if a slot/path drifts',()=>{
 assert.equal(paths.length,44);assert.equal(new Set(paths).size,44);
 assert.equal(patchRuralShardCsp(oldCsp,paths),newCsp);
 assert.equal(undoRuralShardCsp(newCsp,paths),oldCsp);
 assert.throws(()=>patchRuralShardCsp(newCsp,paths));
 assert.throws(()=>patchRuralShardCsp(oldCsp,paths.slice(0,43)));
 assert.throws(()=>patchRuralShardCsp(oldCsp,['/api/private',...paths.slice(1)]));
});
test('exact actual CSP expression allows only current 44 indexed public map paths at runtime origin, preserving all original paths and other directives',()=>{
 for(const G of ['https://xn--fjqs1p.shop','https://qa1.xn--fjqs1p.shop','https://qa3.xn--fjqs1p.shop','http://127.0.0.1:18766']){
  for(const flags of [false,true])for(const catalog of [false,true]){
   const old=directives(policy(oldCsp,G,true,flags,catalog)),next=directives(policy(newCsp,G,true,flags,catalog));
   const a=old.get('connect-src'),b=next.get('connect-src');
   assert.deepEqual(b.slice(0,a.length),a);assert.deepEqual(b.slice(a.length),paths.map(p=>G+p));assert.equal(new Set(b).size,b.length);
   old.delete('connect-src');next.delete('connect-src');assert.deepEqual(next,old);
   assert.equal(policy(oldCsp,G,false,flags,catalog),policy(newCsp,G,false,flags,catalog));
   const target=G+'/world63-assets/rural-parcel-shard-YD-XL-XLC-NW.js?v=fb8db7abb2a832fc16a2';
   assert.equal(has(a,target),false);assert.equal(has(b,target),true);
   assert.equal(has(b,G+'/api/private-fixture'),false);assert.equal(has(b,G+'/world63-assets/unlisted.js'),false);
   assert.equal(has(b,G+'/world63-assets/rural-parcel-shard-YD-XX-YY.js'),false);
   assert.equal(has(b,'https://other.invalid/world63-assets/rural-parcel-shard-YD-XL-XLC-NW.js'),false);
   assert.ok(b.every(x=>x!=="'self'"&&!x.includes('*')));
  }
 }
});
