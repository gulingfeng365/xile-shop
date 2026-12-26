// Read-only stdin exact active modules, native SQLite isolated signed-session route.
// No production calls, no saved private synthetic subject data, no file writes.
import vm from 'node:vm';import readline from 'node:readline';import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';import {principalMigrationDDL} from './world63-formal-npc-economy-principal.mjs';
import {composeR631NpcZeroOpening,r631Main,r631Entry} from './world63-formal-npc-zero-opening-r631-compose.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const load=p=>readFileSync(new URL(p,import.meta.url),'utf8');
export async function runPacked(originalFiles,subjectRows,liveRows){
 const files=new Map(originalFiles);liveRows??=subjectRows[3]?.live;
// Build exact R633 from the previously byte-verified R631 main using the
// sole independently delivered #923 rural mode gate; confirm current
// Cloudflare SHA before candidate composition, not a mock baseline.
const r633Main='3473610a4ec0c09381bc8d8b853eaefbc85df58e7082a22b50b2298b1a3347ec';
const ruralOld='if(!["owner-approved-rural-rights-read-v1","owner-approved-rural-rights-multi-v1"].includes(o.WORLD63_RURAL_RIGHTS_MODE))return new Response';
const ruralNew='if(!["owner-approved-rural-rights-read-v1","owner-approved-rural-rights-multi-v1","owner-approved-rural-rights-extension-v1"].includes(o.WORLD63_RURAL_RIGHTS_MODE))return new Response';
if(hash(files.get('worker.js'))===r631Main){assert.equal(files.get('worker.js').split(ruralOld).length,2);files.set('worker.js',files.get('worker.js').replace(ruralOld,ruralNew))}
assert.equal(hash(files.get('worker.js')),r633Main);assert.equal(hash(files.get('pop-formal-entry-employer-runtime.mjs')),r631Entry);
const candidate=composeR631NpcZeroOpening(files.get('worker.js'),files.get('pop-formal-entry-employer-runtime.mjs'),load('./world63-formal-npc-economy-zero-opening-owner.mjs'));
console.log('CANDIDATE',JSON.stringify({main:hash(candidate.main),entry:hash(candidate.entry),mainBytes:Buffer.byteLength(candidate.main),entryBytes:Buffer.byteLength(candidate.entry),edits:candidate.mainEdits.map(x=>({offset:x.offset,oldLength:x.old.length,newLength:x.next.length,oldHash:hash(x.old),newHash:hash(x.next)})),entryAppendHash:hash(candidate.entryAppend)}));
// Test-only additional exports expose the exact compiled original state/market
// functions. Deployable bytes above contain no instrumentation exports.
files.set('worker.js',candidate.main+'\nexport {d2 as fixtureReadState,F8 as fixtureWriteState,Housing352 as fixtureHousing};');
files.set('pop-formal-entry-employer-runtime.mjs',candidate.entry);
const modules=new Map();
async function link(spec){const name=spec.split('/').at(-1);if(!files.has(name))throw Error('unexpected imported module '+name);let m=modules.get(name);if(!m){m=new vm.SourceTextModule(files.get(name),{identifier:name,importModuleDynamically:async s=>{const d=await link(s);if(d.status==='unlinked')await d.link(link);if(d.status==='linked')await d.evaluate();return d}});modules.set(name,m)}return m}
const main=await link('worker.js');await main.link(link);await main.evaluate();const worker=main.namespace.default;
const env=sandbox(),raw=env.db,owner=await guest(raw,100),ordinary=await guest(raw,100);
const ddl=JSON.parse(load('./evidence/appointment-r602-actual-ddl.json'));for(const a of ddl)if((a.type==='table'||a.type==='view')&&!raw.prepare('SELECT 1 FROM sqlite_master WHERE name=?').get(a.name))raw.exec(a.sql);
raw.exec(load('./world63-formal-job-choice-candidate.sql').match(/CREATE TABLE[\s\S]+?\n\);/)[0]);
// Copy of previously approved synthetic NPC exact current identity/event/choice
// held only in the process; no real users, balances or login credentials.
const mem=subjectRows[0].rows[0];raw.prepare('INSERT INTO society_pop_registry_meta VALUES(?,?,?,?,?,?,?)').run(mem.epoch_id,mem.epoch_at,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6',25000000,1,1,2);
for(const [table,x] of [['society_pop_members',subjectRows[0]],['society_pop_events',subjectRows[1]],['world63_formal_job_choice_receipts',subjectRows[2]]])for(const r of x.rows){const keys=Object.keys(r);raw.prepare('INSERT INTO '+table+'('+keys.join(',')+') VALUES('+keys.map(()=>'?').join(',')+')').run(...keys.map(k=>r[k]))}
const now=mem.last_world_ms+1000,version=mem.world_version+10;
raw.prepare('INSERT INTO society_world VALUES(1,?,?)').run(1,JSON.stringify({format:2,now,tick:12}));
raw.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',mem.epoch_id,'initial-national-world',0,2,mem.epoch_at);raw.prepare('UPDATE society_world SET version=?').run(version);
raw.prepare("INSERT INTO society_entities VALUES('people',?,?,?)").run(owner.id,version,JSON.stringify({homeRevision:0}));raw.prepare("INSERT INTO society_entities VALUES('people',?,?,?)").run(ordinary.id,version,JSON.stringify({homeRevision:0}));
raw.prepare("INSERT INTO society_entities VALUES('firms','9',?,?)").run(version,JSON.stringify({cash:100,open:true,city:0,sector:9}));
// Actual deployed original user/card and native housing write guards,
 // reproduced from read-only schema only, no real player rows.
 for(const n of ['youdan-credit','youdan-loans','youdan-debit-checkout','wallet-deductions'])raw.exec(load('../../database/migrations/'+n+'.sql'));
 for(const x of liveRows?.filter(x=>['player_uids','xile_game_card_admin_v1','xile_player_display_names'].includes(x.name))??[])raw.exec(x.sql);
 for(const x of liveRows?.filter(x=>['assign_player_uid','xile_display_name_login_reservation_insert','xile_display_name_login_reservation_update','xile_game_card_guard_bank_v1','xile_game_card_guard_credit_v1','world63_residential_native_address_insert_guard_v1','world63_residential_native_address_update_guard_v1','world63_residential_pop_address_insert_guard_v1','world63_residential_pop_address_update_guard_v1'].includes(x.name))??[])raw.exec(x.sql);
 raw.prepare("INSERT INTO player_uids(user_id) VALUES(?)").run(owner.id);raw.prepare("INSERT INTO player_uids(user_id) VALUES(?)").run(ordinary.id);
Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_OWNER_UID:owner.id,WORLD_CLOCK:{fetch:async()=>Response.json({worldMs:now,paused:false,rate:50,revision:2})}});
const canonical='https://xn--fjqs1p.shop',path='/api/world/world63/society/formal-npc-economy-opening/control',ctx={waitUntil(){}};
const req=(op,who=owner,extra={},url=canonical+path)=>new Request(url,{method:'POST',headers:{origin:canonical,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+who.token,...extra},body:JSON.stringify(typeof op==='string'?{op}:op)});
const get=(who=owner)=>new Request(canonical+path,{headers:{cookie:'__Host-xile_session='+who.token}});
const call=async r=>worker.fetch(r,env,ctx);
const before=raw.prepare('SELECT user_id,deposit,card_token,frozen,created_at FROM bank_accounts ORDER BY user_id').all(),receiptCount=raw.prepare('SELECT count(*) n FROM society_receipts').get().n;
assert.equal((await call(req('open'))).status,404);
env.WORLD63_NPC_ECONOMY_ZERO_OPEN='owner-inspection-npc-zero-open-v1';
assert.equal((await call(req('inspect',ordinary))).status,403);
assert.equal((await call(req('open'))).status,403);
assert.equal((await call(req('inspect',owner,{origin:'https://invalid.example'}))).status,403);
assert.equal((await call(req({op:'inspect',ordinal:47}))).status,400);
let resp=await call(req('inspect')),body=await resp.json();assert.equal(resp.status,200,JSON.stringify(body));assert.equal(body.schemaReady,false);assert.equal(body.subjectVerified,true);
const initial=await main.namespace.fixtureReadState(env.XILE_DB);assert.equal(initial.state.formalNpcHousing,undefined);
const originalMarket=main.namespace.fixtureHousing.homeMarketView(initial.state,ordinary.id);assert.ok(originalMarket.quotes.some(x=>x[0]===0));
raw.exec('BEGIN');try{for(const s of principalMigrationDDL)raw.exec(s);raw.exec('COMMIT')}catch(e){raw.exec('ROLLBACK');throw e}
resp=await call(get());assert.equal(resp.status,200);const html=await resp.text();assert.ok(html.includes('尚未执行')&&!html.includes(mem.cid)&&!html.includes('data-op="open"'));
assert.equal((await call(req('inspect'))).status,200);
env.WORLD63_NPC_ECONOMY_ZERO_OPEN='owner-approved-npc-zero-open-v1';
const both=await Promise.all([call(req('open')),call(req('open'))]);for(const r of both){let x=await r.json();assert.equal(r.status,200,JSON.stringify(x));assert.equal(x.zeroOpening,true)}
assert.equal(raw.prepare('SELECT count(*) n FROM society_npc_economic_principals').get().n,1);assert.equal(raw.prepare('SELECT count(*) n FROM bank_accounts WHERE user_id IS NULL AND deposit=0').get().n,1);
assert.deepEqual(raw.prepare('SELECT user_id,deposit,card_token,frozen,created_at FROM bank_accounts WHERE user_id IS NOT NULL ORDER BY user_id').all(),before);
assert.equal(raw.prepare('SELECT count(*) n FROM users').get().n,2);assert.equal(raw.prepare('SELECT count(*) n FROM player_uids').get().n,2);assert.equal(raw.prepare('SELECT count(*) n FROM society_receipts').get().n,receiptCount);assert.equal(raw.prepare('SELECT version FROM society_world').get().version,version);
delete env.WORLD63_NPC_ECONOMY_ZERO_OPEN;assert.equal((await call(req('open'))).status,404);
const noLease=await main.namespace.fixtureReadState(env.XILE_DB);assert.deepEqual(main.namespace.fixtureHousing.homeMarketView(noLease.state,ordinary.id),originalMarket);

