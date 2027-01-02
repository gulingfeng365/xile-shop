import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {join} from 'node:path';
import {importNationalLifeInput,nationalLifeImportAuthority} from './world63-national-life-official-import.mjs';
import {fingerprint} from './world63-national-life-checkpoint.mjs';
const dir=process.env.NATIONAL_LIFE_BUILD;
test('verified all 296 original district bytes: interrupted import resumes, catalogue last, idempotent', {skip:!dir},async()=>{
 const {root,kernelSha}=JSON.parse(readFileSync(join(dir,'manifest.json'),'utf8'));
 const map=new Map(),prefix='national-life-inputs/'+root+'/';
 const archive={get:async k=>map.get(k)??null,put:async(k,bytes,opts)=>{
  if(map.has(k))return null;assert.equal(opts.onlyIf.etagDoesNotMatch,'*');const data=Uint8Array.from(bytes),digest=await fingerprint(data);assert.equal(digest,opts.customMetadata.digest);
  map.set(k,{size:data.length,customMetadata:{digest},arrayBuffer:async()=>Uint8Array.from(data).buffer});return {etag:digest};
 }};
 let count=0,active=true;
 const input={archive,root,kernelSha,enabled:()=>active,read:async file=>{if(++count===20)active=false;return Uint8Array.from(readFileSync(join(dir,file)))}};
 await assert.rejects(importNationalLifeInput(input,nationalLifeImportAuthority),/disabled/);assert.ok(map.size>0&&map.size<296);assert.equal(map.has(prefix+'catalogue.json'),false);
 active=true;const remainder=await importNationalLifeInput(input,nationalLifeImportAuthority);assert.equal(remainder.population,25000000);assert.equal(remainder.districts,296);assert.equal(remainder.uploaded+remainder.reused,296);assert.equal(map.size,297);assert.equal([...map.keys()].at(-1),prefix+'catalogue.json');assert.equal(remainder.cataloguePublished,true);
 const replay=await importNationalLifeInput(input,nationalLifeImportAuthority);assert.equal(replay.reused,296);assert.equal(replay.uploaded,0);assert.equal(replay.cataloguePublished,false);
 const first=[...map.keys()][0],previous=map.get(first);map.set(first,{...previous,arrayBuffer:async()=>new Uint8Array(previous.size).buffer});
 await assert.rejects(importNationalLifeInput(input,nationalLifeImportAuthority),/different-existing-source/);
});

