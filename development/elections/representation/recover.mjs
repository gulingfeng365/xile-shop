// Run from the companion CIV38 checkout when raw re-verification is wanted.
// Never import from the site, call an HTTP endpoint or write a persistent database.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {strict as assert} from 'node:assert';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const root=process.argv.slice(2).find(x=>x!=='--check');
const folder=root?pathToFileURL(resolve(root)+'/'):new URL('../../civ38/',import.meta.url);
const {openElection}=await import(new URL('vote/index.mjs',folder));
const {createPopulation}=await import(new URL('pop/index.mjs',folder));
const get=name=>readFileSync(new URL(name,folder));
const scale=JSON.parse(get('vote/evidence/scale.json'));
const provenance=Object.fromEntries(['vote/index.mjs','vote/model.mjs','pop/index.mjs'].map(k=>[k,createHash('sha256').update(get(k)).digest('hex')]));
const rows=[];
assert.deepEqual(scale.runs.map(x=>x.size),[10000,100000,1000000,2000000]);
for(const {size,total,audit} of scale.runs){
  const population=createPopulation({size,seed:'xile-v1',epochMs:Date.UTC(2026,0,1),districtCount:8});
  const e=openElection(':memory:',{id:'xile-council-01',population,worldMs:Date.UTC(2026,11,13),kind:'election',seed:'silver-01'});
  try{
    e.finish(20000); e.count(128);
    const report=e.report();
    assert.deepEqual(e.audit(),audit);
    assert.deepEqual(report.total,total);
    assert.equal(audit.verified,true);
    assert.equal(audit.scope,'npc-only');
    if(size===10000) assert.deepEqual(report,JSON.parse(get('vote/evidence/replay.json')).snapshots.at(-1));
    rows.push({size,total,audit,report});
    console.log('Verified CIV38 population',size,'report',audit.reportDigest);
  } finally {e.close();}
}
const target=new URL('civ38-input.json',import.meta.url);
const snapshot=JSON.stringify({source:'CIV38 vote/evidence/scale.json + full offline replay from the original seeds',provenance,rows})+'\n';
if(process.argv.includes('--check'))assert.equal(readFileSync(target,'utf8'),snapshot);
else writeFileSync(target,snapshot);
