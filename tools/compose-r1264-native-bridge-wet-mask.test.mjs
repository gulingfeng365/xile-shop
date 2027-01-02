import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {stageR1264NativeBridgeWetMask as stage,expectedWetMask} from './compose-r1264-native-bridge-wet-mask.mjs';
const path=process.argv[2];assert(path,'usage: node test <actual immutable R1264 entry>');
const original=readFileSync(path,'utf8'),r=await stage(original),proof=JSON.parse(readFileSync(new URL('../development/evidence/r1264-native-bridge-wet-mask-full-proof.json',import.meta.url),'utf8'));
assert.equal(r.proof.candidateEntry,expectedWetMask.entry);assert.equal(r.proof.inverse,true);assert.deepEqual(r.proof.spans,proof.composition.spans);assert.deepEqual(r.proof.assets,proof.composition.assets);
for(const [name,s] of Object.entries({...r.changed,entry:r.entry})){const v=spawnSync(process.execPath,['--input-type=module','--check'],{input:s,encoding:'utf8'});assert.equal(v.status,0,name+': '+v.stderr)}
await assert.rejects(()=>stage(original+'\n'));await assert.rejects(()=>stage(r.entry));console.log(JSON.stringify({entry:r.proof.candidateEntry,syntax:6,exactInverse:true,tamperedParentsDenied:2}));
