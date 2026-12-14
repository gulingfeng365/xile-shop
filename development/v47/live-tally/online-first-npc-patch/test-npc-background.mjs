import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const box=t=>'data:text/javascript;charset=utf-8,'+encodeURIComponent(t);
const old=n=>readFileSync(new URL('../'+n,import.meta.url),'utf8');
const patch=n=>readFileSync(new URL('./'+n,import.meta.url),'utf8');
const use=(source,bind)=>box(source.replace(/from ['"]\.\/([^'"]+)['"]/g,(a,name)=>{assert.ok(bind[name],name);return 'from '+JSON.stringify(bind[name]);}));
const stationModule=box(old('official-national-station-v3.mjs'));
const stationPolicy=box(old('station-turnout-policy.mjs'));
const n=await import(stationModule), policy=await import(stationPolicy);
const f='a'.repeat(64),g='b'.repeat(64),h='c'.repeat(64);
const id='c38-ref-12345678-1234-4abc-8abc-123456789012', opens=946684800000,closes=opens+60000;
const authority=await import(use(patch('official-national-station-authority-v3.mjs'),{
 'official-national-station-v3.mjs':stationModule,
 'c38-v3-verified-roster-binding.mjs':box('export function v3RosterSource(x){return x;}'),
 'official-r-launch-projection-v3.mjs':box('export async function crosswalkRootV3(){return '+JSON.stringify(g)+';}')
}));
const processingExpiry=Date.now()+60000;
const privatePin={id,registry:f,commitment:f,npcManifest:f,frozenWorldMs:0,snapshotRoot:f,authorityPin:f,playerRollRoot:f,planDigest:f,
 clockRevision:1,opensAtUtcMs:opens,closesAtUtcMs:closes,npcRegistered:1,playerRegistered:0,partCount:500,
 directoryRoot:await n.directoryRootV3(),crosswalkRoot:g,verified:true,confirmed:true,ownerGrantVerified:true,packageVerified:true,
 rollKind:authority.LIVE_ROLL_V3,sourceContestId:id,kind:'referendum',scope:n.SCOPE_V3,mappingVersion:n.MAP_VERSION_V3,
 environment:'production',preview:false,revoked:false,nowUtcMs:closes+1000,activeKeyIds:['dir','witness'],
 phase:'npc-background',published:true,publicationSealVerified:true,closureSealVerified:false,publishedAtUtcMs:opens-1000,
 closedAtUtcMs:null,publicationSealRoot:h,onlineReleasePlanDigest:f,onlineReleaseIssueDigest:g,processingOnly:true,processingExpiresAtUtcMs:processingExpiry};
const get=p=>async()=>({...privatePin,...p});
assert.equal((await authority.readV3Phase(get(),id,'npc-background')).phase,'npc-background');
await assert.rejects(authority.readV3Phase(get(),id,'published'),/verified-published-open-window/);
await assert.rejects(authority.readV3Phase(get(),id,'closed'),/verified-closed-phase/);
await assert.rejects(authority.readV3Phase(get({onlineReleasePlanDigest:h}),id,'npc-background'),/exact-npc-background-marker/);
await assert.rejects(authority.readV3Phase(get({publicationSealVerified:false}),id,'npc-background'),/exact-npc-background-marker/);
await assert.rejects(authority.readV3Phase(get({publishedAtUtcMs:opens+1}),id,'npc-background'),/exact-npc-background-marker/);
await assert.rejects(authority.readV3Phase(get({revoked:true}),id,'npc-background'),/not-a-verified-new-v3-release/);

await assert.rejects(authority.readV3Phase(get({nowUtcMs:processingExpiry}),id,'npc-background'),/exact-npc-background-marker/);
const s=n.stationIdsV3()[0];
const small=policy.planPhysicalStation({station:s,opensAt:opens,closesAt:closes,seed:f,optionIds:['yes','no'],
 stationKit:{checkIn:{lanes:2,serviceMs:1000},mark:{lanes:2,serviceMs:1000},deposit:{lanes:2,serviceMs:1000}},
 electors:[{privateKey:'before',willingnessBp:10000,optionId:'yes',notifiedAt:opens,freeAt:opens,responseMs:0,travelMs:0},
 {privateKey:'exact-cutoff',willingnessBp:10000,optionId:'no',notifiedAt:closes-3000,freeAt:opens,responseMs:0,travelMs:0},
 {privateKey:'late',willingnessBp:10000,optionId:'no',notifiedAt:closes+1,freeAt:opens,responseMs:0,travelMs:0}]});
assert.equal(small.completed,1);
assert.deepEqual(small.completions,[[opens+3000,1]]);
assert.equal(policy.stationOptionTotals(small,{at:closes-1,verified:true}),null);
assert.deepEqual(policy.stationOptionTotals(small,{at:closes+1001,verified:true}).choices,{yes:1,no:0});

