import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
import {createFormalBakeryFirstShiftRuntime,firstShiftQuoteDDL,formalBakeryFirstShiftMode,formalBakeryFirstShiftPath,migrationParts} from './world63-npc-bakery-first-shift-runtime.mjs';
import {bakeryCommuteBytes} from './world63-npc-bakery-commute-owner.mjs';
const URL='https://xn--fjqs1p.shop'+formalBakeryFirstShiftPath,hash=x=>createHash('sha256').update(bakeryCommuteBytes(x)).digest('hex'),hex=x=>Buffer.from(x).toString('hex');
test('default OFF and scope verification precede all database access',async()=>{
 let writes=0;const db={prepare(){writes++;throw Error('unavailable')}};
 const r=createFormalBakeryFirstShiftRuntime({authorize:async()=>{throw Error('authorization should not run')},readClock:async()=>{throw Error('clock should not run')}});
 assert.equal((await r(new Request(URL),{XILE_DB:db})).status,404);assert.equal(writes,0);
 const env={WORLD63_FORMAL_BAKERY_FIRST_SHIFT_MODE:formalBakeryFirstShiftMode,XILE_OWNER_UID:'synthetic-owner',XILE_DB:db};
 const reject=createFormalBakeryFirstShiftRuntime({authorize:async()=> 'synthetic-other',readClock:async()=>{throw Error('clock should not run')}});
 assert.equal((await reject(new Request(URL),env)).status,403);assert.equal(writes,0);
 const owner=createFormalBakeryFirstShiftRuntime({authorize:async()=>env.XILE_OWNER_UID,readClock:async()=>{throw Error('clock should not run')}});
 assert.equal((await owner(new Request(URL),env)).status,403);assert.equal(writes,0);
 const kp=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),now=Date.now(),p={epochId:'national-initial-world.formal.v2',epochAt:1802479753842,ordinal:46,firmKey:'402',siteId:'district-33-6:1/base-0',subjectHash:'804140a52677750bcf5166c47b6c125f13a868de0cfaa278ca0a5a3ea625ba68',issuedAt:now,expiresAt:now+60000,shiftStart:1804741582031,shiftEnd:1804755982031,topologyHash:'f'.repeat(64),path:[[0,0],[1,0]]};
 const sig=hex(await crypto.subtle.sign('Ed25519',kp.privateKey,bakeryCommuteBytes(p))),trip={policy:p,signature:sig,approvalDigest:hash([p,sig]),authorityVerified:true,revoked:false},scope={domain:'world63-bakery-first-shift-owner-v1',basis:'one-initial-placement-commute-original-production-and-single-earned-wage',approvalId:'synthetic-not-formal',issuedAt:now,expiresAt:now+60000,subjectHash:p.subjectHash,tripDigest:trip.approvalDigest,firmRevision:5126,worldVersion:5163,wage:12,productionCost:32,supplierCredit:30,treasuryCredit:2,inputUnits:1,outputUnits:2};
 env.WORLD63_FORMAL_BAKERY_FIRST_SHIFT_PUBKEY=hex(await crypto.subtle.exportKey('raw',kp.publicKey));env.WORLD63_FORMAL_BAKERY_FIRST_SHIFT_CONFIG=JSON.stringify({scope:{...scope,wage:13},signature:hex(await crypto.subtle.sign('Ed25519',kp.privateKey,bakeryCommuteBytes(scope))),trip});assert.equal((await owner(new Request(URL),env)).status,403);assert.equal(writes,0);
 assert.deepEqual(migrationParts.map(x=>x.length),[15,5,13,14,1]);
});
test('native Workerd D1 exact quote atomically rolls back changed production and preserves unrelated receipts',async()=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href);const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:'export default {fetch(){return new Response("fixture")}}',d1Databases:{DB:'fixture'}});try{
 const db=await mf.getD1Database('DB'),P=(s,...a)=>db.prepare(s).bind(...a),run=(s,...a)=>P(s,...a).run(),get=(s,...a)=>P(s,...a).first();
 await run('CREATE TABLE world63_npc_wage_reservations(reservation_id TEXT PRIMARY KEY,epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,firm_key TEXT)');
 await run('CREATE TABLE world63_formal_npc_retail_production_tasks(reservation_id TEXT PRIMARY KEY,activity_json TEXT)');await run('CREATE TABLE fixture_balances(id TEXT PRIMARY KEY,amount INTEGER)');
 await run('INSERT INTO fixture_balances VALUES(?,?)','old-player',100);await run('INSERT INTO fixture_balances VALUES(?,?)','bakery',5724);
 await run('INSERT INTO world63_npc_wage_reservations VALUES(?,?,?,?,?)','formal-fixture','national-initial-world.formal.v2',1802479753842,46,'402');await run('INSERT INTO world63_npc_wage_reservations VALUES(?,?,?,?,?)','other-fixture','national-initial-world.formal.v2',1802479753842,47,'402');await run(firstShiftQuoteDDL[0]);
 const activity={firmIndex:402,sourceIndex:403,delivered:false,inputUnits:1,outputUnits:2,firmCost:32,sourceCredit:30,treasuryCredit:2};
 for(const wrong of [{...activity,sourceIndex:404},{...activity,outputUnits:3},{...activity,firmCost:2,sourceCredit:0,delivered:true}]){
 await assert.rejects(db.batch([P("UPDATE fixture_balances SET amount=amount-32 WHERE id='bakery'"),P('INSERT INTO world63_formal_npc_retail_production_tasks VALUES(?,?)','formal-fixture',JSON.stringify(wrong))]),/bakery_first_shift_quote_changed/);
 assert.equal((await get("SELECT amount FROM fixture_balances WHERE id='bakery'")).amount,5724);}
 await db.batch([P("UPDATE fixture_balances SET amount=amount-32 WHERE id='bakery'"),P('INSERT INTO world63_formal_npc_retail_production_tasks VALUES(?,?)','formal-fixture',JSON.stringify(activity))]);assert.equal((await get("SELECT amount FROM fixture_balances WHERE id='bakery'")).amount,5692);
 await run('INSERT INTO world63_formal_npc_retail_production_tasks VALUES(?,?)','other-fixture',JSON.stringify({...activity,outputUnits:3}));assert.equal((await get("SELECT amount FROM fixture_balances WHERE id='old-player'")).amount,100);
 }finally{await mf.dispose()}
});
