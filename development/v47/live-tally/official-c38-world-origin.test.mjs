// Real pinned catalog + isolated in-memory D1-style transactions. Generated
// keys, events and profiles are synthetic; this does not create a poll.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {loadPinnedC38PrivateSource} from '../voting-model/private-profile-source.mjs';
import {newC38EligibilityFreezeReader} from './c38-eligibility-freeze.mjs';
import {npcC38WorldEventBytes} from './c38-world-event-publisher.mjs';
import {createLifecycleGate} from './official-r-launch-lifecycle.mjs';
import {createC38WorldOrigin,c38CatalogIdentityRoot} from './official-c38-world-origin.mjs';
const source=await loadPinnedC38PrivateSource(process.env.C38_WORKER_SOURCE_PATH??new URL('../../../site/_worker.js',import.meta.url));
const hex=x=>Buffer.from(x).toString('hex');
const id='c38-ref-00000000-0000-4000-8000-000000000001',h=x=>x.toString(16).padStart(64,'0');
async function key(keyId){
 const pair=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
 return {keyId,publicKey:hex(await crypto.subtle.exportKey('raw',pair.publicKey)),signingKey:pair.privateKey};
}
const sql=n=>readFileSync(new URL(n+'.sql',import.meta.url),'utf8');
async function fixture(){
 const w=new DatabaseSync(':memory:');
 w.exec(sql('../../v44/core/world-clock'));
 w.exec(sql('c38-eligibility-freeze'));w.exec(sql('official-c38-world-origin'));w.exec(sql('official-c38-world-origin'));
 const t0=w.prepare('SELECT server_ms FROM xile_world_now').get().server_ms;
 // Deterministic authoritative real-time ticks in this database only.
 w.exec('DROP VIEW xile_real_instant; CREATE TABLE xile_real_instant(real_ms INTEGER); INSERT INTO xile_real_instant VALUES('+t0+')');
 const tick=()=>w.exec('UPDATE xile_real_instant SET real_ms=real_ms+10');
 const db={withSession(x){assert.equal(x,'first-primary');return this;},prepare(q){
  const bind=(...a)=>({first:async()=>w.prepare(q).get(...a),all:async()=>({success:true,results:w.prepare(q).all(...a)}),
   run:async()=>({success:true,meta:w.prepare(q).run(...a)})});
  return {bind,...bind()};
 }};
 const readClock=async()=>{const r=w.prepare('SELECT * FROM xile_world_now').get();return {source:'xile_world_now',rate:r.rate,
  worldMs:r.world_ms,revision:r.revision,anchorWorldMs:r.anchor_world_ms,anchorServerMs:r.anchor_server_ms,serverMs:r.server_ms};};
 const at=await readClock();
 const holder={};
 const owner=await key('world'),actor=await key('life');
 const draft={id,kind:'referendum',clockRevision:at.revision,opensAtGameMs:at.worldMs+30000000,
  opensAt:new Date(t0+600000).toISOString(),closesAt:new Date(t0+700000).toISOString()};
 const deps={db,source,...owner,publishers:[{keyId:actor.keyId,publicKey:actor.publicKey}],
  readBoundDraft:async k=>k===id?draft:null,readBoundSnapshot:async k=>k===id?holder.snapshot:null};
 const service=await createC38WorldOrigin(deps);
 const eligibility=newC38EligibilityFreezeReader({db,source,readClock});
 const freeze=()=>eligibility.freeze({contestId:id,districts:[0,1,2,3,4,5,6,7]});
 const gate=createLifecycleGate({env:{XILE_WORLD_DB:db},lifecycleAuthority:service.lifecycleAuthority});
 const event=async (eventId,kind,args={})=>{
  const c=await readClock(),where=['birth','residence'].includes(kind);
  const body={format:'xile-c38-game-lifecycle/1',scope:'fictional-world-lifecycle',eventId,kind,worldMs:c.worldMs,
   clockRevision:c.revision,ordinal:null,cid:null,district:where?0:null,station:where?1:null,sourceRoot:h(10),...args};
  return {body,keyId:actor.keyId,signature:hex(await crypto.subtle.sign('Ed25519',actor.signingKey,
    npcC38WorldEventBytes(body,actor.keyId)))};
 };
 return {w,tick,readClock,freeze,draft,holder,service,gate,deps,event,actor};
}
test('activation is explicit, pinned to the current 50x segment, once only; old history cannot be backfilled',async()=>{
 const {w,tick,readClock,freeze,draft,service,gate,event,deps}=await fixture();
 const pre=await freeze();
 await assert.rejects(service.readWater(),/genesis/);
 await assert.rejects(gate.verify(pre,draft),/genesis/);
 tick();
 const active=await service.activate(),clock=await readClock();
 assert.equal(active.basePopulation,25000000);assert.equal(active.catalogIdentityRoot,c38CatalogIdentityRoot);
 assert.equal(active.genesisServerMs,clock.serverMs);assert.equal(active.genesisWorldMs,clock.worldMs);
 assert.equal(active.genesisRevision,clock.revision);assert.equal(active.sourceHighWater,0);
 await assert.rejects(gate.verify(pre,draft),/draft-clock/);
 await assert.rejects(service.publish(await event('old','birth',{worldMs:pre.cutoffWorldMs})),/event-clock/);
 tick();const restarted=await createC38WorldOrigin(deps);
 assert.equal((await restarted.activate()).genesisRoot,active.genesisRoot);
 await assert.rejects(createC38WorldOrigin({...deps,source:{...source,pins:{...source.pins,total:25000001}}}),/bindings/);
 assert.throws(()=>w.exec('DELETE FROM xile_c38_origin'));
 assert.throws(()=>w.exec('REPLACE INTO xile_c38_origin SELECT * FROM xile_c38_origin'));
 const y=await fixture();y.w.prepare('INSERT INTO xile_c38_civic_births VALUES(1,?, ?,1,0,1,?)')
  .run('existing',clock.worldMs,h(1));
 await assert.rejects(y.service.activate(),/lag|existing/);
});
test('no-change attestation requires signed genesis; authority cannot sign a caller-selected profile root',async()=>{
 const {w,tick,freeze,draft,holder,service,gate,event,deps}=await fixture();
 await service.activate();tick();
 const f=await freeze(),digest=await gate.verify(f,draft);
 const api=service.lifecycleAuthority,proof=await api.readCoverage({id,fence:f});
 assert.equal(proof.body.attestation,'explicit-no-changes');
 assert.notEqual(proof.body.sourceSnapshotRoot,f.censusManifest);
 assert.equal(proof.body.sourceHighWater,0);
 const q={id,registry:h(1),identityRoot:c38CatalogIdentityRoot,snapshotRoot:h(4),basisDigest:f.basisDigest,lifecycleDigest:digest};
 await assert.rejects(api.readBinding(q),/unbound/);
 holder.snapshot={...q,verified:true,worldMs:f.cutoffWorldMs,population:f.population,clockRevision:f.clockRevision};
 const authority={...holder.snapshot,sourceContext:{clockRevision:f.clockRevision}};
 await assert.rejects(api.readBinding({...q,snapshotRoot:h(88)}),/unbound/);
 assert.equal(await gate.verify(f,draft,{storedDigest:digest,authority}),digest);
 await assert.rejects(service.publish(await event('late','birth')),/source position/);
 tick();await service.publish(await event('new','birth'));
 const restart=await createC38WorldOrigin(deps);
 assert.deepEqual(await restart.lifecycleAuthority.readCoverage({id,fence:f}),proof);
 assert.equal(await gate.verify(f,draft,{storedDigest:digest,authority}),digest);
 assert.throws(()=>w.exec('DELETE FROM xile_c38_exports'));
 assert.equal((await service.readWater()).sourceHighWater,1);
});
test('signed upstream events project atomically; gap, rollback, replay, forged identities, death and migration',async()=>{
 const {w,tick,freeze,draft,service,gate,event}=await fixture();
 await service.activate();tick();
 const born=await event('one','birth');
 await assert.rejects(service.publish({...born,signature:'0'.repeat(128)}),/invalid-world-event/);
 const first=await service.publish(born);
 assert.equal(first.cid,'PN040000001');assert.equal(first.ordinal,25000001);
 assert.deepEqual(await service.publish(born),{...first,replayed:true});
 await assert.rejects(service.publish(await event('one','birth',{district:2,station:32})),/conflict/);
 const claim={ordinal:first.ordinal,cid:first.cid};
 tick();
 await service.publish(await event('move','residence',{...claim,district:2,station:33}));
 tick();await service.publish(await event('leave','outside',claim));
 tick();await service.publish(await event('end','deceased',claim));
 tick();await assert.rejects(service.publish(await event('undo','residence',claim)),/deceased/);
 await assert.rejects(service.publish(await event('rogue','outside',{ordinal:1,cid:'PN000000001'})),/wrong-cid/);
 await service.publish(await event('real-catalog','residence',{ordinal:1,cid:'PN000000003',district:4,station:66}));
 const state=await service.readWater();
 assert.equal(state.sourceHighWater,5);assert.equal(state.appliedHighWater,5);
 assert.equal(state.birthHighWater,1);assert.equal(state.eventHighWater,4);
 assert.throws(()=>w.exec('DELETE FROM xile_c38_source'));
 assert.throws(()=>w.prepare('INSERT INTO xile_c38_civic_births VALUES(2,?,?,1,0,1,?)').run('unbound',state.worldMs,h(2)),/source required/);
 const f=await freeze();assert.match(await gate.verify(f,draft),/^[a-f0-9]{64}$/);
 const x=await service.lifecycleAuthority.readCoverage({id,fence:f});
 assert.equal(x.body.attestation,'complete');assert.equal(x.body.sourceHighWater,5);
 // Deliberately corrupt the separate test projection without changing count.
 w.exec('DROP TRIGGER xile_c38_civic_no_update; UPDATE xile_c38_civic_events SET station=67 WHERE ordinal=1');
 tick();const next=await freeze();await assert.rejects(gate.verify(next,draft),/projection-root/);
});

