import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,copyFileSync,rmSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {sandbox,guest} from '../development/society/preview.mjs';
import {create,act} from '../development/society/model.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {districtSites} from '../site/city2d-development.js';
import {patchR490PresenceAuthority,presenceAuthorityQuery,r490Main,sha} from './world63-presence-authority-r490-patch.mjs';

const exact=process.env.XILE_R490_MAIN,origin='https://fixture-pos.invalid',clockMs=1700006400000;
const door=districtSites[0].id,counter={room:door+':1',x:420,y:250,vehicle:false};
const presencePath='/api/world/world63/society/presence',commandPath='/api/world/world63/society';
let variants;
async function pair(t){
 if(variants)return variants;
 const original=readFileSync(exact,'utf8'),dir=mkdtempSync(join(tmpdir(),'xile-presence-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 assert.equal(sha(original),r490Main);
 copyFileSync(process.env.XILE_R490_PILOT_RUNTIME||join(dirname(exact),'pop-pilot-runtime.mjs'),join(dir,'pop-pilot-runtime.mjs'));
 const patched=patchR490PresenceAuthority(original);console.log(JSON.stringify({base:sha(original),candidate:sha(patched)}));
 const result=[];for(const [i,s] of [original,patched].entries()){
  const name=join(dir,'v'+i+'.mjs');writeFileSync(name,s);result.push((await import(pathToFileURL(name).href)).default);
 }return variants=result;
}
async function setup(t,{race=false}={}){
 const env=sandbox();t.after(()=>env.db.close());
 const a=await guest(env.db,0),b=await guest(env.db,100),fresh=await guest(env.db,0);
 const world=create(clockMs);
 world.development={[door]:{kind:1,phase:'open'}};
 world.people[a.id]={...newBlankPlayer(),cid:'private-fixture-cid',generation:2};
 world.people[b.id]=newBlankPlayer();
 act(world,a.id,{type:'enterprise',id:door,op:'register'},null,counter);
 act(world,a.id,{type:'enterprise',id:door,op:'open'},null,counter);
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1'});
 let paused=false,worldMs=clockMs;
 env.WORLD_CLOCK={fetch:()=>Response.json({worldMs,motionMs:1000,revision:19,protocol:'world63-dual-phase-v1',rate:paused?0:1.5,paused})};
 const orig=env.XILE_DB.prepare,db=env.db;
 await env.XILE_DB.batch([orig('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind('','national-initial-world.formal.v1','initial-national-world',0,1,clockMs),...writeState(env.XILE_DB,world,1)]);
 let injected=false,fullReads=0,authorityReads=0,narrowReads=0;
 env.XILE_DB.prepare=sql=>{
  const q=orig(sql);
  if(sql.includes('FROM society_world UNION ALL SELECT revision'))fullReads++;
  if(sql.includes('SELECT u.id AS uid')&&sql.includes('FROM users u LEFT JOIN bank_accounts')){
   authorityReads++;if(sql.includes('presence_format'))narrowReads++;
   return {...q,bind(...args){
    const bound=q.bind(...args);return {...bound,first:async()=>{
     const row=await bound.first();
     if(race&&!injected&&row){
      injected=true;const v=db.prepare('SELECT version FROM society_world').get().version;
      // Genuine independent committed payment and version increment using
      // existing SQLite receipt/bank/CAS trigger, not a mocked error.
      await env.XILE_DB.batch([orig('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(b.id,'concurrent-actor-payment','test-payment',-1,v+1,clockMs),
       orig('UPDATE society_world SET version=? WHERE singleton=1').bind(v+1)]);
     }
     return row;
    }}
   }};
  }return q;
 };
 const req=(app,path,body=counter,opts={})=>app.fetch(new Request(origin+path,{method:'POST',headers:{'X-Xile-Map-Mode':opts.mode??'national-63','Origin':opts.origin??origin,'Content-Type':'application/json',...(opts.token===null?{}:{Cookie:'__Host-xile_session='+(opts.token??a.token)})},body:JSON.stringify(body)}),env);
 return {env,a,b,fresh,db,req,setPaused:x=>paused=x,setClock:x=>worldMs=x,
  inspect:async()=>{const p=db.prepare('SELECT room,x,y,vehicle,seen FROM society_presence WHERE actor=?').get(a.id),h=db.prepare('SELECT version FROM society_world').get().version;
   const state=(await readState({prepare:orig})).state;return{position:p??null,version:h,otherBalance:db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(b.id).deposit,
   ownerBalance:db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit,enterpriseCash:state.enterprises[door].cash,orders:db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(a.id).n,cid:state.people[a.id].cid,generation:state.people[a.id].generation,fullReads,authorityReads,narrowReads,injected}}};
}
test('narrow admission SQL checks complete 756 canonical slots and same identity in one snapshot',async t=>{
 const f=await setup(t),q=f.db.prepare(presenceAuthorityQuery);
 const ok=q.get(f.a.id);assert.equal(ok.presence_national_valid,1);assert.equal(ok.presence_actor_exists,1);
 assert.equal(q.get(f.fresh.id).presence_actor_exists,0);assert.equal(q.get('no-such-uid'),undefined);
 f.db.prepare("UPDATE society_entities SET body=json_set(body,'$.city',62) WHERE kind='firms' AND entity_id='0'").run();
 assert.equal(q.get(f.a.id).presence_national_valid,0);
 f.db.prepare("UPDATE society_entities SET body=json_set(body,'$.city',0) WHERE kind='firms' AND entity_id='0'").run();
 f.db.prepare("DELETE FROM society_entities WHERE kind='firms' AND entity_id='755'").run();
 assert.equal(q.get(f.a.id).presence_national_valid,0);
});
test('exact R490 actual HTTP presence races real concurrent version commit; old returns 503, candidate records exact position and actual order once',{skip:!exact},async t=>{
 const [old,next]=await pair(t);
 for(const [name,app] of [['old',old],['candidate',next]]){
  const f=await setup(t,{race:true}),r=await f.req(app,presencePath),j=await r.json();
  const v=await f.inspect();assert.equal(v.injected,true);assert.equal(v.version,2);assert.equal(v.otherBalance,99);assert.equal(v.enterpriseCash,120);assert.equal(v.orders,0);assert.equal(v.ownerBalance,0);assert.equal(v.cid,'private-fixture-cid');assert.equal(v.generation,2);
  if(name==='old'){assert.equal(r.status,503,JSON.stringify(j));assert.equal(v.position,null);assert.equal(v.fullReads,1)}
  else{
   assert.equal(r.status,200,JSON.stringify(j));assert.ok(j.alias);assert.equal(v.fullReads,0);assert.equal(v.narrowReads,1);
   assert.equal(v.position.room,counter.room);assert.equal(v.position.x,counter.x);assert.equal(v.position.y,counter.y);assert.equal(v.position.vehicle,0);assert.ok(Date.now()-v.position.seen<5000);
   const cmd={type:'enterprise',id:door,op:'order',request:'one-real-local-order'};
   const result=await f.req(app,commandPath,cmd);assert.equal(result.status,200,JSON.stringify(await result.clone().json()));
   const again=await f.req(app,commandPath,cmd);assert.equal(again.status,200);assert.equal((await again.json()).replay,true);
   const after=await f.inspect();assert.deepEqual([after.enterpriseCash,after.orders,after.ownerBalance,after.cid,after.generation],[72,1,0,'private-fixture-cid',2]);
   assert.ok(after.fullReads>0,'economic command still uses original full guard');
  }
  console.log(JSON.stringify({name,http:r.status,version:v.version,fullWorldReadsForPresence:v.fullReads,narrowAdmissionReads:v.narrowReads,positionCommitted:!!v.position,orderReceiptsBeforeOrder:v.orders}));
 }
});
test('exact candidate denies bad session/map/origin, absent character, paused clock, corrupt firm, invalid room/coordinates and stale clock; frozen normal walking compatibility retained',{skip:!exact},async t=>{
 const [,app]=await pair(t),f=await setup(t);
 for(const opts of [{token:null},{token:f.fresh.token},{mode:'legacy-3'},{origin:'https://wrong.invalid'}]){
  const r=await f.req(app,presencePath,counter,opts);assert.ok([401,403,409].includes(r.status),String(r.status));assert.equal((await f.inspect()).position,null);
 }
 f.setPaused(true);assert.equal((await f.req(app,presencePath)).status,409);f.setPaused(false);
 f.setClock(clockMs-1);assert.equal((await f.req(app,presencePath)).status,503);f.setClock(clockMs);
 f.db.prepare("UPDATE society_entities SET body=json_set(body,'$.sector',8) WHERE kind='firms' AND entity_id='0'").run();
 assert.equal((await f.req(app,presencePath)).status,503);
 f.db.prepare("UPDATE society_entities SET body=json_set(body,'$.sector',0) WHERE kind='firms' AND entity_id='0'").run();
 assert.equal((await f.req(app,presencePath,{...counter,x:900})).status,409);
 assert.equal((await f.req(app,presencePath,{...counter,room:'bogus room'})).status,409);
 assert.equal((await f.inspect()).position,null);
 // The original authority validates frozen is boolean, does not bar a
 // frozen holder from walking; no bank posting or authority change here.
 f.db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(f.a.id);
 const r=await f.req(app,presencePath);assert.equal(r.status,200,JSON.stringify(await r.clone().json()));assert.ok((await r.json()).alias);
 const a=await f.inspect();assert.equal(a.orders,0);assert.equal(a.ownerBalance,0);assert.equal(a.enterpriseCash,120);assert.equal(a.cid,'private-fixture-cid');assert.equal(a.generation,2);assert.equal(f.db.prepare('SELECT frozen FROM bank_accounts WHERE user_id=?').get(f.a.id).frozen,1);
});
