import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import game,{hash} from '../../society/worker.mjs';
import official from '../../../site/_worker.js';

const origin='https://isolated.example',path='/api/world/society/official-backpack';
const uuid='c670ce19-4356-4f7b-abe0-52ca2b258da0',fresh='c670ce19-4356-4f7b-abe0-52ca2b258da1';
async function fixture(t){
 const db=new DatabaseSync(':memory:'); t.after(()=>db.close());
 db.exec(`
 CREATE TABLE users(id TEXT,username TEXT,balance INTEGER);
 CREATE TABLE sessions(user_id TEXT,token_hash TEXT,expires_at TEXT);
 CREATE TABLE orders(id TEXT,user_id TEXT);
 CREATE TABLE order_items(order_id TEXT,product_id TEXT,product_name TEXT,quantity INTEGER);
 CREATE TABLE nutrition_consumption(seq INTEGER PRIMARY KEY,user_id TEXT,request_id TEXT,product_id TEXT,
 quantity INTEGER,food_kind TEXT,satiation_delta INTEGER,thirst_delta INTEGER,satiation_after INTEGER,thirst_after INTEGER,
 created_at TEXT,UNIQUE(user_id,request_id));
 INSERT INTO users VALUES('a','new-synthetic-a',100),('b','new-synthetic-b',100);
 INSERT INTO orders VALUES('a1','a'),('b1','b');
 INSERT INTO order_items VALUES('a1','red-fuji-apples','红富士苹果',1),('b1','red-fuji-apples','红富士苹果',2);
 `);
 for(const token of ['a','b'])db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(token,await hash(token),'2099');
 const clock={paused:false,error:false};
 const env={SOCIETY:'sandbox',SOCIETY_OFFICIAL_BACKPACK:'isolated',SOCIETY_OFFICIAL_APPLE:'isolated',
  WORLD_CLOCK:{fetch(){return clock.error?new Response('',{status:503}):Response.json({worldMs:123450000,rate:clock.paused?0:50,paused:clock.paused})}},
  XILE_DB:{prepare(sql){
   assert.ok(!sql.includes('society_'),'no map storage table should be queried');
   const stmt=db.prepare(sql);
   return {bind(...args){return {first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)})}}}
  }}
 };
 return {db,env,clock};
}
const request=(url,token='a',body,site=origin)=>new Request(origin+url,body===undefined?
 {headers:{cookie:'__Host-xile_session='+token+'; trial_id='+token}}:
 {method:'POST',headers:{origin:site,'content-type':'application/json',cookie:'__Host-xile_session='+token+'; trial_id='+token},body:JSON.stringify(body)});
const eat=(env,token='a',rid=uuid,site)=>game.fetch(request(path+'/apple',token,{requestId:rid},site),env);
const list=async(env,token='a')=>(await (await game.fetch(request(path,token),env)).json()).items;

test('map uses one original-transaction apple; direct official replay returns that same receipt',async t=>{
 const {env,db}=await fixture(t);
 assert.equal((await list(env))[0].quantity,1);
 const first=await eat(env);
 assert.equal(first.status,201,await first.clone().text());
 const body=await first.json();
 assert.equal(body.replayed,false);
 assert.equal(body.consumption.productId,'red-fuji-apples');
 assert.equal(body.consumption.quantity,1);
 assert.equal(body.status.satiation,78);assert.equal(body.status.thirst,30);
 assert.deepEqual(await list(env),[]);assert.equal((await list(env,'b'))[0].quantity,2);
 const direct=await official.fetch(request('/api/nutrition','a',{productId:'red-fuji-apples',quantity:1,requestId:uuid}),
  {...env,ASSETS:{fetch:()=>assert.fail('unexpected original worker fallback')}},{waitUntil(){}});
 assert.equal(direct.status,200);
 const prior=await direct.json();
 assert.deepEqual(prior.consumption,body.consumption);assert.equal(prior.replayed,true);
 assert.equal((await eat(env,'a',fresh)).status,409);
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM nutrition_consumption').get().n,1);
 assert.equal(db.prepare("SELECT balance FROM users WHERE id='a'").get().balance,100);
});
test('parallel retries across the official and map pages cannot duplicate one operation',async t=>{
 const {env,db}=await fixture(t);
 const replies=await Promise.all([eat(env,'b'),eat(env,'b')]);
 assert.deepEqual(replies.map(r=>r.status).sort(),[200,201]);
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM nutrition_consumption WHERE user_id='b'").get().n,1);
 assert.equal((await list(env,'b'))[0].quantity,1);
});
test('no write when paused, unavailable, unauthenticated, out of scope or cross-origin',async t=>{
 const {env,db,clock}=await fixture(t);
 clock.paused=true;assert.equal((await eat(env)).status,409);
 clock.paused=false;clock.error=true;assert.equal((await eat(env)).status,503);
 clock.error=false;
 assert.equal((await eat(env,'missing')).status,401);
 assert.equal((await eat(env,'a',uuid,'https://other.example')).status,403);
 assert.equal((await eat({...env,SOCIETY:'enabled'})).status,404);
 assert.equal((await eat({...env,SOCIETY_OFFICIAL_APPLE:undefined})).status,404);
 assert.equal((await game.fetch(request(path+'/apple','a',{requestId:uuid,productId:'soda',quantity:100}),env)).status,400);
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM nutrition_consumption').get().n,0);
});
