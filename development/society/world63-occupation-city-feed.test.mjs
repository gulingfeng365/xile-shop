import {test} from 'node:test';
import assert from 'node:assert/strict';
import {guest,sandbox} from './preview.mjs';
import {create,act} from './model.mjs';
import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';

const now=1700000000000;
test('city overview official owner GET only, exact version and epoch, no writes or private record output',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 const {db}=env,{id,token}=await guest(db);
 // Write an actual-shaped isolated initialized world with canonical epoch.
 db.prepare('INSERT INTO society_world VALUES (1,1,?)').run(JSON.stringify({now,format:2}));
 db.prepare('INSERT INTO society_receipts VALUES (?,?,?,?,?,?)').run('','national-initial-world.formal.v2','initial-national-world',0,2,now-1000);
 const state=create(now);state.labour={};state.seeking={};
 act(state,id,{type:'shop',firm:6,price:18});
 env.XILE_DB.batch(writeState(env.XILE_DB,state,7));
 const original=env.XILE_DB.prepare,sqls=[];
 // Native SQLite exposes ?1 etc as named parameter objects unlike D1.
 env.XILE_DB.prepare=q=>{
  sqls.push(q);
  assert.doesNotMatch(q,/\b(?:INSERT|UPDATE|DELETE|REPLACE)\b/i);
  if(q.startsWith('WITH h AS MATERIALIZED')){
   return {bind(a,b,c){return{all:()=>({results:db.prepare(q).all({'1':a,'2':b,'3':c})})}}}
  }return original(q)
 };
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now+1000,rate:50,revision:2})}});
 const app=world63OwnerEntry({}),base='https://test.invalid/api/world/world63/society?feed=occupation-city';
 const get=(query,method='GET',signed=true,header=true)=>app.fetch(new Request(base+query,{
  method,headers:{...(signed?{Cookie:'__Host-xile_session='+token}:{}),...(header?{'X-Xile-Map-Mode':'national-63'}:{})}
 }),env);
 const before=db.prepare('SELECT total_changes() AS n').get().n;
 for(const method of ['POST','HEAD','PUT','DELETE'])assert.equal((await get('&city=22',method)).status,405);
 assert.equal((await get('&city=22&feed=occupation')).status,400);
 assert.equal((await get('&city=22','GET',false)).status,401);
 assert.equal((await get('&city=22','GET',true,false)).status,403);
 assert.equal((await get('&city=22&city=62')).status,400);
 const r=await get('&city=22');assert.equal(r.status,200);
 const {occupationCitySummary:s}=await r.json();
 assert.equal(s.city,22);assert.equal(s.worldVersion,7);assert.equal(s.asOfWorldMs,now);assert.equal(s.epochAt,now-1000);
 assert.equal(s.population,s.savedSimulation.employed+s.savedSimulation.seeking+s.savedSimulation.unclassified);
 assert.equal(s.roster.fixed.storedRecords,60);assert.equal(s.registeredEmployment,null);
 assert.equal(s.roster.verifiedNamedWorkers,null);assert.equal(s.formalPresence,false);
 assert.doesNotMatch(JSON.stringify(s),/token|alias|funds|receiptId|uid/i);
 assert.equal(db.prepare('SELECT total_changes() AS n').get().n,before);
 const old=await app.fetch(new Request('https://test.invalid/api/world/world63/society?feed=occupation&city=22',{headers:{Cookie:'__Host-xile_session='+token,'X-Xile-Map-Mode':'national-63'}}),env);
 assert.equal(old.status,200);assert.equal((await old.json()).occupationReadout.rows.length,12);
 assert.equal(db.prepare('SELECT total_changes() AS n').get().n,before);
});
