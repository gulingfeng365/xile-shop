// Local actual compiled owner Worker (all original modules + catalog module).
// Environment provides no real credentials, remote DB or production binding.
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {approvedCatalogImport,importCatalogStaffingSeed} from './world63-pop-catalog-staffing-seed-import.mjs';
import assert from 'node:assert/strict';
import {verifyCatalogCacheChain} from './world63-pop-catalog-staffing-cache.qa.mjs';
const {Miniflare}=await import(process.env.XILE_POP_NATIVE_D1_MODULE);
const [candidate,originalModules,runtime,seedFile,baseline]=process.argv.slice(2);
const fixture=JSON.parse(readFileSync(seedFile,'utf8'));
const load=(path,file)=>({type:'ESModule',path,contents:readFileSync(file,'utf8')});
const modules=[load('main.mjs',candidate),...readdirSync(originalModules).filter(f=>f.endsWith('.mjs')&&f.startsWith('pop-')).map(f=>load(f,join(originalModules,f))),load('pop-catalog-staffing-runtime.mjs',runtime)];
assert.equal(modules.length,7);
const server=new Miniflare({host:'127.0.0.1',port:0,workers:[{name:'catalog-r489-test',compatibilityDate:'2025-04-01',modules,
 bindings:{WORLD63_OWNER_ROLLOUT:'owner-approved-v1',SOCIETY:'enabled',WORLD63_POP_CATALOG_ACTIVE:'isolated-nonplayer-v1',WORLD63_POP_CATALOG_UID:'fixture-recruiter',WORLD63_POP_CATALOG_ID:fixture.pilotId,WORLD63_POP_CATALOG_EPOCH:fixture.epoch},
 serviceBindings:{WORLD_CLOCK:'fixture-clock'},d1Databases:{XILE_DB:'7d0abcdb-aaaa-4a2b-b2b2-000000000001',POP_CATALOG_STAFFING_DB:'7d0abcdb-aaaa-4a2b-b2b2-000000000002'}},
 {name:'fixture-clock',compatibilityDate:'2025-04-01',modules:true,script:'export default {fetch(){return Response.json({worldMs:12345678,rate:50,paused:false,revision:1})}}'}]});
