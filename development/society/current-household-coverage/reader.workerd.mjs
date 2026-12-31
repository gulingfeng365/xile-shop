// Actual Workerd/Miniflare HTTP boundary with isolated D1 + exact original local manifest and
// verified remote production closure bytes mirrored ONLY into isolated R2. No network/production writes.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {currentOpeningPin as P} from '../current-opening-r2/national-opening-r2-reader.mjs';
const dir=process.env.XILE_OPENING_FIXTURE_DIR, cp=process.env.XILE_OPENING_CLOSURE_PATH;
if(!dir||!cp)throw Error('exact local opening and independently verified closure required');
const {Miniflare}=process.env.XILE_MINIFLARE_PATH?await import(pathToFileURL(process.env.XILE_MINIFLARE_PATH).href):await import('miniflare');
const read=(p)=>readFileSync(join(import.meta.dirname,p),'utf8'),hash=b=>createHash('sha256').update(b).digest('hex');
const manifestRaw=readFileSync(join(dir,'manifest.json')),closureRaw=readFileSync(cp),manifest=JSON.parse(manifestRaw),closure=JSON.parse(closureRaw);
const {closureHash,...rest}=closure;
assert.equal(closureHash,'0e23f5cd78e64744f28455a34177fe66b1cef8e58516b9cd97fad6e4dc9f7aeb');
assert.equal(hash(JSON.stringify(rest)),closureHash);
const dist=manifest.entries[0].district,e=P.anchor[0],t=P.anchor[1],w=6642,m=1805056818283;
const summary={manifestId:'abca3870754dc31f738a139ab1b95d921c3752bde5f2ddcd2156fb578ee28cde',sourceCatalogManifest:'5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e',sourceIdentityRoot:'4b2543b9ca21a0f1e83b4f0858cf6262a846521655faf325cd5a91aa592a0274',allocationHash:'59e4ab46617ca965d1d56f30dd4df72fe3180b12827255346f39e5ff3bca7280',population:25000000,aliasOnly:true,authorizesAssets:false,authorizesEmployment:false};
const packedIncome=read('../world63-c38-income-projection.json.gz.b64').trim();
const readerSource=read('reader.mjs').replace("import {currentOpeningPin} from '../current-opening-r2/national-opening-r2-reader.mjs';","import {currentOpeningPin} from './national-opening-r2-reader.mjs';").replace("import {readIncomeAggregate} from '../pop-formal-income-runtime.mjs';\nimport {pickIncomeProjection,TARGET} from '../world63-c38-income-distribution.mjs';","import {readIncomeAggregate,pickIncomeProjection,TARGET} from './pop-formal-income-runtime.mjs';");
const wrapper=`import {createHouseholdCoverageReader,householdCoverageAuthority} from './current-household-coverage-reader.mjs';
import {createNationalOpeningOwnerReader,nationalOpeningReadAuthority} from './national-opening-r2-reader.mjs';
import {initialIncomeEncoded} from './income-fixture.mjs';
const e='${e}',t=${t},w=${w},m=${m};
export default {async fetch(r,env){
 let reads=0,sql=0,heads=0;const scenario=r.headers.get('X-Fixture-Scenario'),actor=r.headers.get('X-Fixture-Actor');
 const authorize=async()=>actor;
 const db={prepare(q){sql++;if(scenario==='db-error')throw Error('fixture unavailable');return env.XILE_DB.prepare(q)}};
 const scoped={...env,XILE_DB:db,XILE_CURRENT_LIFE_R2:{async get(key){reads++;return env.XILE_CURRENT_LIFE_R2.get(key)}}};
 const readProcessedHead=async()=>({ok:true,source:'formal-committed-processed-clock-v1',epochId:e,epochAt:t,worldVersion:w,processedWorldMs:m,clockRevision:scenario==='stale'&&++heads>=4?3:2,authoritativeWorldMs:m+1,lagMs:1,maxActualEventWorldMs:m,paused:false,authorizesPay:false,writes:0,clockWrites:0});
 const report={ok:true,readOnly:true,schema:'world63-statistics-v1',section:'economy',asOf:{version:w,worldMs:m,elapsedMs:m-t,paused:false},economy:{existing:true}};
 const openingReader=createNationalOpeningOwnerReader({authorize,readProcessedHead,confirmedRemoteSeal:{manifestHash:'${P.manifestHash}',closureHash:'${closureHash}'}},nationalOpeningReadAuthority);
 const district=r.headers.get('X-Fixture-District')||undefined;
 const o=await openingReader.forStatistics({request:r,env:scoped,actor,report,selectedDistrict:district});
 let x=null;if(o){const reader=createHouseholdCoverageReader({authorize,readProcessedHead,openingReader:{forStatistics:async()=>o},readIncomeSource:async()=>({c38Summary:${JSON.stringify(summary)},incomeEncoded:initialIncomeEncoded})},householdCoverageAuthority);x=await reader.forStatistics({request:r,env:scoped,actor,report,selectedDistrict:district})}
 return Response.json({...report,...(o?{anonymousCurrentOpeningModel:o}:{}),...(x?{formalHouseholdEvidenceCoverage:x}:{}),fixtureReads:reads,fixtureSQL:sql});
}};`;
const modules=Object.entries({'worker.mjs':wrapper,'current-household-coverage-reader.mjs':readerSource,'national-opening-r2-reader.mjs':read('../current-opening-r2/national-opening-r2-reader.mjs'),'pop-formal-income-runtime.mjs':read('../pop-formal-income-runtime.mjs'),'income-fixture.mjs':'export const initialIncomeEncoded='+JSON.stringify(packedIncome)+';'}).map(([name,contents])=>({type:'ESModule',path:join(import.meta.dirname,name),contents}));
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules,modulesRoot:import.meta.dirname,
 r2Buckets:{XILE_CURRENT_LIFE_R2:'fixture-opening'},d1Databases:{XILE_DB:'fixture-only'},bindings:{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:'fixture-owner'}});
