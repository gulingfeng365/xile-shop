// Native SQLite with actual original signed current owner and immutable ticks.
// All occupants and authorization keys are fixtures; not a production write.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const dir=new URL('./',import.meta.url),base=dir.href;
const marker="result=await wave();check('duplicate expected sequence";
const original=readFileSync(new URL('world63-pop-current-activity-epoch.test.mjs',dir),'utf8');
assert.equal(original.split(marker).length,2);
const append=`
const {createCurrentRoutineActivityReader}=await import('${base}world63-pop-current-routine-activity.mjs');
const {modelDailyActivity}=await import('${base}world63-pop-national-daily-activity.mjs');
const {generatedFormalCidProposal}=await import('${base}world63-pop-formal-durable.mjs');
const readScenePart=async(env,q)=>{const part=await readPartition(env,q),activityBitmap=new Uint8Array(part.initializedBitmap);for(let i=0;i<activityBitmap.length;i++)activityBitmap[i]&=~part.currentOverlayBitmap[i];return {...part,contract:'formal-population-simulation-partition-v1',activityBitmap}};
const activityReader=createCurrentRoutineActivityReader({activityAuthority:formalPopulationActivityAuthority,getTrustedScope:async()=>scope,inspectActive:(env,s)=>owner(s).inspect(env,s,a),readInitializedPartition:readScenePart,readPopulationState:async(env,q)=>{const part=parts.find(e=>q.ordinal>=e.firstOrdinal&&q.ordinal<=e.lastOrdinal);return {ok:true,stateId:part.stateId,receiptId:part.receiptId,sourceDigest:part.sourceDigest,ordinal:q.ordinal,generation:1,cid:await generatedFormalCidProposal(q),allowActivityPlanning:true}},modelDailyActivity,now:()=>nowReal});
const activeQ={...p,receiptId:parts[0].receiptId,ordinal:parts[0].firstOrdinal,worldMs:start+3600000};
const activeProof=await activityReader.readIndividualActivity(env,activeQ,formalPopulationActivityAuthority);assert.equal(activeProof.ok,true,JSON.stringify(activeProof));assert.equal(activeProof.formalMovementAuthority,false);assert.equal(activeProof.formalPresence,false);assert.equal(activeProof.currentScopeId,scope.scopeId);
assert.equal((await activityReader.readIndividualActivity(env,{...activeQ,receiptId:parts[1].receiptId,ordinal:parts[1].firstOrdinal},formalPopulationActivityAuthority)).ok,false);
assert.equal((await activityReader.readIndividualActivity(env,{...activeQ,worldMs:activeQ.worldMs+1},formalPopulationActivityAuthority)).ok,false);
nowReal=scope.expiresRealMs+1;assert.equal((await activityReader.readIndividualActivity(env,activeQ,formalPopulationActivityAuthority)).ok,false);nowReal=at;
console.log('ACTUAL SIGNED ACTIVE TICK READ / OVERLAY / CURSOR / EXPIRY PASS');
`;
const src=original.replace(/from '\.\//g,"from '"+base).replace("new URL(name,import.meta.url)","new URL(name,'"+base+"')").replace(marker,append+marker);
await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
