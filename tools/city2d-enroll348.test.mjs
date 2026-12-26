import test from 'node:test';
import assert from 'node:assert/strict';
import {call,setup} from './enroll348.mjs';
const stats={fitness:6,agility:6,learning:6,craft:6,social:6,presence:6};
const form={op:'confirm',choice:{state:0,city:0,ward:0},stats,members:[]};
const read=async(e,i)=>(await call(e,i)).json();
async function issue(e,i){
 assert.equal((await call(e,i,{op:'issue'})).status,200);
 return (await read(e,i)).invitation.code
}
test('separate opt-ins, one family, private stats, retry',async()=>{
 const {env,db}=setup();
 const members=[await issue(env,0),await issue(env,1)];
 const a={...form,members};
 assert.equal((await call(env,0,a)).status,202);
 assert.equal((await read(env,0)).home,null);
 assert.equal((await call(env,1,{...a,stats:{...stats,fitness:8,craft:4}})).status,200);
 const x=await read(env,0),y=await read(env,1);
 assert.equal(x.home.home,y.home.home);assert.notEqual(x.home.x,y.home.x);
 assert.equal(x.home.cohortSize,2);assert.equal(x.stats.fitness,6);assert.equal(y.stats.fitness,8);
 assert.equal((await read(env,1)).invitation,undefined);
 assert.deepEqual((await (await call(env,1,form)).json()).home,y.home);
 assert.equal(db.prepare('SELECT version FROM society_world').get().version,46);
 assert.equal((await call(env,2,form)).status,200);
 assert.equal((await read(env,2)).home.room,'402')
});
test('expired or revoked invitations, changed roster and changed generation do not authorize a household',async()=>{
 const {env,db}=setup();
 const members=await Promise.all([0,1,2].map(i=>issue(env,i)));
 const a={...form,members};
 assert.equal((await call(env,0,a)).status,202);
 assert.equal((await call(env,0,{...a,members:members.slice(0,2)})).status,409);
 assert.equal((await call(env,1,a)).status,202);
 await call(env,0,{op:'cancel'});
 assert.equal((await call(env,2,a)).status,202);
 db.exec("UPDATE society_entities SET body=json_set(body,'$.birthInvite.until',0) WHERE entity_id='1'");
 assert.equal((await call(env,1,a)).status,409);
 db.exec("UPDATE society_entities SET body=json_set(body,'$.generation',2) WHERE entity_id='2'");
 assert.equal((await call(env,2,a)).status,404);
 assert.equal(db.prepare("SELECT count(*) n FROM society_entities WHERE revision!=0").get().n,0);
 assert.equal(db.prepare("SELECT count(*) n FROM xile_character_stats_v1").get().n,0)
});
test('conflicting prior stats, wrong account, stale session, admin and old identities fail closed',async()=>{
 const {env,db}=setup();
 db.exec(`INSERT INTO xile_character_stats_v1 VALUES('0',8,4,6,6,6,6,3,'yesterday');
 INSERT INTO shop_admins VALUES('1');INSERT INTO society_receipts VALUES('2')`);
 for(const id of [1,2,41,42])assert.equal((await call(env,id,form)).status,404);
 assert.equal((await call(env,0,form)).status,400);
 assert.equal((await call(env,3,form,undefined,undefined,undefined,(await read(env,0)).scope)).status,409);
 assert.equal((await call(env,0,{...form,stats:{...stats,fitness:8,agility:4}})).status,200);
 assert.equal(db.prepare('SELECT revision FROM xile_character_stats_v1').get().revision,3);
 for(const bad of [{...form,stats:{...stats,fitness:12}},{...form,room:404},{...form,choice:{ward:1}},{...form,members:['a','a']}])
  assert.equal((await call(env,4,bad)).status,400)
});
test('last participant checks occupancy, no partial registration, rollback on write fault',async()=>{
 const {env,db}=setup();
 const members=await Promise.all([0,1,2,3].map(i=>issue(env,i)));
 const a={...form,members};
 for(let i=0;i<3;i++)assert.equal((await call(env,i,a)).status,202);
 db.prepare("INSERT INTO society_presence VALUES('4','street',200,500,?)").run(Date.now());
 assert.equal((await call(env,3,a)).status,409);
 assert.equal((await read(env,0)).home,null);
 db.exec("DELETE FROM society_presence;CREATE TRIGGER fail BEFORE INSERT ON xile_character_stats_v1 WHEN NEW.user_id='2' BEGIN SELECT RAISE(ABORT,'test'); END");
 await assert.rejects(call(env,3,a),/test/);
 for(let i=0;i<4;i++)assert.equal((await read(env,i)).home,null);
 db.exec("DROP TRIGGER fail;UPDATE society_entities SET body=json_set(body,'$.lease.home','road-10#401') WHERE entity_id='5'");
 const done=await Promise.all([call(env,1,a),call(env,3,a)]);
 assert(done.some(r=>r.status===200));
 const homes=await Promise.all(members.map(async(_,i)=>(await read(env,i)).home));
 assert.equal(new Set(homes.map(h=>h.x)).size,4);
 assert(homes.every(h=>h.room==='402'&&h.cohortSize===4&&h.remaining===0));
 assert.equal(db.prepare('SELECT count(*) n FROM xile_character_stats_v1').get().n,4)
});
test('solo contenders, whole-building claims, no side effect on wallet or existing occupants',async()=>{
 const {env,db}=setup();
 db.exec(`CREATE TABLE bank_accounts(user_id,deposit);
 INSERT INTO bank_accounts VALUES('0',100);
 UPDATE society_entities SET body=json_set(body,'$.homeTitle.door','road-10') WHERE entity_id='9'`);
 assert.equal((await call(env,0,form)).status,409);
 assert.equal((await read(env,0)).stats,null);
 db.exec("UPDATE society_entities SET body=json_remove(body,'$.homeTitle') WHERE entity_id='9'");
 const attempts=await Promise.all([0,0,1,2,3].map(i=>call(env,i,form)));
 assert.equal(attempts.filter(r=>r.status===200).length,4);
 const homes=db.prepare("SELECT DISTINCT json_extract(body,'$.birthHome.home') a FROM society_entities WHERE revision>0").all();
 assert.equal(homes.length,3);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts').get().deposit,100);
 assert.equal(db.prepare('SELECT count(*) n FROM xile_character_stats_v1').get().n,3)
});
