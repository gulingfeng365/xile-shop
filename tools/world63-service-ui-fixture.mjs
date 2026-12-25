// Test-only real #483 initial-state owner setup.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createProtectedOccupationServicePilot,occupationServicePilotPath} from '../development/society/world63-occupation-service-pilot-gateway.mjs';
import {approvedServicePilotBootstrap,prepareServicePilot,bootstrapApprovedOccupationServicePilot} from '../development/society/world63-occupation-service-pilot-bootstrap.mjs';
const root='https://isolated.test',url=root+occupationServicePilotPath,allowed='server-admitted-fixture';
function D1(s){
 const statement=(sql,args=[])=>{
  const params=/\?\d+/.test(sql)?[Object.fromEntries(args.map((v,i)=>[String(i+1),v]))]:args;
  const run=()=>({success:true,meta:{changes:s.prepare(sql).run(...params).changes}}),all=()=>({success:true,results:s.prepare(sql).all(...params)});
  return {bind:(...v)=>statement(sql,v),first:async()=>s.prepare(sql).get(...params)??null,all:async()=>all(),run:async()=>run(),apply:()=>/^\s*(SELECT|WITH)\b/i.test(sql)||/\bRETURNING\b/i.test(sql)?all():run()};
 };
 return {prepare:sql=>statement(sql),batch:async b=>{s.exec('BEGIN IMMEDIATE');try{const out=b.map(x=>x.apply());s.exec('COMMIT');return out}catch(e){s.exec('ROLLBACK');throw e}}};
}
async function fixture(t,kind){
 const m=prepareServicePilot(kind);assert.ok(m.ok,m.reason);
 const s=new DatabaseSync(':memory:'),formal=new DatabaseSync(':memory:'),primary=new DatabaseSync(':memory:');t.after(()=>{s.close();formal.close();primary.close()});
 const db=D1(s),fd=D1(formal),pd=D1(primary);
 s.exec('PRAGMA foreign_keys=ON; CREATE TABLE pop_pilot_meta(pilot_id TEXT PRIMARY KEY,epoch TEXT NOT NULL,mode TEXT NOT NULL)');
 s.prepare('INSERT INTO pop_pilot_meta VALUES(?,?,?)').run(m.pilotId,m.epoch,m.scope.mode);
 for(const f of ['world63-occupation-pilot-identity-d1.sql','world63-occupation-economy-pilot.sql','world63-occupation-duty-d1.sql','world63-occupation-pilot-scene.sql','world63-occupation-'+kind+'-pilot.sql'])s.exec(readFileSync(new URL('../development/society/'+f,import.meta.url),'utf8'));
 formal.exec("CREATE TABLE users(uid TEXT);CREATE TABLE wallet_canary(n INTEGER);INSERT INTO wallet_canary VALUES(9876)");
 primary.exec("CREATE TABLE pop_pilot_meta(pilot_id TEXT,epoch TEXT,mode TEXT);INSERT INTO pop_pilot_meta VALUES('trial-city2','synthetic.pop.city2.v1','isolated-nonplayer-v1');CREATE TABLE payroll_canary(n INTEGER);INSERT INTO payroll_canary VALUES(12)");
 const approval={approved:true,kind,proofId:'operator-approved-fixture',...m.scope,selection:m.selection};
 assert.equal((await bootstrapApprovedOccupationServicePilot(db,kind,approval,null)).ok,false);
 const opposite=kind==='clinic'?'Pop_Pilot_Cleaning_Probe':'Pop_Pilot_Clinic_Probe';
 s.exec('CREATE TABLE '+opposite+'(n INTEGER)');
 assert.equal((await bootstrapApprovedOccupationServicePilot(db,kind,approval,approvedServicePilotBootstrap)).ok,false);
 assert.equal(s.prepare('SELECT COUNT(*) n FROM pop_pilot_identity_records').get().n,0);
 s.exec('DROP TABLE '+opposite);
 assert.equal((await bootstrapApprovedOccupationServicePilot(db,kind,{...approval,selection:'local-1-2-3'},approvedServicePilotBootstrap)).ok,false);
 const boot=await bootstrapApprovedOccupationServicePilot(db,kind,approval,approvedServicePilotBootstrap);assert.ok(boot.ok,boot.reason);
 const n=t=>s.prepare('SELECT count(*) n FROM '+t).get().n;
 for(const table of ['pop_pilot_economy_receipts','pop_pilot_duty_receipt','pop_pilot_duty_binding','pop_pilot_scene_state','pop_pilot_scene_receipts',kind==='clinic'?'pop_pilot_clinic_actions':'pop_pilot_cleaning_actions'])assert.equal(n(table),0);
 assert.equal(JSON.parse(s.prepare('SELECT body FROM pop_pilot_economy_head').get().body).assignments.length,0);
 assert.equal(s.prepare('SELECT world_ms FROM pop_pilot_duty_head').get().world_ms,m.initialClock);
 assert.equal((await bootstrapApprovedOccupationServicePilot(db,kind,approval,approvedServicePilotBootstrap)).reason,'service-pilot-not-empty');
 const authorize=(request,env)=>request.headers.get('x-fixture-auth');
 const handler=createProtectedOccupationServicePilot({enabled:true,kind,authorize}),off=createProtectedOccupationServicePilot({kind,authorize});
 const env={XILE_DB:fd,POP_PILOT_DB:pd,POP_SERVICE_PILOT_DB:db,WORLD63_POP_SERVICE_ACTIVE:m.scope.mode,WORLD63_POP_SERVICE_ID:m.pilotId,WORLD63_POP_SERVICE_EPOCH:m.epoch,WORLD63_POP_SERVICE_UID:allowed};
 async function send(body=null,opts={}){
  const headers={'X-Xile-Map-Mode':'national-63','x-fixture-auth':opts.uid??allowed,...(body?{origin:root,'Content-Type':'application/json'}:{}),...opts.headers};
  const req=new Request(opts.url??url,{method:body?'POST':'GET',headers,...(body?{body:JSON.stringify(body)}:{})});
  const res=await (opts.off?off:handler)(req,{...env,...opts.env});return {status:res.status,value:await res.json()};
 }
 let serial=0;
 const mix=()=>s.exec('CREATE VIEW '+opposite+' AS SELECT 1 AS n');
 const unmix=()=>s.exec('DROP VIEW '+opposite);
 const perform=async(action,requestId='srv_action_'+String(++serial).padStart(10,'0'))=>send({action,requestId,selection:m.selection});
 return {m,s,db,formal,primary,n,send,perform,env,mix,unmix,handler};
}

export async function createServiceBrowserFixture(kind){const cleanups=[],f=await fixture({after:cb=>cleanups.push(cb)},kind);return {...f,close(){for(const cb of cleanups)cb()}}}
