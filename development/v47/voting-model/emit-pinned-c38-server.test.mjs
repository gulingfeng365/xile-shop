import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createContext,SourceTextModule} from 'node:vm';
import {compilePinnedC38PrivateSource,emitPinnedC38ServerModule} from './private-profile-source.mjs';
const t=1798271819092;
const worker=await readFile(new URL('../../../site/_worker.js',import.meta.url),'utf8');
test('static server output runs with dynamic JavaScript compilation disabled',async()=>{
 const expected=await compilePinnedC38PrivateSource({workerSource:worker});
 const text=await emitPinnedC38ServerModule({workerSource:worker});
 assert.doesNotMatch(text,/\bnew Function\s*\(|\beval\s*\(|from ['"]node:/);
 const sandbox=createContext({TextDecoder,TextEncoder,atob},{codeGeneration:{strings:false,wasm:false}});
 const mod=new SourceTextModule(text,{context:sandbox});
 await mod.link(()=>{throw Error('generated module must not import');});await mod.evaluate();
 const actual=mod.namespace.default;
 const plain=x=>JSON.parse(JSON.stringify(x));
 assert.deepEqual(plain(actual.pins),plain(expected.pins));
 for(const ordinal of [1,50000,50001,12499999,12500000,25000000])assert.deepEqual(plain(actual.read(ordinal,t)),plain(expected.read(ordinal,t)));
 assert.deepEqual(plain([...actual.range(24999951,50,t)]),plain([...expected.range(24999951,50,t)]));
 assert.equal(actual.pins.officialVoting,false);
});
test('build refuses modified upstream source before emitting executable bytes',async()=>{
 const bad=worker.replace('const STATIONS_PER_DISTRICT = 16','const STATIONS_PER_DISTRICT = 17');
 assert.notEqual(bad,worker);
 await assert.rejects(()=>emitPinnedC38ServerModule({workerSource:bad}),/registry-wrapper-sha-mismatch/);
});