try{
 const db=await mf.getD1Database('XILE_DB');
 await db.batch(['CREATE TABLE world63_residential_unit_registration_v1(epoch_id,epoch_at,home_id,world_version,district,verified_sleeping_places)','CREATE TABLE world63_residential_family_assignment_v1(epoch_id,epoch_at,home_id,world_version,world_ms,assignment_id,member_count)','CREATE TABLE world63_family_vehicle_rights_v1(epoch_id,epoch_at,world_version,issued_ms,until_ms,domain,resource,revision)','CREATE TABLE world63_family_vehicle_checkout_v1(epoch_id,epoch_at,actor,request_id)','CREATE TABLE society_receipts(actor,request_id,version,world_ms)'].map(s=>db.prepare(s)));
 await db.prepare('INSERT INTO world63_residential_unit_registration_v1 VALUES(?,?,?,?,?,?)').bind(e,t,'privateHome',w,dist,2).run();
 await db.prepare('INSERT INTO world63_residential_family_assignment_v1 VALUES(?,?,?,?,?,?,?)').bind(e,t,'privateHome',w,m,'privateAssignment',1).run();
 const bucket=await mf.getR2Bucket('XILE_CURRENT_LIFE_R2');await bucket.put(P.prefix+'manifest.json',manifestRaw);await bucket.put(P.prefix+'storage-closure.json',closureRaw);
 const ent=closure.entries.find(x=>x.district===dist),blob=readFileSync(join(dir,ent.sha+'.gz'));let cursor=0;for(const part of ent.parts){const b=blob.subarray(cursor,cursor+part.bytes);assert.equal(hash(b),part.sha);await bucket.put(part.key,b);cursor+=b.length}assert.equal(cursor,blob.length);
 const u='https://xn--fjqs1p.shop/api/world/world63/society?feed=national-statistics&section=economy';
 const run=async(extra={},url=u,method='GET')=>{let resp=await mf.dispatchFetch(url,{method,headers:{'X-Fixture-Actor':'fixture-owner','X-Xile-Map-Mode':'national-63','sec-fetch-site':'same-origin','Accept':'application/json',...extra}});return await resp.json()};
 let x=await run();assert(x.anonymousCurrentOpeningModel);assert.equal(x.formalHouseholdEvidenceCoverage.national.formalRegistrationEvidence.registeredUnits,1);assert.equal(x.formalHouseholdEvidenceCoverage.historicalIncomeReference.national.groups.length,6);assert.equal(x.fixtureReads,2);assert.equal(x.fixtureSQL,2);assert(x.economy.existing);assert(!JSON.stringify(x).includes('privateHome'));
 x=await run({'X-Fixture-District':dist});assert.equal(x.formalHouseholdEvidenceCoverage.district.id,dist);assert.equal(x.fixtureReads,2+ent.parts.length);assert.equal(x.fixtureSQL,2);
 for(const extra of [{'X-Fixture-Actor':'ordinary'},{'X-Xile-Map-Mode':'bad'},{'sec-fetch-site':'cross-site'},{'Accept':'text/html'},{'Origin':'https://other.test'}]){x=await run(extra);assert(!x.formalHouseholdEvidenceCoverage&&!x.anonymousCurrentOpeningModel);assert.equal(x.fixtureSQL,0);assert.equal(x.fixtureReads,0)}
 for(const [url,method] of [[u+'&section=economy','GET'],[u,'POST'],[u.replace('section=economy','section=population'),'GET']]){x=await run({},url,method);assert(!x.formalHouseholdEvidenceCoverage&&!x.anonymousCurrentOpeningModel);assert.equal(x.fixtureSQL,0);assert.equal(x.fixtureReads,0)}
 x=await run({'X-Fixture-Scenario':'db-error'});assert(!x.formalHouseholdEvidenceCoverage&&x.anonymousCurrentOpeningModel&&x.economy.existing);
 x=await run({'X-Fixture-Scenario':'stale'});assert(!x.formalHouseholdEvidenceCoverage&&x.anonymousCurrentOpeningModel&&x.economy.existing);
 assert.equal((await db.prepare('SELECT count(*) n FROM world63_residential_family_assignment_v1').first()).n,1);
 assert.equal((await db.prepare('SELECT count(*) n FROM society_receipts').first()).n,0);
 console.log('Workerd isolated HTTP cases 12/12; verified actual sealed closure, exact one district gzip, source archive, D1 counts, no writes; two R2 GETs + two D1 SELECTs national owner economy only, zero extra R2 reads.');
}finally{await mf.dispose()}
