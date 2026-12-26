import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync,mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {pathToFileURL} from 'node:url';
import {legacyNpcRegistryAuthority as auth,registerLegacyNpcFromFormalSource,readLegacyNpcRegistryIdentity} from './world63-pop-formal-legacy-registry.mjs';
const {Miniflare}=process.env.MINIFLARE_PACKAGE?await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href):await import('miniflare');
const schema=readFileSync(new URL('./world63-pop-formal-durable-candidate.sql',import.meta.url),'utf8').match(/CREATE TRIGGER [\s\S]*?\nEND;|CREATE (?:TABLE|INDEX|VIEW) [\s\S]*?;/g);
test('native Workerd D1 real-source legacy registry candidate: small batch, overlapping races, proof issuance, lost response, process restart, unchanged official source fixture',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'formal-legacy-workerd-'));let mf;t.after(async()=>{await mf?.dispose();rmSync(dir,{recursive:true,force:true})});
 const epochId='national-initial-world.formal.v2',epochAt=1700000000000,now=epochAt+99999,worldVersion=7,stamp={epochId,epochAt};
 const scope={...stamp,firstIndex:0,lastIndex:14,approvalId:'owner-fixture-approval',allowInitialGeneration:true,initialGenerationApprovalReceipt:'owner-fixture-initial-only'};
 const source=readFileSync(new URL('./world63-pop-formal-legacy-registry.mjs',import.meta.url),'utf8');
 const main=`import {world63LegacyNpcRegistration} from './legacy.mjs';export default {fetch(r,e){return world63LegacyNpcRegistration(r,e,async req=>req.headers.get('x-fixture-admin')==='yes'?'owner-fixture':'member-fixture')}}`;
 const opts={host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:[{type:'ESModule',path:'main.mjs',contents:main},{type:'ESModule',path:'legacy.mjs',contents:source}],
  d1Databases:{XILE_DB:'legacy-isolated-fixture'},d1Persist:dir,bindings:{XILE_OWNER_UID:'owner-fixture',WORLD63_POP_LEGACY_ROLLOUT:'owner-approved-legacy-source-v1',WORLD63_POP_LEGACY_SCOPE:JSON.stringify(scope)}};
 mf=new Miniflare(opts);let db=await mf.getD1Database('XILE_DB');
 for(const sql of ['CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)','CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER)','CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id))'])await db.prepare(sql).run();
 await db.batch([db.prepare("INSERT INTO users VALUES('owner-fixture'),('member-fixture')"),db.prepare('INSERT INTO society_world VALUES(1,7,?)').bind(JSON.stringify({now,format:2})),db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('',epochId,'initial-national-world',0,2,epochAt)]);
 await db.batch(Array.from({length:3},(_,i)=>db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').bind('firms',String(i),7,JSON.stringify({city:0,sector:i,open:true,sealed:false}))));
 await db.batch(Array.from({length:15},(_,i)=>db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').bind('npcs',String(i),7,JSON.stringify({funds:123,activity:'待命',...(i===1?{cid:'old-cid-native-d1',generation:4}:{})}))));
 for(const s of schema)await db.prepare(s).run();await db.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').bind(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6').run();
 const sourceBefore=(await db.prepare("SELECT sum(length(body)) n FROM society_entities WHERE kind='npcs'").first()).n;
 const call=(q,admin=true)=>mf.dispatchFetch('https://fixture.invalid/api/world/world63/pop-legacy-register',{method:q?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63',Origin:'https://fixture.invalid','content-type':'application/json',...(admin?{'x-fixture-admin':'yes'}:{})},...(q?{body:JSON.stringify(q)}:{})});
 const body=(i,j,requestId)=>({requestId,firstIndex:i,lastIndex:j,expectedWorldVersion:7});
 assert.equal((await call(body(0,3,'no-permission'),false)).status,403);
 const doc=await mf.dispatchFetch('https://fixture.invalid/api/world/world63/pop-legacy-register',{headers:{Accept:'text/html','x-fixture-admin':'yes'}});
 assert.equal(doc.status,200);assert.match(doc.headers.get('content-type'),/text\/html/);assert.match(await doc.text(),/登记批准范围内的现有NPC/);
 assert.equal((await db.prepare('SELECT count(*) n FROM society_pop_legacy_identity').first()).n,0);
 
 const first=await (await call(body(0,5,'native-batch-one'))).json();assert.equal(first.successful,6,JSON.stringify(first));
 const old=await readLegacyNpcRegistryIdentity(db,{...stamp,index:1},auth);assert.equal(old.registeredCid,'old-cid-native-d1');assert.equal(old.registeredGeneration,4);assert.equal(first.items.find(x=>x.index===1).identity,undefined);
 const a=await Promise.all([call(body(5,8,'native-batch-two')),call(body(7,9,'native-batch-three'))]);const aa=await Promise.all(a.map(r=>r.json()));assert.ok(aa.every(r=>r.items.every(x=>x.ok)),JSON.stringify(aa));
 const count=await (await call(null)).json();assert.equal(count.coverage.currentlyVerified,10);assert.equal((await db.prepare('SELECT count(*) n FROM society_pop_legacy_proofs').first()).n,10);
 let lost=true;const wrapped={prepare:sql=>db.prepare(sql),batch:async s=>{const r=await db.batch(s);if(lost){lost=false;throw Error('D1 response lost after actual commit')}return r}};
 const recovered=await registerLegacyNpcFromFormalSource(wrapped,{index:10,requestId:'lost-native',expectedWorldVersion:7},scope,'owner-fixture',auth);assert.equal(recovered.ok,true,JSON.stringify(recovered));assert.equal(recovered.receiptRecovered,true);
 await mf.dispose();mf=new Miniflare(opts);db=await mf.getD1Database('XILE_DB');
 const after=await (await call(null)).json();assert.equal(after.coverage.currentlyVerified,11);assert.equal(after.coverage.sourceRecords,15);
 const mapped=await readLegacyNpcRegistryIdentity(db,{...stamp,index:10},auth);assert.equal(mapped.registeredCid,recovered.identity.registeredCid);
 assert.equal((await db.prepare("SELECT sum(length(body)) n FROM society_entities WHERE kind='npcs'").first()).n,sourceBefore);
 assert.equal((await db.prepare('SELECT count(*) n FROM society_pop_members').first()).n,0);
 assert.equal((await db.prepare('SELECT count(*) n FROM society_pop_legacy_proofs').first()).n,11);
 console.log(JSON.stringify({nativeD1:true,currentVerified:after.coverage.currentlyVerified,restarted:true,exactReceiptRecovered:true,originalSourceBytesUnchanged:true,populationAdded:0}));
});

