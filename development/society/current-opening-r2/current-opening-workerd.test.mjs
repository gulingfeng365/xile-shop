import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
// Operator-authorized original anonymous local producer artifacts only. No
// remote credentials, production databases, production bindings or writes.
// The exact packed clock module must match the pinned original source hash.
const {Miniflare}=process.env.MINIFLARE_MODULE?await import(pathToFileURL(resolve(process.env.MINIFLARE_MODULE)).href):await import('miniflare');
assert.ok(process.env.XILE_OPENING_FIXTURE_DIR&&process.env.R896_PACKED_CLOCK_MODULE,'explicit local fixture and exact packed clock module required');
const fixture=resolve(process.env.XILE_OPENING_FIXTURE_DIR);
const readerPath=join(import.meta.dirname,'national-opening-r2-reader.mjs');
const exactClock=resolve(process.env.R896_PACKED_CLOCK_MODULE);
const readerSrc=await readFile(readerPath,'utf8');
const clockSrc=await readFile(exactClock,'utf8');
const sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(sha(clockSrc),'fd4ab91bf8a3f81c55f2e4f12382a40e3ab9706b5f7043967de3f4f72b76b775');
const manifestRaw=await readFile(join(fixture,'manifest.json'));
const manifest=JSON.parse(manifestRaw);
const {manifestHash,...manifestBody}=manifest;
assert.equal(sha(JSON.stringify(manifestBody)),manifestHash);
assert.equal(manifestHash,'14a52b8fcea05c90ed7c5f77304d81d873c48381b4f79e1aab7601a84435dcfd');
const planner='4b8ec7471a44e92c4c6f91190741bf0742082e4bddd9fa7b0aee98f045aae831';
const prefix='current-opening/v6590/'+planner+'/';
const physical=[],entries=[];
for(const e of manifest.entries){
 const bytes=await readFile(join(fixture,e.sha+'.gz'));
 assert.equal(sha(bytes),e.sha);assert.equal(bytes.length,e.bytes);
 const parts=[];
 for(const part of e.bytes===4677978?[bytes.subarray(0,2337000),bytes.subarray(2337000)]:[bytes]){
  const digest=sha(part),key=prefix+digest+(e.bytes===4677978?'.part':'.gz');
  parts.push({key,sha:digest,bytes:part.length}); physical.push({key,part});
 }
 entries.push({district:e.district,sha:e.sha,bytes:e.bytes,parts});
}
assert.equal(physical.length,297);
const largest=entries.find(e=>e.parts.length===2);
assert.equal(largest.parts[0].sha,'51fbfdf68a85228d7a9c63841e3d43efb5e6440fa91aab6e2c65a41325bbe5f1');
assert.equal(largest.parts[1].sha,'06d6229eab07b3ddace23c6dc1bb94ae1d3fc4c2c0eaef1f3ce09b0c5b8ee19d');
const body={kind:'national-current-model-storage-closure-v1',plannerHash:planner,modelManifestHash:manifestHash,modelManifestKey:prefix+'manifest.json',complete:true,verifiedLogicalObjects:296,verifiedPhysicalObjects:297,entries};
const closureHash=sha(JSON.stringify(body)), closure={...body,closureHash};
const epoch=1802479753842,processed=1805044020517,version=6601,clockWorld=processed+7200000,shift=4*36e5;
const wrapper=`
import {createNationalOpeningOwnerReader,nationalOpeningReadAuthority} from './reader.mjs';
import {createFormalWorldCatchupRuntime} from './clock.mjs';
const owner='fixture-owner';
const auth=async r=>r.headers.get('X-Fixture-Actor')||null;
const die=()=>{throw new Error('unexpected write function')};
export default {async fetch(r,env){
 const u=new URL(r.url),scenario=r.headers.get('X-Fixture-Scenario');
 const actor=await auth(r);if(actor!==owner)return Response.json({ok:false},{status:403});
 const envForInspect=scenario==='invalid-scope'?{...env,WORLD63_FORMAL_CATCHUP_MODE:'owner-approved-formal-world-catchup-scheduled-v1',WORLD63_FORMAL_CATCHUP_SCOPE:'invalid',WORLD63_FORMAL_CATCHUP_OWNER_KEY:'invalid'}:env;
 const clock={protocol:'world63-dual-phase-v1',worldMs:${clockWorld},motionMs:123,revision:3,paused:false,rate:1.5};
 const exact=createFormalWorldCatchupRuntime({authorize:auth,readClock:async()=>clock,readState:die,writeState:die,validWorld63:die,advance:die,beginWorld63LifeCommit:die,finishWorld63LifeCommit:die,shiftMs:${shift}});
 const original=await exact.inspect(envForInspect);
 if(!original.ok)return Response.json({ok:false,original},{status:500});
 const report={ok:true,schema:'world63-statistics-v1',section:'economy',readOnly:true,asOf:{version:original.worldVersion,worldMs:original.processedWorldMs,elapsedMs:original.processedWorldMs-original.epochAt,paused:original.paused},economy:{ok:true,fixtureMarker:'retained'}};
 let n=0,head=0,authorizationReads=0;
 const reader=createNationalOpeningOwnerReader({authorize:async()=>scenario==='revoked'&&++authorizationReads>=2?null:owner,readProcessedHead:async e=>{let x=await exact.inspect(e);if(scenario==='changed-head'&&++head>=2)x={...x,worldVersion:x.worldVersion+1};return x;},confirmedRemoteSeal:scenario==='unconfirmed'?null:{manifestHash:'${manifestHash}',closureHash:scenario==='wrong-closure'?'f'.repeat(64):'${closureHash}'}},nationalOpeningReadAuthority);
 const scoped={...envForInspect,XILE_CURRENT_LIFE_R2:{async get(key){n++;const o=await env.XILE_CURRENT_LIFE_R2.get(key);if(scenario==='corrupt'&&!key.endsWith('.json')){const a=new Uint8Array(await o.arrayBuffer());a[0]^=1;return {size:a.byteLength,arrayBuffer:async()=>a.buffer}}return o}}};
 const d=r.headers.get('X-Fixture-District');
 const result=await reader.forStatistics({request:r,env:scoped,actor,report,...(d?{selectedDistrict:d}:{})});
 return Response.json({report,...(result?{anonymousCurrentOpeningModel:result}:{}),fixtureReads:n,inspector:{source:original.source,ready:original.readyForActualActivities,writes:original.writes,clockWrites:original.clockWrites,lagMs:original.lagMs}})
 }};
`;
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:[{type:'ESModule',path:join(import.meta.dirname,'worker.mjs'),contents:wrapper},{type:'ESModule',path:join(import.meta.dirname,'reader.mjs'),contents:readerSrc},{type:'ESModule',path:join(import.meta.dirname,'clock.mjs'),contents:clockSrc}],modulesRoot:import.meta.dirname,r2Buckets:{XILE_CURRENT_LIFE_R2:'fixture-opening'},d1Databases:{XILE_DB:'fixture-db'},bindings:{SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:'fixture-owner'}});
try{
 const db=await mf.getD1Database('XILE_DB');
 await db.batch([db.prepare('CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)'),db.prepare('CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)')]);
 await db.prepare('INSERT INTO society_world VALUES(1,?,?)').bind(version,JSON.stringify({format:2,now:processed,tick:Math.floor(processed/shift)})).run();
 await db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v2','initial-national-world',0,2,?)").bind(epoch).run();
 const bucket=await mf.getR2Bucket('XILE_CURRENT_LIFE_R2');
 // Every original data object loaded and verified into an isolated emulator,
 // not the production bucket. Both synthetic seal files are written last.
 for(let i=0;i<physical.length;i+=8)await Promise.all(physical.slice(i,i+8).map(({key,part})=>bucket.put(key,part)));
 await bucket.put(prefix+'manifest.json',manifestRaw);await bucket.put(prefix+'storage-closure.json',JSON.stringify(closure));
 const u='https://xn--fjqs1p.shop/api/world/world63/society?feed=national-statistics&section=economy',headers={'X-Fixture-Actor':'fixture-owner','X-Xile-Map-Mode':'national-63','sec-fetch-site':'same-origin','Accept':'application/json'};
 const run=async(extra={},url=u,method='GET')=>{const resp=await mf.dispatchFetch(url,{method,headers:{...headers,...extra}});return {status:resp.status,body:await resp.json()}};
 let n=0;
 const standard=await run();assert.equal(standard.status,200);assert.equal(standard.body.anonymousCurrentOpeningModel.national.population,25000000);assert.equal(standard.body.fixtureReads,2);assert.equal(standard.body.report.economy.fixtureMarker,'retained');assert.deepEqual(standard.body.inspector,{source:'formal-committed-processed-clock-v1',ready:false,writes:0,clockWrites:0,lagMs:7200000});n++;
 const withScope=await run({'X-Fixture-Scenario':'invalid-scope'});assert.equal(withScope.body.anonymousCurrentOpeningModel.national.population,25000000);n++;
 for(const e of [entries[0],largest]){
  const q=await run({'X-Fixture-District':e.district});assert.equal(q.body.anonymousCurrentOpeningModel.district.district,e.district);assert.equal(q.body.fixtureReads,e.parts.length+2);assert.equal(q.body.anonymousCurrentOpeningModel.district.partitions,undefined);n++;
 }
 for(const scenario of ['unconfirmed','wrong-closure','changed-head','revoked','corrupt']){
  const q=await run({'X-Fixture-Scenario':scenario,'X-Fixture-District':entries[0].district});
  assert.equal(q.body.anonymousCurrentOpeningModel,undefined);assert.equal(q.body.report.economy.fixtureMarker,'retained');n++;
 }
 for(const extra of [{'X-Fixture-Actor':'ordinary'},{'X-Xile-Map-Mode':'bad'},{'sec-fetch-site':'cross-site'},{'Accept':'text/html'},{'Origin':'https://example.com'}]){
  const q=await run(extra);assert.equal(q.body.anonymousCurrentOpeningModel,undefined);assert.equal(q.body.fixtureReads??0,0);n++;
 }
 for(const [url,method] of [[u+'&section=economy','GET'],[u,'POST'],[u.replace('section=economy','section=population'),'GET']]){
  const q=await run({},url,method);assert.equal(q.body.anonymousCurrentOpeningModel,undefined);assert.equal(q.body.fixtureReads,0);n++;
 }
 assert.equal((await db.prepare('SELECT count(*) count FROM society_receipts').first()).count,1);
 assert.equal((await db.prepare('SELECT version FROM society_world WHERE singleton=1').first()).version,version);
 console.log('Workerd HTTP cases',n,'passed; actual R2 emulator 297 physical objects + 2 seals; exact packed inspector no scope required, lag 7200000 accepted for static model, writes 0. Fixture closure SHA',closureHash,'not production seal');
}finally{await mf.dispose()}
