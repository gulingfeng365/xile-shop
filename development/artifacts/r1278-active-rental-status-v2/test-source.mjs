import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {stageR1278ActiveRentalFull} from './stage-r1278-active-rental-full.mjs';
const original=fs.readFileSync(process.argv[2],'utf8'),q=await stageR1278ActiveRentalFull(original);
for(const [name,bytes] of [['actual entry',original],['actual city',q.rawCity],['actual society',q.rawSoc],['candidate city',q.nextCity],['candidate society',q.nextSoc],['candidate entry',q.entry]]){
 const p=spawnSync(process.execPath,['--input-type=module','--check'],{input:bytes});assert.equal(p.status,0,name+' '+p.stderr.toString());
}
await assert.rejects(stageR1278ActiveRentalFull(original+' '));
console.log('PASS exact R1278 complete entry inverse, two slots only, six complete syntax and wrong parent');
