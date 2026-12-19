import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {initializeIsolatedPinnedWaterConsumer} from '../../development/society/world63-isolated-water-vitals-provenance.mjs';
import {readIsolatedCommittedCondition} from '../../development/society/world63-isolated-committed-condition-presenter.mjs';

// One cross-worktree test command:
// XILE_MOBILITY_LAKE_PREVIEW=/path/to/6fa52a6/development/society/world63-lake-observation-preview.mjs node --test tools/qa/world63-water-observation-settlement-loop.mjs
// Only an explicit local copy of the two original Mobility assets is allowed.
// No imports from the web, checking out branches, browser logins or real data.
const configured=process.env.XILE_MOBILITY_LAKE_PREVIEW;
assert.ok(configured,'supply the local pinned Mobility 6fa52a6 preview file');
const preview=configured.startsWith('file:')?new URL(configured):pathToFileURL(configured);
assert.ok(preview.protocol==='file:'&&preview.pathname.endsWith('/world63-lake-observation-preview.mjs'));
for(const [url,sha] of [[preview,'c21a3034b238210b26f6619e6f391afe3edba982'],
 [new URL('./world63-lake-dual-motion-read.mjs',preview),'cacf930ef11409e6c503d022af0d7be74e054d6c']]){
 const blob=readFileSync(url);
 assert.equal(createHash('sha1').update('blob '+blob.byteLength+'\0').update(blob).digest('hex'),sha);
}
const {isolatedCommittedLakeObservation}=await import(preview.href);

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const original=read('../world63-isolated-water-vitals.test.mjs');
const cut=original.indexOf('const who='),cutEnd=original.indexOf('\ntest(',cut);
assert.ok(cut>=0&&cutEnd>cut);
const {fixture,who,nonce,sourceRef,session,topology,clock}=Function('DatabaseSync','assert','initializeIsolatedWaterVitals',
 original.slice(cut,cutEnd)+';return {fixture,who,nonce,sourceRef,session,topology,clock};'
)(DatabaseSync,assert,initializeIsolatedPinnedWaterConsumer);
const pinned=read('../world63-isolated-water-vitals-provenance.test.mjs');
const start=pinned.indexOf('const clock='),stop=pinned.indexOf('\ntest(',start);
assert.ok(start>=0&&stop>start);
const witness=Function('who','nonce','sourceRef','session','topology',pinned.slice(start,stop)+';return witness;')(
 who,nonce,sourceRef,session,topology);

test('actual Mobility preview loop reads twice without settling; one independent completion updates one snapshot',async t=>{
 const f=fixture(t),owner=Object.freeze({}),renders=[];
 const commitId='isolated-committed-foot-01';
 const role={uid:who.uid,cid:who.cid,generation:who.generation,worldEpoch:who.worldEpoch,sessionBinding:session,
  topologyVersion:topology,epochWorldMs:10,processedWorldMs:1490,version:7,swimmerCertified:true};
 const x=20,y=30;
 const readPreview=isolatedCommittedLakeObservation({
  owner,
  env:{SOCIETY:'sandbox',WORLD63_DUAL_PHASE:'isolated-v1',WORLD_CLOCK:{fetch:async()=>({ok:true,json:async()=>clock})}},
  readLifeHead:async()=>role,
  producer:{readCommittedFoot:async (caller,pin)=>{
   if(caller!==owner||pin.commitId!==commitId)return null;
   return {...pin,owner,source:'isolated-world63-committed-foot-v1',committed:true,
    frameRevision:12,blockerRevision:5,motion:{kind:'continuous-foot-immersion',room:'street',from:920,at:1000,
     segments:[{from:920,to:1000,start:[x,y],end:[x,y],motion:'held'}]}};
  }},
  officialWorld:{at(){return {region:'deep'}}},
  detectFooting:(world,footing)=>{
   assert.equal(world.at(x,y).region,'deep');assert.equal(footing.from,920);assert.equal(footing.at,1000);
   return {region:'deep',completeDeep:true};
  },
  render:message=>renders.push(message)
 });
 const before=f.state();
 const read1=await readPreview(owner,commitId);
 assert.equal(read1.mode,'observed-deep');
 assert.equal(read1.maySettle,false);
 assert.equal(f.apply(undefined,read1).code,'authority-unavailable');
 assert.equal(f.apply().code,'no-committed-scene-event');
 const read2=await readPreview(owner,commitId);
 assert.deepEqual(read2,read1);assert.equal(renders.length,2);
 assert.equal(f.apply(undefined,read2).code,'authority-unavailable');
 assert.equal(f.apply().code,'no-committed-scene-event');
 for(const tbl of ['fixture_water_completed','fixture_lake_effect_witness']){
  assert.equal(f.db.prepare('SELECT count(*) n FROM '+tbl).get().n,0,'only preview was called');
 }
 assert.deepEqual(f.state(),before);assert.equal(f.count(),0);

 // Private fixture authority: independently writes the completion and a
 // committed effect witness; the two preview results are never passed here.
 // No automatic loss when entering water or any real user/asset mutation.
 f.put();
 assert.equal(f.apply().code,'no-committed-scene-event');
 witness(f.db);
 assert.deepEqual(f.apply(),{ok:true,replay:false,receipt:{revision:8,health:1,shield:6}});
 assert.deepEqual(f.apply(),{ok:true,replay:true,receipt:{revision:8,health:1,shield:6}});
 const condition=readIsolatedCommittedCondition(f.db,{...who,session,revision:8,worldMs:clock.worldMs},nonce);
 assert.deepEqual(condition,{health:{value:1,max:100},shield:{value:6,max:36},
  swimTrained:false,injury:'requires-care',protection:{value:6,max:6}});
 const a=JSON.parse(f.state().snapshot);
 assert.equal(a.vitals.protectionSlots.slots.helmet.durability,6);
 assert.equal(a.cid,who.cid);assert.equal(a.generation,who.generation);assert.equal(a.deceased,undefined);
 assert.equal(f.count(),1);
});
