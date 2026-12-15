import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker from './identity.mjs';
import {readFileSync} from 'node:fs';
const db=new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys=ON;'+readFileSync(new URL('./test-accounts-base.sql',import.meta.url),'utf8')+readFileSync(new URL('./telecom-admin-credentials.sql',import.meta.url),'utf8')+readFileSync(new URL('./multi-carrier-sim-registry.sql',import.meta.url),'utf8'));
const now='2026-12-14T22:00:00.000Z';
const names=[['owner-id','owner',1],['peer-id','peer',2],['regular-id','ordinaryadmin',3],['later-id','later',8],['new-id','newuser',9]];
for(const [id,name,n] of names){
 db.prepare('INSERT INTO users(id,username,password_salt,password_hash,created_at) VALUES(?,?,?,?,?)').run(id,name,'unused','unused',now);
 db.prepare('INSERT INTO player_uids(public_uid,user_id) VALUES(?,?)').run(n,id);
 for(const flavor of (id==='owner-id'?['regular','expired']:['regular'])){
  const tok=id+'-'+flavor;
  const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(tok)))].map(x=>x.toString(16).padStart(2,'0')).join('');
  db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(digest,id,flavor==='expired'?'2000-01-01T00:00:00.000Z':'2090-01-01T00:00:00.000Z',now);
 }
}
const stmt=(sql,params=[])=>{
 const p=db.prepare(sql);
 return {bind(...v){return stmt(sql,v)}, first:async()=>p.get(...params)??null,
 all:async()=>({success:true,results:p.all(...params)}),
 run:async()=>{const res=p.run(...params);return {success:true,meta:{changes:Number(res.changes)}};}};
};
const d1={prepare:stmt,withSession(){return this;},async batch(statements){
 db.exec('BEGIN');
 try{const results=[];for(const s of statements)results.push(await s.run());db.exec('COMMIT');return results;}
 catch(e){db.exec('ROLLBACK');throw e;}
}};
const world={prepare(sql){assert.match(sql,/xile_c38_civic_births/);return {first:async()=>({births:34,ordinal:25000060})};}};
const env={XILE_DB:d1,XILE_WORLD_DB:world,XILE_OWNER_UID:'owner-id',XILE_CIVIC_IDENTITY_NUMBERS:'enabled'};
const origin='https://xn--fjqs1p.shop';
const endpoint='/api/telecom/admin-credentials';
async function call(body,{who='owner-id-regular',path=endpoint,from=origin,method='POST'}={}){
 const h={'Content-Type':'application/json',Origin:from};if(who)h.Cookie='__Host-xile_session='+who;
 const req=new Request(origin+path,{method,headers:h,...(method==='POST'?{body:JSON.stringify(body)}:{})});
 const r=await worker.fetch(req,env);return {status:r.status,...await r.json()};
}
const request=(action,kind,uid,reason='isolated admin test',carrierId='federal')=>({action,kind,uid,reason,requestId:crypto.randomUUID(),...(kind==='sim'?{carrierId}:{})});
const peerIssue=request('issue','identity','100002');
assert.equal((await call(peerIssue,{who:null})).status,401);
assert.equal((await call(peerIssue,{who:'owner-id-expired'})).status,401);
assert.equal((await call(peerIssue,{who:'regular-id-regular'})).code,'SUPER_ADMIN_REQUIRED');
assert.equal((await call(peerIssue,{from:'https://evil.example'})).code,'ORIGIN_DENIED');
assert.equal((await call(peerIssue,{method:'GET'})).status,405);
assert.equal((await call({...peerIssue,uid:'0100002'})).status,400);
assert.equal((await call({...peerIssue,uid:'1900002'})).status,404);
assert.equal((await call({...peerIssue,reason:' '})).status,400);
let q=await call(peerIssue);assert.equal(q.state,'issued');assert.equal(q.changed,true);assert.equal(q.replayed,false);
assert.equal((await call(peerIssue)).replayed,true);
assert.equal((await call({...peerIssue,reason:'different'})).code,'REQUEST_ID_MISMATCH');
assert.equal(db.prepare("SELECT number FROM xile_player_identity_number WHERE user_id='peer-id'").get().number,1000002);
assert.equal((await call(request('issue','identity','100008'))).state,'issued');
assert.equal(db.prepare("SELECT number FROM xile_player_identity_number WHERE user_id='later-id'").get().number,25000061);
assert.equal((await call(request('issue','identity','100001'))).state,'issued');
assert.equal(db.prepare("SELECT count(*) n FROM xile_player_identity_number WHERE user_id='owner-id'").get().n,0);
assert.equal((await call(request('revoke','identity','100001'))).status,200);
assert.equal((await call(request('issue','sim','100001'))).status,200);
assert.equal((await call(request('issue','sim','100002'))).status,200);
assert.equal((await call(request('issue','sim','100009'))).status,200);
assert.equal((await call({...request('issue','sim','100002'),carrierId:'invalid'})).code,'SIM_CARRIER_REQUIRED');
const additional=await call(request('issue','sim','100002','adds other provider','huacheng'));assert.equal(additional.number,'G-H-100002');assert.equal(additional.routable,false);
const xielian=await call(request('issue','sim','100002','third provider','xielian'));assert.equal(xielian.number,'G-X-100002');assert.equal(xielian.routable,false);
assert.equal(new Set(db.prepare("SELECT phone_number FROM xile_telecom_sim_registry WHERE user_id='peer-id'").all().map(x=>x.phone_number)).size,3);
const mine=await call(null,{who:'new-id-regular',path:'/api/telecom',method:'GET'});assert.equal(mine.idCard,null);assert.equal(mine.sim,'G-100009');
const phone=(who,body)=>call(body,{who:who+'-regular',path:'/api/telecom'});
q=await phone('owner-id',{action:'sms',to:'G-100002',text:'preserved fixture message',requestId:crypto.randomUUID()});assert.equal(q.status,200);
q=await phone('owner-id',{action:'dial',to:'G-100002',requestId:crypto.randomUUID()});assert.equal(q.status,200);
assert.equal(db.prepare("SELECT state FROM telecom_calls").get().state,'ringing');
assert.equal((await call(request('revoke','identity','100002'))).state,'revoked');
assert.ok(db.prepare("SELECT sim_at FROM xile_telecom_effective_profile WHERE user_id='peer-id'").get().sim_at);
assert.equal((await phone('peer-id',{action:'apply-id',requestId:crypto.randomUUID()})).status,409);
const sameRevoke=request('revoke','sim','100002','secondary revoke only','huacheng');
const result=await call(sameRevoke);assert.equal(result.state,'revoked');assert.equal(result.number,additional.number);
assert.equal((await call(sameRevoke)).replayed,true);
assert.equal((await call({...sameRevoke,carrierId:'federal'})).code,'REQUEST_ID_MISMATCH');
assert.equal(db.prepare("SELECT state FROM telecom_calls").get().state,'ringing');
assert.ok(db.prepare("SELECT sim_at FROM telecom_profiles WHERE user_id='peer-id'").get().sim_at);
const back=await call(request('issue','sim','100002','secondary repair','huacheng'));assert.equal(back.simId,additional.simId);assert.equal(back.number,additional.number);
const legacy=await call(request('revoke','sim','100002'));assert.equal(legacy.state,'revoked');assert.equal(legacy.number,'G-100002');
const cards=await call(null,{who:'peer-id-regular',path:'/api/telecom',method:'GET'});
assert.equal(cards.sim,null);
assert.equal(cards.simCards.filter(x=>x.state==='issued').length,2);
assert.equal(cards.simCards.some(x=>x.routable),false);
assert.equal((await call(request('revoke','sim','100002'))).code,'SIM_NOT_ACTIVE');
assert.equal(db.prepare("SELECT state FROM telecom_calls").get().state,'ended');
assert.equal(db.prepare("SELECT sim_at FROM telecom_profiles WHERE user_id='peer-id'").get().sim_at,null);
assert.equal(db.prepare("SELECT body FROM telecom_sms").get().body,'preserved fixture message');
assert.equal((await phone('peer-id',{action:'apply-sim',requestId:crypto.randomUUID()})).status,409);
assert.equal((await phone('owner-id',{action:'sms',to:'G-100002',text:'denied fixture',requestId:crypto.randomUUID()})).status,404);
assert.throws(()=>db.prepare('INSERT INTO telecom_sms VALUES(?,?,?,?,?,?)').run('test-late','test-late','owner-id','peer-id','fixture',now),/xile_credential_sim_inactive/);
assert.equal((await call(request('issue','sim','100002'))).state,'issued');
assert.equal((await call(request('issue','identity','100002'))).state,'issued');
assert.equal(db.prepare("SELECT number FROM xile_player_identity_number WHERE user_id='peer-id'").get().number,1000002);
assert.equal(db.prepare("SELECT COUNT(*) n FROM player_uids").get().n,names.length);
assert.equal(db.prepare("SELECT COUNT(*) n FROM telecom_sms").get().n,1);
assert.throws(()=>db.exec('DELETE FROM xile_telecom_admin_credential_event'),/credential_event_immutable/);
assert.throws(()=>db.exec("UPDATE xile_telecom_sim_registry SET phone_number='G-100555'"),/xile_sim_registry_immutable/);
db.prepare("UPDATE telecom_profiles SET sim_at=? WHERE user_id='later-id'").run(now);
assert.equal((await call(request('issue','sim','100008','unassigned prior','huacheng'))).code,'SIM_CARRIER_UNASSIGNED');
db.prepare("INSERT INTO xile_telecom_carrier_choice VALUES(?, ?, ?)").run('later-id','xielian',now);
const adoption=await call(request('issue','sim','100008','add alongside original','huacheng'));assert.equal(adoption.number,'G-H-100008');
const saved=db.prepare("SELECT carrier_id,phone_number,source,legacy_routing FROM xile_telecom_sim_registry WHERE user_id='later-id' AND legacy_routing=1").get();
assert.equal(saved.carrier_id,'xielian');assert.equal(saved.phone_number,'G-100008');assert.equal(saved.source,'legacy-selection-adoption');
assert.equal((await call(request('revoke','sim','100008','attempt absent provider','federal'))).code,'SIM_NOT_ACTIVE');
assert.equal(db.prepare("SELECT COUNT(*) n FROM xile_telecom_sim_status WHERE user_id='later-id' AND active=1").get().n,2);
console.log('60+ isolated credential and multi-carrier SIM checks passed');

