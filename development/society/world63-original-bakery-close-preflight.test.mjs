import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {createHash} from 'node:crypto';
import {createOriginalBakeryClosePreflight,originalBakeryCloseReadAuthority as A} from './world63-original-bakery-close-preflight.mjs';
const e='national-initial-world.formal.v2',at=1802479753842,start=1804741582031,end=1804755982031,site='district-33-6:1/base-0',cid='fixture-46',post='fixture-post',actor='fixture-choice-actor',choice='fixture-choice',employer='fixture-employer',scope='f'.repeat(64),sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),assignment='entry-assignment:'+sha([post,site]),subject=sha([e,at,46,cid,1,assignment,choice,'402','base:0',employer]),leave='entry-leave:'+sha([actor,assignment]),now=end+1000;
const schemas=[
'CREATE TABLE society_world(singleton INT,version INT,body TEXT)',
'CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INT,ordinal INT,cid TEXT,generation INT,source_kind TEXT,revision INT,current_json TEXT,state_hash TEXT,last_request TEXT,last_world_ms INT)',
'CREATE TABLE world63_formal_entry_actor_decisions(epoch_id TEXT,epoch_at INT,ordinal INT,cid TEXT,generation INT,scope_hash TEXT,post_receipt TEXT,actor_receipt TEXT)',
'CREATE TABLE world63_formal_job_choice_receipts(epoch_id TEXT,epoch_at INT,ordinal INT,cid TEXT,generation INT,request_id TEXT,post_receipt TEXT,employer_id TEXT,site_id TEXT,role_key TEXT,firm_key TEXT,shift_start INT,shift_end INT,wage_quote INT,outcome TEXT)',
'CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT)',
'CREATE TABLE society_pop_events(epoch_id TEXT,epoch_at INT,ordinal INT,cid TEXT,generation INT,request_id TEXT,event_type TEXT,revision INT,world_ms INT,next_state_hash TEXT,payload_json TEXT,next_state_json TEXT)'];
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const dig=x=>createHash('sha256').update(canonical(x)).digest('hex');
async function runCase(db,exec){
 const p=(s,...a)=>db.prepare(s).bind(...a).run();
 for(const s of schemas)await p(s);
 const state={lifeState:'active',occupation:{assignmentId:assignment},attendance:null};
 await p('INSERT INTO society_world VALUES(1,50,?)',JSON.stringify({format:2,now}));
 await p('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?,?,?,?)',e,at,46,cid,1,'generated-npc',2,JSON.stringify(state),dig(state),'appt',start);
 await p('INSERT INTO world63_formal_entry_actor_decisions VALUES(?,?,?,?,?,?,?,?)',e,at,46,cid,1,scope,post,actor);
 await p('INSERT INTO world63_formal_job_choice_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',e,at,46,cid,1,choice,post,employer,site,'base:0','402',start,end,12,'candidate-selected');
 await p('INSERT INTO society_entities VALUES(?,?,?)','firms','402',JSON.stringify({formalPopPosts:[{requestId:post,ordinal:46,siteId:site,budgetPlan:{scopeHash:scope},shiftEnd:end}]}));
 await p('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',e,at,46,cid,1,'appt','appointment',2,start,dig(state),'{}',JSON.stringify(state));
 let clock={paused:false,worldMs:now};let race=false;
 const make=createOriginalBakeryClosePreflight({expectedHistoricalHash:subject,readClock:async()=>{if(race)await p('UPDATE society_world SET version=51');return clock}},A);
 const check=async status=>{const r=await make(db);assert.equal(r.status,status);assert.equal(r.writes,0);assert.equal(r.authorizesClose,false);assert.equal(r.authorizesPay,false);assert.equal(r.attendanceConfirmed,false);assert.equal(r.positionChanged,false);assert.ok(!JSON.stringify(r).includes(cid));if(status==='clock-unverified'){assert.equal(r.historicalSourceVerified,true);assert.equal(r.closureBusinessClockVerified,false)}if(status==='ready-for-existing-signed-closure'){assert.equal(r.historicalSourceVerified,true);assert.equal(r.closureBusinessClockVerified,true)}};
 assert.equal(createOriginalBakeryClosePreflight({},Symbol()),null);
 await check('ready-for-existing-signed-closure');
 clock.worldMs=now+300001;await check('clock-unverified');clock.worldMs=now;
 clock.paused=true;await check('clock-unverified');clock.paused=false;
 race=true;await check('source-advanced-retry');race=false;
 await p('UPDATE society_pop_members SET state_hash=?','0'.repeat(64));await check('member-state-unverified');await p('UPDATE society_pop_members SET state_hash=?',dig(state));
 await p('INSERT INTO society_pop_events VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',e,at,46,cid,1,leave,'leave',3,now,'1'.repeat(64),JSON.stringify({data:{assignmentId:assignment}}),JSON.stringify({occupation:null}));
 clock.paused=true;await check('canonical-closure-already-committed');
}
test('native SQLite source preflight, replay, stale clock, authority, race, no writes',async()=>{const raw=new DatabaseSync(':memory:');const db={prepare:s=>({bind:(...a)=>({first:()=>raw.prepare(s).get(...a),run:()=>raw.prepare(s).run(...a)})})};try{await runCase(db)}finally{raw.close()}});
test('actual Workerd D1 same source preflight and negative cases',async()=>{if(!process.env.MINIFLARE_PACKAGE)throw new Error('MINIFLARE_PACKAGE required');const {Miniflare}=await import(process.env.MINIFLARE_PACKAGE);const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,script:'export default {fetch(){return new Response("fixture")}}',d1Databases:{DB:'fixture'}});try{await runCase(await mf.getD1Database('DB'))}finally{await mf.dispose()}});
