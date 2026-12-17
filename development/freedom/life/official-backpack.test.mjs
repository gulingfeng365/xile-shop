import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import test from 'node:test';
import {readOfficialInventory} from '../../../site/xile-owned-inventory.mjs';
import game,{hash} from '../../society/worker.mjs';
import {officialEntry} from '../../society/entry.mjs';

const unexpected=()=>assert.fail('official backpack should not hit assets or fallback');
const integrated=officialEntry({fetch:unexpected},unexpected);

const path='https://isolated.example/api/world/society/official-backpack';
async function fixture(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 db.exec(`
   CREATE TABLE sessions(user_id TEXT,token_hash TEXT,expires_at TEXT);
   CREATE TABLE orders(id TEXT,user_id TEXT);
   CREATE TABLE order_items(order_id TEXT,product_id TEXT,product_name TEXT,quantity INTEGER);
   CREATE TABLE nutrition_consumption(user_id TEXT,product_id TEXT,quantity INTEGER);
   CREATE TABLE practice_round_spend(user_id TEXT);
   INSERT INTO orders VALUES ('a1','alice'),('a2','alice'),('b1','bob');
   INSERT INTO order_items VALUES ('a1','fruit','水果',3),('a2','fruit','水果',2),
      ('a1','water','饮用水',1),('a1','game-practice-round','游戏练习券',5),('b1','fruit','水果',4),
      ('b1','game-practice-round','游戏练习券',2),('b1','paper','纸张',1);
   INSERT INTO nutrition_consumption VALUES('alice','fruit',1),('alice','fruit',2),('alice','water',1),('bob','fruit',1);
   INSERT INTO practice_round_spend VALUES('alice'),('alice'),('bob');
 `);
 for(const [user,token,until] of [['alice','alice-key','2099'],['bob','bob-key','2099'],['bob','expired','2000']]){
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(user,await hash(token),until);
 }
 const calls=[];
 const env={SOCIETY:'sandbox',SOCIETY_OFFICIAL_BACKPACK:'isolated',
  XILE_DB:{prepare(sql){
   calls.push(sql);
   assert.match(sql.trim(),/^(SELECT|WITH)\b/);
   const stmt=db.prepare(sql);
   return {bind(...args){return {first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)})}}};
  }},
  WORLD_CLOCK:{fetch(){assert.fail('a read of official inventory must not read the game clock')}}
 };
 return {db,env,calls};
}
const http=(app,env,{token,method='GET',query='',cookie='trial_id'}={})=>app.fetch(new Request(path+query,{
 method,headers:token?{cookie:cookie+'='+token}:{}
}),env);
const byId=items=>Object.fromEntries(items.map(({id,quantity})=>[id,quantity]));

test('reads the exact official entitlements by session, no second bag nor world-state dependency',async t=>{
 const {env,calls}=await fixture(t);
 const a=await http(integrated,env,{token:'alice-key',query:'?user_id=bob&sku=paper'});
 const b=await http(game,env,{token:'bob-key'});
 assert.equal(a.status,200);
 assert.equal(b.status,200);
 assert.equal(a.headers.get('cache-control'),'no-store');
 const alice=await a.json(),bob=await b.json();
 assert.deepEqual(Object.keys(alice).sort(),['access','items','source','truncated']);
 assert.deepEqual(byId(alice.items),{fruit:2,'game-practice-round':3});
 assert.deepEqual(byId(bob.items),{fruit:3,paper:1,'game-practice-round':1});
 assert.deepEqual(byId(alice.items),byId(await readOfficialInventory(env.XILE_DB,'alice')));
 assert.ok(alice.items.every(x=>Object.keys(x).sort().join(',')==='id,name,quantity'));
 assert.ok(calls.every(sql=>!sql.includes('society_')));
});

test('re-reading reflects committed consumption; neither duplication nor cross-session changes',async t=>{
 const {env,db}=await fixture(t);
 const getter=token=>http(game,env,{token}).then(res=>res.json()).then(body=>byId(body.items));
 assert.deepEqual(await getter('alice-key'),await getter('alice-key'));
 db.prepare('INSERT INTO nutrition_consumption VALUES(?,?,?)').run('alice','fruit',2);
 db.prepare('INSERT INTO practice_round_spend VALUES(?)').run('alice');
 assert.deepEqual(await getter('alice-key'),{'game-practice-round':2});
 assert.deepEqual(await getter('bob-key'),{fruit:3,paper:1,'game-practice-round':1});
});

test('gates access, rejects writes and reports an unavailable official source without fake emptiness',async t=>{
 const {env,db}=await fixture(t);
 for(const token of [undefined,'expired','nonexistent'])assert.equal((await http(game,env,{token})).status,401);
 assert.equal((await http(game,env,{token:'alice-key',cookie:'__Host-xile_session'})).status,401);
 assert.equal((await http(game,env,{method:'POST',token:'alice-key'})).status,405);
 assert.equal((await http(game,{...env,SOCIETY:'enabled'},{token:'alice-key'})).status,404);
 assert.equal((await http(game,{...env,SOCIETY_OFFICIAL_BACKPACK:undefined},{token:'alice-key'})).status,404);
 db.exec('DROP TABLE nutrition_consumption');
 const unavailable=await http(game,env,{token:'alice-key'});
 assert.equal(unavailable.status,503);
 assert.equal((await unavailable.json()).code,'official_inventory_unavailable');
 assert.equal((await http(game,{...env,XILE_DB:undefined},{token:'alice-key'})).status,503);
});

test('does not claim the complete entitlement inventory if the response is capped',async t=>{
 const {env,db}=await fixture(t);
 const add=db.prepare('INSERT INTO order_items VALUES(?,?,?,?)');
 for(let n=0;n<104;n++)add.run('a1','fixture-'+n,'item '+n,1);
 const res=await http(game,env,{token:'alice-key'});
 const data=await res.json();
 assert.equal(data.items.length,100);
 assert.equal(data.truncated,true);
});
