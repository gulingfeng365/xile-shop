// Full exact module bundle, synthetic account/clock only; no network to production.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {verifyWholeWorker} from './r860-registered-parking-http.mjs';
process.env.CITY_NATIONAL='1';
const {create}=await import('../../development/society/model.mjs');
const {writeState}=await import('../../development/society/storage.mjs');
const {metro2Cycle,metro2Gate,metro2Sample,metro2SampleAtMotion,metro2Stops}=await import('../../site/city2d-corridors.js');
const {placeBlock,blockKey}=await import('../../site/city2d-grid.js');
const {actualMetro2Authority,createActualMetro2Evidence}=await import('../../development/society/world63-metro2-actual-evidence.mjs');
async function runMetroActualHTTP({app,fixture,create,writeState,basicSchema,metro2Cycle,metro2Gate,metro2SampleAtMotion,metro2Sample,metro2Stops,placeBlock,blockKey}){
 const db=new DatabaseSync(':memory:'),checks=[],responses=[],at=1700000000000,epochId='national-initial-world.formal.v1',uid='fixture-metro-new',cid='fixture-metro-cid',legacy='fixture-metro-legacy',legacyCid='fixture-metro-legacy-cid',token=id=>'isolated-metro-token-'+id;
 const stmt=(q,args=[])=>({q,args,bind:(...a)=>stmt(q,a),first:async(column)=>{const x=db.prepare(q).get(...args);return column?x?.[column]??null:x??null},all:async()=>({results:db.prepare(q).all(...args),success:true}),run:async()=>({success:true,meta:db.prepare(q).run(...args),results:[]})});
 const d1={prepare:q=>stmt(q),async batch(stmts){db.exec('BEGIN IMMEDIATE');try{const out=stmts.map(s=>/RETURNING\b/i.test(s.q)?{success:true,results:db.prepare(s.q).all(...s.args)}:{success:true,meta:db.prepare(s.q).run(...s.args),results:[]});db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}};
 try{
  assert.equal(db.prepare('PRAGMA database_list').get().file,'');
  db.exec('PRAGMA foreign_keys=ON');for(const type of ['table','index','trigger'])for(const r of fixture.schema.rows.filter(x=>x.type===type))db.exec(r.sql);db.exec(basicSchema);db.exec(fixture.core);db.exec(fixture.parkFence);
  const base=Math.floor(at/metro2Cycle)*metro2Cycle,clock={worldMs:at,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:(base+25000)/50},service=metro2SampleAtMotion(clock.motionMs),st=create(at);
  assert.equal(service.from,metro2Stops[0]);assert.equal(service.docked,true);
  for(const [id,c] of [[uid,cid],[legacy,legacyCid]]){db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(id,id,'fixture','fixture',0,'2000-01-01');db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(createHash('sha256').update(token(id)).digest('hex'),id,'2099-01-01','2000-01-01');db.prepare('INSERT INTO bank_accounts(user_id,deposit,card_token,frozen,created_at) VALUES(?,?,?,?,?)').run(id,5000,id,0,'2000-01-01');st.people[id]={bag:{},energy:70,firm:null,role:null,xp:{},work:null,suspended:false,review:[],history:[],cid:c,generation:1}}
  // Explicit isolated prior unbound legacy ticket; no invented new source metadata.
  st.people[legacy].metro2Journey={id:service.id,from:service.from,to:service.to,depart:service.depart,until:service.until,generation:1};
  await d1.batch([d1.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('',epochId,'initial-national-world',0,1,at),...writeState(d1,st,1)]);
  const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD63_VEHICLE_INSTANCE:'new-issues-v1',XILE_DB:d1,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
  const origin='https://actual-metro2-proof.invalid',call=async(id,body=null,suffix='')=>{const r=await app.fetch(new Request(origin+'/api/world/world63/society'+suffix,{headers:{origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+token(id)},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env),data=await r.json();responses.push({status:r.status,op:suffix||body?.op||'get',error:data.error??null});return {status:r.status,data}};
  const check=(r,status)=>{assert.equal(r.status,status,r.data.error);return r.data};
  const command=(id,op,extra={})=>call(id,{type:'metro2',op,request:crypto.randomUUID(),...extra});
  const spot=(id,room,x=metro2Gate.x,y=metro2Gate.y)=>call(id,{room,x,y,vehicle:false},'/presence');
  const read=id=>JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(id).body);
  const count=id=>db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(id).n;
  const reader=createActualMetro2Evidence({readClock:async()=>clock},actualMetro2Authority),src=(id,c)=>reader.read(d1,{uid:id,cid:c,generation:1,epochId,epochAt:at},actualMetro2Authority);
  const move=motion=>{clock.worldMs+=Math.ceil((motion-clock.motionMs)*clock.rate);clock.motionMs=motion};
  check(await spot(uid,'metro-0:1',metro2Gate.x+100,metro2Gate.y),200);
  check(await command(uid,'board',{service:service.id,from:service.from,to:service.to}),409);assert.equal(count(uid),0);
  check(await spot(uid,'metro-0:1'),200);const boardId=crypto.randomUUID();check(await command(uid,'board',{request:boardId,service:service.id,from:service.from,to:service.to}),200);
  let j=read(uid).metro2Journey;assert.equal(j.id,service.id);assert.equal(j.cid,cid);assert.equal(j.boardRequest,boardId);assert.ok(j.worldScope);assert.equal((await src(uid,cid)).metro.stage,'boarded-awaiting-departure');
  assert.equal(check(await command(uid,'board',{request:boardId,service:service.id,from:service.from,to:service.to}),200).replay,true);assert.equal(count(uid),1);check(await command(uid,'board',{service:service.id,from:service.from,to:service.to}),409);assert.equal(count(uid),1);checks.push('actual gated original board, same-role/epoch metadata and original replay');
  move(j.depart/50+1);assert.equal((await src(uid,cid)).metro.stage,'in-transit');
  check(await command(uid,'arrive',{service:service.id}),409);assert.equal(count(uid),1);
  move(j.until/50);assert.equal((await src(uid,cid)).metro.stage,'awaiting-actual-arrival-confirmation');assert.equal((await src(uid,cid)).metroArrival,null);
  const before=read(uid);db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid',?) WHERE kind='people' AND entity_id=?").run('changed-role',uid);
  check(await command(uid,'arrive',{service:service.id}),409);assert.equal(count(uid),1);assert.equal(await src(uid,cid),null);assert.equal((await src(uid,'changed-role')).metro,null);
  db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(before),uid);checks.push('elapsed physical clock is not arrival; current CID change blocks original settlement');
  const arriveId=crypto.randomUUID();check(await command(uid,'arrive',{request:arriveId,service:service.id}),200);
  const after=read(uid);assert.equal(after.metro2Journey,undefined);assert.equal(after.metro2History.boardRequest,boardId);assert.equal(after.metro2History.arrivalRequest,arriveId);assert.equal(after.metro2History.cid,cid);
  const evidence=await src(uid,cid);assert.equal(evidence.metro,null);assert.equal(evidence.metroArrival.stage,'station-arrival-confirmed');assert.equal(evidence.metroArrival.station,service.to);assert.equal(evidence.physicalPosition,null);assert.equal(evidence.authorizesSeat,false);
  assert.equal(check(await command(uid,'arrive',{request:arriveId,service:service.id}),200).replay,true);assert.equal(count(uid),2);check(await command(uid,'arrive',{service:service.id}),409);assert.equal(count(uid),2);
  db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid',?) WHERE kind='people' AND entity_id=?").run('changed-role',uid);check(await command(uid,'arrive',{request:arriveId,service:service.id}),409);db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(after),uid);checks.push('original same-role durable station arrival and authorized replay, old life replay rejected');
  assert.equal((await src(legacy,legacyCid)).metro,null);check(await command(legacy,'arrive',{service:service.id}),200);const old=read(legacy).metro2History;assert.equal(old.boardRequest,undefined);assert.equal(old.cid,undefined);assert.equal((await src(legacy,legacyCid)).metroArrival,null);checks.push('legacy unbound ticket remains usable; no fabricated current-role source');
  move(j.until/50+500);const reverse=metro2SampleAtMotion(clock.motionMs);assert.equal(reverse.from,metro2Stops[1]);const [i,k]=placeBlock(0,60,4),room='metro-'+blockKey(i,k)+':1';check(await spot(uid,room),200);
  const wrong=metro2Sample(clock.worldMs);if(wrong?.id!==reverse.id)check(await command(uid,'board',{service:wrong.id,from:reverse.from,to:reverse.to}),409);
  check(await command(uid,'board',{service:reverse.id,from:reverse.from,to:reverse.to}),200);assert.equal((await src(uid,cid)).metro.service,reverse.id);assert.equal((await src(uid,cid)).metroArrival.station,service.to);assert.equal(db.prepare('SELECT sum(deposit) s FROM bank_accounts').get().s,10000);checks.push('reverse actual new service retains separate original history, no currency change');
  return {ok:true,checks,responses,receipts:[count(uid),count(legacy)],depositTotal:10000,productionWrites:0};
 }finally{db.close()}
}

const dir=process.argv[2],choice=process.argv[3]??'independent';if(!dir||!['independent','career'].includes(choice))throw Error('Supply exact packed candidate module directory and independent/career variant');
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8'),proof=JSON.parse(read('tools/fixtures/r861-metro2-actual-commute-proof.json'));
const hashes=proof.modules.map(([name,h])=>[name,name==='worker.js'?proof.variants[choice].candidate:h]),modules=new Map(hashes.map(([name])=>[name,readFileSync(dir+'/'+name,'utf8')]));
const app=await verifyWholeWorker(modules,hashes),basicSchema=read('database/schema.sql'),fixture={schema:JSON.parse(read('development/society/fixtures/world63-regional-r850-native-schema.json')),source:JSON.parse(read('development/society/fixtures/world63-r857-registered-owner-evidence.json')),core:read('development/society/fixtures/r860-registered-original-region-core.sql'),parkFence:read('development/society/fixtures/r860-registered-original-parked-fence.sql')};
console.log(JSON.stringify(await runMetroActualHTTP({app,fixture,create,writeState,basicSchema,metro2Cycle,metro2Gate,metro2SampleAtMotion,metro2Sample,metro2Stops,placeBlock,blockKey}),null,2));
