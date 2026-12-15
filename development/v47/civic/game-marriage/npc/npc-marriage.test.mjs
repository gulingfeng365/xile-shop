import {DatabaseSync} from 'node:sqlite';
import {createHash,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import worker from '../admin/game-marriage-source-view.mjs';
import npcWorker from './npc-marriage-worker.mjs';
import * as romance from './npc-romance-profiles.mjs';
const get=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const schema=get('../game-marriage.sql'),adminSchema=get('../admin/game-marriage-admin.sql'),npcSchema=get('./npc-marriage.sql');
const origin='https://xn--fjqs1p.shop',path='/api/world/marriage-certificate';
const A='A'.repeat(43),B='B'.repeat(43),C='C'.repeat(43),D='D'.repeat(43);
const req=(method,tk,data,from=origin)=>new Request(origin+path,{method,headers:{Origin:from,'Content-Type':'application/json',...(tk?{Cookie:'__Host-xile_session='+tk}:{})},body:method==='POST'?JSON.stringify(data):undefined});
async function world(){
 const q=new DatabaseSync(':memory:');q.exec("PRAGMA foreign_keys=ON;CREATE TABLE users(id TEXT PRIMARY KEY);CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id),expires_at TEXT NOT NULL);CREATE TABLE player_uids(public_uid INTEGER PRIMARY KEY,user_id TEXT NOT NULL UNIQUE REFERENCES users(id));");
 q.exec(schema);q.exec(adminSchema);q.exec(npcSchema);
 for(const [i,t] of [A,B,C,D].entries()){
 const a='p'+(i+1);q.prepare('INSERT INTO users VALUES (?)').run(a);q.prepare('INSERT INTO player_uids VALUES (?,?)').run(i+1,a);
 q.prepare('INSERT INTO sessions VALUES (?,?,?)').run(createHash('sha256').update(t).digest('hex'),a,new Date(Date.now()+600000).toISOString());
 }
 const api={prepare(sql){const s=q.prepare(sql);s.setAllowBareNamedParameters(true);const marks=[...sql.matchAll(/\?(\d+)/g)];const values=(p)=>marks.length?[Object.fromEntries(p.map((v,i)=>['?'+(i+1),v]))]:p;return {all:async()=>({success:true,results:s.all()}),bind(...p){return {first:async()=>s.get(...values(p)),run:async()=>{const r=s.run(...values(p));return {success:true,meta:{changes:Number(r.changes)}};},all:async()=>({success:true,results:s.all(...values(p))})};}};},batch:async(list)=>Promise.all(list.map(x=>x.all()))};
 async function call(u,action,fields={},rid=randomUUID()){const r=await worker.fetch(req(action?'POST':'GET',u,action?{action,requestId:rid,...fields}:undefined),{ACCOUNTS:api});return [r.status,await r.json()];}
 return {q,api,call};
}
const np='/api/world/npc-marriage-certificate', NN='NPC-148';
const cHash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function evidenceDb(w){
 w.q.exec("CREATE TABLE xile_conversation_turns (actor_key TEXT,npc_uid TEXT,turn INTEGER,server_ms INTEGER,intent TEXT,topic TEXT,affinity INTEGER);");
 return {prepare(s){const req=w.q.prepare(s);return {bind(...p){return {first:async()=>req.get(Object.fromEntries(p.map((x,i)=>['?'+(i+1),x])))};}};}};
}
async function npc(w,world,token,action,fields={}){
 const r=await npcWorker.fetch(new Request(origin+np,{method:action?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json',...(token?{Cookie:'__Host-xile_session='+token}:{})},body:action?JSON.stringify({action,requestId:randomUUID(),...fields}):undefined}),{ACCOUNTS:w.api,WORLD:world});
 return [r.status,await r.json()];
}
test('canonical profiles cover 150 roster IDs with stable adult-only operational cohort',async()=>{
 assert.equal(romance.roster.length,150);
 assert.equal(romance.profile('NPC-148').name,'周栗');
 assert.equal(romance.profile('NPC-150').name,'乔粒');
 assert.equal(romance.profile('NPC-001').adult,null);
 assert.deepEqual(romance.publicProfiles().map(v=>v.npcId),['NPC-148','NPC-149','NPC-150']);
 const proof={verified:true,synthetic:true,id:'PN000000001',alive:true,age:35,rosterDigest:'a'.repeat(64),profileSeed:'b'.repeat(64)};
 assert.deepEqual(await romance.profileForVerifiedSyntheticNpc({personId:proof.id,readTrustedPerson:async()=>proof}),await romance.profileForVerifiedSyntheticNpc({personId:proof.id,readTrustedPerson:async()=>proof}));
 assert.equal(await romance.profileForVerifiedSyntheticNpc({personId:proof.id,readTrustedPerson:async()=>({...proof,age:16})}),null);
 assert.equal(await romance.profileForVerifiedSyntheticNpc({personId:proof.id,readTrustedPerson:async()=>({...proof,verified:false})}),null);
});
test('no automatic consent, early check or third-party action; no-credit stranger receives refusal',async()=>{
 const w=await world(),wd=evidenceDb(w);
 assert.equal((await npc(w,wd,null))[0],401);
 assert.equal((await npc(w,wd,A,'apply',{npcId:'NPC-001'}))[1].code,'NPC_NOT_ELIGIBLE');
 const [status,returned]=await npc(w,wd,A,'apply',{npcId:NN});assert.equal(status,201);
 const applicationId=returned.applicationId;assert.equal(returned.applications[0].stage,'pending');assert.equal(returned.activeCertificate,null);
 assert.equal((await npc(w,wd,A,'check',{applicationId}))[1].code,'NPC_STILL_CONSIDERING');
 assert.equal((await npc(w,wd,A,'confirm',{applicationId}))[1].code,'STATE_CHANGED');
 assert.equal((await npc(w,wd,B,'check',{applicationId}))[0],404);
 w.q.prepare('UPDATE xile_npc_marriage_app_v1 SET response_utc=0 WHERE id=?').run(applicationId);
 const refused=(await npc(w,wd,A,'check',{applicationId}))[1];
 assert.equal(refused.applications[0].stage,'refused');
 assert.equal((await npc(w,wd,A,'apply',{npcId:NN}))[0],409);
 assert.equal((await npc(w,wd,A,'confirm',{applicationId}))[0],409);
 assert.equal(w.q.prepare('SELECT count(*) n FROM xile_npc_marriage_certificate_v1').get().n,0);
});
test('verified voluntary reply still requires player confirmation, and cross-lane party scenarios cannot create two certificates',async()=>{
 const w=await world(),wd=evidenceDb(w);const profile=romance.profile(NN);
 const chosen=[A,B,C,D].map((t,i)=>({t,i,actorKey:cHash(['xile:npc:actor:1','p'+(i+1)])})).find(({actorKey})=>romance.decideNpcResponse(profile,{eligible:true,actorKey,met:7,days:4,affinity:80,topics:2,boundary:0,commonPlan:true}).state==='consented');
 assert.ok(chosen);
 const tk=chosen.t,idActor='p'+(chosen.i+1),partner=[A,B,C,D].find(v=>v!==tk);
 const peerPublic=100001+[A,B,C,D].indexOf(partner);
 for(let i=0;i<8;i++)w.q.prepare('INSERT INTO xile_conversation_turns VALUES (?,?,?,?,?,?,?)')
  .run(chosen.actorKey,NN,i+1,Date.now()-(4-Math.floor(i/2))*86400000,i%2?'schedule':'interest',i%2?'schedule':'interest',72);
 const applicationId=(await npc(w,wd,tk,'apply',{npcId:NN}))[1].applicationId;
 w.q.prepare('UPDATE xile_npc_marriage_app_v1 SET response_utc=0 WHERE id=?').run(applicationId);
 const consent=(await npc(w,wd,tk,'check',{applicationId}))[1];
 assert.equal(consent.applications[0].stage,'consented');assert.equal(consent.activeCertificate,null);
 const ordinary=(await w.call(tk,'request',{targetUid:peerPublic}))[1].applicationId;
 assert.ok(ordinary);
 const r=(await npc(w,wd,tk,'confirm',{applicationId}))[1];assert.equal(r.activeCertificate.npcId,NN);
 assert.equal((await w.call(partner,'accept',{applicationId:ordinary}))[0],409);
 assert.equal(w.q.prepare('SELECT count(*) n FROM xile_npc_marriage_certificate_v1 WHERE user_id=?').get(idActor).n,1);
 assert.equal(w.q.prepare('SELECT count(*) n FROM xile_marriage_certificate_v1').get().n,0);
});
