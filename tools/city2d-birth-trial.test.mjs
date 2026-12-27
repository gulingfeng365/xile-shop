import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {chooseBirth,handleBirthTrial} from '../development/society/birth-trial.mjs';
const catalog=[[0,0,55,401,400,500],[0,1,99,101,630,800]];
test('choice, region hierarchy and budget are recomputed',()=>{
 for(const [i,c] of [{},{state:0},{state:0,city:1},{state:0,city:1,ward:1}].entries()){
  const p=chooseBirth(catalog,c,0);
  assert.equal(p.cost,i);assert.equal(p.remaining,3-i)
 }
 for(const c of [{cost:0},{ward:0},{city:0},{state:0,city:0,ward:1},{state:0,home:'fake'},null])assert.equal(chooseBirth(catalog,c,0),null)
});
test('only fresh authorized actor, reject conflicts without charging, replay survives retries',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(`CREATE TABLE users(id,username,created_at);
 CREATE TABLE society_entities(kind,entity_id,revision,body);
 CREATE TABLE society_presence(actor,room,x,y,seen);
 CREATE TABLE society_receipts(actor); CREATE TABLE society_world(singleton,version);
 INSERT INTO users VALUES('a','trial','today'),('b','other','today');
 INSERT INTO society_world VALUES(1,25);
 INSERT INTO society_entities SELECT 'people',id,0,'{"cid":"c","generation":1,"history":[]}' FROM users;`);
 const env={XILE_DB:{prepare:sql=>({bind:(...args)=>({first:()=>db.prepare(sql).get(...args)})})}};
 const url='https://example.invalid/open-world/birth-trial';
 const call=(id,body,origin='https://example.invalid')=>handleBirthTrial(new Request(url,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)}),env,id,catalog,['trial','today']);
 const choice={state:0,city:0,ward:0};
 assert.equal((await call('b',choice)).status,404);
 assert.equal((await call('a',choice,'https://else.invalid')).status,403);
 db.prepare("INSERT INTO society_presence VALUES('b','street',400,501,?)").run(Date.now());
 assert.equal((await call('a',choice)).status,409);
 db.exec("DELETE FROM society_presence;UPDATE society_entities SET body=json_set(body,'$.birthHome.home','road-55#401') WHERE entity_id='b'");
 assert.equal((await call('a',choice)).status,409);
 db.exec("UPDATE society_entities SET body=json_remove(body,'$.birthHome') WHERE entity_id='b'");
 const first=await (await call('a',choice)).json();
 assert.equal(first.home.remaining,0);
 assert.deepEqual(await (await call('a',{})).json(),first);
 assert.equal(db.prepare("SELECT revision FROM society_entities WHERE entity_id='b'").get().revision,0)
});
test('atomic selection skips claims, private titles, rents, and busy sidewalk slots',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(`CREATE TABLE users(id,username,created_at);
 CREATE TABLE society_entities(kind,entity_id,revision,body);
 CREATE TABLE society_presence(actor,room,x,y,seen);
 CREATE TABLE society_receipts(actor); CREATE TABLE society_world(singleton,version);
 INSERT INTO users VALUES('a','one','today'),('b','two','today'),('c','three','today');
 INSERT INTO society_world VALUES(1,42);
 INSERT INTO society_entities SELECT 'people',id,0,'{"cid":"c","generation":1,"history":[]}' FROM users;
 INSERT INTO society_entities VALUES('people','prior',19,'{"birthHome":{"home":"road-55#401"},"lease":{"home":"road-55#402"},"homeTitle":{"home":"road-55#501"}}');`);
 const env={XILE_DB:{prepare:sql=>({bind:(...args)=>({first:()=>db.prepare(sql).get(...args)})})}};
 const call=(id,name)=>handleBirthTrial(new Request('https://example.invalid/open-world/birth-trial',{method:'POST',headers:{origin:'https://example.invalid','Content-Type':'application/json'},body:'{"state":0,"city":0,"ward":0}'}),env,id,catalog,[name,'today'],{plans:[[[401,402,403,501,802],[0,96]]],index:[0]});
 db.prepare("INSERT INTO society_presence VALUES('prior','street',400,500,?)").run(Date.now());
 const [a,b]=await Promise.all([call('a','one'),call('b','two')]);
 const homes=await Promise.all([a,b].map(async r=>(await r.json()).home));
 assert.deepEqual(homes.map(h=>h.room).sort(),['403','802']);
 assert.ok(homes.every(h=>h.floor===Math.floor(+h.room/100)&&h.remaining===0&&h.x===496));
 assert.equal((await call('c','three')).status,409);
 assert.equal(db.prepare("SELECT revision FROM society_entities WHERE entity_id='c'").get().revision,0);
 assert.deepEqual((await (await call('a','one')).json()).home,homes[0]);
 assert.equal((await call('b','one')).status,404);
});
