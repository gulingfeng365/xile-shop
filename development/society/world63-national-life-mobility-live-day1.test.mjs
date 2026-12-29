import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import test from 'node:test';
import {createMobilitySealedJobDriver,mobilitySealedJobAuthority as auth} from './world63-national-life-mobility-sealed-job.mjs';
import {anonymousMobilityReadAuthority as readAuth,createOriginalMobilitySealReader,createAnonymousMobilityReader} from './world63-national-life-mobility-anonymous-read.mjs';
test('actual original public national day1 source pin, stale job rejection, no matching cache withheld',{skip:!process.env.WORLD63_MOBILITY_ACTUAL_DAY1_AGGREGATE_FIXTURE},async()=>{
const dir=process.env.WORLD63_MOBILITY_ACTUAL_DAY1_AGGREGATE_FIXTURE,files=Object.fromEntries(['catalogue','progress','report','closure'].map(n=>[n,new Uint8Array(fs.readFileSync(dir+'/'+n))])),hash=b=>createHash('sha256').update(b).digest('hex');
const p=JSON.parse(new TextDecoder().decode(files.progress)),root=p.root,sourceSeal=p.closedHash,reportHash=p.reportHash,epochId=p.epochId,epochAt=p.epochAt;
assert.equal(hash(files.catalogue),root);assert.equal(hash(files.report),reportHash);assert.equal(hash(files.closure),sourceSeal);assert.equal(p.day,2);assert.equal(p.offset,69);
const prefix='national-life-v1/'+epochId+'/'+epochAt+'/'+root+'/',reads=[],cacheReads=[],writes=[];
const file=b=>({size:b.length,customMetadata:{digest:hash(b)},arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)});
const archive={get:async k=>{reads.push(k);const name=k===prefix+'progress'?'progress':k===prefix+'reports/1'?'report':k===prefix+'national-life/'+root+'/1/complete'?'closure':null;assert.ok(name,'private original key not permitted');return file(files[name])}};
const inputs={get:async k=>{assert.equal(k,'national-life-inputs/'+root+'/catalogue.json');return file(files.catalogue)}};
const cache={get:async k=>{cacheReads.push(k);return null},put:async(...a)=>{writes.push(a);throw Error('write forbidden')}};
const readScope=async()=>({ok:true,source:'formal-committed-processed-clock-v1',root,epochId,epochAt,worldVersion:p.worldVersion,processedWorldMs:p.processedWorldMs,authoritativeWorldMs:p.processedWorldMs,clockRevision:p.clockRevision,readyForActualActivities:true,paused:false});
const key=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256'},false,['sign','verify']),opts={enabled:true,root,epochId,epochAt,approvedSeal:sourceSeal,approvedReportHash:reportHash,approvedDay:1,readScope,inputs,archive,cache,key};
const staleOpts={...opts,approvedSeal:'a'.repeat(64),approvedReportHash:'b'.repeat(64),approvedDay:2},stale=createMobilitySealedJobDriver(staleOpts,auth);
const job={kind:'national-life-mobility-sealed-job-v1',root,epochId,epochAt,sourceDay:2,sourceSeal:staleOpts.approvedSeal,reportHash:staleOpts.approvedReportHash,phase:'close'};
const denied=await stale.run(job,auth);assert.equal(denied.code,'job-source-seal-changed');assert.equal(cacheReads.length,0);assert.equal(writes.length,0);
const driver=createMobilitySealedJobDriver(opts,auth),valid={...job,sourceDay:1,sourceSeal,reportHash};
const blocked=await driver.run(valid,auth);assert.equal(blocked.code,'object-unavailable');assert.ok(cacheReads.length>=1);assert.ok(cacheReads.every(k=>k.includes(sourceSeal)));assert.equal(writes.length,0);
const q={root,epochId,epochAt,worldVersion:p.worldVersion,worldMs:p.processedWorldMs},original=createOriginalMobilitySealReader({enabled:true,archive,readClock:readScope,root,epochId,epochAt},readAuth);
const a=await original(q,readAuth);assert.ok(a);assert.equal(a.seal,sourceSeal);assert.equal(a.day,1);assert.equal(a.population,25000000);assert.equal(a.households,13227834);assert.equal(a.worked,10106196);
assert.equal(await original.recheck(q,a,readAuth),true);
const verifyKey=await crypto.subtle.importKey('raw',crypto.getRandomValues(new Uint8Array(32)),{name:'HMAC',hash:'SHA-256'},false,['verify']),reader=createAnonymousMobilityReader({enabled:true,cache,key:verifyKey,root,readVerifiedSeal:original},readAuth);
assert.equal(await reader.read(q,readAuth),null,'actual source seal alone is not complete mobility cache');assert.equal(writes.length,0);
console.log(JSON.stringify({actualPublicSourceSeal:a.seal,actualReport:a.reportHash,day:a.day,worked:a.worked,population:a.population,households:a.households,staleJob:denied.code,correctJobWithoutCache:blocked.code,anonymousReadWithoutMatchingCache:null,originalSourceReads:reads.length,cacheReads:cacheReads.length,formalWrites:writes.length}));

});
