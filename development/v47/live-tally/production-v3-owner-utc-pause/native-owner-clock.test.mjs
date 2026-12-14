import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load=s=>new Function(s.replace(/^export /gm,'')+'\nreturn {newCanonicalPublicationClock,newAdministrativePublicationGate,publicationKeyDigest};')();
const loadText=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const BASE=loadText('./reference-publication-gate.mjs'),GATE=loadText('./publication-gate.mjs'),OWNER=loadText('./official-owner-approval-worker.mjs');
const src=loadText('./official-c38-owner-approval-entry.mjs');
const WRAPPER=src.slice(0,src.indexOf('\nimport ',src.indexOf('export default')+1)).split('\nexport class ')[0].replace(/^import .*?\n/gm,'').replace('export default','const wrapper =');
const old=load(BASE),next=load(GATE);
const hash=(n)=>Number(n).toString(16).padStart(64,'0'); const anchor=Date.parse('2026-12-14T20:00Z'),frozen=Date.parse('2026-12-14T23:06:44.017Z'),time=Date.parse('2026-12-14T23:10Z'),worldAt=u=>anchor+50*(u-anchor);
const c={source:'xile_world_now',revision:1,anchorServerMs:anchor,anchorWorldMs:anchor,rate:50,serverMs:frozen,worldMs:worldAt(frozen),utcNowMs:time};
const auth=async()=>({verified:true,role:'superadmin',officialId:'fixture-owner',allowed:['publish-referendum']});
async function fixture(g,clock,approved=clock.utcNowMs,opens=time+60000){
 const p={id:'fixture-ref',kind:'referendum',status:'approved',preview:false,scopeId:'nationwide-referendum-only',clockRevision:1,clockAnchorServerMs:anchor,clockAnchorWorldMs:anchor,opensAt:worldAt(opens),closesAt:worldAt(opens+60000),approvalPin:hash(1),registry:hash(2),commitment:hash(3),eligibilityDigest:hash(4),lawDigest:hash(5)};
 const keys=['player','political-npc','certifier'].map((scope,i)=>({scope,keyId:'key-'+i,custodianId:'custody-'+i,publicKey:hash(100+i),notBeforeEvidence:hash(200+i),notBefore:anchor,notAfter:time+900000,algorithm:'Ed25519',active:true,revoked:false,privateInCustody:true}));
 const roll={verified:true,frozen:true,registry:p.registry,commitment:p.commitment,pollId:p.id,clockRevision:1,frozenAt:worldAt(frozen)-1000,eligibilityDigest:p.eligibilityDigest,scope:p.scopeId,player:{namespace:'account-uid',root:hash(7),registered:2,distinct:2},politicalNpc:{namespace:'political-cid',root:hash(8),identityRoot:hash(9),population:25000000,registered:25000000,distinct:25000000,parts:Array.from({length:500},(_,i)=>({root:hash(1000+i),first:1+50000*i,count:50000,registered:50000}))}};
 const law={id:'xile-next-referendum-equal-v1',approved:true,official:true,digest:p.lawDigest,playerWeight:1,politicalNpcWeight:1,validBallots:'yes+no',outcome:'strict-majority-of-combined-valid',tie:'not-passed',zeroValid:'no-result'};
 const keyHash=await g.publicationKeyDigest(p,keys),custody={approved:true,contestId:p.id,commitment:p.commitment,keys,approvalMode:'single-owner-v1',ownerUid:'fixture-owner',ownerApproval:{officialId:'fixture-owner',role:'referendum-owner',status:'approved',verified:true,keyHash,digest:hash(500),approvedAt:approved}};
 return g.newAdministrativePublicationGate({authorize:auth,ownerUid:'fixture-owner',readProposal:async()=>p,readClock:async()=>clock,readLaw:async()=>law,readTerritory:async()=>null,readVerifiedRosters:async()=>roll,readSigningCustody:async()=>custody});
}
test('a paused world may evaluate a fresh owner wall timestamp for a future UTC opening',async()=>{
 const legacy=await fixture(old,c),separated=await fixture(next,c);
 assert.deepEqual((await legacy.check('fixture-ref')).codes,['signing-key-custody-unapproved']);
 const t=await separated.check('fixture-ref');assert.equal(t.ready,true);
 assert.equal((await separated.recheck(t,null)).planDigest,t.planDigest);
});
test('paused simulation does not grant an already elapsed UTC opening',async()=>{
 const x=await fixture(next,c,c.utcNowMs,time-1000);
 assert.equal((await x.check('fixture-ref')).ready,false);
});
test('unpaused baseline persisting identical signed evidence yields unchanged readiness digest',async()=>{
 const common={...c,serverMs:time,worldMs:worldAt(time)};
 const x=await fixture(old,common),y=await fixture(next,common);
 const a=await x.check('fixture-ref'),b=await y.check('fixture-ref');
 assert.equal(a.ready,true);assert.equal(a.planDigest,b.planDigest);
});
test('canonical clock requires both the projection and independently read wall instant',async()=>{
 let sql;const f=next.newCanonicalPublicationClock({prepare(s){sql=s;return{first:async()=>({revision:1,anchor_server_ms:anchor,anchor_world_ms:anchor,rate:50,server_ms:frozen,world_ms:worldAt(frozen),real_utc_ms:time})};}});
 assert.deepEqual(await f(),c);assert.match(sql,/CROSS JOIN xile_real_instant/);
});
test('configured private wrapper reaches actual account guard; unauthenticated request writes nothing',async()=>{
 const create=new Function('need','validName','contest','hash',OWNER.replace(/^import .*\n/gm,'').replace(/^export default .*$/m,'').replace(/^export /gm,'')+'\nreturn createOwnerApprovalWorkerV2;')((b,e)=>{if(!b)throw Error('custody:'+e);},x=>typeof x==='string'&&x.length>0,x=>typeof x==='string'&&x.startsWith('c38-ref-'),x=>/^[0-9a-f]{64}$/.test(x??''));
 let reads=0,source=0,writes=0;const fake=()=>({prepare(){reads++;throw Error('unexpected account DB read');},batch(){writes++;throw Error('unexpected write');}});
 const router=create(async()=>{source++;throw Error('must not resolve');});
 const w=new Function('bindOwnerApprovalWorkerV2',WRAPPER+'\nreturn wrapper;')(()=>router);
 const env={ENVIRONMENT:'production',XILE_OWNER_UID:'fixture-owner',XILE_DB:fake(),XILE_ELECTION_DB:fake(),XILE_WORLD_DB:fake()};
 const origin='https://xn--fjqs1p.shop';
 const resp=await w.fetch(new Request(origin+'/__private/native-v3/authority',{method:'POST',headers:{Origin:origin},body:JSON.stringify({id:'c38-ref-fixture',requestDigest:hash(7),sessionTag:hash(8)})}),env);
 assert.equal(resp.status,403);assert.equal((await resp.json()).code,'owner-session-required');
 assert.deepEqual([reads,source,writes],[0,0,0]);
});
