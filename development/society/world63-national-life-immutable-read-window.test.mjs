import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {immutableNationalLifeInputWindow,immutableNationalLifeCompleteCache,stepWithImmutableNationalLifeReads} from './world63-national-life-immutable-read-window.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const bytes=x=>new TextEncoder().encode(JSON.stringify(x)),file=b=>({size:b.byteLength,etag:'same-etag',customMetadata:{digest:sha(b)},arrayBuffer:async()=>b.slice().buffer});
const districts=Array.from({length:296},(_,i)=>({district:'YD-X-'+i,population:i===5?1000000:100000,raw:bytes({i})}));
const catalogue=bytes({rows:districts.map(r=>({district:r.district,population:r.population,digest:sha(r.raw)}))}),root=sha(catalogue),prefix='national-life-inputs/'+root+'/';
test('immutable lookahead precisely bounded until original largest district; each source is verified; no duplicate get',async()=>{
 const seen=[];let delay=0;const input={async get(k){seen.push(k);if(k===prefix+'catalogue.json')return file(catalogue);delay++;const row=districts.find(r=>k.endsWith('/'+r.district+'.json'));return file(row.raw)}};
 const w=immutableNationalLifeInputWindow(input,root);await w.binding.get(prefix+'catalogue.json');
 for(let i=0;i<=5;i++){const got=await w.binding.get(prefix+'districts/'+districts[i].district+'.json');assert.equal(sha(new Uint8Array(await got.arrayBuffer())),sha(districts[i].raw));}
 await w.finish();assert.equal(delay,6);assert.equal(new Set(seen).size,7);assert.equal(seen.length,7);assert.ok(!seen.some(k=>k.endsWith('YD-X-6.json')));
 await assert.rejects(w.binding.get(prefix+'catalogue.json'),/finished/);
});
test('bad prefetched source never passes digest and unused failure cannot become a write',async()=>{
 const input={async get(k){if(k===prefix+'catalogue.json')return file(catalogue);const row=districts.find(r=>k.endsWith('/'+r.district+'.json'));return file(row.district==='YD-X-1'?bytes({bad:true}):row.raw)}};
 const w=immutableNationalLifeInputWindow(input,root);await w.binding.get(prefix+'catalogue.json');await w.binding.get(prefix+'districts/YD-X-0.json');await assert.rejects(w.binding.get(prefix+'districts/YD-X-1.json'),/digest/);await w.finish();
});
test('only old immutable complete bytes reused locally; distinct copy, lease/progress get untouched, put options forwarded exactly',async()=>{
 const epochId='national-initial-world.formal.v2',epochAt=1,p='national-life-v1/'+epochId+'/'+epochAt+'/'+root+'/',complete=p+'national-life/'+root+'/1/complete',progress=p+'progress',lease=p+'owner-lease';
 const seen=[],writes=[],raw=bytes({day:1});let bad=false;
 const archive={async get(k){seen.push(k);return bad?{...file(raw),customMetadata:{digest:'0'.repeat(64)}}:file(raw)},async put(...args){writes.push(args);return {etag:'new'}}};
 const w=immutableNationalLifeCompleteCache(archive,root,epochId,epochAt);
 const a=await w.get(complete);new Uint8Array(await a.arrayBuffer())[0]=0;assert.equal(sha(new Uint8Array(await(await w.get(complete)).arrayBuffer())),sha(raw));
 await w.get(progress);await w.get(progress);await w.get(lease);await w.get(lease);
 assert.equal(seen.filter(k=>k===complete).length,1);assert.equal(seen.filter(k=>k===progress).length,2);assert.equal(seen.filter(k=>k===lease).length,2);
 const options={onlyIf:{etagDoesNotMatch:'*'},customMetadata:{digest:sha(raw)}};await w.put(complete,raw,options);assert.deepEqual(writes,[[complete,raw,options]]);
 bad=true;await assert.rejects(w.get(complete),/digest/);
});
test('unapproved/default/queue scope delegates original exactly without reads',async()=>{
 let calls=0;const e={WORLD63_NATIONAL_LIFE_QUEUE:'owner-approved-model-continuation-v1',WORLD63_NATIONAL_LIFE_INPUTS:{get(){throw Error('no read')}},WORLD63_NATIONAL_LIFE_ARCHIVE:{put(){throw Error('no write')}}};
 assert.equal(await stepWithImmutableNationalLifeReads(e,async x=>{assert.equal(x,e);calls++;return 'original'}),'original');assert.equal(calls,1);
});
