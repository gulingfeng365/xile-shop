import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {presence} from './presence.mjs';

test('presence and registered motion roll back together on a conflicting writer',async t=>{
 const {db,XILE_DB}=sandbox();t.after(()=>db.close());
 const {id}=await guest(db);
 const point={room:'street',x:100,y:100};
 const sample=(at,item)=>presence(XILE_DB,id,{...point,x:at,item},at,3600000,false,true);
 const before=await sample(100,'umbrella');
 const state=()=>db.prepare('SELECT alias,x,seen,detail FROM society_presence JOIN society_outfits USING(actor) WHERE actor=?').get(id);
 const first=state();
 db.exec("CREATE TRIGGER leased BEFORE UPDATE ON society_outfits BEGIN SELECT RAISE(ABORT,'leased'); END");
 await assert.rejects(sample(200,'camera'),/leased/);
 assert.deepEqual(state(),first);
 db.exec('DROP TRIGGER leased');
 assert.equal((await sample(200,'camera')).alias,before.alias);
 assert.equal(state().x,200);
 const batch=XILE_DB.batch;
 XILE_DB.batch=stmts=>{
  db.prepare("UPDATE society_outfits SET detail=json_set(detail,'$.registeredMotion',json(?)) WHERE actor=?")
   .run(JSON.stringify({seen:999}),id);
  return batch(stmts);
 };
 await assert.rejects(sample(300,'umbrella'),/位置已经更新/);
 assert.equal(state().x,200);
 assert.equal(JSON.parse(state().detail).registeredMotion.seen,999);
});

if(process.env.MINIFLARE_MODULE)test('Workerd D1 returns the same alias and rejects partial movement writes',async t=>{
 const {pathToFileURL}=await import('node:url');
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_MODULE).href);
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',
  modules:true,script:"export default {fetch(){return new Response('isolated')}}",d1Databases:{D:'movement'},d1Persist:false});
 t.after(()=>mf.dispose());
 const db=await mf.getD1Database('D');
 await db.batch([
  'CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,PRIMARY KEY(kind,entity_id))',
  'CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,body TEXT)',
  'CREATE TABLE society_presence(actor TEXT PRIMARY KEY,alias TEXT,room TEXT,x INTEGER,y INTEGER,vehicle INTEGER,seen INTEGER)',
  'CREATE TABLE society_outfits(actor TEXT PRIMARY KEY,detail TEXT NOT NULL CHECK(json_valid(detail)))'
 ].map(s=>db.prepare(s)));
 const sample=(x,item)=>presence(db,'fixture',{room:'street',x,y:100,item},x,3600000,false,true);
 const first=await sample(100,'umbrella');
 assert.ok(first.alias);
 assert.equal((await sample(200,'camera')).alias,first.alias);
 await db.prepare("CREATE TRIGGER leased BEFORE UPDATE ON society_outfits BEGIN SELECT RAISE(ABORT,'leased'); END").run();
 await assert.rejects(sample(300,'umbrella'),/leased/);
 const record=await db.prepare('SELECT x,detail FROM society_presence JOIN society_outfits USING(actor)').first();
 assert.equal(record.x,200);
 assert.equal(JSON.parse(record.detail).item,'camera');
});
