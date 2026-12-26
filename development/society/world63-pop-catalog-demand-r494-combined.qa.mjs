// PENDING NATIVE RUN: composed exact R494 worker + both real pilot schemas. 
// All identifiers and auth cookies below are local fixtures. No remote I/O.
// Supply local merged dependency checkout (#535 latest + #528/#566) and native package.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
const [dir,cat,nat,aux,source,miniflare]=process.argv.slice(2);
const {Miniflare}=await import(pathToFileURL(miniflare));
const src=f=>import(pathToFileURL(join(source,'development/society',f)));
const {prepareNationalD1Seed,bootstrapPermit,nationalPilot,epoch}=await src('world63-pop-national-d1.mjs');
const {approvedCatalogImport,importCatalogStaffingSeed}=await src('world63-pop-catalog-staffing-seed-import.mjs');
const {catalogFixtures}=await src('world63-pop-catalog-staffing-gateway.mjs');
const {fetchNationalCatalogDemand}=await src('world63-pop-catalog-demand-gateway.mjs');
const rd=f=>readFileSync(f,'utf8'),hash=x=>createHash('sha256').update(x).digest('hex');
const man=JSON.parse(rd(dir+'/compose-manifest.json')),pre=JSON.parse(rd(nat+'/read-only-preflight.json'));
const load=(n,f,expected)=>{const contents=rd(f);assert.equal(hash(contents),expected);return{type:'ESModule',path:n,contents}};
const modules=[load('main.mjs',dir+'/R494-national-catalog-demand-main.mjs',man.candidateHash),...man.unchangedModules.map(a=>load(a.name,aux+'/'+a.name,a.sha)),load('pop-catalog-staffing-runtime.mjs',cat+'/pop-catalog-staffing-runtime.mjs',man.catalogSHA),load('pop-national-runtime.mjs',nat+'/pop-national-runtime.mjs',man.nationalSHA),load('pop-national-demand-runtime.mjs',dir+'/pop-national-demand-runtime.mjs',man.demandSHA)];
assert.equal(modules.length,9);
const fixture=JSON.parse(rd(cat+'/world63-pop-catalog-staffing-initial.json')),seed=prepareNationalD1Seed(bootstrapPermit);
assert.equal(seed.epoch,'synthetic.pop.national.v2');assert.equal(seed.shards.length,296);
const dbs={},bindings={},serviceBindings={};let id=0;
const newId=()=>('11119999-2222-4222-8222-'+String(++id).padStart(12,'0'));
for(const {name,type} of pre.unchangedBindingNamesAndTypes){if(type==='d1')dbs[name]=newId();else if(type==='service')serviceBindings[name]='fixture-clock';else bindings[name]='fixture-disabled';}
Object.assign(bindings,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_POP_NATIONAL_ACTIVE:'isolated-national-pop-v1',WORLD63_POP_NATIONAL_ID:nationalPilot,WORLD63_POP_NATIONAL_EPOCH:epoch,WORLD63_POP_NATIONAL_UID:'fixture-national',WORLD63_POP_CATALOG_ACTIVE:'isolated-nonplayer-v1',WORLD63_POP_CATALOG_UID:'fixture-recruiter',WORLD63_POP_CATALOG_ID:fixture.pilotId,WORLD63_POP_CATALOG_EPOCH:fixture.epoch,WORLD63_POP_NATIONAL_DEMAND_ACTIVE:'isolated-readonly-catalog-projection-v1',WORLD63_POP_NATIONAL_DEMAND_UID:'fixture-national'});
dbs.POP_NATIONAL_DB=newId();dbs.POP_CATALOG_STAFFING_DB=newId();
assert.equal(Object.keys(dbs).length,9);assert.equal(Object.keys(bindings).length+Object.keys(serviceBindings).length+Object.keys(dbs).length,52);
const p='/occupation-national-demand-pilot',n='/occupation-national-pilot',c='/api/world/world63/pop-catalog-staffing',u='https://xn--fjqs1p.shop';
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{name:'combined',compatibilityDate:'2025-04-01',modules,bindings,serviceBindings,d1Databases:dbs},{name:'fixture-clock',compatibilityDate:'2025-04-01',modules:true,script:'export default {fetch(){return Response.json({ok:true,worldMs:1804568300000,serverMs:1798211063492,paused:false,rate:1.5,protocol:"world63-dual-phase-v1",motionMs:36754492623,revision:3,offsetMinutes:480})}}'}]});
try{
 const f=await mf.getD1Database('XILE_DB'),ndb=await mf.getD1Database('POP_NATIONAL_DB'),cdb=await mf.getD1Database('POP_CATALOG_STAFFING_DB');
 const schema=rd(join(source,'development/society/world63-pop-national-d1.sql')).split(/^-- statement\s*$/m).map(s=>s.trim()).filter(Boolean);
 await ndb.batch(schema.map(q=>ndb.prepare(q)));
 await ndb.prepare('INSERT INTO nb_meta VALUES(1,?,?,0,0,0,296,?)').bind(nationalPilot,epoch,JSON.stringify(seed.manifest)).run();
 for(let i=0;i<296;i+=8)await ndb.batch(seed.shards.slice(i,i+8).map((x,j)=>ndb.prepare('INSERT INTO nb_district VALUES(?,?,?,?,?,?,?)').bind(i+j,x.city,x.districtId,0,0,JSON.stringify(x.state),JSON.stringify({population:x.state.career.groups[0].population,counts:x.state.career.groups[0].counts,cohorts:x.state.career.cohorts.length}))));
 await ndb.prepare('UPDATE nb_meta SET ready=1 WHERE (SELECT count(*) FROM nb_district)=296').run();
 const actualSeed=await ndb.prepare("SELECT COUNT(*) districts,SUM(json_extract(summary,'$.population')) population,SUM(json_extract(summary,'$.cohorts')) cohorts FROM nb_district").first();assert.deepEqual(actualSeed,{districts:296,population:25000000,cohorts:38172});
 const target={accountId:'0123456789abcdef0123456789abcdef',databaseId:dbs.POP_CATALOG_STAFFING_DB,databaseName:'xile-pop-catalog-role-staffing-pilot'};
 let batches=0;
 const transport={describe:async(a,id)=>({verified:true,inventoryComplete:true,accountId:a,databaseId:id,databaseName:target.databaseName,bindings:Object.entries(dbs).filter(([name])=>name!=='POP_CATALOG_STAFFING_DB').map(([name,databaseId])=>({name,databaseId,active:true}))}),read:async(a,id,q)=>{assert.equal(id,target.databaseId);return(await cdb.prepare(q.sql).bind(...q.params).all()).results},batch:async(a,id,qs)=>{assert.equal(id,target.databaseId);batches++;return cdb.batch(qs.map(q=>cdb.prepare(q.sql).bind(...q.params)))}};
 const initialized=await importCatalogStaffingSeed({seed:fixture,target,transport,permit:approvedCatalogImport});assert.ok(initialized.ok,initialized.reason);assert.equal(initialized.identities,14);assert.equal(batches,3);
 const users=['fixture-national','fixture-recruiter','fixture-other','fixture-expired'];
 await f.batch([f.prepare('CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT NOT NULL COLLATE NOCASE UNIQUE,password_salt TEXT NOT NULL,password_hash TEXT NOT NULL,balance INTEGER NOT NULL,created_at TEXT NOT NULL)'),f.prepare('CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires_at TEXT NOT NULL,created_at TEXT NOT NULL)'),f.prepare('CREATE TABLE society_world(version INTEGER)'),f.prepare('INSERT INTO society_world VALUES(494)'),...users.map(uid=>f.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').bind(uid,uid+'-fixture','fixture','fixture',0,'2000-01-01')),...users.map(uid=>f.prepare('INSERT INTO sessions VALUES(?,?,?,?)').bind(hash('test-'+uid),uid,uid==='fixture-expired'?'2001-01-01':'2099-01-01','2000-01-01'))]);
 const req=(path,who=null,body=null)=>mf.dispatchFetch(u+path,{method:body?'POST':'GET',headers:{...(who?{cookie:'__Host-xile_session=test-'+who}:{}),'X-Xile-Map-Mode':'national-63',...(body?{origin:u,'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 async function ok(path,who,body){const r=await req(path,who,body);assert.equal(r.status,200,await r.clone().text());return r}
 async function deny(path,who,body){const r=await req(path,who,body);assert.ok([403,404].includes(r.status),JSON.stringify({path,who,status:r.status,response:(await r.text()).slice(0,100)}))}
 for(const who of [null,'fixture-other','fixture-expired','fixture-recruiter'])for(const s of ['','/api','/panel.js']){await deny(p+s,who);await deny(n+s,who)}
 for(const who of [null,'fixture-other','fixture-expired','fixture-national'])await deny(c,who);
 const realEnv={...bindings,POP_NATIONAL_DB:ndb,POP_CATALOG_STAFFING_DB:cdb,XILE_DB:f},r=new Request(u+p+'/api');
 for(const edit of [{WORLD63_POP_NATIONAL_DEMAND_ACTIVE:undefined},{WORLD63_POP_NATIONAL_DEMAND_UID:'fixture-recruiter'},{POP_NATIONAL_DB:cdb},{POP_CATALOG_STAFFING_DB:f},{WORLD63_POP_CATALOG_ACTIVE:undefined},{WORLD63_POP_NATIONAL_ACTIVE:undefined}]){
  let authCalls=0;const response=await fetchNationalCatalogDemand(r,{...realEnv,...edit},()=>{authCalls++;return 'fixture-national'});assert.equal(response.status,404);assert.equal(authCalls,0);
 }
 assert.equal((await req(p+'/api','fixture-national',{})).status,405);
 const html=await ok(p,'fixture-national');assert.equal(html.headers.get('cache-control'),'private, no-store');assert.match(await html.text(),/独立全国职业供需/);await ok(p+'/panel.js','fixture-national');
 const population=await (await ok(n+'/api','fixture-national')).json();assert.equal(population.population,25000000);assert.equal(population.revision,0);
 const list=await (await ok(p+'/api','fixture-national')).json();assert.equal(list.districts.length,296);assert.equal(new Set(list.districts.map(x=>x.city)).size,63);assert.equal(list.districts.filter(x=>x.quoteAvailable).length,1);
 const path=p+'/api?district='+list.defaultDistrict,other=await (await ok(p+'/api?district='+list.districts.find(x=>!x.quoteAvailable).district,'fixture-national')).json();assert.equal(other.projectedPlacements,null);assert.equal(other.roles.length,204);
 const before=await (await ok(path,'fixture-national')).json();assert.equal(before.roles.length,204);assert.equal(before.sectors.length,12);assert.equal(before.quoteAvailable,true);assert.equal(before.projectedPlacements,0);assert.equal(before.units.length,12);assert.equal(before.formal,false);assert.equal(before.commitAllowed,false);assert.equal(before.paid,0);
 const catalog=(await(await ok(c,'fixture-recruiter')).json()).pilot;assert.equal(catalog.jobs.length,12);assert.equal(catalog.assigned,0);
 const old=await ndb.prepare('SELECT state FROM nb_district WHERE district=?').bind(list.defaultDistrict).first(),st=JSON.parse(old.state);
 for(const x of st.career.cohorts.filter(x=>x.status==='unemployed')){x.certificates=catalogFixtures().compiled.approval.employers.flatMap(e=>e.roles.flatMap(r=>r.policy.certificates));x.education=20;x.experience=20;x.minWage=0}
 await ndb.prepare('UPDATE nb_district SET state=? WHERE district=?').bind(JSON.stringify(st),list.defaultDistrict).run();
 const qualified=await(await ok(path,'fixture-national')).json();assert.equal(qualified.projectedPlacements,11);assert.equal(qualified.modelUnemployed-qualified.predictedUnemployed,11);
 const hired=(await(await ok(c,'fixture-recruiter',{action:'apply',selection:'resident-0',requestId:'combined-fixture-hire'})).json()).pilot;assert.ok(hired.result.accepted);assert.equal(hired.assigned,1);
 const after=await(await ok(path,'fixture-national')).json();assert.ok(after.quoteRevision>qualified.quoteRevision);assert.equal(after.projectedPlacements,10);assert.equal(after.paid,0);
 assert.equal((await(await ok(c,'fixture-recruiter')).json()).pilot.assigned,1);
 assert.equal((await cdb.prepare('SELECT count(*) n FROM pop_pilot_economy_receipts').first()).n,1);
 assert.equal((await ndb.prepare('SELECT count(*) n FROM nb_event').first()).n,0);
 const start=await(await ok(n+'/api','fixture-national',{id:'combined-national-start',op:'start',expectedRevision:0})).json();assert.ok(start.ok);assert.equal((await req(path,'fixture-national')).status,409);
 const next=await(await ok(n+'/api','fixture-national',{id:'combined-national-step',op:'step',expectedRevision:1})).json();assert.ok(next.ok);assert.equal(next.receipt.completedDistricts,1);assert.equal(next.receipt.educationPolicy,'synthetic-national-learning-v2');assert.equal((await req(path,'fixture-national')).status,409);
 assert.equal((await(await ok(c,'fixture-recruiter')).json()).pilot.assigned,1);
 assert.equal((await f.prepare('SELECT version FROM society_world').first()).version,494);assert.equal((await f.prepare('SELECT sum(balance) b FROM users').first()).b,0);
 assert.equal((await f.prepare("SELECT count(*) n FROM sqlite_master WHERE name LIKE 'pop_%'").first()).n,0);
 for(const db of Object.keys(dbs).filter(k=>!['XILE_DB','POP_NATIONAL_DB','POP_CATALOG_STAFFING_DB'].includes(k)))assert.equal((await(await mf.getD1Database(db)).prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND lower(name) NOT LIKE 'sqlite_%' AND lower(name) NOT IN ('_cf_kv','_cf_metadata')").first()).n,0);
 console.log(JSON.stringify({exactMain:man.candidateHash,actualA2:true,moduleCount:modules.length,preservedOldAux:5,fixtureBindingCount:52,physicalD1Count:9,seed:actualSeed,catalogIdentities:14,scopeFailClosed:true,disjointAccounts:true,actualQualifiedRecommendationsBeforeHire:11,afterHire:after.projectedPlacements,readOnlyReceipts:0,actualCatalogHires:1,actualNationalSteps:1,partialNationalPassRejected:true,formalWrites:0,otherSixD1Untouched:true,allThreeRoutes:true}));
}finally{await mf.dispose()}
