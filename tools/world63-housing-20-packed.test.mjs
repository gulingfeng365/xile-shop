import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync,gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {composeHousing20,undoHousing20,sha,occupancyParameters} from './world63-housing-20-packed.mjs';
const old=JSON.parse(readFileSync(new URL('../development/society/world63-pop-district-infill-all233-manifest.json',import.meta.url),'utf8'));
const server=['pop-formal-local-scene-runtime.mjs','public-services-runtime.mjs','vehicle-parking-runtime.mjs','world63-initial-housing-runtime.mjs','world63-owner-rural-rights-runtime.mjs'];
const manifest='/city2d-district-infill-manifest.js',refs={
 '/city2d-district-infill.js':[manifest],
 '/city2d-roam.js':['/city2d-district-infill.js'],
 '/city2d-birth-trial.js':['/city2d-roam.js'],
 '/city2d-footfall.js':['/city2d-roam.js'],
 '/city2d-road-view.js':['/city2d-roam.js'],
 '/city2d-transit.js':['/city2d-roam.js'],
 '/city2d-routine.js':['/city2d-footfall.js'],
 '/city2d.js':['/city2d-roam.js','/city2d-road-view.js','/city2d-transit.js','/city2d-routine.js'],
 '/open-world.html':['/city2d.js']
};
const text='export const districtInfillSites='+JSON.stringify(old)+';\n';
const encode=s=>gzipSync(s).toString('base64');
async function fixture(){
 const assets={[manifest]:text};for(const [p,deps] of Object.entries(refs))assets[p]=deps.map(d=>'import "./'+d.slice(1)+'?v=old";').join('\n');
 const packed=Object.fromEntries(Object.entries(assets).map(([p,s])=>[p,encode(s)]));
 for(let i=0;i<253;i++)packed['/unrelated-'+i+'.bin']=encode('unchanged:'+i);
 const main='const assets='+JSON.stringify(packed)+';',parts=new Map([['worker.js',main]]);
 for(const n of server)parts.set(n,text+'export const owner="'+n+'";');
 for(let i=0;i<30;i++)parts.set('unrelated-'+i+'.mjs','export const unchanged='+i);
 const expected={moduleCount:36,assetCount:263,mainSha:await sha(main),manifestSha:await sha(text),assetNames:Object.keys(assets),assets:Object.fromEntries(await Promise.all(Object.entries(assets).map(async ([n,s])=>[n,await sha(s)]))),servers:Object.fromEntries(await Promise.all(server.map(async n=>[n,await sha(parts.get(n))])))};
 const receipt={worldVersion:6507,rows:Array.from({length:20},(_,i)=>({site:i+1,version:6507,unknown:0,occupied:0,population:0,registered:0,development:0,works:0}))};
 return {parts,expected,receipt};
}
const count=(parts)=>{const raw=parts.get('worker.js').match(/"\/city2d-district-infill-manifest\.js":"(H4sI[^"]+)"/)[1];return JSON.parse(gunzipSync(Buffer.from(raw,'base64')).toString().match(/districtInfillSites=(\[.*?\]);/s)[1]).length};
test('fixed exact geometry input covers 720 doors and 500 surrounding road keys without duplicates',()=>{
 const [a,b]=occupancyParameters().map(JSON.parse);assert.equal(a.length,720);assert.equal(new Set(a.map(x=>x[1])).size,720);assert.equal(b.length,500);
});
test('exact packed 36 modules, original 233 + 20 geometric sites, 10 asset slots; every byte rolls back',async()=>{
 const f=await fixture(),r=await composeHousing20(f.parts,f.expected,f.receipt);assert.equal(count(r.next),253);assert.equal(r.proof.selectedSites,20);assert.equal(r.proof.registeredUnits,0);assert.equal(r.proof.unchangedAssets,253);assert.equal(r.proof.unchangedModules,30);assert.equal(r.proof.assetChanges.length,10);assert.equal(r.proof.serverChanges.length,5);assert.deepEqual(await undoHousing20(r.next,r.rollback),f.parts);
});
test('an occupied or unknown site is excluded as a whole, incomplete snapshot cannot publish',async()=>{
 const f=await fixture();f.receipt.rows[0].occupied=1;f.receipt.rows[1].unknown=1;const r=await composeHousing20(f.parts,f.expected,f.receipt);assert.equal(r.proof.selectedSites,18);assert.equal(count(r.next),251);f.receipt.rows.pop();await assert.rejects(()=>composeHousing20(f.parts,f.expected,f.receipt),/fresh-exact/);
});
test('refuses stale parent, additional map copy and wrong dependency graph rather than overwriting',async()=>{
 const f=await fixture();await assert.rejects(()=>composeHousing20(f.parts,{...f.expected,mainSha:'0'.repeat(64)},f.receipt),/parent-drift/);
 f.parts.set('unrelated-0.mjs',text);await assert.rejects(()=>composeHousing20(f.parts,f.expected,f.receipt),/module-set-drift/);f.parts.set('unrelated-0.mjs','export const unchanged=0');
 await assert.rejects(()=>composeHousing20(f.parts,{...f.expected,assetNames:f.expected.assetNames.slice(0,-1)},f.receipt),/closure-drift/);
});
