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