// Existing native typed tenure fixture, deliberately seeded in isolated state
// only after zero-opening proof. Actual #902 D1 lease writer was independently
// tested; this does NOT claim a real/official lease or debit.
const stale=await main.namespace.fixtureReadState(env.XILE_DB),quote0=originalMarket.quotes.find(x=>x[0]===0);
const typedEphemeral=structuredClone(stale.state);typedEphemeral.people['fixture-typed-occupant']={homeRevision:0};
main.namespace.fixtureHousing.settleHome(typedEphemeral,'fixture-typed-occupant',{type:'homeMarket',op:'rent',unit:0,revision:0,price:quote0[1]});
const leaseActor=typedEphemeral.people['fixture-typed-occupant'];
raw.prepare("INSERT INTO society_npc_economic_principals VALUES(?,?,?,?,?,?,?,?,?,?)").run('npc-economy:fixture-occupied',mem.epoch_id,mem.epoch_at,47,'fixture-occupant-cid',1,1,now,1,JSON.stringify(leaseActor));
const current=await main.namespace.fixtureReadState(env.XILE_DB),view=main.namespace.fixtureHousing.homeMarketView(current.state,ordinary.id);
assert.equal(current.state.formalNpcHousing.length,1);assert.equal(Object.keys(current.state.people).length,2);assert.equal(view.quotes.some(x=>x[0]===0),false);assert.equal(JSON.stringify(current.state).includes('fixture-typed-occupant'),false);
assert.throws(()=>main.namespace.fixtureHousing.settleHome(current.state,ordinary.id,{type:'homeMarket',op:'rent',unit:0,revision:0,price:quote0[1]}));
assert.throws(()=>main.namespace.fixtureHousing.settleHome(current.state,ordinary.id,{type:'homeMarket',op:'buy',unit:0,revision:0,price:quote0[2]}));
const [staleDelta]=main.namespace.fixtureHousing.settleHome(stale.state,ordinary.id,{type:'homeMarket',op:'rent',unit:0,revision:0,price:quote0[1]});
assert.throws(()=>env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(ordinary.id,'fixture-stale-rent','homeMarket',staleDelta,current.version+1,now),...main.namespace.fixtureWriteState(env.XILE_DB,stale.state,current.version+1,stale.previous)]),/npc_home_occupied/);
assert.equal(raw.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(ordinary.id).deposit,100);
assert.equal(raw.prepare("SELECT count(*) n FROM society_receipts WHERE request_id='fixture-stale-rent'").get().n,0);
const good=await main.namespace.fixtureReadState(env.XILE_DB),offer=main.namespace.fixtureHousing.homeMarketView(good.state,ordinary.id).quotes.find(x=>x[0]===1),[delta]=main.namespace.fixtureHousing.settleHome(good.state,ordinary.id,{type:'homeMarket',op:'rent',unit:1,revision:0,price:offer[1]});
env.XILE_DB.batch([env.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(ordinary.id,'fixture-valid-rent','homeMarket',delta,good.version+1,now),...main.namespace.fixtureWriteState(env.XILE_DB,good.state,good.version+1,good.previous)]);
assert.equal(raw.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(ordinary.id).deposit,100-offer[1]);
assert.equal(JSON.parse(raw.prepare("SELECT body FROM society_entities WHERE kind='firms' AND entity_id='9'").get().body).cash,100+offer[1]);
assert.equal(JSON.parse(raw.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(ordinary.id).body).lease.unit,1);
// Original bank_events still credits only the actual existing player; no typed
// account or wallet involved. Original card/loan administrators remain user-scoped.
const priorBank=raw.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(ordinary.id).deposit;
raw.prepare("INSERT INTO bank_events VALUES(?,?,'withdraw',5,'')").run(ordinary.id,'fixture-normal-withdraw');
assert.equal(raw.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(ordinary.id).deposit,priorBank-5);
assert.equal(raw.prepare('SELECT balance FROM users WHERE id=?').get(ordinary.id).balance,5);
assert.equal(raw.prepare('SELECT deposit FROM bank_accounts WHERE user_id IS NULL').get().deposit,0);
console.log('EXACT_ROUTE_TEST',JSON.stringify({defaultClosed:true,ownerCookieOnly:true,ordinaryDenied:true,crossOriginDenied:true,strictBodyScope:true,preSchemaReadonly:true,oneZeroAccount:true,noNewUser:true,playerBankUnchanged:true,worldReceiptUnchanged:true,existingMarketSame:true,typedOccupancyPackedReadAndSettle:true,staleOriginalRentRollback:true,ordinaryDifferentRentOriginalBankDebit:true,originalBankEventWithdraw:true,actualLiveExistingCardAndHousingGuards:!!liveRows,modulesEvaluated:[...modules.keys()],productionWrites:0}));
raw.close();

}

if(import.meta.main){
 const files=new Map();let current,chunks=[],subjectRows,liveRows;const rl=readline.createInterface({input:process.stdin});
 for await(const line of rl){const x=JSON.parse(line);if(x.name){current=x.name;chunks=[]}if(x.data)chunks.push(x.data);if(x.end){const b=gunzipSync(Buffer.from(chunks.join(''),'base64'));assert.equal(hash(b),x.end);files.set(current,b.toString('utf8'));console.log('received',current,b.length,x.end);chunks=[]}if(x.subject)subjectRows=x.subject;if(x.live)liveRows=x.live;if(x.run){try{await (await import(import.meta.url+'?run='+Date.now())).runPacked(files,subjectRows,liveRows);console.log('RUN_FINISHED')}catch(e){console.error('RUN_FAILED',e.stack)}}if(x.quit)break}
}