// Concurrent taps with different request IDs cannot assign a second SIM at
// the same carrier. They may assign one at a different carrier concurrently.
const burst=await Promise.all([
 ...Array.from({length:12},()=>request('issue','sim','100003','same provider concurrent','federal')),
 ...Array.from({length:6},()=>request('issue','sim','100003','other provider concurrent','huacheng'))
].map(body=>call(body)));
assert.ok(burst.every(x=>x.status===200&&x.state==='issued'));
for(const carrierId of ['federal','huacheng']){
 const a=burst.filter(x=>x.carrierId===carrierId);
 assert.equal(new Set(a.map(x=>x.simId)).size,1);
 assert.equal(new Set(a.map(x=>x.number)).size,1);
 assert.equal(a.filter(x=>x.changed===true).length,1);
}
assert.equal(db.prepare("SELECT COUNT(*) n FROM xile_telecom_sim_status WHERE user_id='regular-id' AND active=1").get().n,2);
assert.throws(()=>db.prepare("INSERT INTO xile_telecom_sim_registry VALUES(?,?,?,?,?,?,?)")
 .run('SIM-'+'a'.repeat(32),'regular-id','federal','G-F-199993',0,now,'owner-issue'),/xile_sim_registry_collision|UNIQUE constraint/);
const legacyRace=await Promise.all(Array.from({length:6},()=>call(request('issue','sim','100008','legacy concurrent','xielian'))));
assert.ok(legacyRace.every(x=>x.status===200&&x.number==='G-100008'&&x.state==='issued'&&x.changed===false));
assert.equal(new Set(legacyRace.map(x=>x.simId)).size,1);
assert.equal(db.prepare("SELECT COUNT(*) n FROM xile_telecom_sim_registry WHERE user_id='later-id' AND legacy_routing=1").get().n,1);
assert.equal(db.prepare("SELECT COUNT(*) n FROM (SELECT user_id,carrier_id FROM xile_telecom_sim_registry GROUP BY user_id,carrier_id HAVING COUNT(*)>1)").get().n,0);
console.log('Concurrent owner issuance, legacy adoption, direct uniqueness and isolation checks passed (24 overlapping requests).');
