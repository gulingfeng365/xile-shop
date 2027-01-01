// Actual disposable native D1. No remote bindings or production actions.
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {executeMembershipCommand as execute,membershipView as view} from './world63-formal-household-membership.mjs';
const {Miniflare}=await import(process.env.XILE_POP_NATIVE_D1_MODULE??'miniflare');
const mode=process.env.XILE_MINIFLARE_LEGACY==='1';
const d1=crypto.randomUUID(),entry='export default {fetch(){return new Response("local")}}';
const workers=mode?[{name:'local-house-registry',compatibilityDate:'2025-04-01',modules:[{type:'ESModule',path:'entry.mjs',contents:entry}],d1Databases:{DB:d1}}]:[
 {config:{name:'local-house-registry',compatibilityDate:'2025-04-01',env:{DB:{type:'d1',id:d1,dev:{remote:false}}},manifest:{mainModule:'entry.mjs',modules:{'entry.mjs':{type:'esm',contents:entry}}}}}];
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers});
try{
 await mf.ready;const db=await mf.getD1Database('DB');
 const base=[
  'CREATE TABLE users(id TEXT PRIMARY KEY)','CREATE TABLE player_uids(user_id TEXT PRIMARY KEY,public_uid INTEGER UNIQUE)',
  'CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER,body TEXT)',
  'CREATE TABLE society_receipts(actor TEXT,delta INTEGER,command TEXT,request_id TEXT,world_ms INTEGER,version INTEGER)',
  'CREATE TABLE society_entities(entity_id TEXT,body TEXT,kind TEXT,revision INTEGER,PRIMARY KEY(kind,entity_id))',
  'CREATE TABLE bank_accounts(user_id TEXT PRIMARY KEY,deposit INTEGER)',
  "INSERT INTO society_world VALUES(1,20,'{\"format\":2}')",
  "INSERT INTO society_receipts VALUES('',0,'initial-national-world','national-initial-world.formal.v2',1700000000000,2)"
 ];
 await db.batch(base.map(sql=>db.prepare(sql)));
 for(const [i,uid] of ['a','b','c'].entries())await db.batch([db.prepare('INSERT INTO users VALUES(?)').bind(uid),db.prepare('INSERT INTO player_uids VALUES(?,?)').bind(uid,i+100),db.prepare('INSERT INTO bank_accounts VALUES(?,?)').bind(uid,100+i),db.prepare("INSERT INTO society_entities VALUES(?,?,'people',20)").bind(uid,JSON.stringify({cid:uid+'-cid',generation:1}))]);
 // Preserve entire CREATE TRIGGER statements in batch, not naive semicolon split.
 let statement='',statements=[];
 for(const line of readFileSync(new URL('../../database/migrations/world63-formal-household-membership-v1.sql',import.meta.url),'utf8').split('\n')){
  if(line.trimStart().startsWith('--'))continue;statement+=line+'\n';
  if(/CREATE TRIGGER/i.test(statement)){if(!/^END;$/.test(line.trim()))continue;}else if(!line.trim().endsWith(';'))continue;
  statements.push(statement.trim());statement='';
 }
 assert.equal(statement.trim(),'');const results=await db.batch(statements.map(sql=>db.prepare(sql)));assert.ok(results.every(x=>x.success));
 const cmd=async(actor,action,extra={})=>{const s=await view(db,actor);return execute(db,actor,{scope:s.scope,requestId:crypto.randomUUID(),action,...extra})};
 const create=async actor=>{const v=await cmd(actor,'create');assert.equal(v.status,200,JSON.stringify(v));return v.value.group};
 const a=await create('a'),c=await create('c');
 for(const [u,g] of [['a',a],['c',c]])assert.equal((await cmd(u,'invite',{subject:g.id,expectedRevision:g.revision,targetPublicUid:100101})).status,200);
 const b=await view(db,'b');assert.equal(b.incoming.length,2);
 const input=b.incoming.map(i=>({scope:b.scope,requestId:crypto.randomUUID(),action:'accept',subject:i.id,expectedRevision:i.revision}));
 const outcomes=await Promise.all(input.map(q=>execute(db,'b',q)));
 assert.equal(outcomes.filter(x=>x.status===200).length,1);assert.equal(outcomes.filter(x=>x.status===409).length,1);
 const index=outcomes.findIndex(x=>x.status===200),replay=await execute(db,'b',input[index]);assert.equal(replay.status,200);assert.equal(replay.value.replayed,true);
 assert.equal((await db.prepare("SELECT count(*) n FROM xile_household_member_v1 WHERE uid='b' AND left_ms IS NULL").first()).n,1);
 assert.equal((await db.prepare("SELECT sum(deposit) n FROM bank_accounts").first()).n,303);
 const old=b.scope;await db.prepare("UPDATE society_entities SET body=? WHERE entity_id='b'").bind(JSON.stringify({cid:'b-next',generation:2})).run();
 const after=await view(db,'b');assert.notEqual(after.scope,old);assert.equal(after.group,null);assert.equal(after.incoming.length,0);
 assert.equal((await execute(db,'b',input[index])).status,409);
 console.log(JSON.stringify({actualNativeD1:true,migrationStatements:statements.length,competingAccepts:[1,1],idempotentReplay:true,newLifeDoesNotInherit:true,bankUnchanged:true}));
}finally{await mf.dispose()}
