// Real Workerd, native D1, actual compiled R473 main and unchanged teacher
// artifact, separate service runtime. All DB IDs below are localhost-only.
// Run: CITY_NATIONAL=1 MINIFLARE_PACKAGE=<installed local module> 
// XILE_SERVICE_MAIN=<absolute candidate Worker> XILE_SERVICE_TEACHER=<teacher>
// XILE_SERVICE_RUNTIME=<service module> node --test <this file>
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {prepareServicePilot,bootstrapApprovedOccupationServicePilot,approvedServicePilotBootstrap} from './world63-occupation-service-pilot-bootstrap.mjs';
import {prepareTrialCity2Bootstrap,approvedTrialCity2Bootstrap,bootstrapTrialCity2Identities} from './world63-occupation-trial-city2-bootstrap.mjs';
import {initializeD1OccupationPilot} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {occupationCapacityPlan} from './world63-occupation-roster.mjs';
import {pilotEconomyPlan} from './world63-career-pilot.mjs';
const paths=[process.env.XILE_SERVICE_MAIN,process.env.XILE_SERVICE_TEACHER,process.env.XILE_SERVICE_RUNTIME],run=paths.every(Boolean),base='https://isolated-world63-service.invalid';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bound={formal:'qa-local-formal',teacher:'qa-local-teacher',clinic:'qa-local-clinic',cleaning:'qa-local-cleaning',ordinary:'qa-local-ordinary',expired:'qa-local-expired'};
const tokens=Object.fromEntries(Object.keys(bound).map(k=>[k,'synthetic-local-cookie-'+k+'-not-an-actual-session']));
const schemas=['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql'];
const moduleName='pop-service-pilot-runtime.mjs';
function split(text){const p=spawnSync('python3',['-c',`import sys,sqlite3,json\ns=sys.stdin.read();start=0;r=[]\nfor i,c in enumerate(s):\n if c==';' and sqlite3.complete_statement(s[start:i+1]):r.append(s[start:i+1].strip());start=i+1\nif any(x.strip() and not x.strip().startswith('--') for x in s[start:].splitlines()):raise ValueError('incomplete SQL')\nprint(json.dumps(r))`],{input:text,encoding:'utf8'});if(p.status!==0)throw Error(p.stderr);return JSON.parse(p.stdout)}
const install=async(db,files)=>{for(const f of files){const txt=readFileSync(new URL('./'+f,import.meta.url),'utf8');await db.batch(split(txt).map(s=>db.prepare(s)));}};
const marker=async(db,scope)=>db.batch([db.prepare('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL)'),db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(scope.pilotId,scope.epoch,scope.mode)]);
const rowCount=async(db,t)=>(await db.prepare('SELECT count(*) n FROM '+t).first()).n;
const rawBody=async db=>(await db.prepare('SELECT body FROM pop_pilot_economy_head').first()).body;
const snapshot=async(db,tables)=>Object.fromEntries(await Promise.all(tables.map(async table=>[table,sha(JSON.stringify((await db.prepare('SELECT * FROM '+table+' ORDER BY rowid').all()).results))])));
const kindPath=k=>'/api/world/world63/pop-service-pilot/'+k;
async function makeService(db,kind){const m=prepareServicePilot(kind);assert.ok(m.ok,JSON.stringify(m.reason));await marker(db,m.scope);await install(db,[...schemas,'world63-occupation-'+kind+'-pilot.sql']);const b=await bootstrapApprovedOccupationServicePilot(db,kind,{approved:true,kind,proofId:'isolated-workerd-boot',...m.scope,selection:m.selection},approvedServicePilotBootstrap);assert.ok(b.ok,JSON.stringify(b));return m;}
async function makeTeacher(db){
 const prepared=prepareTrialCity2Bootstrap();assert.ok(prepared.ok);await marker(db,prepared.scope);await install(db,schemas);
 await db.prepare('INSERT INTO pop_pilot_duty_head VALUES(?,?,?,?,?,?)').bind(prepared.scope.epoch,'private-pop-duty-d1-v1',1,1,Date.UTC(2026,11,24,23,30),0).run();
 const boot=await bootstrapTrialCity2Identities(db,approvedTrialCity2Bootstrap);assert.ok(boot.ok,JSON.stringify(boot));const plan=pilotEconomyPlan(occupationCapacityPlan(),boot.pilot);assert.ok(plan);
 const result=await initializeD1OccupationPilot(db,{requestedScope:occupationEconomyScope,pilotId:prepared.scope.pilotId,epoch:prepared.scope.epoch,plan,serverPrincipal:prepared.manifest.principal,seed:boot.economySeed});assert.ok(result.ok,JSON.stringify(result));
 return prepared;
}
function envBindings(active=true){const db=(id)=>({type:'d1',id,dev:{remote:false}}),txt=value=>({type:'text',value});
 const e={XILE_DB:db('11111111-1111-4111-8111-111111111118'),POP_PILOT_DB:db('22222222-2222-4222-8222-222222222228'),POP_CLINIC_PILOT_DB:db('33333333-3333-4333-8333-333333333338'),POP_CLEANING_PILOT_DB:db('44444444-4444-4444-8444-444444444448'),WORLD_CLOCK:{type:'worker',worker:'qa-clock',dev:{remote:false}},
  SOCIETY:txt('enabled'),WORLD63_OWNER_ROLLOUT:txt('owner-approved-v1'),WORLD63_DUAL_PHASE:txt('cutover-v1'),WORLD63_POP_PILOT_ACTIVE:txt('isolated-nonplayer-v1'),WORLD63_POP_PILOT_ID:txt('trial-city2'),WORLD63_POP_PILOT_EPOCH:txt('synthetic.pop.city2.v1'),WORLD63_POP_PILOT_UID:txt(bound.teacher)};
 for(const [kind,id,epoch] of [['CLINIC','trial-clinic-city1','synthetic.pop.clinic.city1.v1'],['CLEANING','trial-cleaning-city1','synthetic.pop.cleaning.city1.v1']]){
  if(active)e['WORLD63_POP_'+kind+'_ACTIVE']=txt('isolated-nonplayer-v1');e['WORLD63_POP_'+kind+'_ID']=txt(id);e['WORLD63_POP_'+kind+'_EPOCH']=txt(epoch);e['WORLD63_POP_'+kind+'_UID']=txt(bound[kind.toLowerCase()]);
 }
 return e;
}
function opts(modules,active=true){return {host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{name:'qa-app',compatibilityDate:'2025-04-01',manifest:{mainModule:'worker.js',modules},env:envBindings(active)}},{config:{name:'qa-clock',compatibilityDate:'2025-04-01',manifest:{mainModule:'clock.mjs',modules:{'clock.mjs':{type:'esm',contents:'export default {fetch(){return Response.json({ok:true,worldMs:1804568300000,serverMs:1798211063492,paused:false,rate:1.5,protocol:"world63-dual-phase-v1",motionMs:36754492623,revision:3,offsetMinutes:480})}}'}}}}}]};}
function command(action,requestId,selection){return {action,requestId,selection}}
async function client(worker,who,path,body=null,h={}){const headers={'X-Xile-Map-Mode':'national-63',...(who?{cookie:'__Host-xile_session='+tokens[who]}:{}),...(body?{'Content-Type':'application/json',origin:base}:{}),...h};return worker.fetch(base+path,{method:body?'POST':'GET',headers,...(body?{body:JSON.stringify(body)}:{})});}
async function value(r,want=200){let j;try{j=await r.json()}catch(e){throw Error('non-json '+r.status+' '+e.message)}assert.equal(r.status,want,JSON.stringify(j).slice(0,500));return j;}
async function page(worker,who,path,expected){const r=await client(worker,who,path,null,{accept:'text/html'});assert.equal(r.status,200);const html=await r.text(),csp=r.headers.get('Content-Security-Policy');const marker=html.match(/data-world63-pop-service-pilot="(clinic|cleaning)"/g)??[];if(expected){assert.deepEqual(marker,[`data-world63-pop-service-pilot="${expected}"`]);assert.ok(csp.includes(base+kindPath(expected)),csp);assert.ok(!csp.includes(base+kindPath(expected==='clinic'?'cleaning':'clinic')));}else{assert.equal(marker.length,0);assert.ok(!csp.includes(kindPath('clinic'))&&!csp.includes(kindPath('cleaning')),csp);}return {csp,html};}
async function validateWorkerService(worker,kind,m,db){
 let serial=0;
 const request=async action=>value(await client(worker,kind,kindPath(kind),command(action,kind+'_request_'+String(++serial).padStart(8,'0'),m.selection)));
 const read=async()=>value(await client(worker,kind,kindPath(kind)));
 const at=await read();assert.ok(at.ok,JSON.stringify(at));assert.deepEqual(at.capabilities,['seek-work']);
 const seek=command('seek-work',kind+'_seek_approved_1001',m.selection);assert.ok((await value(await client(worker,kind,kindPath(kind),seek))).ok);
 assert.equal((await value(await client(worker,kind,kindPath(kind),seek))).replayed,true);assert.equal(await rowCount(db,'pop_pilot_economy_receipts'),1);
 let r=await request('start-commute');assert.ok(r.ok,JSON.stringify(r));let v=r.scene;
 for(let i=0;i<120&&v.phase!=='arrived';i++){r=await request('advance-commute');assert.ok(r.ok,JSON.stringify(r));v=r.scene;}
 assert.equal(v.phase,'arrived');assert.equal(v.waitingForShift,true);assert.equal((await request('check-in')).ok,false);
 for(let i=0;i<20&&v.waitingForShift;i++){r=await request('wait-for-shift');assert.ok(r.ok,JSON.stringify(r));v=r.scene;}
 assert.equal(v.scheduledNow,true);const check=await request('check-in');if(!check.ok){const current=await read();assert.equal(current.scene.confirmedOnDuty,true,JSON.stringify({check,current}));}else assert.equal(check.scene.confirmedOnDuty,true);
 assert.equal(await rowCount(db,'pop_pilot_duty_receipt'),1);
 if(kind==='clinic'){
  assert.equal((await request('care')).ok,false);r=await request('patient-start');assert.ok(r.ok,JSON.stringify(r));
  for(let i=0;i<120&&r.clinic.patient.phase!=='arrived';i++){r=await request('patient-step');assert.ok(r.ok,JSON.stringify(r));}
  const before=await read();assert.deepEqual(before.capabilities,['care']);const care=command('care','clinic_care_exact_1001',m.selection);
  const first=await value(await client(worker,kind,kindPath(kind),care));assert.ok(first.ok,JSON.stringify(first));assert.deepEqual([first.clinic.patient.health,first.clinic.patient.balance,first.clinic.unit.cash],[85,88,12]);
  const replay=await value(await client(worker,kind,kindPath(kind),care));assert.equal(replay.clinic.replayed,true);assert.equal(await rowCount(db,'pop_pilot_duty_receipt'),2);
  const next=await request('care');assert.ok(next.ok,JSON.stringify(next));r=await read();assert.deepEqual(r.capabilities,[]);assert.equal(r.clinic.unit.stock,0);assert.equal(r.clinic.unit.cash,24);return {kind,walkedMetres:v.walkedMetres,careCount:2,cash:r.clinic.unit.cash,receipts:await rowCount(db,'pop_pilot_duty_receipt')};
 }
 r=await request('cleaning-start');assert.ok(r.ok,JSON.stringify(r));for(let i=0;i<40&&r.cleaning.worker.phase!=='cleaning-ready';i++){r=await request('cleaning-walk');assert.ok(r.ok,JSON.stringify(r));}
 for(let i=0;i<3;i++){r=await request('cleaning-clean');assert.ok(r.ok,JSON.stringify(r));}
 r=await read();assert.deepEqual([r.cleaning.job.dirt,r.cleaning.job.clothCharges,r.cleaning.job.wasteHeld],[0,0,60]);assert.equal((await request('cleaning-dispose')).ok,false);
 r=await request('cleaning-return');assert.ok(r.ok,JSON.stringify(r));for(let i=0;i<40&&r.cleaning.worker.phase!=='disposal-ready';i++){r=await request('cleaning-return-walk');assert.ok(r.ok,JSON.stringify(r));}
 const dispose=command('cleaning-dispose','cleaning_dispose_exact_1001',m.selection);r=await value(await client(worker,kind,kindPath(kind),dispose));assert.ok(r.ok,JSON.stringify(r));assert.equal(r.cleaning.job.completed,true);assert.equal((await value(await client(worker,kind,kindPath(kind),dispose))).cleaning.replayed,true);
 r=await read();assert.deepEqual(r.capabilities,[]);assert.equal(r.cleaning.job.wasteCollected,60);return {kind,walkedMetres:v.walkedMetres,wasteCollected:60,receipts:await rowCount(db,'pop_pilot_duty_receipt')};
}

