import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import registration from './candidate.mjs';
const repo=new URL('../../../../',import.meta.url).pathname;
const {sandbox}=await import(repo+'/development/society/preview.mjs');
const {initializeFreshNationalFixture}=await import(repo+'/development/society/fresh-national-world.mjs');
const {newBlankPlayer}=await import(repo+'/development/society/player-shape.mjs');
const {readState}=await import(repo+'/development/society/storage.mjs');
const {db,XILE_DB}=sandbox();
db.exec(readFileSync(repo+'/database/migrations/public-uid.sql','utf8'));
db.exec('CREATE TABLE xile_player_identity_number(user_id TEXT PRIMARY KEY,number INTEGER,sequence_at_assignment INTEGER,npc_floor_at_assignment INTEGER,assigned_at TEXT)');
const raw=1802479753842;
const calendar={revision:'xile-era-1995-v1',displayInstantMs:788889600000,localIso:'1995-01-01T00:00:00.000+08:00'};
const WORLD_CLOCK={fetch:()=>Response.json({ok:true,worldMs:raw,rate:0,paused:true,revision:1,calendar})};
const XILE_WORLD_DB={prepare(sql){assert.match(sql,/xile_c38_civic_births/);return {first:()=>({births:0,ordinal:25000000})}}};
const origin='https://xn--fjqs1p.shop',path='/api/world/world63/society';
globalThis.fetch=()=>assert.fail('No production network allowed in registration-to-map proof');
const reg=await registration.fetch(new Request(origin+'/api/auth/register',{method:'POST',
 headers:{origin,'content-type':'application/json'},
 body:JSON.stringify({username:'one_site_player',password:'isolated-one-account-proof',notBijiChu:true})}),
 {XILE_DB,XILE_WORLD_DB,XILE_CIVIC_IDENTITY_NUMBERS:'enabled',XILE_OWNER_UID:'synthetic-different'});
assert.equal(reg.status,201);
const {user}=await reg.json(),cookie=reg.headers.get('Set-Cookie')?.split(';')[0];
assert.match(cookie,/^__Host-xile_session=/);
const code=execFileSync('python',[repo+'/tools/build-city2d-worker.py','--world63-owner-rollout'],{encoding:'utf8'})
 .replace("'./world63-owner-entry.mjs'",JSON.stringify('file://'+repo+'/development/society/world63-owner-entry.mjs'));
const {default:edge}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const env={SOCIETY:'enabled',XILE_DB,WORLD_CLOCK,WORLD63_OWNER_ROLLOUT:'owner-approved-v1'};
const request=(pathname,opts={})=>edge.fetch(new Request(origin+pathname,{
 ...opts,headers:{cookie,'X-Xile-Map-Mode':'national-63',...opts.headers}
}),env);
const unauthorized=await edge.fetch(new Request(origin+'/open-world'),env);
assert.equal(unauthorized.status,401);
const admission=await(await request(path)).json();
assert.equal(admission.admission,'world-not-ready');
assert.equal(admission.account,null);
assert.deepEqual(JSON.parse(db.prepare('SELECT body FROM society_entities WHERE entity_id=?').get(user.id).body),newBlankPlayer());
assert.equal(db.prepare('SELECT count(*) n FROM society_world').get().n,0);
const prepared=await initializeFreshNationalFixture({SOCIETY:'sandbox',SOCIETY_FRESH_NATIONAL:'isolated',XILE_DB,WORLD_CLOCK});
assert.equal(prepared.ok,true,JSON.stringify(prepared));
const state=await readState(XILE_DB);
assert.equal(state.version,1);
assert.deepEqual(state.state.people[user.id],newBlankPlayer());
const map=await request('/open-world');assert.equal(map.status,200);
assert.match(await map.text(),/data-nation="63"/);
const check=await request(path);assert.equal(check.status,200);
const me=await check.json();assert.equal(me.account,null);assert.deepEqual(me.me.bag,{});
assert.equal(me.calendar.localIso,calendar.localIso);
const refused=await request(path,{method:'POST',headers:{origin,'content-type':'application/json'},
 body:JSON.stringify({type:'shop',firm:6,price:18,request:'paused-signup-proof'})});
assert.equal(refused.status,409);
assert.equal(db.prepare("SELECT count(*) n FROM society_receipts WHERE actor<>''").get().n,0);
assert.equal(db.prepare("SELECT count(*) n FROM bank_accounts").get().n,0);
assert.equal(db.prepare("SELECT count(*) n FROM users").get().n,1);
assert.equal(db.prepare("SELECT count(*) n FROM player_uids").get().n,1);
assert.equal(db.prepare("SELECT count(*) n FROM society_presence").get().n,0);
assert.equal((await request('/fixture-login')).status,404);
assert.equal((await request(path+'/join',{method:'POST'})).status,404);
console.log('One real registrar invocation → same secure UID cookie → owner-mode 63 map on same DB; blank registration preserved, no bank opened, no paused writes, no map join endpoints');
db.close();