test('private Worker harness: no HTTP capability, disabled RPC, one-shot activation and read-only export',async()=>{
 const {registerHooks}=await import('node:module');
 const {emitPinnedC38ServerModule}=await import('../voting-model/private-profile-source.mjs');
 const catalog=await emitPinnedC38ServerModule({workerSource:readFileSync(process.env.C38_WORKER_SOURCE_PATH??
   new URL('../../../site/_worker.js',import.meta.url),'utf8')});
 const hooks=registerHooks({
  resolve(s,c,next){
   if(s==='cloudflare:workers')return {url:'fixture:classes',shortCircuit:true};
   if(s==='./verified-c38-origin-catalog.mjs')return {url:'fixture:catalog',shortCircuit:true};
   return next(s,c);
  },
  load(url,c,next){
   if(url==='fixture:classes')return {format:'module',source:'export class WorkerEntrypoint{constructor(ctx,env){this.env=env;}}',shortCircuit:true};
   if(url==='fixture:catalog')return {format:'module',source:catalog,shortCircuit:true};
   return next(url,c);
  }});
 try{
  const {default:Export,C38WorldActivation:Activate,C38WorldEvents:Writer}=await import('./official-c38-world-entry.mjs');
  const {deps,draft,freeze}=await fixture(),env={ENVIRONMENT:'disabled'};
  const ex=new Export({},env),ctrl=new Activate({},env),writer=new Writer({},env);
  for(const api of [ex,ctrl,writer]){
   const r=await api.fetch(new Request('https://example.invalid/activate',{method:'POST'}));
   assert.equal(r.status,403);assert.equal(await r.text(),'');
  }
  assert.equal(typeof ex.activate,'undefined');assert.equal(typeof ex.sign,'undefined');
  await assert.rejects(ex.readWater());await assert.rejects(ctrl.activate());
  const k=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  Object.assign(env,{ENVIRONMENT:'production',XILE_WORLD_DB:deps.db,XILE_OWNER_DRAFTS:{readBoundDraft:deps.readBoundDraft},
    C38_ORIGIN_ED25519_PKCS8:hex(await crypto.subtle.exportKey('pkcs8',k.privateKey)),C38_ORIGIN_KEY_ID:'fixture-world',
    C38_ORIGIN_PUBLIC_KEY:hex(await crypto.subtle.exportKey('raw',k.publicKey))});
  await assert.rejects(ctrl.activate());
  env.C38_ALLOW_GENESIS='approved-c38-activation-no-backfill-v1';
  const a=await ctrl.activate();delete env.C38_ALLOW_GENESIS;
  await assert.rejects(ctrl.activate());
  assert.equal((await ex.readWater()).genesisRoot,a.genesisRoot);
  const lifecycleAuthority={keyId:env.C38_ORIGIN_KEY_ID,publicKey:env.C38_ORIGIN_PUBLIC_KEY,
    readCoverage:x=>ex.readCoverage(x),readBinding:x=>ex.readBinding(x)};
  const gate=createLifecycleGate({env,lifecycleAuthority}),f=await freeze();
  await assert.rejects(gate.verify(f,draft),/unavailable/);
  const life=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  Object.assign(env,{C38_WORLD_SOURCE_MODE:'canonical-rpc-v1',C38_WORLD_SOURCE_KEY_ID:'test-life',
   C38_WORLD_SOURCE_ED25519_PKCS8:hex(await crypto.subtle.exportKey('pkcs8',life.privateKey)),
   C38_WORLD_SOURCE_PUBLIC_KEY:env.C38_ORIGIN_PUBLIC_KEY});
  await assert.rejects(gate.verify(f,draft),/unavailable/);
  env.C38_WORLD_SOURCE_PUBLIC_KEY=hex(await crypto.subtle.exportKey('raw',life.publicKey));
  const digest=await gate.verify(f,draft);assert.match(digest,/^[0-9a-f]{64}$/);
  await assert.rejects(ex.readBinding({id,basisDigest:f.basisDigest,registry:h(1),lifecycleDigest:digest,
   identityRoot:c38CatalogIdentityRoot,snapshotRoot:h(4)}),/unavailable/);
  assert.equal(typeof writer.publish,'undefined');
  await assert.rejects(writer.birth({eventId:'fiction-bound-event-01',district:0,station:1,worldMs:1}));
  const e=new DatabaseSync(':memory:');
  e.exec(sql('npc-v2-snapshot-authority'));
  e.exec(`CREATE TABLE xile_ref_national_fences(election_id TEXT PRIMARY KEY,basis_digest TEXT,fence_json TEXT);
    CREATE TABLE xile_ref_national_lifecycle(election_id TEXT PRIMARY KEY,basis_digest TEXT,lifecycle_digest TEXT);
    CREATE TABLE xile_ref_publication_revoked(election_id TEXT PRIMARY KEY);`);
  env.XILE_ELECTION_DB={prepare:q=>({bind:(...a)=>({first:async()=>e.prepare(q).get(...a)})})};
  e.prepare('INSERT INTO xile_ref_national_fences VALUES(?,?,?)').run(id,f.basisDigest,JSON.stringify(f));
  e.prepare('INSERT INTO xile_ref_national_lifecycle VALUES(?,?,?)').run(id,f.basisDigest,digest);
  draft.title='虚构城内延长开放时间';
  const {npcV2AuthorityDigest,npcV2AuthorityMessage}=await import('./npc-v2-snapshot-authority.mjs');
  const now=Date.now(),m={format:'xile-fictional-npc-authority/1',scope:'fictional-npc-only',id,text:draft.title,
   worldMs:f.cutoffWorldMs,clockRevision:f.clockRevision,registry:h(1),identityRoot:c38CatalogIdentityRoot,snapshotRoot:h(4),
   profileLogicDigest:h(5),memoryRoot:h(6),privateTraitsRoot:h(7),population:f.population,model:'xile-fictional-political-profile-v2',
   effects:[{axis:'education',change:1}],approvedAtUtcMs:now-50,expiresAtUtcMs:now+900000};
  const pin=await npcV2AuthorityDigest(m),signatures=[],rolePins=[];
  for(const role of ['simulation-curator','election-auditor']){
   const {signingKey,...row}=await key('fixture-'+role);rolePins.push({...row,role});
   signatures.push(row.keyId,hex(await crypto.subtle.sign('Ed25519',signingKey,npcV2AuthorityMessage(role,row.keyId,pin))));
  }
  env.C38_SNAPSHOT_APPROVERS=JSON.stringify(rolePins);
  e.prepare('INSERT INTO xile_ref_npc_v2_authority VALUES(?,?,?,?,?,?,?)').run(id,JSON.stringify(m),pin,...signatures);
  const context={storedDigest:digest,authority:{...m,verified:true,sourceContext:{clockRevision:f.clockRevision}}};
  assert.equal(await gate.verify(f,draft,context),digest);
  e.prepare('INSERT INTO xile_ref_npc_v2_authority_revoked VALUES(?,?)').run(id,Date.now());
  await assert.rejects(gate.verify(f,draft,context),/unavailable/);e.close();
 }finally{hooks.deregister();}
});

