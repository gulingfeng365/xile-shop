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

const statsOld=readFileSync(process.env.NATIONAL_STATISTICS_PACKED??'/tmp/xile-econ-r864-stat-public.mjs','utf8'),oldSteps=JSON.parse(readFileSync(new URL('./r862-model-economy-stats-steps.json',import.meta.url),'utf8')),pubSteps=JSON.parse(readFileSync(new URL('./r864-public-model-region-steps.json',import.meta.url),'utf8'));
assert.equal(sha(statsOld),'983c78d669c4d21d4c4dec623b2e1d88dd1c5eaaff220e3769537f969f0ed72f');
const stats=oldSteps.concat(pubSteps).reduce((s,[a,b])=>{assert.equal(s.split(a).length,2);return s.replace(a,b)},statsOld);
assert.equal(sha(stats),'fe2dad322980a4425916c8e823be58c9063f9c3e50783264aecc8a032b9e7db8');
for(const [fixture,day] of [['/tmp/xile-life-measure',1],['/tmp/xile-life-measure-day2',2]]){
 const f=readdirSync(fixture).map(f=>join(fixture,f)).filter(f=>statSync(f).size>0&&statSync(f).size<=2048).map(f=>{try{const raw=readFileSync(f);return{raw,p:JSON.parse(raw)}}catch{return null}}).find(x=>x?.p.day===day+1&&x.p.offset===0&&x.p.reportHash);
 assert.ok(f);const p=f.p,epochAt=p.epochAt,epochId=p.epochId,root=p.root,now=p.processedWorldMs,worldVersion=2;
 const report=readFileSync(join(fixture,p.reportHash)),closed=readFileSync(join(fixture,p.closedHash));
 assert.equal(sha(report),p.reportHash);assert.equal(sha(closed),p.closedHash);
 const clock=`export default {fetch(){return Response.json({worldMs:${now},motionMs:${now},revision:${p.clockRevision},paused:false,rate:1.5,protocol:'world63-dual-phase-v1'})}}`;
 
 const probe=`import {fetchNationalStatistics} from './world63-statistics-runtime.mjs';
 export default{async fetch(r,e){const u=new URL(r.url);
 if(u.pathname==='/setup'){const q=await r.json();for(const item of q.sql)await e.XILE_DB.prepare(item[0]).bind(...item.slice(1)).run();return Response.json(true)}
 if(u.pathname==='/archive'){const raw=await r.arrayBuffer();await e.ARCHIVE.put(u.searchParams.get('key'),raw,{customMetadata:{digest:u.searchParams.get('digest')}});return Response.json(true)}
 if(u.pathname==='/count')return Response.json(await e.XILE_DB.prepare('SELECT count(*) n FROM society_receipts').first());
 if(u.pathname==='/api/world/world63/society')return fetchNationalStatistics(r,e,{authorize:async req=>req.headers.get('X-Test-Actor'),readClock:async()=>({worldMs:${now},paused:false,calendar:{displayInstantMs:${now}}})});
 return e.OWNER.fetch(r)}};`;
const base={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1'};
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[
 {name:'probe',compatibilityDate:'2025-04-01',modulesRoot:dir,modules:[{type:'ESModule',path:join(dir,'probe.mjs'),contents:probe},{type:'ESModule',path:join(dir,'world63-statistics-runtime.mjs'),contents:stats}],d1Databases:{XILE_DB:'model-economic-head'},r2Buckets:{ARCHIVE:'model-archive'},bindings:{...base,XILE_OWNER_UID:'owner',WORLD63_NATIONAL_LIFE_PUBLIC_REGION:'owner-approved-model-region-v1'},serviceBindings:{WORLD63_NATIONAL_LIFE_ECONOMY:{name:'owner',entrypoint:'NationalLifeEconomy'},OWNER:'owner'}},
 {name:'owner',compatibilityDate:'2025-04-01',modulesRoot:dir,modules:[{type:'ESModule',path:join(dir,'national-life-official-owner.mjs'),contents:owner},{type:'ESModule',path:join(dir,'national-life.mjs'),contents:model}],
 bindings:{...base,WORLD63_NATIONAL_LIFE_VIEW:'owner-approved-model-aggregate-v1',WORLD63_NATIONAL_LIFE_SOURCE:root,WORLD63_NATIONAL_LIFE_EPOCH_ID:epochId,WORLD63_NATIONAL_LIFE_EPOCH_AT:String(epochAt)},d1Databases:{XILE_DB:'model-economic-head'},r2Buckets:{WORLD63_NATIONAL_LIFE_ARCHIVE:'model-archive',WORLD63_NATIONAL_LIFE_INPUTS:'model-inputs'},serviceBindings:{WORLD_CLOCK:'clock'}},
 {name:'clock',compatibilityDate:'2025-04-01',modulesRoot:dir,modules:[{type:'ESModule',path:join(dir,'clock-fixture.mjs'),contents:clock}]},

 ]});
 try{
 console.log('workerd starting',day);const sqls=[];const run=async(a,...p)=>sqls.push([a,...p]);
 for(const sql of [
 "CREATE TABLE society_world(singleton INTEGER,version INTEGER,body TEXT)",
 "CREATE TABLE society_receipts(actor TEXT,command TEXT,delta INTEGER,request_id TEXT,version INTEGER,world_ms INTEGER)",
 "CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,revision INTEGER)",
 "CREATE TABLE society_npc_economic_principals(principal_key TEXT,epoch_id TEXT,epoch_at INTEGER,actor_revision INTEGER,created_world_ms INTEGER)",
 "CREATE TABLE society_npc_economic_authorizations(principal_key TEXT,request_id TEXT,kind TEXT,delta INTEGER,world_version INTEGER,world_ms INTEGER,actor_revision INTEGER,firm_old TEXT,firm_next TEXT,actor_next TEXT)",
 "CREATE TABLE bank_accounts(user_id TEXT,npc_principal_key TEXT)",
 "CREATE TABLE world63_residential_unit_registration_v1(epoch_id TEXT,epoch_at INTEGER,world_version INTEGER,city INTEGER,district TEXT,home_id TEXT,verified_sleeping_places INTEGER)"
 ])await run(sql);
 await run('INSERT INTO society_world VALUES(1,?,?)',worldVersion,JSON.stringify({format:2,now,tick:Math.floor(now/14400000),enterprises:{},development:{}}));
 await run("INSERT INTO society_receipts VALUES('','initial-national-world',0,?,2,?)",epochId,epochAt);
 const production={schema:'world63-formal-manufacturing-receipt-v1',formal:true,currency:'联邦币',operationId:'real-isolated-mfg',kind:'production',firmId:7,city:0,worldMs:now,publicFee:2,rawUsed:1,output:2,rawPurchase:30,wagePosted:10,wageEscrow:0,factoryCashDelta:-42};
 await run("INSERT INTO society_entities VALUES('firms','7',?,?)",JSON.stringify({city:0,sector:7,name:'厂',ownership:'私营企业',manufacturingEvidence:[production]}),worldVersion);
 const r0=await mf.dispatchFetch('https://probe.invalid/setup',{method:'POST',body:JSON.stringify({sql:sqls})});assert.equal(r0.status,200,await r0.text());console.log('head ready',day);const prefix='national-life-v1/'+epochId+'/'+epochAt+'/'+root+'/';
 const save=async(key,raw)=>{const u=new URL('https://probe.invalid/archive');u.searchParams.set('key',prefix+key);u.searchParams.set('digest',sha(raw));const r=await mf.dispatchFetch(u,{method:'POST',body:raw});assert.equal(r.status,200,await r.text())};
 await save('progress',f.raw);await save('reports/'+day,report);await save('national-life/'+root+'/'+day+'/complete',closed);
 console.log('archive fixture ready',day);
 const call=async(area,actor='guest',section='population')=>mf.dispatchFetch('https://probe.invalid/api/world/world63/society?feed=national-statistics&section='+section+(section==='population'?'&area='+area+'&population=index&period=day':''),{headers:{Accept:'application/json','X-Xile-Map-Mode':'national-63','X-Test-Actor':actor}});
 let rr=await call('YD');assert.equal(rr.status,200);const out=await rr.json(),a=out.modelActivity;assert.ok(a);assert.equal(a.counts.population,25000000);assert.equal(a.seal,p.closedHash);assert.equal(a.day,day);assert.equal(a.cached,false);
 rr=await call('YD');const cached=await rr.json();assert.ok(cached.modelActivity);console.log('cached',cached.modelActivity.cached);assert.equal(cached.modelActivity.cached,true);
 assert.equal(cached.modelActivity.counts.worked,a.counts.worked);
 assert.doesNotMatch(JSON.stringify(a),/"(?:uid|cid|members|places|ordinal|account|cash|earned|spent|wages?|seat|coordinates)"\\s*:/i);
 rr=await call('YD','guest','economy');assert.equal(rr.status,403);
 rr=await call('YD','owner','economy');assert.equal(rr.status,200);const economy=await rr.json();assert.equal(economy.economy.regionalEvidence.modelLayer.day,day);assert.equal(economy.economy.regionalEvidence.modelLayer.selected.earned,day===1?234588816:207018390);
 rr=await mf.dispatchFetch('https://probe.invalid/api/world63/national-life-summary');assert.equal(rr.status,200);assert.equal((await rr.json()).population,25000000);
 rr=await mf.dispatchFetch('https://probe.invalid/api/world63/national-life-economy');assert.equal(rr.status,404);
 const tampered=Uint8Array.from(closed);tampered[tampered.length-3]^=1;await save('national-life/'+root+'/'+day+'/complete',tampered);
 await new Promise(resolve=>setTimeout(resolve,2100));rr=await call('YD');assert.equal(rr.status,200);assert.equal((await rr.json()).modelActivity,undefined);
 assert.equal((await(await mf.dispatchFetch('https://probe.invalid/count')).json()).n,1);
 console.log('PASS actual Workerd public stats+owner named RPC day',day,'sealed private user-only stats, bounded cache, tamper withholding after TTL, no writes');
 }finally{await mf.dispose()}
}
