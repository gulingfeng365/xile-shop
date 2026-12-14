import {DatabaseSync} from 'node:sqlite';
import {createHash,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import worker from './game-marriage-source-view.mjs';
import admin from './game-marriage-admin.mjs';
const schema=readFileSync(new URL('../game-marriage.sql',import.meta.url),'utf8');
const adminSchema=readFileSync(new URL('./game-marriage-admin.sql',import.meta.url),'utf8');
const origin='https://xn--fjqs1p.shop',path='/api/world/marriage-certificate';
const A='A'.repeat(43),B='B'.repeat(43),C='C'.repeat(43),D='D'.repeat(43);
const req=(method,tk,data,from=origin)=>new Request(origin+path,{method,headers:{Origin:from,'Content-Type':'application/json',...(tk?{Cookie:'__Host-xile_session='+tk}:{})},body:method==='POST'?JSON.stringify(data):undefined});
async function world(){
 const q=new DatabaseSync(':memory:');q.exec("PRAGMA foreign_keys=ON;CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT NOT NULL UNIQUE);CREATE TABLE xile_player_display_names(user_id TEXT PRIMARY KEY,nickname TEXT NOT NULL UNIQUE COLLATE NOCASE);CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id),expires_at TEXT NOT NULL);CREATE TABLE player_uids(public_uid INTEGER PRIMARY KEY,user_id TEXT NOT NULL UNIQUE REFERENCES users(id));");
 q.exec(schema);q.exec(adminSchema);
 for(const [i,t] of [A,B,C,D].entries()){
 const a='p'+(i+1);q.prepare('INSERT INTO users VALUES (?,?)').run(a,'login'+(i+1));q.prepare('INSERT INTO xile_player_display_names VALUES (?,?)').run(a,'nick'+(i+1));q.prepare('INSERT INTO player_uids VALUES (?,?)').run(i+1,a);
 q.prepare('INSERT INTO sessions VALUES (?,?,?)').run(createHash('sha256').update(t).digest('hex'),a,new Date(Date.now()+600000).toISOString());
 }
 const api={prepare(sql){const s=q.prepare(sql);s.setAllowBareNamedParameters(true);const marks=[...sql.matchAll(/\?(\d+)/g)];const values=(p)=>marks.length?[Object.fromEntries(p.map((v,i)=>['?'+(i+1),v]))]:p;return {bind(...p){return {first:async()=>s.get(...values(p)),run:async()=>{const r=s.run(...values(p));return {success:true,meta:{changes:Number(r.changes)}};},all:async()=>({success:true,results:s.all(...values(p))})};}};},batch:async(list)=>Promise.all(list.map(x=>x.all()))};
 async function call(u,action,fields={},rid=randomUUID()){const r=await worker.fetch(req(action?'POST':'GET',u,action?{action,requestId:rid,...fields}:undefined),{ACCOUNTS:api});return [r.status,await r.json()];}
 return {q,api,call};
}
test('private lookup, visible UID offset and cross-origin rejection',async()=>{
 const w=await world();
 assert.equal((await w.call(null))[0],401);
 assert.deepEqual((await w.call(A))[1],{ok:true,ownUid:100001,activeCertificate:null,incoming:[],outgoing:[]});
 assert.equal((await worker.fetch(req('POST',A,{action:'request',requestId:randomUUID(),targetUid:100002},'https://example.com'),{ACCOUNTS:w.api})).status,403);
 assert.equal((await w.call(A,'request',{targetUid:2}))[0],400);
 assert.equal((await w.call(A,'request',{targetUid:100001}))[0],409);
 assert.equal(w.q.prepare('SELECT count(*) AS n FROM xile_marriage_command_v1').get().n,0);
});
test('no unilateral or third-party consent; paired issuance and private replay',async()=>{
 const w=await world();const token=randomUUID();
 const [s,a]=await w.call(A,'request',{targetUid:'100002'},token);assert.equal(s,201);
 const id=a.applicationId;assert.equal(a.activeCertificate,null);assert.equal(a.outgoing[0].peerUid,100002);
 assert.equal((await w.call(A,'request',{targetUid:100002},token))[1].replayed,true);
 assert.equal((await w.call(A,'request',{targetUid:100003},token))[0],409);
 assert.equal((await w.call(A,'accept',{applicationId:id}))[0],404);
 assert.equal((await w.call(C,'accept',{applicationId:id}))[0],404);
 assert.equal((await w.call(B,'request',{targetUid:100001}))[0],409);
 assert.equal((await w.call(B,'cancel',{applicationId:id}))[0],404);
 const pending=(await w.call(B))[1];assert.equal(pending.incoming[0].peerUid,100001);
 assert.deepEqual((await w.call(C))[1].incoming,[]);
 const confirm=randomUUID();const [code,b]=await w.call(B,'accept',{applicationId:id},confirm);
 assert.equal(code,201);assert.equal(b.activeCertificate.id,id);assert.equal(b.activeCertificate.peerUid,100001);
 assert.equal((await w.call(B,'accept',{applicationId:id},confirm))[1].replayed,true);
 const done=(await w.call(A))[1];assert.equal(done.activeCertificate.id,id);assert.equal(done.outgoing.length,0);
 assert.equal((await w.call(C))[1].activeCertificate,null);
 assert.equal(w.q.prepare('SELECT count(*) AS n FROM xile_marriage_member_v1').get().n,2);
});
test('withdrawal and refusal do not issue; conflicting proposals become superseded atomically',async()=>{
 const w=await world();
 const one=(await w.call(A,'request',{targetUid:100002}))[1].applicationId;
 assert.equal((await w.call(A,'cancel',{applicationId:one}))[0],201);
 assert.equal((await w.call(B,'accept',{applicationId:one}))[0],404);
 const a=(await w.call(A,'request',{targetUid:100002}))[1].applicationId;
 assert.equal((await w.call(B,'decline',{applicationId:a}))[0],201);
 const a2=(await w.call(A,'request',{targetUid:100002}))[1].applicationId;
 const c=(await w.call(C,'request',{targetUid:100002}))[1].applicationId;
 assert.equal((await w.call(B,'accept',{applicationId:a2}))[0],201);
 assert.equal((await w.call(B,'accept',{applicationId:c}))[0],404);
 assert.equal((await w.call(C,'request',{targetUid:100001}))[0],409);
 assert.equal(w.q.prepare('SELECT count(*) AS n FROM xile_marriage_certificate_v1').get().n,1);
 assert.equal(w.q.prepare('SELECT state FROM xile_marriage_app_v1 WHERE id=?').get(c).state,'superseded');
});
async function op(w, payload, token=D){
 const uri=origin+'/api/admin/game-marriage-certificates';
 const resp=await admin.fetch(new Request(uri,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(token?{Cookie:'__Host-xile_session='+token}:{})},body:JSON.stringify(payload)}),{ACCOUNTS:w.api,OWNER_UID:'p4'});
 return [resp.status,await resp.json()];
}
const pair=(w,first='nick1',second='100002')=>op(w,{action:'lookup',first,second});
const input=(x,act='issue',rid=randomUUID())=>({action:act,firstUid:x.first.uid,secondUid:x.second.uid,lookupProof:x.lookupProof,reason:'测试工单',requestId:rid,...(act==='revoke'?{certificateId:x.pairCertificateId}:{})});
test('admin lookup resolves visible game identities only; guest/non-owner rejected and ambiguous names never auto-selected',async()=>{
 const w=await world();
 assert.equal((await op(w,{action:'lookup',first:'nick1',second:'100002'},false))[0],403);
 assert.equal((await op(w,{action:'lookup',first:'nick1',second:'100002'},A))[0],403);
 const [status,look]=await pair(w);assert.equal(status,200);assert.deepEqual(look.first,{uid:100001,nickname:'nick1',activeCertificateId:null});
 assert.ok(look.lookupProof.mac);assert.equal(look.pairCertificateId,null);
 w.q.prepare("UPDATE users SET username='nick1' WHERE id='p2'").run();
 assert.equal((await pair(w))[1].code,'AMBIGUOUS_PARTICIPANT');
 assert.equal(w.q.prepare('SELECT count(*) n FROM xile_marriage_admin_action_v1').get().n,0);
});
test('force issue requires own bound lookup, is auditable and cannot displace existing spouse',async()=>{
 const w=await world();const look=(await pair(w))[1];
 const draft=input(look);
 assert.equal((await op(w,{...draft,secondUid:100003}))[1].code,'LOOKUP_REQUIRED');
 const [code,r]=await op(w,draft);
 assert.equal(code,201);assert.equal(r.action,'issue');assert.equal(r.source,'admin');
 assert.equal((await op(w,draft))[1].replayed,true);
 assert.equal((await op(w,{...draft,reason:'different'}))[1].code,'REQUEST_CONFLICT');
 const c=(await w.call(A))[1].activeCertificate;assert.deepEqual({id:c.id,peerUid:c.peerUid,source:c.source},{id:r.certificateId,peerUid:100002,source:'admin'});
 const other=(await pair(w,'nick1','nick3'))[1];
 assert.equal((await op(w,input(other)))[1].code,'SPOUSE_CONFLICT');
 assert.equal(w.q.prepare('SELECT count(*) n FROM xile_marriage_command_v1').get().n,0);
 assert.equal(w.q.prepare('SELECT count(*) n FROM xile_marriage_certificate_v1').get().n,1);
});
test('revocation checks exact pair/certificate and removes only active links, preserving immutable audit',async()=>{
 const w=await world();
 const look=(await pair(w))[1], born=(await op(w,input(look)))[1];
 const renewed=(await pair(w))[1];assert.equal(renewed.pairCertificateId,born.certificateId);
 const revoke=input(renewed,'revoke');
 assert.equal((await op(w,{...revoke,certificateId:randomUUID()}))[1].code,'LOOKUP_REQUIRED');
 const [status,r]=await op(w,revoke);assert.equal(status,201);assert.equal(r.certificateId,born.certificateId);
 assert.equal((await op(w,revoke))[1].replayed,true);
 assert.equal((await op(w,{...revoke,requestId:randomUUID()}))[1].code,'CERTIFICATE_CHANGED');
 assert.equal((await w.call(A))[1].activeCertificate,null);
 assert.equal((await w.call(B))[1].activeCertificate,null);
 assert.equal(w.q.prepare('SELECT count(*) n FROM xile_marriage_certificate_v1').get().n,1);
 assert.deepEqual(w.q.prepare('SELECT action FROM xile_marriage_admin_action_v1 ORDER BY effective_at, action').all().map(x=>x.action),['issue','revoke']);
 assert.throws(()=>w.q.exec("DELETE FROM xile_marriage_admin_action_v1"),/immutable/);
 const pending=(await w.call(A,'request',{targetUid:100003}))[1].applicationId;
 await w.call(C,'accept',{applicationId:pending});
 assert.equal((await w.call(A))[1].activeCertificate.source,'mutual');
});
