import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createV3CertifiedPublication} from './certifier.mjs';
import {nativeV3ElectionRequest} from './native-v3-public-route.mjs';
import {MAP_VERSION_V3,stationIdsV3} from './official-national-station-v3.mjs';
const D=new DatabaseSync(':memory:'),id='c38-ref-00000000-0000-4000-8000-000000000001';
const h=n=>n.toString(16).padStart(64,'0'), now=Date.now(),closes=now-10000,opens=closes-60000;const iso=n=>new Date(n).toISOString();
const q=(s,...v)=>D.prepare(s).run(...v),sha=async s=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))).toString('hex');
function wrap(d){return {prepare(sql){const stmt=(args)=>{const out=[...sql.matchAll(/\?(\d+)/g)];const q=d.prepare(out.length?sql.replace(/\?\d+/g,'?'):sql);const vals=out.length?out.map(x=>args[+x[1]-1]):args;return {first:async()=>q.get(...vals),all:async()=>({success:true,results:q.all(...vals)}),run:async()=>{q.run(...vals);return {success:true};}}};return {...stmt([]),bind(...args){return stmt(args);}};}};}
const tables=[
 'civic_options(election_id,id,label,position)','civic_ballots(election_id,option_id)','civic_receipts(election_id,user_id,fingerprint)','civic_roll(election_id,user_id)',
 'civic_elections(id,title,kind,opens_at,closes_at)','xile_ref_publication_approval(election_id,plan_digest,npc_manifest,player_registered,npc_registered)',
 'xile_ref_publication_seal(election_id,plan_digest)','xile_ref_station_v3_owner_extension(election_id,plan_digest)',
 'xile_ref_station_v3_evidence(election_id,kind,plan_digest)','xile_ref_publication_revoked(election_id)','xile_ref_npc_v2_authority_revoked(contest_id)',
 'xile_c38_v3_owner_form_intent(election_id,roster_id,npc_manifest)','xile_new_referendum(id,registry,commitment,player_roll,closed_by_ms)',
 'xile_c38_v3_wall_close(election_id,plan_digest,closure_seal_root)'
];
for(const t of tables)D.exec('CREATE TABLE '+t);
for(const t of ['station_forecast','national_timeline','cutoff','public_station']){
 const st=t==='station_forecast'||t==='public_station';
 D.exec('CREATE TABLE xile_c38_v3_'+t+'(election_id,plan_digest,npc_manifest,'+(st?'station,':'')+'receipt,body,PRIMARY KEY(election_id,plan_digest,npc_manifest'+(st?',station':'')+'))');
}
q('INSERT INTO civic_elections VALUES(?,?,?,?,?)',id,'隔离混合结果，不进入正式业务','referendum',iso(opens),iso(closes));
q('INSERT INTO xile_ref_publication_approval VALUES(?,?,?,?,?)',id,h(1),h(2),2,3);
q('INSERT INTO xile_ref_publication_seal VALUES(?,?)',id,h(1));
q('INSERT INTO xile_ref_station_v3_owner_extension VALUES(?,?)',id,h(1));
q('INSERT INTO xile_ref_station_v3_evidence VALUES(?,?,?)',id,'partitions',h(1));
q('INSERT INTO xile_c38_v3_owner_form_intent VALUES(?,?,?)',id,'test-source',h(2));
q('INSERT INTO xile_new_referendum VALUES(?,?,?,?,?)',id,h(3),h(4),2,closes);
q('INSERT INTO civic_options VALUES(?,?,?,?)',id,'option-1','甲',1);q('INSERT INTO civic_options VALUES(?,?,?,?)',id,'option-2','乙',2);
q('INSERT INTO civic_ballots VALUES(?,?)',id,'option-2');
q('INSERT INTO xile_c38_v3_wall_close VALUES(?,?,?)',id,h(1),h(5));
const attendance=JSON.stringify({npcFinal:3,cumulative:[0,1,3],stepMs:1000}), attendanceRoot=await sha(attendance);
q('INSERT INTO xile_c38_v3_national_timeline VALUES(?,?,?,?,?)',id,h(1),h(2),attendanceRoot,attendance);
const plan={verified:true,published:true,revoked:false,mappingVersion:MAP_VERSION_V3,id,planDigest:h(1),npcManifest:h(2),registry:h(3),commitment:h(4),closesAtUtcMs:closes,publicationSealRoot:h(6)};
const onlineSealRoot=await sha(JSON.stringify(['xile-c38-v3-utc-verified-online-close/1',id,h(1),h(3),h(4),closes,h(6),2,[['option-1',0],['option-2',1]]]));
const close={verified:true,id,clock:'wall-utc',planDigest:h(1),registry:h(3),commitment:h(4),closesAtUtcMs:closes,closureSealRoot:h(5),attendanceRoot,onlineSealRoot};
const env={ELECTIONS:wrap(D),ACCOUNTS:wrap(new DatabaseSync(':memory:')),V3_PLAN:{readOfficialPublication:async()=>plan},V3_CLOSE:{readV3WallClose:async()=>close}};
const stations=stationIdsV3(),pub=createV3CertifiedPublication(env);
for(let i=0;i<stations.length;i++){
 const body=JSON.stringify({electionId:id,station:stations[i],planDigest:h(1),npcManifest:h(2),closesAt:closes,registered:i<2?(i===0?2:1):0,completed:i<2?(i===0?2:1):0,choices:{'option-1':i===0?2:0,'option-2':i===1?1:0}});
 q('INSERT INTO xile_c38_v3_station_forecast VALUES(?,?,?,?,?,?)',id,h(1),h(2),stations[i],await sha(body),body);
}
const report=async()=>{const r=await nativeV3ElectionRequest(new Request('https://xn--fjqs1p.shop/api/elections/v3-native'),env);assert.equal(r.status,200);return (await r.json()).polls[0];};
test('isolated exact V3 cutoff: no results before certificate, then sequential station counting, mixed final reconciles and freezes',async()=>{
 const unsealed=await report();assert.equal(unsealed.cast,null);assert.equal(unsealed.status,'counting');
 await pub.lock(id);
 const locked=await report();assert.equal(locked.cast,4);assert.equal(locked.options[0].total,null);
 await pub.publishBatch(id,[stations[0]]);
 const progress=await report();assert.equal(progress.cast,4);assert.equal(progress.stationsReported,1);assert.deepEqual(progress.options.map(x=>x.total),[2,1]);
 for(let i=1;i<stations.length;i+=16)await pub.publishBatch(id,stations.slice(i,i+16));
 const final=await report();assert.equal(final.status,'final');assert.equal(final.stationsReported,2080);assert.equal(final.cast,4);assert.deepEqual(final.options.map(x=>x.total),[2,2]);
 await pub.publishBatch(id,[stations[1]]);assert.deepEqual(await report(),final);
});
