import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {newOfficialNationalRosterReader} from './official-identity-bind-national.mjs';
import {freezePlayerCivicBasis} from './player-proof.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {c38EligibilityBasisDigest} from './c38-eligibility-freeze.mjs';
import {auditNationalRoster} from './official-identity-bind-audit.mjs';
import {npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';
test('bind frozen national sources; never use local scope, unapproved snapshot or mismatched player roll',async()=>{
 const s=new DatabaseSync(':memory:');
 s.exec(readFileSync(new URL('../../elections/server/schema.sql',import.meta.url),'utf8'));
 const db={prepare(sql){return {bind(...args){return {first:async()=>s.prepare(sql).get(...args)}}}}};
 const id='c38-ref-fixture', text='合成测试', W=1767225600000, H=x=>x.repeat(64);
 s.prepare('INSERT INTO civic_elections VALUES(?,?,?,?,?)').run(id,text,'referendum',new Date(Date.now()+100000).toISOString(),new Date(Date.now()+200000).toISOString());
 for(const [index,label] of ['赞成','反对'].entries()) s.prepare('INSERT INTO civic_options VALUES(?,?,?,?)').run(id,'option-'+index,label,index+1);
 s.prepare('INSERT INTO civic_roll VALUES(?,?)').run(id,'fixture-player');
 s.prepare('INSERT INTO civic_publications(election_id) VALUES(?)').run(id);
 const playerRollKey=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256',length:256},false,['sign']);
 const player=await freezePlayerCivicBasis({db,playerRollKey},id);
 const fence={rule:'c38-adult-resident/2',contestId:id,cutoffWorldMs:W,clockRevision:1,eventHighWater:0,birthHighWater:0,
  censusManifest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',
  censusAdapter:'91b5dc6fdd390411ae9cd2ca7f3185714b103830d67f719a5c0b41ee2030367e',population:25000000,districts:[0,1,2,3,4,5,6,7]};
 const cid=n=>'PN'+String(n).padStart(9,'0');
 const parts=await Promise.all(Array.from({length:500},async(_,part)=>({part,first:part*50000+1,count:50000,registered:part,rollRoot:await npcV2FrozenRollRoot({contestId:id,commitment:H('5'),part},Array.from({length:part},(_,i)=>cid(part*50000+i+1)))})));
 const preset={id,verified:true,worldMs:W,text,registry:H('1'),identityRoot:H('2'),authorityPin:H('3'),snapshotRoot:H('4'),sourceContext:{clockRevision:1},population:fence.population};
 const plan={id,kind:'referendum',scopeId:'nationwide-referendum-only',proposalText:text,status:'approved',preview:false,clockRevision:1,frozenWorldMs:W,registry:preset.registry,commitment:H('5'),...player};
 let pkg;
 async function bind(){
  plan.eligibilityDigest=fence.basisDigest=await c38EligibilityBasisDigest(fence);
  pkg=await encodeC38RollPackage({...preset,commitment:plan.commitment,fence,parts});
  plan.npcManifest=pkg.manifest;
 }
 await bind();
 // Test inputs only: no live reader, persistent signing keys, or voting.
 const keys=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
 const eligibility={async readPart({part,visit}){
   const p=parts[part];
   for(let i=0;i<p.count;i++)visit({ordinal:p.first+i,cid:cid(p.first+i),eligible:i<p.registered});
   return {...p,basisDigest:fence.basisDigest};
 }};
 const sign=(source)=>auditNationalRoster({text:pkg.text,eligibility:source,auditorSigningKey:keys.privateKey});
 const signed=await sign(eligibility);
 let proof=signed;
 const reader=newOfficialNationalRosterReader({db,playerRollKey,trustedUniquenessKey:keys.publicKey,readUniquenessCertificate:async()=>proof,readApprovedNationwidePlan:async()=>plan,readApprovedPreset:async()=>preset,readPrivatePackage:async hash=>hash===pkg.manifest?pkg.text:null});
 const r=await reader(id);
 assert.equal(r.politicalNpc.registered,124750);
 assert.equal(r.player.registered,1);
 assert.equal(r.politicalNpc.distinct,124750);
 assert.equal(signed.scanned,25000000);
 proof=null;await assert.rejects(reader(id),/exhaustive-cid-proof/);
 for(const delta of [{id:'c38-ref-other'},{registry:H('6')},{identityRoot:H('9')},{manifest:H('7')},{scanned:24999999},{parts:499},{distinctRegistered:124749},{signature:H('0').repeat(2)}]){
   proof={...signed,...delta};await assert.rejects(reader(id),/exhaustive-cid-proof/);
 }
 proof=signed;
 await assert.rejects(sign({readPart:args=>eligibility.readPart({...args,visit(row){
   args.visit({...row,cid:row.ordinal===50001?cid(1):row.cid});
 }})}),/duplicate-cid/);
 await assert.rejects(sign({readPart:args=>eligibility.readPart({...args,visit(row){
   if(row.ordinal!==50000)args.visit(row);
 }})}),/incomplete-or-mismatched-part/);
 assert.equal(r.politicalNpc.parts.length,500);
 assert(!JSON.stringify(r).includes('fixture-player'));
 await assert.rejects(reader('legacy'),/id/);
 plan.scopeId='different-administration';await assert.rejects(reader(id),/approved-plan/);plan.scopeId='nationwide-referendum-only';
 plan.preview=true;await assert.rejects(reader(id),/approved-plan/);plan.preview=false;
 plan.playerRollRoot=H('6');await assert.rejects(reader(id),/player-pin/);plan.playerRollRoot=player.playerRollRoot;
 preset.verified=false;await assert.rejects(reader(id),/npc-approval/);preset.verified=true;
 fence.districts=[0];await bind();await assert.rejects(reader(id),/national-scope/);
 s.close();
});
