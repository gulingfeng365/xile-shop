import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {encodeC38RollPackage,newSealedC38RollAdapter} from './c38-sealed-roll-adapter.mjs';
const h=i=>i.toString(16).padStart(64,'0'), t=1798103607942,j=JSON.stringify;
async function fixture({seal=true,closed=true,revision='1'}={}){
 const sql=new DatabaseSync(':memory:');
 sql.exec('PRAGMA foreign_keys=ON;');
 for(const p of ['schema.sql','certification-persistence.sql','referendum-publication-persistence.sql'])
  sql.exec(readFileSync(new URL(p,import.meta.url),'utf8'));
 const id='qa-published-birth',commitment=h(1004),registry=h(1005),snapshotRoot=h(1006),identityRoot=h(1007),authorityPin=h(1008);
 const raw={rule:'c38-adult-resident/2',contestId:id,cutoffWorldMs:t+1,clockRevision:1,eventHighWater:0,birthHighWater:1,
  censusManifest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
  censusAdapter:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',population:25_000_001,districts:[0,1,2,3,4,5,6,7]};
 const fence={...raw,basisDigest:await c38EligibilityBasisDigest(raw)};
 const parts=Array.from({length:501},(_,part)=>({part,first:1+part*50000,count:part===500?1:50000,registered:part===500?1:0,rollRoot:h(10+part)}));
 const data=await encodeC38RollPackage({id,registry,commitment,snapshotRoot,identityRoot,authorityPin,fence,parts});
 sql.prepare('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
   .run(id,h(1030),revision,t,Date.now(),t+100000,t+200000,registry,commitment,h(1031),data.manifest,1,data.registered,fence.population,j(data.plan),'qa-vault');
 if(seal)sql.prepare('INSERT INTO xile_ref_publication_seal VALUES(?,?,?,?)').run(id,h(1030),revision,t+10);
 if(seal&&closed)sql.prepare('UPDATE xile_new_referendum SET closed_by_ms=? WHERE id=?').run(t+200001,id);
 const db={prepare(query){return{bind(...args){return {first:async()=>sql.prepare(query).get(...args)};}};},withSession(){return this;}};
 const deps={db,readPrivatePackage:async()=>data.text,eligibility:{readPart:async()=>({...parts[500],basisDigest:fence.basisDigest})}};
 const inputs={id,manifest:data.manifest,commitment,part:500,first:25_000_001,count:1,registered:1,snapshotWorldMs:fence.cutoffWorldMs,snapshotRoot,identityRoot,authorityPin};
 return {sql,id,fence,parts,data,deps,inputs,reader:newSealedC38RollAdapter(deps)};
}
test('sealed publication binds the 501st shard, with the cutoff after clock anchor',async t=>{
 for(const revision of ['1','world:1']){
 const f=await fixture({revision});t.after(()=>f.sql.close());
 assert.deepEqual(await f.reader(f.inputs),{...f.inputs,verified:true,rollRoot:f.parts[500].rollRoot});
 assert.deepEqual(Object.keys(f.data.plan[500]),['first','count','registered']);
 assert((await f.reader(f.inputs)).verified);
 }
});
test('unsealed, open, revoked, or wrong-revision publications never expose a frozen voter root',async t=>{
 for(const config of [{seal:false},{closed:false},{revision:'world:2'},{}]){
  const f=await fixture(config);t.after(()=>f.sql.close());
  if(!Object.keys(config).length)f.sql.prepare('INSERT INTO xile_ref_publication_revoked VALUES(?,?)').run(f.id,Date.now());
  await assert.rejects(()=>f.reader(f.inputs),/unsealed-or-revoked-roll|basis-or-plan-diverged/);
 }
});
test('cached package cannot admit replaced sources, wrong time, or silent roll drift',async t=>{
 const f=await fixture();t.after(()=>f.sql.close());
 await f.reader(f.inputs);
 for(const patch of [{identityRoot:h(1111)},{snapshotRoot:h(1112)},{authorityPin:h(1113)},{snapshotWorldMs:t},{registered:0}])
  await assert.rejects(()=>f.reader({...f.inputs,...patch}),/basis-or-plan-diverged/);
 const changed=newSealedC38RollAdapter({...f.deps,readPrivatePackage:async()=>f.data.text+' '});
 await assert.rejects(()=>changed(f.inputs),/wrong-package-hash/);
 const inconsistent=newSealedC38RollAdapter({...f.deps,eligibility:{readPart:async()=>({...f.parts[500],basisDigest:f.fence.basisDigest,rollRoot:h(1114)})}});
 await assert.rejects(()=>inconsistent(f.inputs),/world-projection-drift/);
});
