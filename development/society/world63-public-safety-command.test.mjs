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

const withoutFire=process.env.XILE_G07_NO_FIRE_KIT==='1';
const joint=withoutFire || process.env.XILE_G07_JOINT==='1';
const priorCommand=process.env.XILE_G07_LEGACY_COMMAND==='1';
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
  for (const index of [2,3,4,5,6]) {
    const f = {station:{room},operator:{active:true,desk,job:{index:1},commute:stationary(room,desk)},
      state:{combined:{phase:'roster',index,vest:0,kit:0,joint:{stock:{fire:0,flood:0}}}},
      crew:Array.from({length:7},()=>({}))};
    assert.equal(nextCommand(f),null);
    if (index>=5) f.state.combined.joint.stock[index===5 ? 'fire' : 'flood'] = 1;
    else f.state.combined[index === 4 ? 'kit' : 'vest'] = 1;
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
  assert.ok(!(joint && priorCommand));
  const approval=commandApproval({joint}), tables=await one(old,'SELECT count(*) AS n FROM sqlite_master');
  if (withoutFire) approval.joint.fire=0;
  assert.equal((await seed.bootCommand(old,approval)).ok,false);
  assert.equal((await open(old).view()).ok,false);
  assert.deepEqual(await one(old,'SELECT count(*) AS n FROM sqlite_master'),tables);
  db.exec('CREATE TABLE _cf_KV(key TEXT PRIMARY KEY,value BLOB) WITHOUT ROWID');
  await initializeShiftTestStore(db,{command:true,priorCommand});
  if (priorCommand) {
    assert.equal((await one(db,"SELECT count(*) n FROM sqlite_master WHERE name='pop_pilot_safety_shift_joint_gate'")).n,0);
    assert.equal((await seed.bootCommand(db,commandApproval({joint:true}))).reason,'joint-approval-required');
  }
  if (joint) for (const patch of [{isolated:false},{approved:false},{fire:2},{flood:-1}])
    assert.equal((await seed.bootCommand(db,{...approval,joint:{...approval.joint,...patch}})).reason,
      'joint-approval-required');
  for (const patch of [{approved:false},{isolated:false},{vest:2},{kit:-1},{jobs:approval.jobs.slice(1)},
    {agreement:{...approval.agreement,approved:false}},
    {agreement:{...approval.agreement,receiving:{...approval.agreement.receiving,availableResponders:1}}},
    {jobs:approval.jobs.map((j,n)=>n ? j : {...j,budget:0})},
    {jobs:approval.jobs.map((j,n)=>n===1 ? {...j,certificate:'other'} : j)}])
    assert.equal((await seed.bootCommand(db,{...approval,...patch})).ok,false);
  assert.equal((await one(db,'SELECT count(*) n FROM pop_pilot_identity_records')).n,0);
  const result=await seed.bootCommand(db,approval);
  assert.ok(result.ok && result.placements===0 && result.mappedSeats===4 && result.offers===approval.jobs.length,result.reason);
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
    assert.ok(!s.formal && s.synthetic && !s.wagesPaid && ++actions<(joint ? 900 : 650));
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
  if (withoutFire) {
    // Use the same appointments and physical routes with no approved fire
    // kit. The outgoing inspector must actually get home before the pause.
    while (s.capabilities.length) await run();
    await reload();
    assert.equal(s.command.phase,'roster');
    assert.equal(s.command.shortage,'fire');
    assert.equal(s.command.fireCount,0);
    assert.equal(s.command.active,2);
    assert.ok(s.command.staff[4].homeAt && s.command.staff[4].service);
    assert.ok(s.command.staff.slice(5).every(p=>!p.hired && !p.checkedInAt && !p.service));
    assert.deepEqual(s.command.joint.stock,{fire:0,flood:1});
    assert.deepEqual(s.command.joint.used,{fire:0,flood:0});
    assert.equal(s.command.joint.handoffs.length,0);
    assert.equal(s.serviceCount,2);
    assert.equal(s.intakeCount,2);
    for (const op of ['command-apply','command-fire-offer','call-fire','call-flood','command-crew-dispatch',
      'command-crew-issue','command-crew-assist','resolve-call']) await refuse(op);
    assert.equal(JSON.parse((await snapshot(db)).ledger).assignments.length,9);
    assert.equal((await one(db,"SELECT count(*) n FROM pop_pilot_duty_receipt WHERE actor_index IN (4702,4703)")).n,0);
    t.diagnostic(JSON.stringify({actions,reloads,peak,sha:app.sha,shortage:s.command.shortage}));
    return;
  }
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
  if (joint) for (const [k,kind] of ['fire','flood'].entries()) {
    const incoming=5+k, call='call-'+kind, other=k ? 'call-fire' : 'call-flood';
    await until('command-stage-watch');
    await refuse(call);
    await until('command-fire-offer');
    const pair=s.command.staff.slice(incoming-1,incoming+1);
    assert.equal(s.command.active,4);
    assert.equal(s.command.fireCount,2);
    assert.deepEqual(pair.map(p=>p.location.position),[[107,k ? 244 : 297],[420,250]]);
    assert.ok(pair.every(p=>p.active && p.location.room==='post-1-2:1'));
    assert.ok(pair[0].service && !pair[1].service);
    await refuse('command-fire-accept');
    await refuse('command-crew-dispatch');
    await run('command-fire-offer',true);
    await reload();
    const unsigned=clone();
    unsigned.exec("DELETE FROM pop_pilot_safety_shift_command_log WHERE op='command-fire-offer'");
    assert.equal((await open(unsigned).view()).ok,false);
    await refuse('command-fire-offer');
    await run('command-fire-accept',true);
    await refuse(call);
    await until(call);
    assert.equal(s.command.active,3);
    assert.equal(s.command.fireCount,1);
    assert.equal(s.command.joint.handoffs.length,k+1);
    const handoff=s.command.joint.handoffs[k];
    assert.deepEqual([handoff.from,handoff.to],pair.map(p=>p.role));
    assert.ok(handoff.offeredAt<=handoff.acceptedAt && handoff.acceptedAt<handoff.homeAt);
    assert.equal(s.command.staff[incoming-1].homeAt,handoff.homeAt);
    await refuse(other);
    await run(call,true);
    assert.equal(s.call.number,k+3);
    await refuse('command-crew-dispatch');
    await until('command-crew-dispatch');
    assert.ok(s.call.arrivedAt && !s.call.resolvedAt);
    await refuse('resolve-call');
    await run('command-crew-dispatch',true);
    assert.equal(s.command.joint.dispatch,k+3);
    await until('command-crew-issue');
    assert.equal(s.command.joint.stock[kind],1);
    assert.deepEqual(s.command.staff[incoming].location.position,[k ? 704 : 107,244]);
    await run('command-crew-issue',true);
    assert.equal(s.command.joint.stock[kind],0);
    assert.equal(s.command.joint.used[kind],0);
    await refuse('command-crew-issue');
    await refuse('command-crew-arrive');
    await reload();
    const refill=clone();
    assert.throws(()=>refill.exec("UPDATE pop_pilot_safety_shifts SET body=json_set(body,'$.combined.joint.stock."+kind+"',1)"),
      /stock|conflict|constraint/i);
    await until('command-crew-arrive');
    await run('command-crew-arrive');
    await reload();
    const crew=s.command.staff[incoming].location, officer=s.staff[3].location;
    assert.ok(crew.room==='street' && officer.room==='street' && crew.doors===1);
    assert.equal(Math.hypot(...crew.position.map((v,i)=>v-officer.position[i])),84);
    assert.equal(s.command.fireCount,0);
    await refuse('resolve-call');
    const start=s.worldMs;
    await run('command-crew-assist',true);
    assert.equal(s.worldMs-start,120000);
    assert.equal(s.command.joint.used[kind],1);
    await run('command-crew-complete',true);
    await refuse('assist-call');
    await refuse('resolve-call');
    await until('command-crew-sign-return');
    await run('command-crew-sign-return',true);
    await reload();
    const {event,service}=s.command.staff[incoming];
    assert.equal(event.kind,kind);
    assert.equal(event.number,k+3);
    assert.ok(event.issuedAt<event.arrivedAt && event.arrivedAt<=event.consumedAt &&
      event.consumedAt+120000===event.completedAt && event.completedAt<event.returnedAt &&
      event.returnedAt===s.worldMs && event.completedAt===service.at && !service.payable);
    assert.ok(event.metres>100 && event.crossedDoors===2);
    assert.deepEqual(event.care,{kind:'care-request',state:'pending',visibleInjury:false,healthChanged:false});
    if (k) assert.ok(event.branch.points===2 && !event.branch.missionClosed);
    else assert.equal(event.hazard,'contained');
    const missing=clone();
    missing.exec("DELETE FROM pop_pilot_safety_shift_command_log WHERE op='command-crew-arrive'");
    assert.equal((await open(missing).view()).ok,false);
    await until('resolve-call');
    await run('resolve-call',true);
    await until('sign-return');
    await run('sign-return');
    assert.equal(s.serviceCount,k+3);
    assert.equal(s.intakeCount,k+3);
    assert.ok(s.returnedAt>s.call.resolvedAt && s.call.resolvedAt>event.returnedAt);
  }
  if (!joint) {
    assert.equal(s.command.joint,undefined);
    await refuse('command-fire-offer');
    await refuse('call-fire');
  }
  while(s.capabilities.length) await run();
  await reload();
  assert.equal(s.command.phase,'complete');
  assert.deepEqual(s.command.staff[4].event.progress,[0,0,2]);
  assert.equal(s.command.staff[4].event.districtClosed,false);
  assert.ok(s.command.staff.every(p=>p.homeAt>p.checkedInAt && p.location.room==='home' &&
    p.location.doors===2 && !p.active && !p.service.payable));
  assert.equal(s.command.active,2);
  assert.equal(s.command.recorded,approval.jobs.length);
  assert.equal(s.command.vest,1);
  assert.equal(s.command.kit,1);
  assert.equal(s.command.checkouts,2);
  await refuse('command-begin');
  const ledger=JSON.parse((await snapshot(db)).ledger);
  const expected=approval.jobs.length+4, cases=joint ? 4 : 2, receipts=cases+approval.jobs.length;
  assert.equal(ledger.assignments.length,expected);
  assert.equal(new Set(ledger.assignments.map(a=>a.cid)).size,expected);
  assert.equal(new Set(ledger.assignments.map(a=>a.roleKey)).size,expected);
  assert.equal(ledger.group.revision,expected);
  assert.ok(ledger.wallets.every(w=>w.balance===0) && ledger.employers.every(e=>e.wagesPaid===0));
  assert.equal(ledger.openingFunds,ledger.employers.reduce((sum,e)=>sum+e.balance,0));
  const claims=await all(db,'SELECT * FROM pop_pilot_safety_shift_command_claims ORDER BY opens');
  assert.equal(claims.length,approval.jobs.length);
  const leaders=await all(db,`SELECT DISTINCT room,x,y FROM pop_pilot_safety_shift_actions
    WHERE actor_index=4801 AND op LIKE 'command-%'`);
  assert.deepEqual(leaders.map(v=>[v.room,v.x,v.y]),[['district-1-1:1',107,297]]);
  assert.equal((await one(db,`SELECT count(*) n FROM pop_pilot_safety_shift_actions
    WHERE op IN ('command-visit','command-home') AND actor_index IS NOT NULL`)).n,0);
  assert.ok(claims.every(k=>k.ends>k.opens));
  assert.equal(claims[2].slot,claims[3].slot);
  assert.ok(claims[2].ends<claims[3].opens);
  if (joint) {
    assert.deepEqual(s.command.joint.stock,{fire:0,flood:0});
    assert.deepEqual(s.command.joint.used,{fire:1,flood:1});
    const windows=await all(db,"SELECT actor_index,shift_group FROM pop_pilot_duty_binding WHERE employer_id LIKE '%:fire' ORDER BY shift_group");
    assert.deepEqual(windows.map(v=>[v.actor_index,v.shift_group]),[[4901,0],[4702,1],[4703,2]]);
    assert.ok(claims[4].ends>claims[5].opens && claims[5].ends>claims[6].opens && claims[4].ends<claims[6].opens);
  }
  const services=await all(db,"SELECT * FROM pop_pilot_duty_receipt WHERE kind='service' ORDER BY performed_at");
  assert.equal(services.length,receipts);
  assert.equal(new Set(services.map(r=>r.reference_key)).size,receipts);
  assert.equal((await one(db,"SELECT count(DISTINCT cid) n FROM pop_pilot_duty_receipt WHERE kind='checkin'")).n,expected);
  assert.equal((await one(db,"SELECT count(*) n FROM pop_pilot_safety_shift_actions WHERE op='dispatch-call'")).n,cases);
  assert.equal((await one(db,"SELECT count(*) n FROM pop_pilot_safety_shift_actions WHERE op='resolve-call'")).n,cases);
  const loss=clone();
  loss.exec("DELETE FROM pop_pilot_duty_receipt WHERE kind='service' AND actor_index=4905");
  assert.equal((await open(loss).view()).ok,false);
  t.diagnostic(JSON.stringify({actions,reloads,peak,joint,priorCommand,sha:app.sha,services:services.length,roles:ledger.assignments.length}));
});
