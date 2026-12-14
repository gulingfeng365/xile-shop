import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {compileOfficialStationIndex,createOfficialFrozenStations} from './official-r-launch-frozen-stations.mjs';
const h=x=>x.repeat(64);
const frozenWorldMs=Date.UTC(2038,3,17);
const req={id:'c38-ref-fixture',registry:h('1'),commitment:h('2'),authorityPin:h('3'),snapshotRoot:h('4'),frozenWorldMs};
const pin={...req,playerRollRoot:h('5'),npcManifest:h('6'),directoryRevision:'d',directoryRoot:h('7'),revision:'r',periodId:'t',rosterRoot:h('8'),scopeId:'F',tier:'federal',players:1,npcs:2};
const stations=[{id:'z',district:'D1'},{id:'a',district:'D2'}];
const directory={read:async({revision,expectedRoot,frozenWorldMs})=>({
 verifierDirectory:{approved:true,revision,frozenWorldMs},
 readTerritory:(tier,id)=>['D1','D2'].includes(id)?{official:true,root:expectedRoot,lineage:[{id:'F',tier:'federal'},{id,tier}]}:null
})};
const voters=[{cid:'C1',stationId:'z'},{cid:'PN000000001',stationId:'a'},{cid:'PN000000002',stationId:'z'}];
const readRoster=async({cids,...r})=>({...r,rows:cids.map(cid=>({cid,source:cid.startsWith('PN')?'npc':'player',principalId:cid.startsWith('PN')?cid:'U1',
 homeUnitId:cid==='PN000000001'?'D2':'D1',bornWorldMs:Date.UTC(2000,1),alive:true,registered:true,voteTiers:['federal'],npcTier:'political'}))});
const build=(overrides={})=>compileOfficialStationIndex({pin,directory,stations,readRoster,pages:[voters],...overrides});
function store(){
 const db=new DatabaseSync(':memory:');
 db.exec(`
 CREATE TABLE xile_new_referendum(id,registry,commitment,player_roll,npc_roll,closed_by_ms);
 CREATE TABLE xile_ref_publication_approval(election_id,plan_digest,clock_revision,player_roll_root,npc_manifest,registry,commitment,player_registered,npc_registered);
 CREATE TABLE xile_ref_publication_seal(election_id,plan_digest,clock_revision);
 CREATE TABLE xile_ref_basis(election_id,player_roll_root,npc_manifest);
 CREATE TABLE xile_ref_npc_v2_authority(contest_id,manifest_digest,manifest_json);
 CREATE TABLE xile_ref_publication_revoked(election_id);
 CREATE TABLE xile_ref_npc_v2_authority_revoked(contest_id);`);
 const {id,registry,commitment,snapshotRoot,authorityPin}=req;
 db.prepare('INSERT INTO xile_new_referendum VALUES (?,?,?,1,2,NULL)').run(id,registry,commitment);
 db.prepare("INSERT INTO xile_ref_publication_approval VALUES (?,'p','c',?,?,?,?,1,2)").run(id,pin.playerRollRoot,pin.npcManifest,registry,commitment);
 db.prepare("INSERT INTO xile_ref_publication_seal VALUES (?,'p','c')").run(id);
 db.prepare('INSERT INTO xile_ref_basis VALUES (?,?,?)').run(id,pin.playerRollRoot,pin.npcManifest);
 db.prepare('INSERT INTO xile_ref_npc_v2_authority VALUES (?,?,?)').run(id,authorityPin,JSON.stringify({snapshotRoot,worldMs:frozenWorldMs}));
 return {prepare:sql=>({bind:(...args)=>({first:()=>db.prepare(sql).get(...args)})}),db};
}
test('private roll is identical across pagination; source is verified against SQLite and has no CID/UID',async()=>{
 const index=await build(), db=store();
 assert.deepEqual(index,await build({pages:[voters.slice(0,1),voters.slice(1)]}));
 const read=createOfficialFrozenStations({db,directory,readApprovedIndexPin:async()=>({...pin,verified:true,indexRoot:index.indexRoot}),readPrivateIndex:async()=>index.text});
 const report=await read(req);
 assert.equal(report.scope,'official-frozen-stations');
 assert.deepEqual(report.stations.map(s=>[s.id,s.registered.player,s.registered.politicalNpc]),[['a',0,1],['z',1,1]]);
 assert.doesNotMatch(JSON.stringify(report),/PN000|U1|C1/);
 db.db.prepare('INSERT INTO xile_ref_publication_revoked VALUES (?)').run(req.id);
 await assert.rejects(read(req),/revoked/);db.db.close();
});
test('CID and account replay across pages blocked',async()=>{
 await assert.rejects(build({pages:[[voters[0]],voters]}),/duplicate/);
 await assert.rejects(build({pin:{...pin,players:2},pages:[[voters[0]],[{cid:'C2',stationId:'z'}],voters.slice(1)]}),/invalid-player/);
});
test('reject non-authoritative territory, residence, incomplete roster and minor',async()=>{
 await assert.rejects(build({stations:[{id:'x',district:'8'}]}),/directory/);
 await assert.rejects(build({pages:[[{cid:'C1',stationId:'a'}]]}),/residence/);
 await assert.rejects(build({pages:[voters.slice(1)]}),/incomplete-totals/);
 await assert.rejects(build({readRoster:async r=>{const x=await readRoster(r);x.rows[1].bornWorldMs=Date.UTC(2028,1);return x}}),/ineligible/);
});
test('reject drift or absence of independent pin or mismatch with both sealed rolls',async()=>{
 const index=await build(), db=store();
 const read=(overrides={})=>createOfficialFrozenStations({db,directory,readApprovedIndexPin:async()=>({...pin,verified:true,indexRoot:index.indexRoot}),readPrivateIndex:async()=>index.text,...overrides})(req);
 await assert.rejects(read({readPrivateIndex:async()=>index.text+' '}),/drift/);
 await assert.rejects(read({readApprovedIndexPin:async()=>null}),/unapproved-index/);
 db.db.exec('UPDATE xile_ref_basis SET npc_manifest=NULL');
 await assert.rejects(read(),/unsealed/);db.db.close();
});

test('nationwide electronic player station is opt-in, residence verified and exclusive of NPCs',async()=>{
 const opt={pin:{...pin,players:2,onlineStationId:'web'},stations:[...stations,{id:'web',district:null}],
  pages:[[{cid:'C1',stationId:'web'},{cid:'C2',stationId:'web'}],voters.slice(1)],
  readRoster:async req=>{
   const x=await readRoster(req);
   for(const r of x.rows)if(r.cid==='C2'){r.homeUnitId='D2';r.principalId='U2';}
   return x;
  }};
 const {rows}=JSON.parse((await build(opt)).text);
 assert.deepEqual(rows.find(x=>x.id==='web').registered,{player:2,politicalNpc:0});
 await assert.rejects(build({...opt,pin:{...opt.pin,tier:'state'}}),/online-scope/);
 await assert.rejects(build({...opt,pages:[opt.pages[0],[{...voters[1],stationId:'web'},voters[2]]]}),/wrong-residence/);
 await assert.rejects(build({...opt,readRoster:async req=>{const x=await opt.readRoster(req);x.rows[0].homeUnitId='unregistered';return x}}),/directory/);
 await assert.rejects(build({...opt,pages:[voters]}),/wrong-national-station/);
});

