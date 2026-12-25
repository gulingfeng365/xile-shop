// Run only after both reproducible bundles from the SAME verified candidate HEAD exist:
// POP_PILOT_RUNTIME_BUNDLE=/tmp/pop-runtime.mjs POP_PILOT_BOOTSTRAP_BUNDLE=/tmp/pop-boot.mjs node --test tools/world63-occupation-pilot-bundle.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const runtimePath=process.env.POP_PILOT_RUNTIME_BUNDLE,bootPath=process.env.POP_PILOT_BOOTSTRAP_BUNDLE;
assert.ok(runtimePath&&bootPath,'both explicit bundle artifacts required');
const manifestFor=p=>{const m=JSON.parse(readFileSync(p+'.manifest.json','utf8'));
 assert.equal(m.sha256,createHash('sha256').update(readFileSync(p)).digest('hex'));assert.equal(m.nationalCompileFlag,'CITY_NATIONAL=1');
 assert.deepEqual(m.externalImports,[]);return m};
const runtimeBuild=manifestFor(runtimePath),bootstrapBuild=manifestFor(bootPath);
assert.equal(runtimeBuild.git,bootstrapBuild.git);assert.equal(runtimeBuild.buildTarget,'runtime');assert.equal(bootstrapBuild.buildTarget,'bootstrap');
assert.equal(runtimeBuild.format,'world63-pilot-worker-build-v2');assert.ok(runtimeBuild.manifestGeneration);
assert.equal(typeof runtimeBuild.enableAcademicPayroll,'boolean');assert.equal(bootstrapBuild.enableAcademicPayroll,false);
if(process.env.POP_PILOT_REQUIRE_ACADEMIC==='1')assert.equal(runtimeBuild.enableAcademicPayroll,true);
else if(process.env.POP_PILOT_REQUIRE_ACADEMIC==='0')assert.equal(runtimeBuild.enableAcademicPayroll,false);
const compiledManifest=runtimeBuild.generatedInputs['<define:__XILE_POP_RUNTIME_MANIFEST__>'];
assert.equal(createHash('sha256').update(compiledManifest).digest('hex'),runtimeBuild.manifestGeneration.embeddedManifestSHA256);
assert.equal(JSON.parse(compiledManifest).sourceRef.worldVersion,3086);
delete process.env.CITY_NATIONAL;
const [runtime,boot]=await Promise.all([runtimePath,bootPath].map(p=>import(pathToFileURL(resolve(p)).href)));
const schema1=readFileSync(new URL('../development/society/world63-occupation-pilot-identity-d1.sql',import.meta.url),'utf8');
const schema2=readFileSync(new URL('../development/society/world63-occupation-economy-pilot.sql',import.meta.url),'utf8');
const schema3=readFileSync(new URL('../development/society/world63-occupation-duty-d1.sql',import.meta.url),'utf8');
const schema4=readFileSync(new URL('../development/society/world63-occupation-pilot-scene.sql',import.meta.url),'utf8');
function sqliteD1(sql){
 const bound=(query,args)=>{
  const stmt=sql.prepare(query),p=/\?\d/.test(query)?[Object.fromEntries(args.map((v,i)=>[String(i+1),v]))]:args;
  return {async first(){return stmt.get(...p)??null},async all(){return {success:true,results:stmt.all(...p)}},
    async run(){return {success:true,meta:{changes:Number(stmt.run(...p).changes)}}}};
 };
 return {prepare(query){return {bind(...args){return bound(query,args)}}},async batch(stmts){
  sql.exec('BEGIN IMMEDIATE');try{const out=[];for(const s of stmts)out.push(await s.run());sql.exec('COMMIT');return out}
  catch(e){sql.exec('ROLLBACK');throw e}
 }};
}
test('compiled operator bootstrap + Worker gateway: exact mapped residents, one real pilot teacher placement, no production or identity leak',async t=>{
 assert.deepEqual(runtime.occupationPilotBuildScope(),{formal:false,scope:'isolated-world63-occupation-roster-v1',cities:63,districts:296,population:25000000});
 const pre=boot.prepareTrialCity2Bootstrap();assert.ok(pre.ok,pre.reason);
 assert.deepEqual(runtime.readTrialCity2ApprovedConfig(),pre.manifest);
 assert.equal(pre.scope.pilotId,'trial-city2');assert.equal(pre.proofs.length,2);
 assert.ok(pre.warning.includes('D04'));assert.equal(pre.physicalMapWorksite.candidateBoundary.districtId,'YD-XL-03-D01');
 const sql=new DatabaseSync(':memory:'),real=new DatabaseSync(':memory:');t.after(()=>{sql.close();real.close()});
 sql.exec("PRAGMA foreign_keys=ON;CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL CHECK(mode='isolated-nonplayer-v1'));");
 sql.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(pre.scope.pilotId,pre.scope.epoch,pre.scope.mode);sql.exec(schema1);sql.exec(schema2);sql.exec(schema3);sql.exec(schema4);
 sql.prepare('INSERT INTO pop_pilot_duty_head VALUES(?,?,?,?,?,?)').run(pre.scope.epoch,'private-pop-duty-d1-v1',1,1,Date.UTC(2026,11,25,1),0);
 real.exec("CREATE TABLE players_canary(balance INTEGER); INSERT INTO players_canary VALUES(777);");
 const db=sqliteD1(sql),actual=sqliteD1(real);
 assert.equal((await boot.bootstrapTrialCity2Identities(db,null)).reason,'bootstrap-not-authorized');
 const admitted=await boot.bootstrapTrialCity2Identities(db,boot.approvedTrialCity2Bootstrap);assert.ok(admitted.ok,admitted.reason);
 assert.equal(admitted.identityEnrollments,2);
 const ready=await boot.initializeD1OccupationPilot(db,{requestedScope:'isolated-world63-occupation-economy-v1',
   ...pre.scope,plan:boot.pilotEconomyPlan(boot.occupationCapacityPlan(),admitted.pilot),seed:admitted.economySeed});
 assert.ok(ready.ok,ready.reason);
 const manifest={...pre.scope,syntheticOnly:true,formal:false,localIds:pre.proofs.map(p=>p.localId),policy:pre.manifest};
 let authCalls=0,pilotReads=0;
 const gateway=runtime.createTrialCity2OccupationPilotGateway({authorize:req=>{authCalls++;return req.headers.get('X-isolated-fixture')}});
 const wrappedDb={...db,prepare(q){pilotReads++;return db.prepare(q)}};
 const url='https://isolated.invalid/api/world/world63/pop-pilot',uid='pilot-test-uid',env={XILE_DB:actual,POP_PILOT_DB:wrappedDb,
   WORLD63_POP_PILOT_ACTIVE:pre.scope.mode,WORLD63_POP_PILOT_ID:pre.scope.pilotId,
   WORLD63_POP_PILOT_EPOCH:pre.scope.epoch,WORLD63_POP_PILOT_UID:uid};
 const call=(method='GET',body,patch={},headers={})=>gateway(new Request(url,{method,headers:{'X-isolated-fixture':uid,
   'X-Xile-Map-Mode':'national-63',origin:'https://isolated.invalid','content-type':'application/json',...headers},
   ...(body?{body:JSON.stringify(body)}:{})}),{...env,...patch});
 assert.equal((await call('GET',null,{WORLD63_POP_PILOT_ACTIVE:'off'})).status,404);
 assert.equal((await call('GET',null,{POP_PILOT_DB:actual})).status,404);
 assert.equal(authCalls,0);assert.equal(pilotReads,0);
 assert.equal((await call('GET',null,{}, {'X-isolated-fixture':'wrong'})).status,404);
 assert.equal(authCalls,1);assert.equal(pilotReads,0);
 assert.equal((await call('GET',null,{}, {'X-Xile-Map-Mode':'regional'})).status,403);
 assert.equal(authCalls,1);assert.equal(pilotReads,0);
 const measuredRead=async()=>{const mark=process.cpuUsage(),start=performance.now(),response=await call();const cpu=process.cpuUsage(mark);return {response,wallMs:performance.now()-start,cpuMs:(cpu.user+cpu.system)/1000}};
 const cold=await measuredRead(),firstRead=cold.response;assert.equal(firstRead.headers.get('X-Xile-Pilot-Manifest'),'embedded-build-v1');
 let view=(await firstRead.json()).pilot;assert.ok(view.ok,view.reason);assert.equal(authCalls,2);
 if(process.env.POP_PILOT_RESOURCE_BENCH==='1'){
  const warm=[];for(let i=0;i<3;i++){const v=await measuredRead();assert.equal(v.response.status,200);const b=await v.response.json();assert.ok(b.pilot.ok);warm.push({wallMs:v.wallMs,cpuMs:v.cpuMs})}
  console.log(JSON.stringify({resourceBudget:'local-node-d1-sqlite-not-cloudflare',firstAuthorized:{wallMs:cold.wallMs,cpuMs:cold.cpuMs},warmReads:warm,rawBundleBytes:runtimeBuild.bytes,academicPayroll:runtimeBuild.enableAcademicPayroll}));
 }assert.equal(view.formal,false);
 assert.equal(view.actors.length,2);assert.ok(view.actors.every(a=>a.state==='eligible-offer'&&a.offer.wagePerShift===12));
 assert.equal(view.geography.modelCopyDistrictId,'YD-XL-03-D04');assert.equal(view.geography.sourceWorldVersion,3086);
 assert.equal(view.geography.physicalCity,2);assert.equal(view.geography.physicalCandidateDistrictId,'YD-XL-03-D01');assert.equal(view.geography.formalDistrictId,null);assert.match(view.geography.warning,/D01/);
 assert.equal(view.summary.assigned,0);const [first,second]=manifest.localIds,req={action:'seek-work',requestId:'worker_bundle_accept_0001',selection:first};
 assert.equal((await call('POST',{...req,wage:100000})).status,400);
 const placed=(await (await call('POST',req)).json()).pilot;assert.ok(placed.ok,placed.reason);
 assert.equal(placed.state,'employed-in-pilot');assert.equal(placed.moneyMoved,0);
 assert.equal((await (await call('POST',req)).json()).pilot.replay,true);
 assert.equal((await (await call('POST',{...req,selection:second})).json()).pilot.reason,'request-conflict');
 view=(await (await call()).json()).pilot;assert.ok(view.ok,view.reason);
 assert.equal(view.actors[0].state,'employed-in-pilot');assert.equal(view.actors[0].jobLabel,'教师');assert.equal(view.actors[0].wageOffer,12);
 assert.equal(view.actors[1].state,'no-eligible-offer');assert.equal(view.summary.placements,1);assert.equal(view.summary.assigned,1);assert.equal(view.summary.wagesPaid,0);
 assert.ok(view.capabilities.includes('start-commute'));
 assert.ok(!view.capabilities.includes('seek-work'));assert.ok(!JSON.stringify(view).includes('npc-pilot:'));
 assert.equal(sql.prepare('SELECT count(*) n FROM pop_pilot_economy_receipts').get().n,1);
 assert.equal(sql.prepare('SELECT count(*) n FROM pop_pilot_identity_records').get().n,2);
 assert.equal(real.prepare('SELECT balance FROM players_canary').get().balance,777);
});
