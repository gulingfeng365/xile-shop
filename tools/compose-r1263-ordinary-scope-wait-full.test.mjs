import fs from 'node:fs';import zlib from 'node:zlib';import assert from 'node:assert/strict';import{spawnSync}from'node:child_process';import{stageR1263ScopeWaitPromotion}from'./stage-r1263-ordinary-scope-wait-promotion.mjs';import{prepareR1263ScopeWaitEntry,expectedProof}from'./compose-r1263-ordinary-scope-wait-full.mjs';
const entry=fs.readFileSync(process.argv[2],'utf8'),k=JSON.stringify('/city2d.js')+':"',i=entry.indexOf(k)+k.length,raw=zlib.gunzipSync(Buffer.from(entry.slice(i,entry.indexOf('"',i)),'base64')).toString();
const prev=stageR1263ScopeWaitPromotion(raw),q=await prepareR1263ScopeWaitEntry(entry);assert.equal(q.city,prev.city);assert.deepEqual(q.detail,expectedProof.city);
for(const s of [raw,q.city,entry,q.entry])assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:s}).status,0);
for(const v of [entry+' ',q.entry,entry.replace(k,k+'x')])await assert.rejects(()=>prepareR1263ScopeWaitEntry(v));
console.log(JSON.stringify({actualEntry:q.detail.entrySHA,actualCity:q.detail.rawAfter,oldStageExact:true,syntax:4,negative:3,completeInverse:q.detail.inverse,sourceOnly:true,officialAcceptance:false}));
