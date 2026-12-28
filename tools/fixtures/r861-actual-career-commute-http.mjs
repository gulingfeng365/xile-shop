// Full exact R861 candidate Worker in memory; no official accounts or network writes.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {verifyWholeWorker,runRegisteredParkingHttpFixture} from './r860-registered-parking-http.mjs';
process.env.CITY_NATIONAL='1';
const {create}=await import('../../development/society/model.mjs');
const {writeState}=await import('../../development/society/storage.mjs');
const {address}=await import('../../site/city2d-jobs.js');
const {connections,terminals}=await import('../../site/city2d-hubs.js');
const {metro2Gate}=await import('../../site/city2d-corridors.js');
const {blockKey}=await import('../../site/city2d-grid.js');
const {createActualCommuteEvidence,actualCommuteEvidenceAuthority}=await import('../../development/society/world63-actual-commute-evidence.mjs');
const {formalPopDurableAuthority,formalPopEventProofDescriptor,generatedFormalCidProposal,formalPopAdmissionProofDescriptor,materializeFormalPopMember,appendFormalPopEvent}=await import('../../development/society/world63-pop-formal-durable.mjs');
const {resolveGeneratedPopulation}=await import('../../development/society/world63-pop-generated-index.mjs');
// Actual whole packed worker fixture, synthetic current role only.
async function runCareerArrivalHTTP({app,fixture,create,writeState,basicSchema,readSource,site,railSite}){
 const db=new DatabaseSync(':memory:'),checks=[],responses=[];
 const at=1700000000000,epochId='national-initial-world.formal.v1',uid='fixture-career-a',cid='fixture-cid-a',other='fixture-career-b',otherCid='fixture-cid-b',railUid='fixture-rail',railCid='fixture-rail-cid',firm=6;
 const actorToken=id=>'isolated-career-token-'+id;
 const stmt=(q,args=[])=>({q,args,bind:(...a)=>stmt(q,a),first:async(column)=>{const x=db.prepare(q).get(...args);return column?x?.[column]??null:x??null},all:async()=>({results:db.prepare(q).all(...args),success:true,meta:{}}),run:async()=>({success:true,meta:db.prepare(q).run(...args),results:[]})});
 let beforeBatch=null;
 const d1={prepare:q=>stmt(q),async batch(stmts){if(beforeBatch){const h=beforeBatch;if(stmts.some(s=>s.q.includes('INSERT INTO society_receipts')&&s.args?.some(v=>typeof v==='string'&&v.includes('"type":"start"')))){beforeBatch=null;h()}}db.exec('BEGIN IMMEDIATE');try{const out=stmts.map(s=>/RETURNING\b/i.test(s.q)?{success:true,results:db.prepare(s.q).all(...s.args)}:{success:true,meta:db.prepare(s.q).run(...s.args),results:[]});db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}};
 try{
  assert.equal(db.prepare('PRAGMA database_list').get().file,'');
  db.exec('PRAGMA foreign_keys=ON');for(const type of ['table','index','trigger'])for(const r of fixture.schema.rows.filter(x=>x.type===type))db.exec(r.sql);db.exec(basicSchema);db.exec(fixture.core);db.exec(fixture.parkFence);
  const st=create(at);for(const [id,c,roleIndex] of [[uid,cid,0],[other,otherCid,1],[railUid,railCid,null]]){
   db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(id,id,'fixture','fixture',0,'2000-01-01');db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(createHash('sha256').update(actorToken(id)).digest('hex'),id,'2099-01-01','2000-01-01');db.prepare('INSERT INTO bank_accounts(user_id,deposit,card_token,frozen,created_at) VALUES(?,?,?,?,?)').run(id,5000,id,0,'2000-01-01');
   st.people[id]={bag:{},energy:70,firm:roleIndex===null?null:firm,role:roleIndex,xp:{},work:null,suspended:false,review:[],history:[],cid:c,generation:1};if(roleIndex!==null)st.firms[firm].staff.push(id);
  }
  await d1.batch([d1.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('',epochId,'initial-national-world',0,1,at),...writeState(d1,st,1)]);
  const clock={worldMs:at,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:33000000000};
  const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1',XILE_DB:d1,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
  const origin='https://actual-career-commute-proof.invalid',call=async(id,body=null,suffix='')=>{const r=await app.fetch(new Request(origin+'/api/world/world63/society'+suffix,{headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+actorToken(id)},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env),data=await r.json();responses.push({status:r.status,op:suffix||body?.op||body?.type||'get',error:data.error??null});return {status:r.status,data}};
  const check=(r,status)=>{assert.equal(r.status,status,r.data.error);return r.data};
  const read=id=>JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(id).body);
  const count=id=>db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(id).n;
  const pos=(id,room,x=320,y=200)=>call(id,{room,x,y,vehicle:false},'/presence');
  const command=(id,type,extra={})=>call(id,{type,request:crypto.randomUUID(),...extra});
  const source=createActualCommuteEvidence({readClock:async()=>clock},actualCommuteEvidenceAuthority),query=(id,c)=>({uid:id,cid:c,generation:1,epochId,epochAt:at});
  const src=(id,c)=>source.readPlayer(d1,query(id,c),actualCommuteEvidenceAuthority);
  const now=()=>new Promise(r=>setTimeout(r,220)),advance=ms=>{clock.worldMs+=ms;clock.motionMs+=Math.floor(ms/clock.rate)};
  check(await call(uid),200);assert.equal((await src(uid,cid)).workplace,null);
  check(await command(uid,'start'),409);assert.equal(read(uid).work,null);assert.equal(count(uid),0);
  check(await pos(uid,'not-workplace:1'),200);check(await command(uid,'start'),409);assert.equal(count(uid),0);checks.push('unverified or wrong workplace cannot open ordinary shift');
  check(await pos(uid,site),200);const req=crypto.randomUUID();check(await command(uid,'start',{request:req}),200);
  const proof=read(uid).work._careerStart;assert.equal(proof.request,req);assert.equal(proof.worksite,site.split(':')[0]);assert.equal(proof.firm,firm);assert.equal(proof.role,0);
  let x=await src(uid,cid);assert.equal(x.workplace.source,'original-work-start-with-server-paired-presence');assert.equal(x.workplace.stage,'work-started');assert.equal(x.physicalPosition,null);assert.equal(x.authorizesAttendance,false);
  const n=count(uid);assert.equal(check(await command(uid,'start',{request:req}),200).replay,true);assert.equal(count(uid),n);checks.push('current actual workplace check-in is original durable receipt; replay idempotent');
  await now();advance(300);check(await pos(uid,site),200);check(await command(uid,'pulse'),200);
  const elapsed=read(uid).work.elapsed;assert.ok(elapsed>0);await now();advance(300);check(await pos(uid,'not-workplace:1'),200);check(await command(uid,'pulse'),200);assert.equal(read(uid).work.elapsed,elapsed);x=await src(uid,cid);assert.equal(x.workplace.stage,'work-started-currently-offsite');
  await now();advance(300);check(await pos(uid,site),200);check(await command(uid,'pulse'),200);assert.equal(read(uid).work.elapsed,elapsed);await now();advance(300);check(await pos(uid,site),200);check(await command(uid,'pulse'),200);assert.equal(read(uid).work.elapsed,elapsed+300);checks.push('actual paired presence accrues only workplace time; travel/room change never backfills');
  check(await pos(other,site),200);beforeBatch=()=>db.prepare('UPDATE society_presence SET room=? WHERE actor=?').run('not-workplace:1',other);
  check(await command(other,'start'),409);assert.equal(read(other).work,null);assert.equal(count(other),0);
  check(await pos(other,site),200);check(await command(other,'start'),200);assert.ok(read(other).work._careerStart);
  const peer=check(await pos(other,site),200);assert.equal(JSON.stringify(peer).includes('_careerPresence'),false);checks.push('concurrent relocation blocks check-in atomically; no private marker leaks to peers');
  assert.equal(await source.readPlayer(d1,{...query(uid,cid),cid:'wrong-cid'},actualCommuteEvidenceAuthority),null);assert.equal(await source.readPlayer(d1,query(uid,cid),Symbol()),null);
  const before=read(uid);db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid',?) WHERE kind='people' AND entity_id=?").run('new-life-cid',uid);
  assert.equal((await src(uid,'new-life-cid')).workplace,null);assert.equal(await src(uid,cid),null);
  db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(before),uid);checks.push('current CID/gen and private authority bound; old role evidence is not reassigned');
  // Existing actual G102 station gate and rail ticket; not model intent.
  const {line,room,gate}=railSite;check(await pos(railUid,room,gate.x,gate.y),200);
  const b=check(await command(railUid,'railLife',{op:'board',line:line.name,from:line.path[0],to:line.path[1]}),200);
  const trip=b.me.railJourney;assert.ok(trip.cid===railCid&&trip.worldScope);
  let t=await src(railUid,railCid);assert.equal(t.rail.stage,'in-transit');assert.equal(t.arrival,null);assert.equal(t.workplace,null);
  check(await command(railUid,'railLife',{op:'arrive',line:line.name,journey:trip.id}),409);
  // Actual original clock elapsed, no synthetic arrival receipt.
  const diff=trip.arriveMotion-clock.motionMs;clock.motionMs+=diff;clock.worldMs+=Math.ceil(diff*clock.rate);
  t=await src(railUid,railCid);assert.equal(t.rail.stage,'awaiting-actual-arrival-confirmation');assert.equal(t.arrival,null);
  check(await command(railUid,'railLife',{op:'arrive',line:line.name,journey:trip.id}),200);
  t=await src(railUid,railCid);assert.equal(t.rail,null);assert.equal(t.arrival.stage,'station-arrival-confirmed');assert.equal(t.arrival.station,line.path[1]);assert.equal(t.workplace,null);assert.equal(t.arrival.subsequentStationExitUnverified,true);checks.push('actual board→in transit→time elapsed but not arrived→committed station arrival, never work attendance');
  const next=railSite.next;check(await pos(railUid,next.room,next.gate.x,next.gate.y),200);
  check(await command(railUid,'railLife',{op:'board',line:next.line.name,from:line.path[1],to:next.line.path.find(n=>n!==line.path[1])}),200);
  t=await src(railUid,railCid);assert.equal(t.rail.connection.stage,'observed-station-transfer');assert.equal(t.rail.connection.station,line.path[1]);assert.equal(t.rail.connection.fromLine,line.name);assert.equal(t.rail.connection.toLine,next.line.name);assert.equal(t.workplace,null);checks.push('separate actual connecting train boarding at confirmed prior station yields observed transfer only');
  const money=db.prepare('SELECT sum(deposit) s FROM bank_accounts').get().s;assert.equal(money,15000);
  return {ok:true,checks,responses,receiptCounts:[count(uid),count(other),count(railUid)],depositTotal:money,productionWrites:0};
 }finally{db.close()}
}

