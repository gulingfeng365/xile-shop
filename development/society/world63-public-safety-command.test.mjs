// CITY_NATIONAL=1 XILE_G07_MULTISCENE=1 node development/society/world63-public-safety-command.test.mjs
// Requires the pinned #534 and #550 objects. No remote D1 or player record.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {buildShiftRuntime,initializeShiftTestStore} from '../../tools/xl32-g07-shift-runtime.mjs';
import {commandApproval} from '../../tools/xl32-g07-command-store.mjs';
import {sqliteD1} from '../../tools/xl32-g07-store.mjs';
import {commandBinding,commandPage,commandPath,createProtectedCommand} from './world63-public-safety-command-gateway.mjs';
import {shiftScope} from './world63-public-safety-shift-authority.mjs';
import {commandVersion} from './world63-public-safety-command-authority.mjs';
import {nextCommand} from './world63-public-safety-command-operations.mjs';
import {agreementType} from './world63-public-safety-aid-authority.mjs';
import {stationary} from './world63-public-safety-walk.mjs';

const req = s => ({selection:s.selection,requestId:crypto.randomUUID()});
const one = (db,sql) => db.prepare(sql).first();
const all = async (db,sql) => (await db.prepare(sql).all()).results;
const snapshot = db => one(db,`SELECT h.world_version,h.scene_rev,h.world_ms,h.motion_ms,s.body,s.revision,
  e.body AS ledger FROM pop_pilot_duty_head h JOIN pop_pilot_safety_shifts s ON s.epoch=h.epoch_id
  JOIN pop_pilot_economy_head e USING(epoch)`);

test('command route stays isolated, checks the ordinary session, rejects extra inputs and aliases', async t => {
  const db = sqliteD1(':memory:'), old = sqliteD1(':memory:'), uid = crypto.randomUUID(), cookie = crypto.randomUUID();
  t.after(() => { db.close(); old.close(); });
  const env = {SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_DB:old,POP_SAFETY_COMMAND_DB:db,
    WORLD63_POP_SAFETY_COMMAND_ID:shiftScope.pilotId,WORLD63_POP_SAFETY_COMMAND_EPOCH:shiftScope.epoch,
    WORLD63_POP_SAFETY_COMMAND_ACTIVE:shiftScope.mode,WORLD63_POP_SAFETY_COMMAND_SCENE:shiftScope.sceneVersion,
    WORLD63_POP_SAFETY_COMMAND_UID:uid,WORLD63_POP_SAFETY_COMMAND_RULE:agreementType,
    WORLD63_POP_SAFETY_COMMAND_VERSION:commandVersion};
  for (const k of Object.keys(env)) assert.equal(commandBinding({...env,[k]:undefined}),null);
  for (const k of ['XILE_DB','POP_PILOT_DB','POP_SAFETY_PILOT_DB','POP_SAFETY_AID_DB','POP_SAFETY_FIELD_DB'])
    assert.equal(commandBinding({...env,[k]:db}),null);
  const base = 'https://isolated.invalid', page = new URL(base+'/open-world?pop-safety-command=1');
  assert.ok(commandPage(page,env,uid));
  assert.ok(!commandPage(page,env,'other') && !commandPage(new URL(page.href+'&pop-safety-aid=1'),env,uid));
  db.exec('CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT,mode TEXT)');
  await db.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').bind(shiftScope.pilotId,shiftScope.epoch,shiftScope.mode).run();
  const authorize = r => r.headers.get('cookie')===cookie ? uid : null;
  const api = {multiSceneVersion:shiftScope.sceneVersion};
  const guard = createProtectedCommand({authorize},api,{workplaceSpace:()=>null});
  const request = (body,headers={}) => new Request(base+commandPath,{method:body?'POST':'GET',
    headers:{'X-Xile-Map-Mode':'national-63','Content-Type':'application/json',cookie,origin:base,...headers},
    body:body && JSON.stringify(body)});
  assert.equal((await createProtectedCommand({authorize},api)(request(),env)).status,404);
  assert.equal((await guard(request(null,{cookie:''}),env)).status,404);
  assert.equal((await guard(request(null,{'X-Xile-Map-Mode':'legacy'}),env)).status,403);
  const q = {selection:'watch-1',action:'command-sign',requestId:crypto.randomUUID()};
  assert.equal((await guard(request(q,{origin:'https://other.invalid'}),env)).status,403);
  for (const patch of [{action:'bootstrap-command'},{action:'call-hazard'},{actor:4905},{slot:'service'},
    {shiftStart:0},{assignment:'x'},{vest:1},{kit:1},{paid:true},{room:'street'},{agreement:'custom'}])
    assert.equal((await guard(request({...q,...patch}),env)).status,400);
  const res = await guard(request(),env);
  assert.equal((await res.json()).pilot.ok,false);
  assert.equal(res.headers.get('cache-control'),'private, no-store');
  assert.equal((await one(db,"SELECT count(*) n FROM sqlite_master WHERE type='table'")).n,1);
});

