import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {loadPinnedC38PrivateSource} from '../voting-model/private-profile-source.mjs';
import {newC38EligibilityFreezeReader} from './c38-eligibility-freeze.mjs';
import {newC38PinnedTraitProvider} from './c38-pinned-political-traits.mjs';
import {newC38ProfilePartCompiler} from './c38-profile-part-compiler.mjs';
import {newPinnedNpcProfileSource,npcV2ProfileDocumentHash as sha} from './npc-v2-frozen-profile-source.mjs';
import {NPC_POLITICAL_PROFILE_VERSION as version} from './npc-political-profile.mjs';
import {createNpcV2Receipt} from './npc-political-v2-receipt.mjs';
import {createNpcV2PresetAuthority,npcV2AuthorityDigest,npcV2AuthorityMessage} from './npc-v2-snapshot-authority.mjs';
import {createNpcV2EntropyModel} from './npc-v2-entropy-model.mjs';
const H=x=>x.repeat(64),day=(y,m,d)=>Date.UTC(y,m-1,d)-28_800_000,world=day(2046,5,10),id='qa-c38-profile-compile';
const source=await loadPinnedC38PrivateSource();
function testDb(t){
 const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());
 sqlite.exec(readFileSync(new URL('./c38-eligibility-freeze.sql',import.meta.url),'utf8'));
 const db={prepare(q){return{bind(...args){return {first:async()=>sqlite.prepare(q).get(...args),all:async()=>({success:true,results:sqlite.prepare(q).all(...args)})};}};},
 withSession(){return this;}};
 const eligibility=newC38EligibilityFreezeReader({db,source,readClock:async()=>({source:'xile_world_now',rate:50,revision:1,worldMs:world})});
 return {sqlite,eligibility};
}
async function buildInputs(t){
 const {sqlite,eligibility}=testDb(t);
 sqlite.prepare('INSERT INTO xile_c38_civic_births(birth_event_id,birth_world_ms,clock_revision,district,station,source_root) VALUES(?,?,?,?,?,?)')
  .run('qa-born-resident',day(2027,5,5),1,2,34,H('a'));
 const pool=[...source.range(1,200,world)].filter(x=>x.profile.adult&&x.profile.aliveInBaseline);
 const resident=pool[0],wrong=pool[1],newDistrict=(resident.profile.district+1)%8;
 const event=sqlite.prepare('INSERT INTO xile_c38_civic_events(event_id,ordinal,cid,world_ms,clock_revision,kind,district,station,source_root) VALUES(?,?,?,?,?,?,?,?,?)');
 event.run('qa-moved',resident.ordinal,resident.uid,world-1000,1,'residence',newDistrict,newDistrict*16,H('a'));
 event.run('qa-outside',wrong.ordinal,wrong.uid,world-500,1,'outside',null,null,H('a'));
 const fence=await eligibility.freeze({contestId:id,districts:[0,1,2,3,4,5,6,7]});
 const context={clockRevision:1,profileLogicDigest:H('b')};
 const identityRoot=await sha(JSON.stringify([fence.censusManifest,fence.birthHighWater,fence.eventHighWater]));
 const policy=JSON.stringify({format:'xile-c38-traits-policy/1',scope:'fictional-traits-only',identityRoot,...context,
  frozenWorldMs:world,population:fence.population,initializationKey:H('c'),overrideParts:Array(501).fill(null)});
 const lineage={...context,privateTraitsRoot:await sha(policy)};
 const pin={scope:'fictional-npc-only',identityRoot,...lineage,frozenWorldMs:world,population:fence.population};
 const prepareTraits=newC38PinnedTraitProvider({readPolicyText:async()=>policy,readOverridesText:async()=>{throw Error('not configured');}});
 // Explicit isolated life fixture for the newly born adult. The C38 base uses
 // only occupation and baseline economic/education attributes from the signed catalogue.
 const prepareLifeFacts=async({part,expectedBasis})=>({verified:true,part,expectedBasis,...lineage,get(row){
  if(!row.baseline&&row.cid!=='PN040000001')throw Error('no approved fictional life testimony');
  const b=row.baseline??{occupation:'零售',income:4050,education:3,trust:.42,service:.63};
  return {verified:true,cid:row.cid,ordinal:row.ordinal,age:row.age,district:row.district,evidenceRoot:H('d'),profileLogicDigest:lineage.profileLogicDigest,
   occupation:b.occupation,incomeBand:b.income<2500?0:b.income<4500?1:b.income<7000?2:b.income<10000?3:4,
   educationLevel:b.education,trustBp:Math.round(b.trust*10000),serviceBp:Math.round(b.service*10000)};
 }});
 return {sqlite,eligibility,fence,pin,resident,wrong,newDistrict,prepareTraits,prepareLifeFacts,lineage};
}
test('one sourced profile part and a born cohort reproduce the same frozen roll in the real tally core',async t=>{
 const a=await buildInputs(t);
 const compile=newC38ProfilePartCompiler(a);
 const pages=new Map(),dirs=new Map();
 const draft={contestId:id,registry:H('e'),snapshotRoot:H('f'),identityRoot:a.pin.identityRoot,population:a.fence.population,frozenWorldMs:world,
  version,seed:H('7'),authorityPin:H('1'),proposalText:'增加虚构城市住宅供给',memoryRoot:H('2'),
  effects:[{axis:'housing',change:1,verified:true}],sourceContext:a.lineage};
 // Page bytes do not embed the commitment; compute directory roots, then
 // commit to the manifest and derive final per-part ballot commitments.
 const run=async(part,commitment)=>compile({fence:a.fence,expectedBasis:a.fence.basisDigest,commitment,part,pin:a.pin,
  retainPage:x=>{pages.set(part+':'+x.page,x.text);}});
 const first=await run(0,H('0')), birth=await run(500,H('0'));
 assert.equal(first.roll.count,50000);assert.equal(birth.roll.registered,1);
 for(const x of [first,birth])dirs.set(x.part,x.profileDirectoryText);
 const rootText=JSON.stringify({format:'xile-npc-v2-profile-manifest/1',scope:'fictional-npc-only',contestId:id,
  identityRoot:a.pin.identityRoot,frozenWorldMs:world,population:a.fence.population,sourceContext:a.lineage,
  parts:Array.from({length:501},(_,i)=>i===0?first.profileDirectoryDigest:i===500?birth.profileDirectoryDigest:i.toString(16).padStart(64,'0'))});
 draft.snapshotRoot=await sha(rootText);
 const authDb=new DatabaseSync(':memory:');
 t.after(()=>authDb.close());
 authDb.exec(readFileSync(new URL('./npc-v2-snapshot-authority.sql',import.meta.url),'utf8'));
 const authRead={prepare(query){return {bind(...args){return {first:async()=>authDb.prepare(query).get(...args)};}};},withSession(){return this;}};
 const now=1798271810000;
 const manifest={format:'xile-fictional-npc-authority/1',scope:'fictional-npc-only',id,text:draft.proposalText,
   worldMs:world,clockRevision:1,registry:draft.registry,identityRoot:draft.identityRoot,snapshotRoot:draft.snapshotRoot,
   profileLogicDigest:a.lineage.profileLogicDigest,privateTraitsRoot:a.lineage.privateTraitsRoot,memoryRoot:draft.memoryRoot,
   population:draft.population,model:version,effects:draft.effects.map(({axis,change})=>({axis,change})),
   approvedAtUtcMs:now-100,expiresAtUtcMs:now+5000};
 const authorityPin=await npcV2AuthorityDigest(manifest);
 const approvals=await Promise.all(['simulation-curator','election-auditor'].map(async role=>{
   const p=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']),keyId='qa-'+role;
   return {role,keyId,publicKey:Buffer.from(await crypto.subtle.exportKey('raw',p.publicKey)).toString('hex'),
    signature:Buffer.from(await crypto.subtle.sign('Ed25519',p.privateKey,npcV2AuthorityMessage(role,keyId,authorityPin))).toString('hex')};
 }));
 authDb.prepare('INSERT INTO xile_ref_npc_v2_authority VALUES(?,?,?,?,?,?,?)')
  .run(id,JSON.stringify(manifest),authorityPin,approvals[0].keyId,approvals[0].signature,approvals[1].keyId,approvals[1].signature);
 const readApprovedPreset=createNpcV2PresetAuthority({db:authRead,approvers:approvals,
  readClock:async()=>({source:'xile_world_now',rate:50,revision:1,worldMs:world}),readUtcNow:()=>now});
 const entropy=createNpcV2EntropyModel({readApprovedPreset,requireSourceContext:true});
 const criteria={id,text:draft.proposalText,worldMs:world,registry:draft.registry};
 const frozen=await entropy.prepare(await entropy.lock(criteria)),{commitment}=frozen;
 assert.equal(frozen.authorityPin,authorityPin);
 await assert.rejects(entropy.lock({...criteria,text:'另一场不同的议题'}),/approval-or-identity/);
 const readVerifiedShard=newPinnedNpcProfileSource({requireSourceContext:true,readManifestText:async()=>rootText,
   readDirectoryText:async x=>dirs.get(x.part),readPageText:async x=>compile.readPage({fence:a.fence,expectedBasis:a.fence.basisDigest,part:x.part,page:x.page,pin:a.pin,expectedPageDigest:x.pageDigest})});
 for(const part of [0,500]){
  const roll=await a.eligibility.readPart({fence:a.fence,expectedBasis:a.fence.basisDigest,commitment,part});
  const result=await createNpcV2Receipt({frozen,shard:roll,readVerifiedShard,readVerifiedMemory:async({root})=>({verified:true,root,lookup:()=>({})}),
   gameNow:()=>world+3,closesAt:world+1,closedAt:world+2});
  assert.equal(result.counts.registered,roll.registered);
 }
 const rows=JSON.parse(pages.get('0:0')).rows;
 assert.equal(rows.find(x=>x.cid===a.resident.uid).district,a.newDistrict);
 assert.deepEqual(rows.find(x=>x.cid===a.wrong.uid),{ordinal:a.wrong.ordinal,cid:a.wrong.uid,eligible:false,district:null,profile:null});
 assert.equal(JSON.parse(pages.get('500:0')).rows[0].profile.age,19);
 const mid=JSON.parse(first.profileDirectoryText).pages[57];
 assert.equal(await compile.readPage({fence:a.fence,expectedBasis:a.fence.basisDigest,part:0,page:57,pin:a.pin,expectedPageDigest:mid}),pages.get('0:57'));
 await assert.rejects(()=>compile.readPage({fence:a.fence,expectedBasis:a.fence.basisDigest,part:0,page:57,pin:a.pin,expectedPageDigest:H('9')}),/reconstructed-page-digest-mismatch/);
 authDb.prepare('INSERT INTO xile_ref_npc_v2_authority_revoked VALUES(?,?)').run(id,now+1);
 await assert.rejects(entropy.lock(criteria),/approval-or-identity/);
});
test('unknown life source or an altered age cannot produce usable signed profile directories',async t=>{
 const a=await buildInputs(t);
 const go=prepareLifeFacts=>newC38ProfilePartCompiler({...a,prepareLifeFacts})({fence:a.fence,expectedBasis:a.fence.basisDigest,
  commitment:H('2'),part:500,pin:a.pin});
 await assert.rejects(()=>go(async opts=>({...await a.prepareLifeFacts(opts),verified:false})),/bad-profile-source-proof/);
 await assert.rejects(()=>go(async opts=>{const f=await a.prepareLifeFacts(opts);return {...f,get:r=>({...f.get(r),age:r.age+1})};}),/life-qualification-drift/);
});