async function runNpcActualEvidence({reader,resolveGeneratedPopulation,generatedFormalCidProposal,formalPopAdmissionProofDescriptor,materializeFormalPopMember,appendFormalPopEvent,originalSchema}){
 const db=new DatabaseSync(':memory:'),checks=[];
 try{
  db.exec("PRAGMA foreign_keys=ON;CREATE TABLE users(id TEXT PRIMARY KEY);CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,delta INTEGER,version INTEGER,world_ms INTEGER);CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));");
  const epochId='national-initial-world.formal.v2',epochAt=1700000000000,worldVersion=7,ordinal=2,worldMs=epochAt+10000000,scope={epochId,epochAt,ordinal},populationReference=resolveGeneratedPopulation(ordinal,scope).populationReference;
  db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);
  db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify({now:worldMs,format:2}));db.exec(originalSchema);
  db.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
  const d1={prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args)??null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({success:true,meta:db.prepare(sql).run(...args)})}},first:async()=>db.prepare(sql).get()??null}}};
  const q={...scope,populationReference,sourceKind:'generated-npc',sourceKey:populationReference,sourceRevision:0,generation:1,worldVersion,requestId:'fixture-admit',proofId:'fixture-admit-proof'};
  q.cid=await generatedFormalCidProposal(q);
  const put=p=>{assert.ok(p);db.prepare('INSERT INTO society_pop_authority_proofs(epoch_id,epoch_at,proof_id,kind,ordinal,cid,generation,expected_revision,world_version,payload_hash,authority_domain) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(p.epochId,p.epochAt,p.proofId,p.kind,p.ordinal,p.cid,p.generation,p.expectedRevision,p.worldVersion,p.payloadHash,p.authorityDomain)};
  put(await formalPopAdmissionProofDescriptor(q,formalPopDurableAuthority));assert.equal((await materializeFormalPopMember(d1,q,formalPopDurableAuthority)).ok,true);
  const event=(revision,type,data)=>({...scope,populationReference,cid:q.cid,generation:q.generation,worldVersion,worldMs:epochAt+revision,expectedRevision:revision,requestId:'fixture-event-'+revision,proofId:'fixture-proof-'+revision,type,data});
  const commit=async e=>{put(await formalPopEventProofDescriptor(e,formalPopDurableAuthority));const r=await appendFormalPopEvent(d1,e,formalPopDurableAuthority);assert.equal(r.ok,true,r.code)};
  const read=(extra={})=>reader.readMember(d1,{...scope,cid:q.cid,generation:1,...extra},actualCommuteEvidenceAuthority);
  await commit(event(1,'life-state',{lifeState:'active',age:30}));
  await commit(event(2,'appointment',{employerId:'isolated-employer',sector:6,roleKey:'base:0',assignmentId:'fixture-assignment'}));
  assert.equal((await read({modelIntent:{activity:'work',actualPosition:[1,2],actualAssignment:'fixture-assignment'}})).attendance,null);
  const on=event(3,'attendance',{assignmentId:'fixture-assignment',siteId:'isolated-real-station',duty:'on-duty'});
  put(await formalPopEventProofDescriptor(on,formalPopDurableAuthority));assert.equal((await read()).attendance,null);checks.push('appointment and even unconsumed proof/model intent cannot create attendance');
  assert.equal((await appendFormalPopEvent(d1,on,formalPopDurableAuthority)).ok,true);
  const evidence=await read();assert.equal(evidence.attendance.stage,'attendance-on-duty');assert.equal(evidence.attendance.source,'original-formal-attendance-event-and-consumed-proof');assert.equal(evidence.physicalPosition,null);assert.equal(evidence.authorizesPay,false);assert.equal(evidence.displayAuthority,false);
  assert.equal(await read({cid:'fake-cid'}),null);assert.equal(await read({generation:2}),null);checks.push('original durable attendance event+consumed exact proof verified for same identity; no street position/pay');
  await commit(event(4,'attendance',{assignmentId:'fixture-assignment',siteId:'isolated-real-station',duty:'off-duty'}));assert.equal((await read()).attendance.stage,'attendance-off-duty');
  await commit(event(5,'leave',{assignmentId:'fixture-assignment'}));const before=db.prepare('SELECT count(*) n FROM society_pop_events').get().n;assert.equal((await read()).attendance,null);assert.equal(db.prepare('SELECT count(*) n FROM society_pop_events').get().n,before);checks.push('actual off-duty and leave supersede old attendance; reader writes nothing');
  return {ok:true,checks,events:before,productionWrites:0,sourceCoverage:'isolated original durable event and proof owner only'};
 }finally{db.close()}
}