test('canonical lifecycle commands commit trusted current facts, replay only exact commands, and never backfill',async()=>{
 const {w,tick,readClock,service,actor,deps}=await fixture();
 const {createC38WorldCommands}=await import('./official-c38-world-commands.mjs');
 const make=()=>createC38WorldCommands({db:deps.db,source,authority:service,issuer:actor.keyId,signingKey:actor.signingKey});
 const api=await make();
 const birth={eventId:'fiction-birth-case-01',district:0,station:1};
 await assert.rejects(api.birth(birth),/genesis/);
 await service.activate();tick();
 const clock=await readClock();
 const committed=await api.birth(birth);
 assert.equal(committed.ordinal,25000001);
 assert.equal(w.prepare('SELECT world_ms FROM xile_c38_source').get().world_ms,clock.worldMs);
 tick();
 assert.deepEqual(await (await make()).birth(birth),{...committed,replayed:true});
 await assert.rejects(api.birth({...birth,station:2}),/conflicting-command/);
 await assert.rejects(api.birth({...birth,eventId:'fiction-birth-case-02',worldMs:clock.worldMs-50}),/shape/);
 const npc={ordinal:committed.ordinal,cid:committed.cid};
 const moved=await api.move({...npc,eventId:'fiction-case-move-01',district:3,station:50});
 assert.equal(moved.sequence,2);tick();
 await api.leave({...npc,eventId:'fiction-case-leave-01'});tick();
 await api.death({...npc,eventId:'fiction-case-death-01'});tick();
 await assert.rejects(api.move({...npc,eventId:'fiction-case-illegal-move-01',district:3,station:51}),/deceased/);
 await assert.rejects(api.death({ordinal:1,cid:'PN000000001',eventId:'fiction-wrong-subject-01'}),/wrong-cid/);
 const state=await service.readWater();
 assert.equal(state.birthHighWater,1);assert.equal(state.eventHighWater,3);
 assert.equal(state.appliedHighWater,4);
});

