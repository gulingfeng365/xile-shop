// Network-disabled proof using only a pinned official registrar and a local SQLite fixture.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import registration from '../development/freedom/shark/single-signup-release/candidate.mjs';
import {sandbox} from '../development/society/preview.mjs';
import {initializePausedNationalWorld} from '../development/society/fresh-national-world.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {readState} from '../development/society/storage.mjs';

const bundle=process.argv[2];
assert.ok(process.env.CITY_NATIONAL==='1'&&bundle,'CITY_NATIONAL=1 node tools/verify-world63-registrar-to-map.mjs <built-worker.mjs>');
assert.equal(createHash('sha256').update(readFileSync(new URL(
 '../development/freedom/shark/single-signup-release/candidate.mjs',import.meta.url))).digest('hex'),
 'a8002570c530fc8c90ccd96ee8fa26952e14e446106d258740736960e216871d');
const {db,XILE_DB}=sandbox();
db.exec(readFileSync(new URL('../database/migrations/public-uid.sql',import.meta.url),'utf8'));
db.exec('CREATE TABLE xile_player_identity_number(user_id TEXT PRIMARY KEY,number INTEGER,sequence_at_assignment INTEGER,npc_floor_at_assignment INTEGER,assigned_at TEXT)');
const raw=1802479753842;
const calendar={revision:'xile-era-1995-v1',displayInstantMs:788889600000,localIso:'1995-01-01T00:00:00.000+08:00'};
const WORLD_CLOCK={fetch:()=>Response.json({ok:true,worldMs:raw,rate:0,paused:true,revision:1,calendar})};
const XILE_WORLD_DB={prepare(sql){assert.match(sql,/xile_c38_civic_births/);return {first:()=>({births:0,ordinal:25000000})}}};
// Registrar checks the official host; these are in-process Requests, never network.
const origin='https://xn--fjqs1p.shop',path='/api/world/world63/society';
globalThis.fetch=()=>assert.fail('No production network allowed in registration-to-map proof');
const reg=await registration.fetch(new Request(origin+'/api/auth/register',{method:'POST',
 headers:{origin,'content-type':'application/json'},
 body:JSON.stringify({username:'one_site_player',password:'isolated-one-account-proof',notBijiChu:true})}),
 {XILE_DB,XILE_WORLD_DB,XILE_CIVIC_IDENTITY_NUMBERS:'enabled',XILE_OWNER_UID:'synthetic-different'});
assert.equal(reg.status,201);
const {user}=await reg.json(),cookie=reg.headers.get('Set-Cookie')?.split(';')[0];
assert.match(cookie,/^__Host-xile_session=/);
const {default:edge}=await import(pathToFileURL(resolve(bundle)).href);
const env={SOCIETY:'enabled',XILE_DB,WORLD_CLOCK,WORLD63_OWNER_ROLLOUT:'owner-approved-v1'};
const request=(pathname,opts={})=>edge.fetch(new Request(origin+pathname,{
 ...opts,headers:{cookie,'X-Xile-Map-Mode':'national-63',...opts.headers}
}),env);
assert.equal((await edge.fetch(new Request(origin+'/open-world'),{...env,WORLD63_OWNER_ROLLOUT:undefined})).status,404);
const unauthorized=await edge.fetch(new Request(origin+'/open-world'),env);
assert.equal(unauthorized.status,401);
const landing=await edge.fetch(new Request(origin+"/open-world",{headers:{accept:"text/html"}}),env);
assert.equal(landing.status,303);assert.equal(landing.headers.get("Location"),"/account#desk");
const admission=await(await request(path)).json();
assert.equal(admission.admission,'world-not-ready');
assert.equal(admission.account,null);
assert.deepEqual(JSON.parse(db.prepare('SELECT body FROM society_entities WHERE entity_id=?').get(user.id).body),newBlankPlayer());
assert.equal(db.prepare('SELECT count(*) n FROM society_world').get().n,0);
const prepared=await initializePausedNationalWorld({...env},{worldMs:raw,revision:1});
assert.equal(prepared.ok,true,JSON.stringify(prepared));
const state=await readState(XILE_DB);
assert.equal(state.version,1);
assert.deepEqual(state.state.people[user.id],newBlankPlayer());
process.env.CITY_NATIONAL="0";
const map=await request('/open-world');assert.equal(map.status,200);
const mapText=await map.text();assert.match(mapText,/data-nation="63"/);
assert.doesNotMatch(mapText,/推荐目的地/);
assert.match(mapText,/id="trip"/);assert.match(mapText,/id="game"/);
const css=await request('/world63-assets/city2d.css');assert.equal(css.status,200);
assert.match(await css.text(),/#routeCard:not\(:has\(> :is\(#trainHud:not\(\[hidden\]\),#transport\.aboard\[open\],#roadStop:not\(\[hidden\]\)\)\)\)\{display:none\}/);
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