try{
 const d=await server.getD1Database('POP_CATALOG_STAFFING_DB'),formal=await server.getD1Database('XILE_DB');
 const target={accountId:'0123456789abcdef0123456789abcdef',databaseId:'7d0abcdb-aaaa-4a2b-b2b2-000000000002',databaseName:'xile-pop-catalog-staffing'};
 let active=false,batches=0;
 const transport={describe:async(a,id)=>({verified:true,inventoryComplete:true,accountId:a,databaseId:id,databaseName:target.databaseName,bindings:[
 {name:'XILE_DB',databaseId:'7d0abcdb-aaaa-4a2b-b2b2-000000000001',active:true},{name:'POP_CATALOG_STAFFING_DB',databaseId:target.databaseId,active}]}),
 read:async(a,id,q)=>{assert.equal(id,target.databaseId);return (await d.prepare(q.sql).bind(...q.params).all()).results},
 batch:async(a,id,stmts)=>{assert.equal(id,target.databaseId);batches++;return d.batch(stmts.map(q=>d.prepare(q.sql).bind(...q.params)))}};
 const seedCall=()=>importCatalogStaffingSeed({seed:fixture,target,transport,permit:approvedCatalogImport});
 const seeded=await seedCall();assert.ok(seeded.ok,seeded.reason);assert.equal(seeded.identities,14);assert.equal(batches,3);active=true;
 // Exact A2 schema and hash handling: all identity rows and cookies here are
 // synthetic fixture data. No production cookie read.
 const hash=s=>createHash('sha256').update(s).digest('hex');
 await formal.batch([formal.prepare('CREATE TABLE users (id TEXT PRIMARY KEY)'),formal.prepare('CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT)'),
 formal.prepare('INSERT INTO users VALUES (?)').bind('fixture-recruiter'),formal.prepare('INSERT INTO users VALUES (?)').bind('fixture-other'),
 ...[['fixture-token-a','fixture-recruiter','2099-01-01T00:00:00.000Z'],['fixture-token-fresh','fixture-recruiter','2099-01-01T00:00:00.000Z'],['fixture-token-b','fixture-other','2099-01-01T00:00:00.000Z'],['fixture-expired','fixture-recruiter','2000-01-01T00:00:00.000Z']].map(([token,user,expiry])=>formal.prepare('INSERT INTO sessions VALUES (?,?,?)').bind(hash(token),user,expiry))]);
 const origin=String(await server.ready).replace(/\/$/,'');const api='/api/world/world63/pop-catalog-staffing',opts={headers:{cookie:'__Host-xile_session=fixture-token-a','X-Xile-Map-Mode':'national-63'}};
 const response=await fetch(origin+api,opts);assert.equal(response.status,200,await response.clone().text());const p=(await response.json()).pilot;assert.equal(p.jobs.length,12);
 for(const cookie of ['', '__Host-xile_session=fixture-token-b','__Host-xile_session=fixture-expired','__Host-xile_session=fixture-recruiter','trial_id=fixture-token-a']){
  assert.equal((await fetch(origin+api,{headers:{...opts.headers,cookie}})).status,404);
 }
 const page=await fetch(origin+'/open-world?pop-catalog-staffing=1',opts);assert.equal(page.status,200,await page.clone().text());assert.ok(page.headers.get('content-security-policy').includes(origin+api));assert.match(await page.text(),/data-world63-pop-catalog-staffing="1"/);
 for(const query of ['pop-catalog-staffing=1&pop-market-pilot=1','pop-catalog-staffing=1&pop-clinic-pilot=1','pop-catalog-staffing=1&pop-pilot=1','pop-catalog-staffing=1&pop-catalog-staffing=1']){
  const r=await fetch(origin+'/open-world?'+query,opts),html=await r.text();assert.doesNotMatch(html,/data-world63-pop-catalog-staffing="1"/);assert.ok(!r.headers.get('content-security-policy').includes(origin+api));}
 const cacheGraph=baseline?await verifyCatalogCacheChain({origin,opts,freshOpts:{headers:{...opts.headers,cookie:'__Host-xile_session=fixture-token-fresh'}},baseline,candidate}):null;
 const ordinary=await fetch(origin+'/open-world?pop-catalog-staffing=1',{headers:{...opts.headers,cookie:'__Host-xile_session=fixture-token-b'}});assert.doesNotMatch(await ordinary.text(),/data-world63-pop-catalog-staffing="1"/);
 for(const f of ['city2d-society.js','world63-pop-catalog-staffing-ui.js','city2d-occupation-market-pilot.js']){const a=await fetch(origin+'/world63-assets/'+f,opts);assert.equal(a.status,200);const s=await a.text();assert.ok(s.includes(f==='city2d-society.js'?'appendCatalogStaffing':f==='world63-pop-catalog-staffing-ui.js'?'mountCatalogStaffing':'mountNamedMarketPilot'));}
 const post=await fetch(origin+api,{method:'POST',headers:{...opts.headers,origin,'content-type':'application/json'},body:JSON.stringify({action:'apply',selection:'resident-0',requestId:'r489-catalog-hire-fixture'})});assert.equal(post.status,200);const q=(await post.json()).pilot;assert.ok(q.result.accepted,JSON.stringify(q));assert.equal(q.assigned,1);
 assert.equal((await (await fetch(origin+api,opts)).json()).pilot.assigned,1);
 const replay=await seedCall();assert.ok(replay.ok,replay.reason);assert.equal(replay.assignmentsAlreadyStarted,true);assert.equal(replay.receipts,1);assert.equal(replay.replay,true);assert.equal(batches,3);
 // Old routes remain guarded (bindings left intentionally disabled here).
 for(const prior of ['/api/world/world63/pop-pilot','/api/world/world63/pop-named-market','/api/world/world63/pop-retail-pilot','/api/world/world63/pop-service-pilot','/api/world/world63/pop-lifecycle-pilot'])assert.equal((await fetch(origin+prior,{headers:{'X-Xile-Map-Mode':'national-63'}})).status,404);
 assert.equal((await formal.prepare("SELECT count(*) n FROM sqlite_master WHERE name LIKE 'pop_%'").first()).n,0);
 console.log(JSON.stringify({actualCompiledMain:true,moduleCount:modules.length,actualA2HashedCookie:true,expiredAndOrdinaryDenied:true,mixedFlagsDenied:true,cspOnlyAuthorized:true,packedSceneAndUI:true,existingRoutesHiddenWithoutBinding:true,nativeD1Appointment:q.assigned,wagesPaid:q.wagesPaid,formalWrites:0,cacheGraph}));
}finally{await server.dispose()}


