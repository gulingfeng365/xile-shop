import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {createIsolatedRouteWalkController,isolatedRouteWalkAuthority,isolatedRouteWalkDDL,isolatedRouteWalkMarker} from './world63-isolated-route-walk-controller.mjs';
import {mountIsolatedRouteWalkUI,encodeIsolatedRouteWalkCapability} from '../../site/city2d-isolated-route-walk-ui.js';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {workplaceSpace,workplaceRoute} from './world63-workplace-space.mjs';
import {prepareIsolatedInteriorMigration,createIsolatedFormalInteriorOwner,isolatedInteriorAuthority as A} from './world63-formal-interior-owner-candidate.mjs';
const MARK='isolated-formal-interior-owner-v1',epochId='national-initial-world.formal.v2',epochAt=1700000000000,topologyHash='a'.repeat(64),staticMapRevision='b'.repeat(64);
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
function wrap(sql){
 const stmt=(s,args=[])=>{const t=sql.prepare(s);return {sql:s,args,async first(){return t.get(...args)??null},async all(){return {results:t.all(...args)}},async run(){return {meta:{changes:t.run(...args).changes}}}}};
 return {prepare(s){return {bind:(...a)=>stmt(s,a),...stmt(s)}},async batch(rows){sql.exec('BEGIN IMMEDIATE');try{const results=[];for(const r of rows)results.push(await r.run());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}};
}
test('actual isolated continuous mapped walk UI through original durable interior owner',async()=>{
 const map=expand(region(simulate(0)),0,()=>{}),police=workplaceSpace(map,'district-0-1',1),clinic=workplaceSpace(map,'district-0-4',1),school=workplaceSpace(map,'road-964043736',1);
 assert.ok(police&&clinic&&school,'actual public police, clinic and named primary-school geometry');
 assert.ok(workplaceRoute(map,{plotId:school.plotId,floor:1,from:{room:school.room,position:school.landing},target:school.room+'/teacher',others:[]}));
 const sql=new DatabaseSync(':memory:');sql.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE sessions(token TEXT PRIMARY KEY,uid TEXT,valid INTEGER);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_receipts(actor TEXT,command TEXT,delta INTEGER,request_id TEXT,world_ms INTEGER,version INTEGER);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_pop_members(epoch_id TEXT,epoch_at INTEGER,ordinal INTEGER,source_kind TEXT,cid TEXT,generation INTEGER,revision INTEGER,current_json TEXT,PRIMARY KEY(epoch_id,epoch_at,ordinal));
 CREATE TABLE world63_c38_allocation_manifest(epoch_id TEXT,epoch_at INTEGER,manifest_id TEXT);
 CREATE TABLE world63_c38_allocation_revocations(manifest_id TEXT);
 CREATE TABLE society_pop_generated_ranges(epoch_id TEXT,epoch_at INTEGER,ranges_json TEXT);`);
 sql.exec(readFileSync(new URL('./world63-formal-motion-encounter-candidate.sql',import.meta.url),'utf8'));
 sql.exec(isolatedRouteWalkDDL);
 const guard=sql.prepare("SELECT sql FROM sqlite_schema WHERE type='trigger' AND name='world63_formal_motion_guard'").get().sql;
 await assert.rejects(prepareIsolatedInteriorMigration(guard,'0'.repeat(64),A));
 const migration=await prepareIsolatedInteriorMigration(guard,await sha(guard),A);
 sql.exec('BEGIN');for(const d of migration.ddl)sql.exec(d);sql.exec('COMMIT');
 sql.prepare('INSERT INTO users VALUES(?),(?)').run('player-a','player-other');
 sql.prepare('INSERT INTO sessions VALUES(?,?,1),(?,?,1)').run('session-a','player-a','session-other','player-other');
 sql.prepare('INSERT INTO society_world VALUES(1,2,?)').run(JSON.stringify({format:2,now:epochAt}));
 sql.prepare("INSERT INTO society_receipts VALUES('','initial-national-world',0,?,?,2)").run(epochId,epochAt);
 sql.prepare("INSERT INTO society_entities VALUES('people',?,2,?)").run('player-a',JSON.stringify({cid:'player-cid',generation:1,firm:1,role:0,health:100}));
 sql.prepare("INSERT INTO society_entities VALUES('people',?,2,?)").run('player-other',JSON.stringify({cid:'other-cid',generation:1,firm:1,role:0,health:100}));
 sql.prepare('INSERT INTO world63_c38_allocation_manifest VALUES(?,?,?)').run(epochId,epochAt,'synthetic-manifest');
 sql.prepare('INSERT INTO society_pop_generated_ranges VALUES(?,?,?)').run(epochId,epochAt,JSON.stringify([[1,10]]));
 const subjects=[{kind:'player',key:'player-a',cid:'player-cid',generation:1,originReceipt:'synthetic-verified-arrival'},
 {kind:'generated-npc',key:'1',cid:'npc-cid',generation:1,originReceipt:'synthetic-scene-anchor',manifestId:'synthetic-manifest'},
 {kind:'player',key:'player-other',cid:'other-cid',generation:1,originReceipt:'other-verified-arrival'}];
 const insert=sql.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
 for(const [i,s] of subjects.entries()){
  const space=i===1?clinic:i===2?school:police,pt=space.entrance.approach;
  insert.run(epochId,epochAt,s.kind,s.key,s.cid,s.generation,'arrival-'+i,-1,s.kind==='player'?'verified-arrival-anchor':'generated-scene-anchor',2,epochAt,Date.now()-150,topologyHash,...pt,...pt,s.originReceipt,'1'.repeat(64));
 }
 // Synthetic registered-state fixture AFTER genuine original generated anchor;
 // starting anchor is never claimed to certify travel. Original range/manifest
 // triggers still govern subsequent generated movement. No production member.
 sql.prepare('INSERT INTO society_pop_members VALUES(?,?,?,?,?,?,?,?)').run(epochId,epochAt,1,'generated-npc','npc-cid',1,1,JSON.stringify({lifeState:'active',occupation:{employerId:'clinic-fixture',sector:4,roleKey:'base:0',assignmentId:'clinic-assignment'}}));
 const db=wrap(sql),env={XILE_DB:db,WORLD63_FORMAL_INTERIOR_FIXTURE:MARK,WORLD63_ISOLATED_ROUTE_WALK_FIXTURE:isolatedRouteWalkMarker},scheduler=Symbol('synthetic authorized scheduler');
 const authorize=async req=>sql.prepare('SELECT uid FROM sessions WHERE token=? AND valid=1').get(req.headers.get('X-Fixture-Session'))?.uid??null;
 const own=new Request('https://fixture.invalid/',{headers:{'X-Fixture-Session':'session-a',cookie:'__Host-xile_session=session-a'}}),other=new Request('https://fixture.invalid/',{headers:{'X-Fixture-Session':'session-other',cookie:'__Host-xile_session=session-other'}});
 let topology=topologyHash,revision=staticMapRevision,clockRunning=true,sceneReceipt='synthetic-complete-scene',grant=true,externalOthers=[];
 const q=async(_env,s)=>({source:'formal-motion-context-v2',epochId,epochAt,worldVersion:sql.prepare('SELECT version FROM society_world').get().version,processedMs:epochAt,worldMs:epochAt,nowMs:Date.now(),topologyHash:topology,staticMapRevision:revision,map,clockRunning,actorCid:s.cid,actorGeneration:s.generation,subjectKind:s.kind,subjectKey:s.key});
 const open=()=>createIsolatedFormalInteriorOwner({env,db,authority:A,approveSubjects:subjects,authorize,readCurrentContext:q,schedulerCapability:scheduler,
 readPhysicalScene:async ({context,subject})=>({scope:MARK,complete:true,receipt:sceneReceipt,epochId,epochAt,worldVersion:context.worldVersion,topologyHash,staticMapRevision,realMs:Date.now(),others:[...externalOthers,...sql.prepare("SELECT h.x,h.y FROM world63_formal_motion_heads h WHERE (h.subject_kind,h.subject_key)<>(?,?) AND NOT EXISTS(SELECT 1 FROM world63_formal_interior_frame_v1 f WHERE f.request_id=h.last_request AND f.subject_kind=h.subject_kind AND f.subject_key=h.subject_key AND f.room_after<>'street')").all(subject.kind,subject.key).map(x=>({room:'street',position:[x.x,x.y]}))]}),
 readVenueAssignment:async ({subject,context,roleRevision,plotId})=>({scope:MARK,active:grant,assignmentReceipt:'synthetic-assignment-'+subject.key,roleKey:'base:0',cid:subject.cid,generation:subject.generation,worldVersion:context.worldVersion,roleRevision,plotId,assignmentId:'clinic-assignment',employerId:'clinic-fixture'})});
 const owner=open();assert.ok(owner);
 const head=s=>sql.prepare("SELECT * FROM world63_formal_motion_heads WHERE subject_kind=? AND subject_key=?").get(s.kind,s.key);
 let serial=0;
 const act=async(i,op,plot,target,override={})=>{
  const s=subjects[i],input={op,requestId:'fixture-'+(++serial),expectedSeq:head(s).seq,plotId:plot,...(target===undefined?{}:{target}),...override};
  return i===1?owner.actNpc(scheduler,env,s.key,input):owner.act(i===0?own:other,env,input);
 };
 const ok=async(...args)=>{const v=await act(...args);assert.equal(v.ok,true,JSON.stringify(v));return v};
 async function advance(i,space,target){
  const to=target==='exit'?space.landing:space.stations.find(s=>s.id===target).position;
  for(let j=0;j<35;j++){
   await delay(1450);
   let v=await act(i,'walk',space.plotId,target);
   if(v.code==='fresh-hold-required'){await ok(i,'hold',space.plotId);await delay(1100);v=await act(i,'walk',space.plotId,target)}
   assert.equal(v.ok,true,JSON.stringify(v));
   if(v.position[0]===to[0]&&v.position[1]===to[1])return v;
  }throw Error('actual mapped route did not converge');
 }
 try{
  await delay(950);await ok(0,'street-walk',police.plotId);await delay(130);await ok(0,'enter',police.plotId);
  const target=police.room+'/base-0',tasks=[],transportCalls=[];
  const opts={authority:isolatedRouteWalkAuthority,env,db,interiorOwner:owner,authorize,subject:{uid:'player-a',cid:'player-cid',generation:1,epochId,epochAt,plotId:police.plotId,targets:[target]},readTarget:async(plot,id)=>plot===police.plotId?police.stations.find(s=>s.id===id):null,waitUntil:p=>tasks.push(p)};
  let controller=createIsolatedRouteWalkController(opts);assert.ok(controller);
  assert.equal(createIsolatedRouteWalkController({...opts,authority:null}),null);
  assert.equal((await controller.command(other,{op:'start',requestId:'wrong-user',target,steps:4})).status,403);
  assert.equal((await controller.command(own,{op:'start',requestId:'bad-target',target:'arbitrary',steps:4})).status,400);
  class E{constructor(tag){this.tag=tag;this.children=[];this.events={};this.value='';this.disabled=false}setAttribute(){}append(...items){this.children.push(...items);if(this.tag==='select'&&!this.value)this.value=items[0].value}addEventListener(k,f){this.events[k]=f}remove(){this.removed=true}click(){if(!this.disabled)this.events.click?.()}}
  const doc={hidden:false,events:{},createElement:t=>new E(t),addEventListener(k,f){this.events[k]=f},removeEventListener(k){delete this.events[k]}},host=new E('main'),paint=[];
  const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']),payload={scope:isolatedRouteWalkMarker,capabilityId:'fixture-capability',plotId:police.plotId,targets:[{id:target,label:'岗位'}],issuedRealMs:Date.now(),expiresRealMs:Date.now()+60000};
  const capability={payload,signature:Buffer.from(await crypto.subtle.sign('Ed25519',pair.privateKey,encodeIsolatedRouteWalkCapability(payload))).toString('base64url')};
  const transport=async intent=>{transportCalls.push(intent?.op??'read');return intent?controller.command(own,intent):controller.read(own)};
  const mount={host,capability,publicKey:pair.publicKey,transport,paint:x=>paint.push(x),document:doc};
  assert.equal(await mountIsolatedRouteWalkUI({...mount,capability:{...capability,signature:'x'.repeat(86)}}),null);assert.equal(transportCalls.length,0);
  const ui=await mountIsolatedRouteWalkUI(mount);assert.ok(ui);const [,select,steps,start,pauseButton,resume,stop,refresh]=ui.panel.children;
  steps.value='8';select.value=target;start.click();await delay(450);
  assert.equal((await controller.read(own)).state,'active');assert.equal(await controller.blocksOtherMutation(),true);
  const stored=sql.prepare('SELECT request_id FROM isolated_route_walk_job_v1').get();
  const replay=await controller.command(own,{op:'start',requestId:stored.request_id,target,steps:8});
  assert.ok(replay.ok);assert.equal(sql.prepare('SELECT COUNT(*) n FROM isolated_route_walk_job_v1').get().n,1);
  // Actual owner edges use existing #1271 time/position/receipt checks. Wait
  // until one genuine walk commits, then explicitly pause.
  let before;
  for(let k=0;k<6;k++){await delay(800);before=await controller.read(own);if(before.completed>=1&&before.state==='active')break;}
  assert.ok(before.completed>=1&&before.state==='active',JSON.stringify(before));await delay(300);
  // Avoid depending on DOM polling timing for the control itself.
  const paused=await controller.command(own,{op:'pause',jobId:before.jobId});assert.equal(paused.state,'paused');const seq=head(subjects[0]).seq;
  doc.hidden=true;doc.events.visibilitychange();const posts=transportCalls.filter(x=>x!=='read').length;
  await delay(1300);assert.equal(head(subjects[0]).seq,seq);assert.equal(transportCalls.filter(x=>x!=='read').length,posts);
  controller=createIsolatedRouteWalkController(opts);assert.ok(controller);assert.equal((await controller.read(own)).state,'paused');
  doc.hidden=false;doc.events.visibilitychange();refresh.click();await delay(350);assert.equal(ui.state().state,'paused');
  resume.click();await delay(400);let after;
  for(let k=0;k<8;k++){await delay(700);after=await controller.read(own);if(after.completed>paused.completed||after.state==='completed')break}
  assert.ok(after.completed>=paused.completed+1,JSON.stringify(after));await delay(250);
  if(after.state==='active'){const stopped=await controller.command(own,{op:'stop',jobId:after.jobId});assert.equal(stopped.state,'stopped')}
  await Promise.all(tasks);const last=await controller.read(own),h=head(subjects[0]);
  assert.ok(['stopped','completed'].includes(last.state));assert.equal(last.seq,h.seq);assert.equal(last.cursorCurrent,true);
  const frame=sql.prepare("SELECT count(*) n FROM world63_formal_interior_frame_v1 f JOIN world63_formal_motion_receipts r ON (f.epoch_id,f.epoch_at,f.subject_kind,f.subject_key,f.request_id)=(r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id) WHERE f.subject_key='player-a' AND f.operation='walk' AND f.request_id LIKE 'route-%'").get().n;assert.equal(frame,last.completed);
  const seqEnd=h.seq;await delay(1200);assert.equal(head(subjects[0]).seq,seqEnd);
  assert.equal(sql.prepare("SELECT count(*) n FROM society_receipts").get().n,1);
  assert.equal(await controller.blocksOtherMutation(),false);assert.ok(paint.length>=1);ui.close();
 }finally{sql.close()}
});