test('game reads and roster proofs agree whichever reaches the SQL cutoff first',async()=>{
 const {tick,freeze,draft,service,actor,deps}=await fixture();
 const {createC38WorldCommands}=await import('./official-c38-world-commands.mjs');
 const api=await createC38WorldCommands({db:deps.db,source,authority:service,issuer:actor.keyId,signingKey:actor.signingKey});
 await service.activate();tick();
 const life={ordinal:1,cid:'PN000000003'},base=await api.readState(life);
 const move={...life,eventId:'fixture-cutoff-move-01',district:(base.district+1)%8,station:((base.district+1)%8)*16};
 const first=await freeze(),proof=await service.lifecycleAuthority.readCoverage({id,fence:first});
 assert.equal(proof.body.sourceHighWater,0);
 await assert.rejects(api.move(move),/source position/);
 assert.deepEqual(await api.readState(life),base); // a refused race was never a game move
 tick();
 const commit=await api.move(move);
 assert.equal(commit.sequence,1);
 assert.equal((await api.readState(life)).district,move.district);
 const second=await freeze();
 assert.equal(second.eventHighWater,1);
 const updated=await service.lifecycleAuthority.readCoverage({id,fence:second});
 assert.equal(updated.body.sourceHighWater,1);
 assert.deepEqual(await service.lifecycleAuthority.readCoverage({id,fence:first}),proof);
 assert.deepEqual(await api.move(move),{...commit,replayed:true});
 const unborn={ordinal:25000001,cid:'PN040000001'};
 assert.equal(await api.readState(unborn),null);
 tick();await api.birth({eventId:'fixture-cutoff-birth-01',district:1,station:16});
 assert.equal((await api.readState(unborn)).age,0);
 tick();await api.death({...unborn,eventId:'fixture-cutoff-death-01'});
 assert.equal((await api.readState(unborn)).status,'deceased');
});