test('actual Workerd R473 compiled main, additional lazy service module, real cookies, two realms and unchanged teacher', {skip:!run,timeout:600000},async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href);
 const modules={'worker.js':{type:'esm',contents:readFileSync(paths[0],'utf8')},'pop-pilot-runtime.mjs':{type:'esm',contents:readFileSync(paths[1],'utf8')},[moduleName]:{type:'esm',contents:readFileSync(paths[2],'utf8')}};
 assert.equal(sha(modules['pop-pilot-runtime.mjs'].contents),process.env.XILE_SERVICE_TEACHER_EXPECTED_SHA??'5877b46cbf87e6854cb2ac1128f194211e453b00ff5df9b3c4ecac749c37f40d');
 if(process.env.XILE_SERVICE_RUNTIME_EXPECTED_SHA)assert.equal(sha(modules[moduleName].contents),process.env.XILE_SERVICE_RUNTIME_EXPECTED_SHA);
 console.log(JSON.stringify({main:sha(modules['worker.js'].contents),teacher:sha(modules['pop-pilot-runtime.mjs'].contents),service:sha(modules[moduleName].contents),nativeWorkerd:true}));
 const mf=new Miniflare(opts(modules));t.after(()=>mf.dispose());
 const [formal,teacher,clinic,cleaning]=await Promise.all(['XILE_DB','POP_PILOT_DB','POP_CLINIC_PILOT_DB','POP_CLEANING_PILOT_DB'].map(n=>mf.getD1Database(n,'qa-app')));
 await formal.batch([formal.prepare('CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT NOT NULL COLLATE NOCASE UNIQUE,password_salt TEXT NOT NULL,password_hash TEXT NOT NULL,balance INTEGER NOT NULL,created_at TEXT NOT NULL)'),formal.prepare('CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires_at TEXT NOT NULL,created_at TEXT NOT NULL)'),formal.prepare('CREATE TABLE society_world(version INTEGER)'),formal.prepare('INSERT INTO society_world VALUES(4870)'),formal.prepare('CREATE TABLE bank_canary(n INTEGER)'),formal.prepare('INSERT INTO bank_canary VALUES(777)')]);
 const inserts=[];for(const who of ['teacher','clinic','cleaning','ordinary','expired']){inserts.push(formal.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').bind(bound[who],'synthetic-'+who,'fixture','fixture',0,'2000-01-01'));inserts.push(formal.prepare('INSERT INTO sessions VALUES(?,?,?,?)').bind(sha(tokens[who]),bound[who],who==='expired'?'2000-01-01':'2099-01-01','2000-01-01'));}await formal.batch(inserts);
 const [doc,clean,teach]=await Promise.all([makeService(clinic,'clinic'),makeService(cleaning,'cleaning'),makeTeacher(teacher)]);
 const app={fetch:(url,init)=>mf.dispatchFetch(url,init)};
 const formalBefore=await snapshot(formal,['users','sessions','society_world','bank_canary']),teachTables=['pop_pilot_meta','pop_pilot_economy_head','pop_pilot_economy_receipts','pop_pilot_duty_head','pop_pilot_duty_receipt','pop_pilot_scene_state','pop_pilot_scene_receipts'],teacherBefore=await snapshot(teacher,teachTables);
 const teacherR=await value(await client(app,'teacher','/api/world/world63/pop-pilot'));assert.ok(teacherR.pilot?.ok,JSON.stringify(teacherR).slice(0,1000));
 await page(app,'clinic','/open-world?pop-clinic-pilot=1','clinic');await page(app,'cleaning','/open-world?pop-cleaning-pilot=1','cleaning');
 for(const [who,url] of [['ordinary','/open-world?pop-clinic-pilot=1'],['clinic','/open-world?pop-cleaning-pilot=1'],['cleaning','/open-world?pop-clinic-pilot=1'],['clinic','/open-world'],['clinic','/open-world?pop-clinic-pilot=1&pop-cleaning-pilot=1'],['clinic','/open-world?pop-clinic-pilot=1&pop-clinic-pilot=1'],['clinic','/open-world?pop-clinic-pilot=1&pop-pilot=1'],['clinic','/open-world?pop-service-pilot=1']])await page(app,who,url,null);
 const originalTeacherPage=await page(app,'teacher','/open-world?pop-pilot=1',null);assert.ok(originalTeacherPage.csp.includes(base+'/api/world/world63/pop-pilot'));
 for(const [who,kind] of [[null,'clinic'],['ordinary','clinic'],['expired','clinic'],['teacher','clinic'],['cleaning','clinic'],['clinic','cleaning']]){const g=await client(app,who,kindPath(kind),null,{'x-fixture-auth':bound[kind]}),p=await client(app,who,kindPath(kind),command('seek-work','invalid_auth_seek_001',kind==='clinic'?doc.selection:clean.selection));let detail='';if(g.status!==404||p.status!==404)detail=(await p.clone().text()).slice(0,200);console.log(JSON.stringify({unauthorizedWho:who,kind,get:g.status,post:p.status,detail}));assert.equal(g.status,404);assert.equal(p.status,404,detail);}
 assert.equal((await client(app,'clinic','/api/world/world63/pop-service-pilot')).status,404);
 assert.equal((await client(app,'clinic',kindPath('clinic')+'?kind=cleaning')).status,400);
 assert.equal((await client(app,'clinic',kindPath('clinic'),{...command('seek-work','bad_role_body_0001',doc.selection),kind:'cleaning'})).status,400);
 assert.equal((await client(app,'clinic',kindPath('clinic'),command('seek-work','forged_origin_0001',doc.selection),{origin:'https://outside.invalid'})).status,403);
 assert.equal(await rowCount(clinic,'pop_pilot_economy_receipts'),0);assert.equal(await rowCount(cleaning,'pop_pilot_economy_receipts'),0);
 for(const asset of ['/world63-assets/city2d-society.js','/world63-assets/city2d-occupation-service-pilot.js','/world63-assets/city2d-occupation-clinic-pilot.js','/world63-assets/city2d-occupation-cleaning-pilot.js']){const r=await client(app,'clinic',asset);assert.equal(r.status,200,asset);assert.match(r.headers.get('Cache-Control'),/no-store/);console.log('asset',asset,sha(Buffer.from(await r.arrayBuffer())))}
 console.log('actual Workerd two explicit page CSP/marker and existing teacher scope passed');
 if(process.env.XILE_SERVICE_GATE_ONLY!=='1'){
  const results=await Promise.all([validateWorkerService(app,'clinic',doc,clinic),validateWorkerService(app,'cleaning',clean,cleaning)]);
  console.log(JSON.stringify({nativeServices:results,formalWrites:0}));
 }
 assert.deepEqual(await snapshot(formal,['users','sessions','society_world','bank_canary']),formalBefore);assert.deepEqual(await snapshot(teacher,teachTables),teacherBefore);
 const teacherAfter=await value(await client(app,'teacher','/api/world/world63/pop-pilot'));assert.deepEqual(teacherAfter,teacherR);
 // Default-off invalidates page marker/CSP and actions without modifying DB.
 await mf.setOptions(opts(modules,false));const disabled={fetch:(url,init)=>mf.dispatchFetch(url,init)};
 await page(disabled,'clinic','/open-world?pop-clinic-pilot=1',null);assert.equal((await client(disabled,'clinic',kindPath('clinic'))).status,404);assert.equal((await client(disabled,'cleaning',kindPath('cleaning'))).status,404);
 console.log('default-off actual Workerd exact page and route denied; ordinary/teacher/formal unchanged');
});
