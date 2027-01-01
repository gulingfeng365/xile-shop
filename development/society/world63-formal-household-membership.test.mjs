import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';
import {executeMembershipCommand as execute,membershipView as view,fetchFormalHouseholdMembership as route,membershipPath as api} from './world63-formal-household-membership.mjs';
const schema=readFileSync(new URL('../../database/migrations/world63-formal-household-membership-v1.sql',import.meta.url),'utf8');
function fixture(){const db=new DatabaseSync(':memory:');db.exec(`
 PRAGMA foreign_keys=ON;
 CREATE TABLE users(id TEXT PRIMARY KEY);CREATE TABLE player_uids(user_id TEXT PRIMARY KEY,public_uid INTEGER UNIQUE);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT);
 CREATE TABLE society_receipts(actor TEXT,delta INTEGER,command TEXT,request_id TEXT,world_ms INTEGER,version INTEGER);
 CREATE TABLE society_entities(entity_id TEXT,body TEXT,kind TEXT,revision INTEGER,PRIMARY KEY(kind,entity_id));
 CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER);
 INSERT INTO society_world VALUES(1,20,'{"format":2}');
 INSERT INTO society_receipts VALUES('',0,'initial-national-world','national-initial-world.formal.v2',1700000000000,2);
 `);const names=['a','b','c','d'];for(let i=0;i<names.length;i++){const x=names[i];db.prepare('INSERT INTO users VALUES(?)').run(x);db.prepare('INSERT INTO player_uids VALUES(?,?)').run(x,i+100);db.prepare('INSERT INTO bank_accounts VALUES(?,?)').run(x,100+i);}
 const role=(uid,generation=1,cid=uid+'-cid',special={})=>db.prepare('INSERT OR REPLACE INTO society_entities VALUES(?,?,\'people\',20)').run(uid,JSON.stringify({cid,generation,lease:{unit:1,until:200},...special}));
 names.forEach(x=>role(x));db.exec(schema);
 const binding={prepare(sql){let q=db.prepare(sql),args=[];const values=()=>/\?[1-9]/.test(sql)?[Object.fromEntries(args.map((v,i)=>[i+1,v]))]:args;
  return {bind(...p){args=p;return this},async first(){return q.get(...values())??null},async all(){return {results:q.all(...values())}},async run(){const result=q.run(...values());return {success:true,meta:{changes:Number(result.changes)}}}}}};
 const action=async(actor,kind,extra={})=>{const snapshot=await view(binding,actor),input={requestId:crypto.randomUUID(),scope:snapshot.scope,action:kind,...extra};return {input,result:await execute(binding,actor,input)}};
 const compact=async(actor,kind,extra)=>{const {result}=await action(actor,kind,extra);assert.equal(result.status,200,JSON.stringify(result));return result.value};
 const register=async actor=>(await compact(actor,'create')).group;
 const invite=async(a,target)=>{const g=(await view(binding,a)).group;return compact(a,'invite',{subject:g.id,expectedRevision:g.revision,targetPublicUid:target})};
 const accept=async b=>{const s=await view(binding,b),i=s.incoming[0];return compact(b,'accept',{subject:i.id,expectedRevision:i.revision})};
 const bank=()=>db.prepare('SELECT sum(deposit) n FROM bank_accounts').get().n;
 return {db,role,binding,action,compact,register,invite,accept,bank,env:{XILE_DB:binding,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_HOUSEHOLD_REGISTRY:'consent-v1'}};
}
test('mutual consent, private inbox, exactly one membership, leave and rejoin preserving history',async t=>{
 const f=fixture();t.after(()=>f.db.close());const bank=f.bank(),a=await f.register('a');assert.equal(a.activeRegisteredMembers.length,1);
 let va=await f.invite('a',100101),vb=await view(f.binding,'b');assert.equal(vb.group,null);assert.equal(vb.incoming.length,1);
 const i=vb.incoming[0],forged=await f.action('c','accept',{subject:i.id,expectedRevision:i.revision});assert.equal(forged.result.status,409);
 assert.equal((await view(f.binding,'c')).incoming.length,0);assert.equal((await view(f.binding,'c')).outgoing.length,0);
 const accepted=await f.action('b','accept',{subject:i.id,expectedRevision:i.revision});assert.equal(accepted.result.status,200);assert.equal(accepted.result.value.group.activeRegisteredMembers.length,2);
 assert.equal((await execute(f.binding,'b',accepted.input)).value.replayed,true);
 assert.equal((await execute(f.binding,'b',{...accepted.input,action:'decline'})).status,409);
 assert.equal((await view(f.binding,'a')).group.activeRegisteredMembers.length,2);
 assert.deepEqual(accepted.result.value.permissions,{sharedOccupancy:false,sharedTitle:false,sharedWallet:false,automaticTransactions:false});
 let owner=await view(f.binding,'a');assert.equal((await f.action('a','close',{subject:owner.group.id,expectedRevision:owner.group.revision})).result.status,409);
 let b=await view(f.binding,'b');await f.compact('b','leave',{subject:b.group.id,expectedRevision:b.group.revision});assert.equal((await view(f.binding,'b')).group,null);
 await f.invite('a',100101);await f.accept('b');assert.equal((await view(f.binding,'a')).group.activeRegisteredMembers.length,2);
 assert.equal(f.db.prepare("SELECT count(*) n FROM xile_household_member_v1 WHERE uid='b'").get().n,2);
 b=await view(f.binding,'b');await f.compact('b','leave',{subject:b.group.id,expectedRevision:b.group.revision});owner=await view(f.binding,'a');
 await f.compact('a','close',{subject:owner.group.id,expectedRevision:owner.group.revision});assert.equal((await view(f.binding,'a')).group,null);assert.equal(f.bank(),bank);
});
test('concurrent competing groups, stale revisions, no forced sharing or duplicate active life',async t=>{
 const f=fixture();t.after(()=>f.db.close());await f.register('a');await f.register('c');await f.invite('a',100101);await f.invite('c',100101);
 const b=await view(f.binding,'b');assert.equal(b.incoming.length,2);
 const inputs=b.incoming.map(i=>({action:'accept',requestId:crypto.randomUUID(),scope:b.scope,subject:i.id,expectedRevision:i.revision}));
 const result=await Promise.all(inputs.map(input=>execute(f.binding,'b',input)));assert.equal(result.filter(x=>x.status===200).length,1);assert.equal(result.filter(x=>x.status===409).length,1);
 assert.equal(f.db.prepare("SELECT count(*) n FROM xile_household_member_v1 WHERE uid='b' AND left_ms IS NULL").get().n,1);
 const g=(await view(f.binding,'a')).group;assert.equal((await f.action('a','invite',{subject:g.id,expectedRevision:1,targetPublicUid:100103})).result.status,409);
 assert.equal((await execute(f.binding,'b',{...inputs[0],sharedWallet:true})).status,400);
});
test('generation/epoch changes invalidate invitations and stale commands without transferring membership',async t=>{
 const f=fixture();t.after(()=>f.db.close());await f.register('a');await f.invite('a',100101);
 const before=await view(f.binding,'b'),i=before.incoming[0];const input={scope:before.scope,requestId:crypto.randomUUID(),action:'accept',subject:i.id,expectedRevision:i.revision};
 f.role('b',2,'new-b-cid');assert.equal((await execute(f.binding,'b',input)).status,409);assert.equal((await view(f.binding,'b')).incoming.length,0);
 await f.invite('a',100101);f.role('a',2,'new-a-cid');const b=await view(f.binding,'b'),newInvite=b.incoming[0];assert.equal(newInvite.ownerActive,false);
 assert.equal((await f.action('b','accept',{subject:newInvite.id,expectedRevision:newInvite.revision})).result.status,409);
 assert.equal((await view(f.binding,'a')).group,null);await f.register('a');
 f.db.exec("UPDATE society_receipts SET world_ms=1700000000001 WHERE request_id='national-initial-world.formal.v2'");
 assert.equal((await view(f.binding,'a')).group,null);await f.register('a');
 assert.equal(f.db.prepare("SELECT count(*) n FROM xile_household_group_v1").get().n,3);
});
test('formal API explicit gate, peer privacy and POST origin; reject untrusted identity fields',async t=>{
 const f=fixture();t.after(()=>f.db.close());const origin='https://fixture.invalid';const req=(path=api,method='GET',data,extra={})=>new Request(origin+path,{method,headers:{'X-Xile-Map-Mode':'national-63',...(data?{'Content-Type':'application/json',origin}:{}),...extra},...(data?{body:JSON.stringify(data)}:{})});
 const who=()=> 'a';assert.equal((await route(req(),{...f.env,WORLD63_HOUSEHOLD_REGISTRY:'off'},who)).status,404);
 assert.equal((await route(req(api+'?uid=b'),f.env,who)).status,404);assert.equal((await route(req(),f.env,()=>null)).status,404);
 const snap=await(await route(req(),f.env,who)).json();
 const body={action:'create',requestId:crypto.randomUUID(),scope:snap.scope};
 assert.equal((await route(req(api,'POST',body,{origin:'https://bad.invalid'}),f.env,who)).status,404);
 assert.equal((await route(req(api,'POST',{...body,cid:'forged'}),f.env,who)).status,400);
 const created=await route(req(api,'POST',body),f.env,who);assert.equal(created.status,200);
 const result=await created.json();assert.equal(result.group.activeRegisteredMembers.length,1);
 assert.equal((await route(req(),f.env,()=> 'b')).status,200);
 const saved=JSON.stringify(await(await route(req(),f.env,()=> 'b')).json());assert.ok(!saved.includes(result.group.id));
});

test('existing account deletion not blocked by registry; historical role loses authority',async t=>{
 const f=fixture();t.after(()=>f.db.close());await f.register('a');await f.invite('a',100101);
 assert.doesNotThrow(()=>f.db.prepare("DELETE FROM users WHERE id='a'").run());
 assert.equal(await view(f.binding,'a'),null);assert.equal((await view(f.binding,'b')).incoming[0].ownerActive,false);
 assert.equal(f.db.prepare("SELECT count(*) n FROM xile_household_group_v1").get().n,1);
});