const dir=process.argv[2];if(!dir)throw Error('Supply exact packed candidate module directory');
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8'),proof=JSON.parse(read('tools/fixtures/r861-actual-career-commute-proof.json'));
const modules=new Map(proof.modules.map(([name])=>[name,readFileSync(dir+'/'+name,'utf8')]));
const app=await verifyWholeWorker(modules,proof.modules),basicSchema=read('database/schema.sql');
const fixture={schema:JSON.parse(read('development/society/fixtures/world63-regional-r850-native-schema.json')),source:JSON.parse(read('development/society/fixtures/world63-r857-registered-owner-evidence.json')),core:read('development/society/fixtures/r860-registered-original-region-core.sql'),parkFence:read('development/society/fixtures/r860-registered-original-parked-fence.sql')};
const line=connections.find(q=>q.name==='G102'),terminal=terminals.find(t=>t.name===line.path[0]&&t.mode==='高铁'),nextLine=connections.find(q=>q.name==='G121'),nextTerminal=terminals.find(t=>t.name===line.path[1]&&t.mode==='高铁');
const career=await runCareerArrivalHTTP({app,fixture,create,writeState,basicSchema,site:address(0,6).id+':1',railSite:{line,gate:metro2Gate,room:'metro-'+blockKey(terminal.i,terminal.j)+':1',next:{line:nextLine,gate:metro2Gate,room:'metro-'+blockKey(nextTerminal.i,nextTerminal.j)+':1'}}});
const parking=await runRegisteredParkingHttpFixture({app,fixture,create,writeState,basicSchema});
const npc=await runNpcActualEvidence({reader:createActualCommuteEvidence({readClock:async()=>null},actualCommuteEvidenceAuthority),resolveGeneratedPopulation,generatedFormalCidProposal,formalPopAdmissionProofDescriptor,materializeFormalPopMember,appendFormalPopEvent,originalSchema:read('development/society/world63-pop-formal-durable-candidate.sql')});
console.log(JSON.stringify({career,parking,npc},null,2));
