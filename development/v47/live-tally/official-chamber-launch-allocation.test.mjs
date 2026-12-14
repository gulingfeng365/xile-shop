// Synthetic in-memory integration; no production data, network or keys.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {territoryManifestRoot,territoryApprovalBytes} from './chamber-directory.mjs';
import {createOfficialChamberAllocation} from './official-chamber-launch-allocation.mjs';
const hex=b=>Buffer.from(b).toString('hex');
test('closed election only; four-tier signatures, mixed votes, equal quotients, stop fence',async ()=>{
 const d=new DatabaseSync(':memory:');
 const db={prepare:sql=>({bind:(...p)=>({first:()=>d.prepare(sql).get(...p)})})};
 d.exec(`
 CREATE TABLE xile_world_now AS SELECT 50 rate,50 world_ms;
 CREATE TABLE xile_chamber_contest AS SELECT 'C' contest_id,'D' scope_id,'district' tier,'law1' rule_version,
  'p' period_id,'v1' directory_revision,'roster' roster_revision,1 frozen_world_ms,2 polls_open_ms,100 polls_close_ms;
 CREATE TABLE xile_chamber_ballot_basis AS SELECT contest_id,scope_id,rule_version,directory_revision,roster_revision,
  'one-of-two-v1' ballot_format,1 player_registered,3 npc_registered,1 independent_choices,3 party_choices,
  lower(hex(zeroblob(32))) player_root,lower(hex(randomblob(32))) npc_root FROM xile_chamber_contest;
 CREATE TABLE xile_chamber_ballot_seal AS SELECT 'C' contest_id;
 CREATE TABLE xile_chamber_contest_stop(contest_id);
 CREATE TABLE xile_chamber_anonymous_ballot(contest_id,source,party_slate_id,independent_nomination_id);
 INSERT INTO xile_chamber_anonymous_ballot VALUES('C','player','A',NULL),('C','npc','B',NULL),('C','npc','C',NULL),('C','npc',NULL,'I');
 CREATE TABLE xile_chamber_ballot_receipt AS SELECT contest_id,source FROM xile_chamber_anonymous_ballot;
 CREATE TABLE xile_official_territory_version(revision,version_no,root,manifest_json);
 CREATE TABLE xile_official_territory_approval(revision,role,key_id,signed_at_utc_ms,signature);`);
 const units=['federal','state','city','district'].map((tier,i)=>({tier,id:'ABCD'[i],parentId:'ABCD'[i-1]??null}));
 const manifest={format:'xile-official-territory-directory/1',revision:'v1',version:1,basisDigest:'a'.repeat(64),fromWorldMs:0,untilWorldMs:null,units};
 const directoryRoot=await territoryManifestRoot(manifest),approvalKeys=[];
 d.prepare('INSERT INTO xile_official_territory_version VALUES(?,?,?,?)').run('v1',1,directoryRoot,JSON.stringify(manifest));
 for(const role of ['territory-registrar','election-auditor']){
  const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  const publicKey=hex(await crypto.subtle.exportKey('raw',pair.publicKey));
  approvalKeys.push({role,keyId:role,officialId:role,publicKey,notBeforeUtcMs:0,notAfterUtcMs:10,revokedAtUtcMs:null});
  const body=territoryApprovalBytes({revision:'v1',role,keyId:role,root:directoryRoot,signedAtUtcMs:2});
  d.prepare('INSERT INTO xile_official_territory_approval VALUES(?,?,?,?,?)').run('v1',role,role,2,hex(await crypto.subtle.sign('Ed25519',pair.privateKey,body)));
 }
 const law={approved:true,version:'law1',scopeId:'D',tier:'district',seats:50,independentSeats:20,
  ballotFormat:'one-of-two-v1',partyMethod:'sainte-lague-v1',tieMethod:'leave-unresolved-v1',
  independentMethod:'highest-votes-v1',playerWeight:1,politicalNpcWeight:1};
 const make=id=>({nominationId:id,candidateId:'cid'+id});
 const slates=['A','B','C'].map(id=>({id,candidates:Array.from({length:15},(_,i)=>make(id+i))}));
 let stop=false;
 const allocate=createOfficialChamberAllocation({db,approvalKeys,readServerUtcMs:()=>3,
  resolveFrozenAuthority(pin){
   if(stop)d.exec("INSERT INTO xile_chamber_contest_stop VALUES('C')");
   return {verified:true,pin,law,directoryRoot,slates,independents:[make('I')]};
  }});
 assert.equal(await allocate('C'),null);
 d.exec('UPDATE xile_world_now SET world_ms=100');
 const r=await allocate('C');
 assert.deepEqual(r.allocation.party.map(p=>p.quota),[10,10,10]);
 assert.equal(r.allocation.certified,false);
 assert.equal(r.allocation.independent.length,1);
 assert.equal(r.source.npc.cast,3);
 law.partyMethod='dhondt-v1';
 await assert.rejects(allocate('C'),/unapproved-law/);
 law.partyMethod='sainte-lague-v1';
 d.exec("UPDATE xile_chamber_anonymous_ballot SET party_slate_id='A' WHERE party_slate_id='C'");
 const u=await allocate('C');
 assert.deepEqual(u.allocation.party.map(p=>p.quota),[20,10,0]);
 d.exec("UPDATE xile_chamber_anonymous_ballot SET party_slate_id='C', independent_nomination_id=NULL WHERE independent_nomination_id='I'");
 const t=await allocate('C');
 assert.deepEqual(t.allocation.ties.partySlateIds,['B','C']);
 assert.equal(t.allocation.ties.partySeats,1);
 stop=true;
 await assert.rejects(allocate('C'),/stopped-or-changed/);
 assert.equal(await allocate('C'),null);
 d.close();
});
