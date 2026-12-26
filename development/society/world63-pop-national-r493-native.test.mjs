// Exact packed main host + signed-session fixture, not official account QA.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {fileURLToPath,pathToFileURL} from 'node:url';
import {prepareNationalD1Seed,bootstrapPermit,nationalPilot,epoch} from './world63-pop-national-d1.mjs';
const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href);
const hash=x=>createHash('sha256').update(x).digest('hex'),head=process.env.NATIONAL_MAIN,baseline=process.env.NATIONAL_PRIOR_MAIN,baseDir=process.env.NATIONAL_AUX,runtime=process.env.NATIONAL_RUNTIME;
const expected={
 'worker.js':'94e6bcbdfb162128e76084817231b2cbbd7f00cc2aab1b1897c6d287f11d3208',
 'pop-pilot-runtime.mjs':'0c523b87806b466bb3d2266887cfeb465db5e31d1a041a83c877ab2ba3f56803',
 'pop-retail-pilot-runtime.mjs':'bafb9515349e165291d41c397690e87177c732599d7ed5d600b0fecf584f141c',
 'pop-service-pilot-runtime.mjs':'b75ab454bd50ba5b6de41c10469e416e1abba01686db0af837e9c45f3ed34eb5',
 'pop-lifecycle-pilot-runtime.mjs':'c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035',
 'pop-named-market-runtime.mjs':'385ebef1ae9becbf3b7e5f912eff68d6734640e552c9e23468395d2d06a8baf8',
 'pop-national-runtime.mjs':'c15034a59602231443c866a8591dafa4511a27d4b939a2ab63cc4fbff59d51ce'
};
const original=readFileSync(baseline,'utf8'),main=readFileSync(head,'utf8');
assert.equal(hash(original),'d71b9c55e1d68f74a075590cc0145cc491bdda328a8a48ee965c914d84ef1962');
const patch=main.match(/if\(\["\/occupation-national-pilot".*?独立全国人口试点暂不可用。",503\)\}\}/s)?.[0];
assert.ok(patch);assert.equal(main.replace(patch,''),original);
assert.equal(main.match(/async function A2\(.+?async function Bc/s)?.[0],original.match(/async function A2\(.+?async function Bc/s)?.[0]);
const modules={};
for(const [name,h] of Object.entries(expected)){
 const contents=readFileSync(name==='worker.js'?head:name==='pop-national-runtime.mjs'?runtime:baseDir+'/'+name,'utf8');assert.equal(hash(contents),h,name);if(name==='pop-national-runtime.mjs')assert.ok(!contents.includes('initializeNationalD1')&&!contents.includes('seed-incomplete-or-existing'));modules[name]={type:'esm',contents};
}
test('exact R493+national route native Workerd, actual A2 cookie, all five auxiliary modules untouched', {timeout:120000}, async t=>{
 const db=n=>({type:'d1',id:'66666666-6666-4666-8666-66666666666'+n,dev:{remote:false}}),txt=value=>({type:'text',value});
 const bindings={POP_NATIONAL_DB:db(1),XILE_DB:db(2),POP_PILOT_DB:db(3),POP_SERVICE_PILOT_DB:db(4),POP_LIFECYCLE_DB:db(5),
  WORLD63_POP_NATIONAL_ACTIVE:txt('isolated-national-pop-v1'),WORLD63_POP_NATIONAL_ID:txt(nationalPilot),WORLD63_POP_NATIONAL_EPOCH:txt(epoch),WORLD63_POP_NATIONAL_UID:txt('qa'),
  SOCIETY:txt('enabled'),WORLD63_OWNER_ROLLOUT:txt('owner-approved-v1'),WORLD63_DUAL_PHASE:txt('cutover-v1'),WORLD_CLOCK:{type:'worker',worker:'qa-clock',dev:{remote:false}}};
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{name:'host-test',compatibilityDate:'2025-04-01',manifest:{mainModule:'worker.js',modules},env:bindings}},
 {config:{name:'qa-clock',compatibilityDate:'2025-04-01',manifest:{mainModule:'clock.mjs',modules:{'clock.mjs':{type:'esm',contents:'export default {fetch(){return Response.json({ok:true,worldMs:1804568300000,serverMs:1798211063492,paused:false,rate:1.5,protocol:"world63-dual-phase-v1",motionMs:36754492623,revision:3,offsetMinutes:480})}}'}}}}}]});t.after(()=>mf.dispose());
 const f=await mf.getD1Database('XILE_DB','host-test'),d=await mf.getD1Database('POP_NATIONAL_DB','host-test');
 await f.batch([f.prepare('CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT NOT NULL COLLATE NOCASE UNIQUE,password_salt TEXT NOT NULL,password_hash TEXT NOT NULL,balance INTEGER NOT NULL,created_at TEXT NOT NULL)'),
 f.prepare('CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires_at TEXT NOT NULL,created_at TEXT NOT NULL)'),
 f.prepare('CREATE TABLE society_world(version INTEGER)'),f.prepare('INSERT INTO society_world VALUES(493)'),
 ...['qa','other','expired'].map(uid=>f.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').bind(uid,uid+'-fixture','fixture','fixture',0,'2000-01-01')),
 ...['qa','other','expired'].map(uid=>f.prepare('INSERT INTO sessions VALUES(?,?,?,?)').bind(hash('fixture-cookie-'+uid),uid,uid==='expired'?'2001-01-01':'2099-01-01','2000-01-01'))]);
 const schema=readFileSync(new URL('./world63-pop-national-d1.sql',import.meta.url),'utf8').split(/^-- statement\s*$/m).map(s=>s.trim()).filter(Boolean);
 await d.batch(schema.map(x=>d.prepare(x)));const seed=prepareNationalD1Seed(bootstrapPermit);
 await d.prepare('INSERT INTO nb_meta VALUES(1,?,?,0,0,0,296,?)').bind(nationalPilot,epoch,JSON.stringify(seed.manifest)).run();
 for(let i=0;i<296;i+=8)await d.batch(seed.shards.slice(i,i+8).map((x,j)=>d.prepare('INSERT INTO nb_district VALUES(?,?,?,?,?,?,?)').bind(i+j,x.city,x.districtId,0,0,JSON.stringify(x.state),JSON.stringify({population:x.state.career.groups[0].population,counts:x.state.career.groups[0].counts,cohorts:x.state.career.cohorts.length}))));
 await d.prepare('UPDATE nb_meta SET ready=1 WHERE (SELECT count(*) FROM nb_district)=296').run();
 const w=await mf.getWorker('host-test'),base='https://xn--fjqs1p.shop',path='/occupation-national-pilot';
 const request=(who,s='',q=null,origin=base)=>mf.dispatchFetch(base+path+s,{method:q?'POST':'GET',headers:{...(who?{cookie:'__Host-xile_session=fixture-cookie-'+who}:{}),...(q?{origin,'content-type':'application/json'}:{})},...(q?{body:JSON.stringify(q)}:{})});
 for(const who of [null,'other','expired','invalid'])for(const suffix of ['','/api','/panel.js']){const r=await request(who,suffix);assert.ok([403,404].includes(r.status),JSON.stringify({who,suffix,status:r.status,body:(await r.text()).slice(0,200)}));}
 for(const sub of ['', '/panel.js']){const r=await request('qa',sub);assert.equal(r.status,200,(await r.text()).slice(0,300))}
 const initial=await (await request('qa','/api')).json();assert.deepEqual([initial.revision,initial.year,initial.completedDistricts,initial.population],[0,0,296,25000000]);assert.equal(initial.education.coverageDistricts,0);assert.equal(initial.education.counts,null);assert.equal((await d.prepare('SELECT count(*) n FROM nb_event').first()).n,0);
 const q={id:'exact-host-begin',op:'start',expectedRevision:0};assert.ok([403,404].includes((await request('other','/api',q)).status));assert.equal((await request('qa','/api',q,'https://else.invalid')).status,403);
 {const r=await request('qa','/api',q);assert.equal(r.status,200,JSON.stringify({body:await r.text()}))}
 const step={id:'exact-host-step',op:'step',expectedRevision:1};const result=await (await request('qa','/api',step)).json();assert.ok(result.ok);assert.equal(result.receipt.completedDistricts,1);assert.equal(result.receipt.educationPolicy,'synthetic-national-learning-v2');assert.ok(result.receipt.learning.experienceCredits>0);
 assert.equal((await (await request('qa','/api',step)).json()).replay,true);
 const after=await (await request('qa','/api')).json();assert.deepEqual([after.revision,after.year,after.completedDistricts,after.population],[2,1,1,25000000]);assert.equal(after.education.coverageDistricts,1);assert.equal(after.education.complete,false);
 assert.equal((await f.prepare('SELECT version FROM society_world').first()).version,493);assert.equal((await f.prepare('SELECT sum(balance) b FROM users').first()).b,0);
 const other=await mf.getD1Database('POP_LIFECYCLE_DB','host-test');assert.equal((await other.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND lower(name) NOT LIKE 'sqlite_%' AND lower(name) NOT IN ('_cf_kv','_cf_metadata')").first()).n,0);
 console.log(JSON.stringify({exactMain:expected['worker.js'],unchangedAux:5,initial:{revision:initial.revision,population:initial.population,cohorts:initial.cohorts},after:{revision:after.revision,population:after.population,cohorts:after.cohorts,districts:after.completedDistricts},auth:'actual A2 signed-cookie hash fixture',formalFixtureUntouched:true}));
 if(process.env.NATIONAL_BROWSER_QA){
  const {spawn}=await import('node:child_process');const origin=String(await mf.ready).replace(/\/$/,'');
  const exit=await new Promise((resolve,reject)=>{const child=spawn('python',[fileURLToPath(new URL('./world63-pop-national-r493-panel.browser.py',import.meta.url)),origin],{stdio:'inherit'});child.on('error',reject);child.on('exit',resolve)});assert.equal(exit,0);
 }
});
