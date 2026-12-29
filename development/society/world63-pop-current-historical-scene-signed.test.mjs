// Reuse original signed current-owner SQLite regression without changing its
// shared fixture. Source is synthetic; no official account/Worker/production writes.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const dir=new URL('./',import.meta.url),base=dir.href;
const target="insert('world63_pop_current_activity_revocation_v1',scope.scopeId";
const original=readFileSync(new URL('world63-pop-current-activity-epoch.test.mjs',dir),'utf8');
assert.equal(original.split(target).length,2,'original fixture integration point changed; review before updating');
const append=`
const {createCurrentHistoricalSceneEvidenceReader}=await import('${base}world63-pop-current-historical-scene-evidence.mjs');
const {modelDailyActivity}=await import('${base}world63-pop-national-daily-activity.mjs');
const {generatedFormalCidProposal}=await import('${base}world63-pop-formal-durable.mjs');
db.exec('CREATE TABLE society_pop_legacy_identity(cid TEXT)');
db.exec('CREATE TABLE world63_c38_alias_index(formal_cid TEXT,formal_ordinal INTEGER,generation INTEGER,manifest_id TEXT)');
run("UPDATE society_entities SET body='{}'");
nowReal=scope.expiresRealMs+1;
const sceneQ={epochId:p.epochId,epochAt:p.epochAt,worldVersion:8,processedWorldMs:start+5*3600000};
const ordinal=parts[0].firstOrdinal,registeredCid=await generatedFormalCidProposal({...sceneQ,ordinal}),scenePlan={source:'admitted-npc-model-scene-v1',formalPresence:false,formalResidence:false,formalAssignment:false,formalPurchase:false,...sceneQ,ordinal,registeredCid,registeredGeneration:1,originDistrict:d.district,originCity:d.city};
const sceneDB={...XILE_DB,async batch(stmts){db.exec('BEGIN');try{const out=[];for(const stmt of stmts)out.push(await stmt.all());db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e}}},sceneEnv={XILE_DB:sceneDB};
const sr=createCurrentHistoricalSceneEvidenceReader({getTrustedScope:async()=>scope,inspectDurable:(env,s)=>owner(s).inspectDurable(env,s,a),readInitializedPartition:async(env,q)=>{const part=await readPartition(env,q),activityBitmap=new Uint8Array(part.initializedBitmap);for(let i=0;i<activityBitmap.length;i++)activityBitmap[i]&=~part.currentOverlayBitmap[i];return {...part,contract:'formal-population-simulation-partition-v1',activityBitmap}},modelDailyActivity,generatedCid:generatedFormalCidProposal,now:()=>nowReal});
const sceneTicket=await sr.read(sceneEnv,sceneQ,[scenePlan],nowReal+10000);assert.ok(sceneTicket,'verified signed durable current scene ticket');
const sceneEvidence=await sr.confirm(sceneEnv,sceneQ,[scenePlan],sceneTicket,nowReal+10000);assert.equal(sceneEvidence.get(ordinal).status,'committed-historical');assert.equal(sceneEvidence.get(ordinal).actualPresence,false);assert.equal(sceneEvidence.get(ordinal).asOfWorldMs,start+3*3600000);
console.log('actual signed owner, immutable tick and historical scene evidence pass');
nowReal=at;run("UPDATE society_entities SET body='synthetic-no-domain-write'");
`;
const src=original.replace(/from '\.\//g,"from '"+base).replace("new URL(name,import.meta.url)","new URL(name,'"+base+"')").replace(target,append+target);
await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