const m=await import(use(patch('c38-v3-forecast-warehouse.mjs'),{'official-national-station-v3.mjs':stationModule}));
const db=new DatabaseSync(':memory:');
db.exec(`CREATE TABLE xile_ref_station_v3_online_release(election_id,plan_digest,issue_digest);
 CREATE TABLE xile_c38_v3_owner_form_intent(election_id,roster_id,npc_manifest,authority_pin,private_seed);
 CREATE TABLE xile_ref_station_v3_owner_extension(election_id,plan_digest,issue_policy_digest,expires_at_utc_ms);
 CREATE TABLE xile_ref_station_v3_issue_policy(election_id,plan_digest,issue_digest,npc_manifest,authority_pin,private_seed);
 CREATE TABLE xile_ref_publication_seal(election_id,plan_digest);
 CREATE TABLE civic_elections(id,kind,closes_at);
 CREATE TABLE xile_ref_publication_revoked(election_id);
 CREATE TABLE xile_ref_npc_v2_authority_revoked(contest_id);
 CREATE TABLE xile_c38_v3_station_forecast(election_id,plan_digest,npc_manifest,station,receipt,body, UNIQUE(election_id,plan_digest,npc_manifest,station));
 CREATE TABLE xile_c38_v3_national_timeline(election_id,plan_digest,npc_manifest,receipt,body,UNIQUE(election_id,plan_digest,npc_manifest));`);
const d1={prepare(q){return {bind(...args){return {first:async()=>db.prepare(q).get(...args)??null,
 run:async()=>({success:true,meta:{changes:db.prepare(q).run(...args).changes}})};}};}};
const warehouse=m.createV3ForecastWarehouse(d1);
const forecast={...small,electionId:id,planDigest:f,npcManifest:f};
const context={id,planDigest:f,npcManifest:f,closesAt:closes};
const timeline={stepMs:1000,npcFinal:1,cumulative:[0,1]};
await assert.rejects(warehouse.putForecast(forecast),/phase or receipt conflict/);
await assert.rejects(warehouse.putForecast(forecast,privatePin),/phase or receipt conflict/);
db.prepare('INSERT INTO xile_ref_station_v3_online_release VALUES(?,?,?)').run(id,f,g);
db.prepare('INSERT INTO xile_c38_v3_owner_form_intent VALUES(?,?,?,?,?)').run(id,'source',f,f,f);
db.prepare('INSERT INTO xile_ref_station_v3_owner_extension VALUES(?,?,?,?)').run(id,f,g,processingExpiry);
db.prepare('INSERT INTO xile_ref_station_v3_issue_policy VALUES(?,?,?,?,?,?)').run(id,f,g,f,f,f);
db.prepare('INSERT INTO civic_elections VALUES(?,?,?)').run(id,'referendum',new Date(closes).toISOString());
await assert.rejects(warehouse.putForecast(forecast,privatePin),/phase or receipt conflict/);
db.prepare('INSERT INTO xile_ref_publication_seal VALUES(?,?)').run(id,f);
await assert.rejects(warehouse.putForecast(forecast,{...privatePin,onlineReleaseIssueDigest:h}),/phase or receipt conflict/);
await warehouse.putForecast(forecast,privatePin);
await warehouse.putForecast(forecast,privatePin);
assert.equal(db.prepare('select count(*) n from xile_c38_v3_station_forecast').get().n,1);
await warehouse.putTimeline(context,timeline,privatePin);
assert.equal(db.prepare('select count(*) n from xile_c38_v3_national_timeline').get().n,1);
await assert.rejects(warehouse.putTimeline(context,{...timeline,cumulative:[0,0,1]},privatePin),/conflicting finalized receipt/);
db.prepare('UPDATE xile_ref_station_v3_owner_extension SET expires_at_utc_ms=?').run(Date.now()-1);
await assert.rejects(warehouse.putForecast({...forecast,station:n.stationIdsV3()[1]},{...privatePin,processingExpiresAtUtcMs:Date.now()-1}),/phase or receipt conflict/);
db.prepare('UPDATE xile_ref_station_v3_owner_extension SET expires_at_utc_ms=?').run(processingExpiry);
db.prepare('INSERT INTO xile_ref_npc_v2_authority_revoked VALUES(?)').run('source');
await assert.rejects(warehouse.putForecast({...forecast,station:n.stationIdsV3()[1]},privatePin),/phase or receipt conflict/);
console.log('Online marker only, native seal mandatory, no wider phase, exact cutoff rejected by actual queue, deterministic immutable forecast/timeline, source revocation denied.');
