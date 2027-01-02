import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {join} from 'node:path';
import {buildNationalCurrentModel} from './opening-checkpoint.mjs';
import {textBytes,fingerprint} from '../world63-national-life-checkpoint.mjs';
const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));
const plan=read('./evidence-plan-v6588.json'),evidence=read('./evidence-opening-v6588.json');
const input=process.env.WORLD63_CURRENT_INPUTS;
test('sealed aggregate isolated proof: 296/296, compact population conserved, no formal side effects',async()=>{
 const {manifestHash,...body}=evidence.result;assert.equal(await fingerprint(textBytes(body)),manifestHash);
 assert.equal(body.entries.length,296);assert.equal(body.totals.population,25000000);assert.equal(body.totals.households,13227834);assert.equal(body.totals.partitions,49291);assert.equal(body.totals.assignedModelPosts,11791445);
 assert.equal(body.entries.reduce((n,x)=>n+x.people,0),25000000);
 assert.equal(body.entries.reduce((n,x)=>n+x.bytes,0),body.totals.compressedBytes);
 assert.equal(body.entries.reduce((n,x)=>n+x.raw,0),body.totals.rawBytes);
 assert.equal(body.formalWrites,0);assert.equal(body.executedEvents,0);assert.equal(body.actualAttendance,null);assert.equal(body.actualWages,null);assert.equal(body.priorHistoryReplayed,false);assert.equal(body.activationReady,false);
});
test('planner proof and original source hash are mandatory, no source callback reached',async()=>{
 const loadSource=()=>{throw Error('source callback reached')};
 await assert.rejects(()=>buildNationalCurrentModel({plan:{...plan,elapsedGameMs:0},catalogueBytes:new Uint8Array(),loadSource}),/planner-checksum/);
 await assert.rejects(()=>buildNationalCurrentModel({plan,catalogueBytes:new Uint8Array(),loadSource}),/opening-source-root/);
});
test('actual original fixture: hash-identical first district, reuse verified isolated prefix, corrupt resume rejected',{skip:!input},async()=>{
 const catalogueBytes=readFileSync(join(input,'catalogue.json')),loadSource=d=>readFileSync(join(input,'districts',d+'.json'));let bins=new Map(),prefixes=[];
 const first=await buildNationalCurrentModel({plan,catalogueBytes,loadSource,limit:1,onCheckpoint:({entry,bytes})=>bins.set(entry.district,bytes)});
 assert.equal(first.entries[0].sha,evidence.result.entries[0].sha);
 let sourceReads=0;const resumed=await buildNationalCurrentModel({plan,catalogueBytes,loadSource:d=>{sourceReads++;return loadSource(d)},limit:2,resumeManifest:first,loadPriorCheckpoint:d=>bins.get(d),onPrefix:m=>prefixes.push(m),prefixEvery:1});
 const two=await buildNationalCurrentModel({plan,catalogueBytes,loadSource,limit:2});assert.equal(resumed.manifestHash,two.manifestHash);assert.equal(sourceReads,1);assert.deepEqual(prefixes.map(p=>p.entries.length),[1,2]);
 let bad=Uint8Array.from(bins.values().next().value);bad[10]^=1;await assert.rejects(()=>buildNationalCurrentModel({plan,catalogueBytes,limit:2,loadSource,resumeManifest:first,loadPriorCheckpoint:()=>bad}),/opening-resume-checksum/);
});
test('optional actual full original source regeneration',{skip:!input||process.env.WORLD63_CURRENT_FULL!=='1'},async()=>{
 const full=await buildNationalCurrentModel({plan,catalogueBytes:readFileSync(join(input,'catalogue.json')),loadSource:d=>readFileSync(join(input,'districts',d+'.json'))});
 assert.equal(full.manifestHash,evidence.result.manifestHash);
});
