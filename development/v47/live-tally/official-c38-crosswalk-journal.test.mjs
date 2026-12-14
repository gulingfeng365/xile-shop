import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createOfficialCrosswalkJournal} from './official-c38-crosswalk-journal.mjs';
import {nationalCrosswalkMessageV2,nationalCrosswalkRootsV2} from './official-national-crosswalk-v2.mjs';
import {MAP_VERSION,ONLINE} from './official-national-station-v2.mjs';
const h=n=>n.toString(16).padStart(64,'0'),hex=s=>Buffer.from(s).toString('hex'),id='c38-ref-test';
async function setup(){
 const s=new DatabaseSync(':memory:');
 s.exec(`CREATE TABLE xile_ref_publication_approval(election_id TEXT PRIMARY KEY,plan_digest TEXT,
 registry TEXT,commitment TEXT,npc_manifest TEXT,player_roll_root TEXT,clock_revision TEXT);
 CREATE TABLE xile_ref_owner_plan(election_id TEXT,plan_digest TEXT);
 CREATE TABLE xile_ref_publication_revoked(election_id TEXT);
 CREATE TABLE xile_ref_npc_v2_authority(contest_id TEXT,manifest_digest TEXT);
 CREATE TABLE xile_ref_npc_v2_authority_revoked(contest_id TEXT);`);
 s.exec(readFileSync(new URL('./official-c38-crosswalk-journal.sql',import.meta.url),'utf8'));
 const a={id,registry:h(1),commitment:h(2),npcManifest:h(3),frozenWorldMs:Date.now(),snapshotRoot:h(4),authorityPin:h(5),
  scope:'nationwide-referendum-only',mappingVersion:MAP_VERSION,kind:'referendum',environment:'production',preview:false,
  onlineStationId:ONLINE,directoryRevision:MAP_VERSION,playerRollRoot:h(6),planDigest:h(7),clockRevision:1};
 Object.assign(a,await nationalCrosswalkRootsV2(a));
 const keys=await Promise.all(['directory','roll-witness'].map(async role=>{
  const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  return {pin:{role,keyId:role,publicKey:hex(await crypto.subtle.exportKey('raw',pair.publicKey))},pair};
 }));
 const proof=async(approval=a,kind='crosswalk')=>Promise.all(keys.map(async ({pin,pair})=>{
  const payload=await nationalCrosswalkMessageV2({kind,role:pin.role,keyId:pin.keyId,approval});
  return {role:pin.role,keyId:pin.keyId,signature:hex(await crypto.subtle.sign('Ed25519',pair.privateKey,payload))};
 }));
 const db={withSession(){return this;},prepare(q){const stmt=s.prepare(q);
  const b=(...v)=>({first:async()=>stmt.get(...v),all:async()=>({success:true,results:stmt.all(...v)}),
   run:async()=>({success:true,meta:{changes:Number(stmt.run(...v).changes)}})});return {bind:b,...b()};}};
 const j=createOfficialCrosswalkJournal({db,pins:keys.map(x=>x.pin)});
 s.prepare('INSERT INTO xile_ref_publication_approval VALUES (?,?,?,?,?,?,?)').run(id,a.planDigest,a.registry,a.commitment,a.npcManifest,a.playerRollRoot,'1');
 s.prepare('INSERT INTO xile_ref_npc_v2_authority VALUES (?,?)').run(id,a.authorityPin);
 const owner=()=>s.prepare('INSERT INTO xile_ref_owner_plan VALUES (?,?)').run(id,a.planDigest);
 return {j,s,a,owner,proof};
}
test('signed mapping can only follow the one owner grant; partition requires same mapping and keys cannot be reused after retirement',async()=>{
 const {j,s,a,owner,proof}=await setup(), p=await proof();
 await assert.rejects(j.stage({kind:'crosswalk',approval:a,proofs:p}),/invalid signed station mapping/);
 owner();
 const partition={...a,planRoot:h(8),partitionRoot:h(9)},pp=await proof(partition,'partitions');
 await assert.rejects(j.stage({kind:'partitions',approval:partition,proofs:pp}),/invalid signed station mapping/);
 await assert.rejects(j.stage({kind:'crosswalk',approval:a,proofs:[...p.slice(0,1),p[0]]}),/roles/);
 assert.equal((await j.stage({kind:'crosswalk',approval:a,proofs:p})).verified,true);
 assert.equal((await j.stage({kind:'crosswalk',approval:a,proofs:p})).stationIds.length,1024);
 assert.equal((await j.stage({kind:'partitions',approval:partition,proofs:pp})).partitionRoot,h(9));
 s.prepare('INSERT INTO xile_ref_crosswalk_v2_revoked_keys VALUES (?,?)').run('roll-witness',Date.now());
 await assert.rejects(j.readApprovedCrosswalk(a),/approval-unavailable/);
 s.prepare('INSERT INTO xile_ref_publication_revoked VALUES (?)').run(id);
 assert.equal(await j.readCrosswalkApproval({id,kind:'crosswalk'}),null);
});