test('a staffing target cannot create incident stock, eligibility or a replacement supervisor', () => {
  const desk = [107,297],room = 'district-1-1:1';
  for (const index of [2,3,4]) {
    const f = {station:{room},operator:{active:true,desk,job:{index:1},commute:stationary(room,desk)},
      state:{combined:{phase:'roster',index,vest:0,kit:0}},crew:Array.from({length:5},()=>({}))};
    assert.equal(nextCommand(f),null);
    f.state.combined[index === 4 ? 'kit' : 'vest'] = 1;
    assert.equal(nextCommand(f),'command-apply');
    f.operator.active = false;
    assert.equal(nextCommand(f),null);
  }
});

test('single D1 from cross-district assistance through local response, independent audit and three field services',
  {skip:process.env.XILE_G07_MULTISCENE !== '1',timeout:600000},async t => {
  const root=mkdtempSync(join(tmpdir(),'g07-command-')), file=join(root,'duty.db'), clones=[];
  let db=sqliteD1(file);
  const other=sqliteD1(file),old=sqliteD1(':memory:');
  t.after(() => {
    for (const c of [db,other,old,...clones]) c.close();
    rmSync(root,{recursive:true,force:true});
  });
  const load = async operator => {
    const out = await buildShiftRuntime({operator,command:true});
    const path = join(root,out.sha256+'.mjs');
    writeFileSync(path,out.code);
    return {...await import(pathToFileURL(path)),sha:out.sha256};
  };
  const seed=await load(true), app=await load(false), open=seed.commandOwner;
  assert.ok(seed.bootCommand && !app.bootCommand && !app.boot && !app.commandOwner && app.protectedCommand);
  const clone = () => {
    const path=join(root,'clone-'+clones.length+'.db');
    db.exec("VACUUM INTO '"+path.replaceAll("'","''")+"'");
    const other=sqliteD1(path);
    clones.push(other);
    return other;
  };
  await initializeShiftTestStore(old,{mutualAid:true});
  const approval=commandApproval(), tables=await one(old,'SELECT count(*) AS n FROM sqlite_master');
  assert.equal((await seed.bootCommand(old,approval)).ok,false);
  assert.equal((await open(old).view()).ok,false);
  assert.deepEqual(await one(old,'SELECT count(*) AS n FROM sqlite_master'),tables);
  db.exec('CREATE TABLE _cf_KV(key TEXT PRIMARY KEY,value BLOB) WITHOUT ROWID');
  await initializeShiftTestStore(db,{command:true});
  for (const patch of [{approved:false},{isolated:false},{vest:2},{kit:-1},{jobs:approval.jobs.slice(1)},
    {agreement:{...approval.agreement,approved:false}},
    {agreement:{...approval.agreement,receiving:{...approval.agreement.receiving,availableResponders:1}}},
    {jobs:approval.jobs.map((j,n)=>n ? j : {...j,budget:0})},
    {jobs:approval.jobs.map((j,n)=>n===1 ? {...j,certificate:'other'} : j)}])
    assert.equal((await seed.bootCommand(db,{...approval,...patch})).ok,false);
  assert.equal((await one(db,'SELECT count(*) n FROM pop_pilot_identity_records')).n,0);
  const result=await seed.bootCommand(db,approval);
  assert.ok(result.ok && result.placements===0 && result.mappedSeats===4 && result.offers===5,result.reason);
  const initial=await snapshot(db);
  assert.equal(JSON.parse(initial.ledger).assignments.length,0);
  assert.equal((await seed.bootCommand(db,approval)).ok,false);
  assert.deepEqual(await snapshot(db),initial);
  let api=open(db),s=await api.view(),actions=0,reloads=0,peak=0;
  const reload = async () => {
    db.close(); db=sqliteD1(file); api=open(db);
    assert.deepEqual(await api.view(),s);
    reloads++;
  };
  const check = (old,op) => {
    assert.ok(s.ok,op+' '+s.reason);
    assert.equal(s.worldMs-old.worldMs,s.motionMs-old.motionMs);
    assert.ok(!s.formal && s.synthetic && !s.wagesPaid && ++actions<650);
    assert.ok(!/npc-pilot:|local-106|requestId|authorityId|assignmentId|synthetic-coordination/.test(JSON.stringify(s)));
    const staff=[...s.staff,...(s.command.staff ?? [])].filter(p=>p.active);
    peak=Math.max(peak,staff.length);
    assert.ok(staff.length<=4);
    const seats=staff.map(p=>p.location).filter(v=>v?.phase==='arrived' && v.room!=='home');
    assert.equal(new Set(seats.map(v=>v.room+':'+v.position.join(','))).size,seats.length);
    if (s.command.staff) assert.equal(s.command.active,staff.length);
  };
  const run = async (op=s.capabilities[0],race=false) => {
    assert.ok(op && s.capabilities.includes(op),op+' during '+s.command.phase);
    const old=s,q=req(s);
    if (race) {
      const choices=[q,req(old)];
      const results=await Promise.all([api.action(op,q),open(other).action(op,choices[1])]);
      assert.equal(results.filter(x=>x.ok).length,1,op+' '+JSON.stringify(results.map(x=>x.reason)));
      s=await api.view();
      const winner=choices[results.findIndex(x=>x.ok)];
      assert.deepEqual(await api.action(op,winner),{...s,replayed:true});
      assert.equal((await api.action('command-watch',winner)).reason,'request-conflict');
      assert.equal((await api.action(op,req(old))).ok,false);
    } else s=await api.action(op,q);
    check(old,op);
  };
  async function until(op) {while (!s.capabilities.includes(op)) await run();}
  const refuse = async op => {
    const before=await snapshot(db);
    assert.equal((await api.action(op,req(s))).ok,false);
    assert.deepEqual(await snapshot(db),before);
  };
  await refuse('command-begin');
  await until('command-begin');
  assert.equal(s.aid.status,'returned');
  assert.equal(s.serviceCount,1);
  assert.equal(s.call.number,1);
  await run('command-begin',true);
  await refuse('command-apply');
  await until('command-apply');
  assert.deepEqual(s.released,[true,true]);
  assert.ok(s.staff[0].location.room==='home' && s.staff[2].location.room==='home');
  await run('command-apply',true);
  await run('command-start');
  await refuse('command-sign');
  await run('command-commute');
  await reload();
  await until('command-sign');
  await run('command-sign',true);
  await refuse('command-register');
  await until('command-register');
  assert.equal(s.call.number,2);
  assert.deepEqual(s.command.staff.slice(0,2).map(p=>p.location.position),[[420,153],[704,297]]);
  assert.deepEqual(s.command.staff.slice(0,2).map(p=>p.role),['接警员','警察局长']);
  const frame = await seed.commandFrame(db), first = frame.crew[0], second = frame.crew[1];
  const view = {city:1,room:frame.station.room,bounds:[0,0,840,500],worldVersion:frame.head.worldVersion,
    sceneRevision:frame.head.sceneRevision};
  const ordinary = [{id:first.actor.id,cid:first.actor.cid,x:0,y:0,name:'原始美术',salary:90},
    {id:'unrelated',cid:second.actor.cid,x:0,y:0},{id:'other',x:40,y:20}];
  const projected=seed.overlayCommandStaff(frame,view,ordinary);
  assert.equal(projected.length,5);
  assert.equal(s.command.stationCount,4);
  assert.equal(s.command.fireCount,0);
  assert.equal(new Set(projected.map(p=>p.id)).size,5);
  const clerk=projected.find(p=>p.id===first.actor.id);
  assert.ok(clerk.confirmedOnDuty && !clerk.dispatchEligible && !('salary' in clerk));
  assert.deepEqual([clerk.x,clerk.y],[420,153]);
  assert.equal(clerk.name,'原始美术');
  assert.deepEqual(seed.overlayCommandStaff(frame,{...view,room:'street'},ordinary),[ordinary[2]]);
  assert.equal(seed.overlayCommandStaff(frame,{...view,sceneRevision:0},ordinary),ordinary);
  const occupied=clone();
  assert.throws(()=>occupied.exec(`UPDATE pop_pilot_safety_shift_command_claims SET slot=(
    SELECT slot FROM pop_pilot_safety_shift_command_claims WHERE actor_index=4904) WHERE actor_index=4905`),/unique/i);
  assert.throws(()=>occupied.exec(`UPDATE pop_pilot_duty_binding SET cid=(
    SELECT cid FROM pop_pilot_duty_binding WHERE actor_index=4803) WHERE actor_index=4904`),/unique/i);
  assert.deepEqual(await open(occupied).view(),s);
  const orphan=clone();
  orphan.exec("DELETE FROM pop_pilot_safety_shift_command_log WHERE request_id=(SELECT substr(proof_key,9) FROM pop_pilot_duty_receipt WHERE kind='checkin' AND actor_index=4904)");
  assert.equal((await open(orphan).view()).ok,false);
  await refuse('dispatch-call');
  await run('command-register',true);
  await reload();
  await until('dispatch-call');
  await run('dispatch-call',true);
  assert.equal(s.command.localVerified,s.call.number);
  await refuse('command-audit');
  await until('command-audit');
  const incomplete=clone();
  incomplete.exec("DELETE FROM pop_pilot_safety_shift_actions WHERE op='arrive-call' AND seq>128");
  assert.equal((await open(incomplete).action('command-audit',req(s))).ok,false);
  assert.equal((await one(incomplete,"SELECT count(*) n FROM pop_pilot_duty_receipt WHERE role_key='base:4' AND kind='service'")).n,0);
  await run('command-audit',true);
  assert.equal(s.command.audit.checked,10);
  await reload();
  assert.equal(s.serviceCount,2);
  assert.equal(s.intakeCount,2);
  await until('command-issue-vest');
  const bad=clone();
  assert.throws(()=>bad.exec("UPDATE pop_pilot_safety_shifts SET body=json_set(body,'$.combined.vest',0)"),/conflict|constraint/i);
  await run('command-issue-vest',true);
  assert.equal(s.command.vest,0);
  await refuse('command-issue-vest');
  await until('command-restore-signal');
  await reload();
  await until('command-lend-vest');
  assert.equal(s.command.staff[2].event.restored,'自动');
  assert.equal(s.command.staff[2].event.ticket,1);
  assert.equal(s.command.vest,1);
  await run('command-lend-vest');
  await until('command-recover-item');
  assert.equal(s.command.vest,0);
  await reload();
  await run('command-recover-item',true);
  await until('command-issue-kit');
  assert.equal(s.command.fireCount,1);
  assert.equal(s.command.stationCount,2);
  assert.equal(s.command.staff[3].event.ticket,2);
  assert.equal(s.command.vest,1);
  await run('command-issue-kit');
  assert.equal(s.command.kit,0);
  await until('command-complete-session');
  assert.equal(s.command.fireCount,0);
  await reload();
  await run('command-complete-session',true);
  await until('command-sign-return');
  await run('command-sign-return',true);
  while(s.capabilities.length) await run();
  await reload();
  assert.equal(s.command.phase,'complete');
  assert.deepEqual(s.command.staff[4].event.progress,[0,0,2]);
  assert.equal(s.command.staff[4].event.districtClosed,false);
  assert.ok(s.command.staff.every(p=>p.homeAt>p.checkedInAt && p.location.room==='home' &&
    p.location.doors===2 && !p.active && !p.service.payable));
  assert.equal(s.command.active,2);
  assert.equal(s.command.recorded,5);
  assert.equal(s.command.vest,1);
  assert.equal(s.command.kit,1);
  assert.equal(s.command.checkouts,2);
  await refuse('command-begin');
  const ledger=JSON.parse((await snapshot(db)).ledger);
  assert.equal(ledger.assignments.length,9);
  assert.equal(new Set(ledger.assignments.map(a=>a.cid)).size,9);
  assert.equal(new Set(ledger.assignments.map(a=>a.roleKey)).size,9);
  assert.equal(ledger.group.revision,9);
  assert.ok(ledger.wallets.every(w=>w.balance===0) && ledger.employers.every(e=>e.wagesPaid===0));
  assert.equal(ledger.openingFunds,ledger.employers.reduce((sum,e)=>sum+e.balance,0));
  const claims=await all(db,'SELECT * FROM pop_pilot_safety_shift_command_claims ORDER BY opens');
  assert.equal(claims.length,5);
  const leaders=await all(db,`SELECT DISTINCT room,x,y FROM pop_pilot_safety_shift_actions
    WHERE actor_index=4801 AND op LIKE 'command-%'`);
  assert.deepEqual(leaders.map(v=>[v.room,v.x,v.y]),[['district-1-1:1',107,297]]);
  assert.equal((await one(db,`SELECT count(*) n FROM pop_pilot_safety_shift_actions
    WHERE op IN ('command-visit','command-home') AND actor_index IS NOT NULL`)).n,0);
  assert.ok(claims.every(k=>k.ends>k.opens));
  assert.equal(claims[2].slot,claims[3].slot);
  assert.ok(claims[2].ends<claims[3].opens);
  const services=await all(db,"SELECT * FROM pop_pilot_duty_receipt WHERE kind='service' ORDER BY performed_at");
  assert.equal(services.length,7);
  assert.equal(new Set(services.map(r=>r.reference_key)).size,7);
  assert.equal((await one(db,"SELECT count(DISTINCT cid) n FROM pop_pilot_duty_receipt WHERE kind='checkin'")).n,9);
  assert.equal((await one(db,"SELECT count(*) n FROM pop_pilot_safety_shift_actions WHERE op='dispatch-call'")).n,2);
  assert.equal((await one(db,"SELECT count(*) n FROM pop_pilot_safety_shift_actions WHERE op='resolve-call'")).n,2);
  const loss=clone();
  loss.exec("DELETE FROM pop_pilot_duty_receipt WHERE kind='service' AND actor_index=4905");
  assert.equal((await open(loss).view()).ok,false);
  t.diagnostic(JSON.stringify({actions,reloads,peak,sha:app.sha,services:services.length,roles:ledger.assignments.length}));
});
