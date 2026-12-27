// Current source-only gateway test: native isolated DBs and the repository's
// actual signed session reader. No production account/DB/route.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildNationalPopulationSeed,approvedNationalPopulationSeed} from './world63-pop-national-seed.mjs';
import {nationalPilot,epoch} from './world63-pop-national-d1.mjs';
import {catalogPilotId,catalogEpoch,catalogCity,catalogDistrict} from './world63-pop-catalog-staffing-gateway.mjs';
import {fetchNationalCatalogDemand,nationalDemandPath,crossScope} from './world63-pop-catalog-demand-gateway.mjs';
import {authorizeWorld63} from './world63-auth-entry.mjs';
const site='https://synthetic.invalid',nationalUid='synthetic-national-operator',catalogUid='synthetic-catalog-operator';
const tokenFor=uid=>'isolated-cookie-only-'+uid;
const schema=f=>readFileSync(new URL(f,import.meta.url),'utf8');
function readOnly(db,counter){
 const stmt=(q,a=[])=>({
  bind:(...args)=>stmt(q,args),
  async first(){assert.match(q,/^\s*(SELECT|WITH)\b/i);counter.reads++;return db.prepare(q).get(...a)??null},
  async all(){assert.match(q,/^\s*(SELECT|WITH)\b/i);counter.reads++;return {results:db.prepare(q).all(...a)}},
  async run(){counter.writes++;assert.fail('read-only projection attempted a write')}
 });
 return {prepare:stmt,async batch(){counter.writes++;assert.fail('read-only projection attempted a batch')}};
}
const seed=buildNationalPopulationSeed({},approvedNationalPopulationSeed);assert.ok(seed.ok,seed.reason);
function fixture(t){
 const f=new DatabaseSync(':memory:'),n=new DatabaseSync(':memory:'),c=new DatabaseSync(':memory:');
 t.after(()=>{f.close();n.close();c.close()});
 f.exec("CREATE TABLE users(id TEXT PRIMARY KEY); CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT,expires_at TEXT)");
 for(const uid of [nationalUid,catalogUid]){f.prepare('INSERT INTO users VALUES(?)').run(uid);f.prepare("INSERT INTO sessions VALUES(?,?,?)").run(createHash('sha256').update(tokenFor(uid)).digest('hex'),uid,'2099-01-01T00:00:00.000Z')}
 n.exec(schema('./world63-pop-national-d1.sql'));n.prepare('INSERT INTO nb_meta VALUES(1,?,?,1,0,0,296,?)').run(nationalPilot,epoch,JSON.stringify(seed.manifest));
 const put=n.prepare('INSERT INTO nb_district VALUES(?,?,?,?,?,?,?)');
 for(let i=0;i<seed.shards.length;i++){const d=seed.shards[i];put.run(i,d.city,d.districtId,0,0,JSON.stringify(d.state),JSON.stringify({population:d.state.career.groups[0].population,counts:d.state.career.groups[0].counts,cohorts:d.state.career.cohorts.length}))}
 const original=JSON.parse(schema('./world63-pop-catalog-staffing-initial.json'));
 for(const q of original.schema)c.exec(q);
 for(const [table,rows] of Object.entries(original.rows))for(const row of rows)c.prepare('INSERT INTO '+table+'('+Object.keys(row).join(',')+') VALUES('+Object.keys(row).map(()=>'?').join(',')+')').run(...Object.values(row));
 const stats={reads:0,writes:0};
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_DB:readOnly(f,stats),WORLD_CLOCK:{fetch:()=>Response.json({worldMs:1700000000000,paused:false,rate:50})},
  POP_NATIONAL_DB:readOnly(n,stats),POP_CATALOG_STAFFING_DB:readOnly(c,stats),WORLD63_POP_NATIONAL_DEMAND_ACTIVE:crossScope,WORLD63_POP_NATIONAL_DEMAND_UID:nationalUid,WORLD63_POP_NATIONAL_UID:nationalUid,
  WORLD63_POP_NATIONAL_ACTIVE:'isolated-national-pop-v1',WORLD63_POP_NATIONAL_ID:nationalPilot,WORLD63_POP_NATIONAL_EPOCH:epoch,
  WORLD63_POP_CATALOG_ACTIVE:'isolated-nonplayer-v1',WORLD63_POP_CATALOG_ID:catalogPilotId,WORLD63_POP_CATALOG_EPOCH:catalogEpoch,WORLD63_POP_CATALOG_UID:catalogUid};
 const request=(path= nationalDemandPath,uid=nationalUid,method='GET',e=env)=>fetchNationalCatalogDemand(new Request(site+path,{method,headers:{...(uid?{cookie:'__Host-xile_session='+tokenFor(uid)}:{}),'X-Xile-Map-Mode':'national-63'}}),e,authorizeWorld63);
 const snapshot=()=>JSON.stringify({
  formal:f.prepare('SELECT count(*) n FROM users').get().n,sessions:f.prepare('SELECT count(*) n FROM sessions').get().n,
  head:n.prepare('SELECT * FROM nb_meta').get(),events:n.prepare('SELECT count(*) n FROM nb_event').get().n,
  districtStates:n.prepare('SELECT district,revision,state FROM nb_district ORDER BY idx').all().map(x=>[x.district,x.revision,createHash('sha256').update(x.state).digest('hex')]),
  catalogReceipts:c.prepare('SELECT count(*) n FROM pop_pilot_economy_receipts').get().n
 });
 return {f,n,c,stats,env,request,snapshot};
}
test('current native signed readonly projection: exact authorized two DBs, 296 districts and 204 model occupations, no real placement writes',async t=>{
 const x=fixture(t),pre=x.snapshot(),r=await x.request();assert.equal(r.status,200,await r.clone().text());assert.match(r.headers.get('content-type'),/text\/html/);assert.match(r.headers.get('content-security-policy'),/default-src 'none'/);
 const js=await x.request(nationalDemandPath+'/panel.js');assert.equal(js.status,200);assert.match(js.headers.get('content-type'),/javascript/);
 const dir=await x.request(nationalDemandPath+'/api');assert.equal(dir.status,200,await dir.clone().text());const data=await dir.json();assert.equal(data.formal,false);assert.equal(data.synthetic,true);assert.equal(data.districts.length,296);assert.equal(new Set(data.districts.map(d=>d.city)).size,63);assert.equal(data.districts.filter(d=>d.quoteAvailable).length,1);
 const quote=await x.request(nationalDemandPath+'/api?district='+catalogDistrict);assert.equal(quote.status,200,await quote.clone().text());const q=await quote.json();assert.equal(q.city,catalogCity);assert.equal(q.quoteAvailable,true);assert.equal(q.formal,false);assert.equal(q.synthetic,true);assert.equal(q.commitAllowed,false);assert.equal(q.roles.length,204);assert.equal(q.projectedPlacements,0);assert.equal(q.paid,0);assert.equal(q.formalWorkersChanged,0);
 const other=data.districts.find(d=>d.district!==catalogDistrict);const rr=await x.request(nationalDemandPath+'/api?district='+other.district);assert.equal(rr.status,200,await rr.clone().text());const z=await rr.json();assert.equal(z.quoteAvailable,false);assert.equal(z.projectedPlacements,null);assert.equal(z.roles.length,204);assert.ok(z.roles.every(a=>a.confirmedFormalWorkers===null&&a.approvedModelDemand===null));
 assert.equal(x.stats.writes,0);assert.equal(x.snapshot(),pre);
});
test('current gates fail closed without explicit bound scope, actual signed UID, physically distinct declared bindings or current snapshot; POST is forbidden',async t=>{
 const x=fixture(t),pre=x.snapshot();
 assert.equal((await x.request(nationalDemandPath+'/api',null)).status,404);
 assert.equal((await x.request(nationalDemandPath+'/api',catalogUid)).status,404);
 assert.equal((await x.request(nationalDemandPath+'/api',nationalUid,'POST')).status,405);
 assert.equal((await x.request(nationalDemandPath+'/api?district=A&district=B')).status,400);
 assert.equal((await x.request(nationalDemandPath+'/api?uid=someone')).status,400);
 assert.equal((await x.request(nationalDemandPath+'/api',nationalUid,'GET',{...x.env,WORLD63_POP_NATIONAL_DEMAND_ACTIVE:'off'})).status,404);
 assert.equal((await x.request(nationalDemandPath+'/api',nationalUid,'GET',{...x.env,POP_CATALOG_STAFFING_DB:x.env.POP_NATIONAL_DB})).status,404);
 assert.equal((await x.request(nationalDemandPath+'/api',nationalUid,'GET',{...x.env,POP_NATIONAL_DB:x.env.XILE_DB})).status,404);
 assert.equal(x.snapshot(),pre);assert.equal(x.stats.writes,0);
 x.n.exec('UPDATE nb_meta SET cursor=0');
 const pending=await x.request(nationalDemandPath+'/api');assert.equal(pending.status,409);assert.equal((await pending.json()).reason,'national-pass-in-progress');
 x.n.exec('UPDATE nb_meta SET cursor=296; CREATE TABLE users(id TEXT)');
 const forbidden=await x.request(nationalDemandPath+'/api');assert.equal(forbidden.status,404);assert.equal(x.stats.writes,0);
});
