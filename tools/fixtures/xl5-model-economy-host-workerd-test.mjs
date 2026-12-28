import {composeHost} from './xl5-model-economy-host-append.mjs';
import assert from 'node:assert/strict';import {readFileSync,readdirSync,statSync} from 'node:fs';import {createHash} from 'node:crypto';import {join} from 'node:path';import {pathToFileURL} from 'node:url';
const dir=process.env.NATIONAL_LIFE_BUILD??'/tmp/xile-national-life-build-v3',pkg=process.env.MINIFLARE_PACKAGE??'/tmp/xile-life-host-deps/node_modules/miniflare/dist/src/index.js';
const {Miniflare}=await import(pathToFileURL(pkg));
const sha=x=>createHash('sha256').update(x).digest('hex');
const oldOwner=readFileSync(join(dir,'national-life-official-owner.mjs'),'utf8'),model=readFileSync(join(dir,'national-life.mjs'),'utf8');
assert.equal(sha(oldOwner),'b7d04a3e4e3178b557d2ccd942c19de62dbd278cf983c3e11ede0024e60df21b');
assert.equal(sha(model),'33373dd3a8cbb6965150fccdc14713cc9b27b801c892afae42d2900ea19616a1');
const owner=await composeHost(oldOwner);
console.log('hostCandidate',sha(owner));
const probe=`export default {async fetch(r,e){const q=await r.json();const v=await e.LIFE.readEconomy(q);return Response.json(v)}}`;
for(const [fixture,day] of [['/tmp/xile-life-measure',1],['/tmp/xile-life-measure-day2',2]]){
 const f=readdirSync(fixture).map(f=>join(fixture,f)).filter(f=>statSync(f).size>0&&statSync(f).size<=2048).map(f=>{try{const raw=readFileSync(f);return{raw,p:JSON.parse(raw)}}catch{return null}}).find(x=>x?.p.day===day+1&&x.p.offset===0&&x.p.reportHash);
 assert.ok(f);const p=f.p,epochAt=p.epochAt,epochId=p.epochId,root=p.root,now=p.processedWorldMs,worldVersion=2;
 const report=readFileSync(join(fixture,p.reportHash)),closed=readFileSync(join(fixture,p.closedHash));
 assert.equal(sha(report),p.reportHash);assert.equal(sha(closed),p.closedHash);
 const clock=`export default {fetch(){return Response.json({worldMs:${now},motionMs:${now},revision:${p.clockRevision},paused:false,rate:1.5,protocol:'world63-dual-phase-v1'})}}`;
 const base={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1'};
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[
 {name:'owner',compatibilityDate:'2025-04-01',modulesRoot:dir,modules:[{type:'ESModule',path:join(dir,'national-life-official-owner.mjs'),contents:owner},{type:'ESModule',path:join(dir,'national-life.mjs'),contents:model}],
 bindings:{...base,WORLD63_NATIONAL_LIFE_VIEW:'owner-approved-model-aggregate-v1',WORLD63_NATIONAL_LIFE_SOURCE:root,WORLD63_NATIONAL_LIFE_EPOCH_ID:epochId,WORLD63_NATIONAL_LIFE_EPOCH_AT:String(epochAt)},d1Databases:{XILE_DB:'model-economic-head'},r2Buckets:{WORLD63_NATIONAL_LIFE_ARCHIVE:'model-archive',WORLD63_NATIONAL_LIFE_INPUTS:'model-inputs'},serviceBindings:{WORLD_CLOCK:'clock'}},
 {name:'clock',compatibilityDate:'2025-04-01',modulesRoot:dir,modules:[{type:'ESModule',path:join(dir,'clock-fixture.mjs'),contents:clock}]},
 {name:'probe',compatibilityDate:'2025-04-01',modulesRoot:dir,modules:[{type:'ESModule',path:join(dir,'probe.mjs'),contents:probe}],serviceBindings:{LIFE:{name:'owner',entrypoint:'NationalLifeEconomy'}}}
 ]});
 try{
 console.log('workerd starting',day);const db=await mf.getD1Database('XILE_DB','owner');
 console.log('D1 ready',day);for(const sql of [
 "CREATE TABLE society_world(singleton INTEGER,version INTEGER,body TEXT)",
 "CREATE TABLE society_receipts(actor TEXT,command TEXT,delta INTEGER,request_id TEXT,version INTEGER,world_ms INTEGER)",
 "CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,revision INTEGER)",
 "CREATE TABLE society_npc_economic_principals(principal_key TEXT,epoch_id TEXT,epoch_at INTEGER,actor_revision INTEGER,created_world_ms INTEGER)",
 "CREATE TABLE society_npc_economic_authorizations(principal_key TEXT,request_id TEXT,kind TEXT,delta INTEGER,world_version INTEGER,world_ms INTEGER,actor_revision INTEGER,firm_old TEXT,firm_next TEXT,actor_next TEXT)",
 "CREATE TABLE bank_accounts(user_id TEXT,npc_principal_key TEXT)",
 "CREATE TABLE world63_residential_unit_registration_v1(epoch_id TEXT,epoch_at INTEGER,world_version INTEGER,city INTEGER,district TEXT,home_id TEXT,verified_sleeping_places INTEGER)"
 ])await db.prepare(sql).run();
 await db.prepare('INSERT INTO society_world VALUES(1,?,?)').bind(worldVersion,JSON.stringify({format:2,now,tick:Math.floor(now/14400000),enterprises:{},development:{}})).run();
 await db.prepare("INSERT INTO society_receipts VALUES('','initial-national-world',0,?,2,?)").bind(epochId,epochAt).run();
 const production={schema:'world63-formal-manufacturing-receipt-v1',formal:true,currency:'联邦币',operationId:'real-isolated-mfg',kind:'production',firmId:7,city:0,worldMs:now,publicFee:2,rawUsed:1,output:2,rawPurchase:30,wagePosted:10,wageEscrow:0,factoryCashDelta:-42};
 await db.prepare("INSERT INTO society_entities VALUES('firms','7',?,?)").bind(JSON.stringify({city:0,sector:7,name:'厂',ownership:'私营企业',manufacturingEvidence:[production]}),worldVersion).run();
 console.log('head ready',day);const bucket=await mf.getR2Bucket('WORLD63_NATIONAL_LIFE_ARCHIVE','owner'),prefix='national-life-v1/'+epochId+'/'+epochAt+'/'+root+'/';
 const save=async(key,raw)=>bucket.put(prefix+key,raw,{customMetadata:{digest:sha(raw)}});
 await save('progress',f.raw);await save('reports/'+day,report);await save('national-life/'+root+'/'+day+'/complete',closed);
 console.log('archive fixture ready',day);const ownerWorker=await mf.getWorker('owner'),pr=await mf.getWorker('probe');
 const query={epochId,epochAt,worldVersion,worldMs:now,root};
 const rpc=async q=>{const a=await pr.fetch('https://probe.invalid/',{method:'POST',body:JSON.stringify(q)});return a.json()};
 console.log('RPC caller ready',day);let x=await rpc(query);assert.ok(x?.model);assert.equal(x.model.rows.length,296);assert.equal(x.model.totals.population,25000000);
 assert.equal(x.model.totals.earned,day===1?234588816:207018390);assert.equal(x.model.totals.spent,day===1?320352939:261717959);
 assert.equal(x.model.day,day);assert.equal(x.model.seal,p.closedHash);
 assert.doesNotMatch(JSON.stringify(x),/"(?:uid|cid|members|places|ordinal|account|seat|coordinates)"\s*:/);
 assert.equal(await rpc({...query,worldVersion:1}),null);assert.equal(await rpc({...query,epochAt:epochAt+1}),null);
 let r=await ownerWorker.fetch('https://owner.invalid/api/world63/national-life-summary');assert.equal(r.status,200);const publicSummary=await r.json();assert.equal(publicSummary.population,25000000);assert.equal(publicSummary.rows,undefined);assert.equal(publicSummary.nationalClose,undefined);
 r=await ownerWorker.fetch('https://owner.invalid/api/world63/national-life-economy');assert.equal(r.status,404);
 const tampered=Uint8Array.from(closed);tampered[tampered.length-3]^=1;await save('national-life/'+root+'/'+day+'/complete',tampered);
 assert.equal(await rpc(query),null);
 assert.equal((await db.prepare('SELECT count(*) n FROM society_receipts').first()).n,1);
 console.log('PASS actual Workerd day',day,'sealed frame',p.closedHash,'296 real district aggregates, wrong epoch/head, tamper, private RPC only, no formal writes');
 }finally{await mf.dispose()}
}
