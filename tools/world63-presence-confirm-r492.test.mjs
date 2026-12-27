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
import {patchOwnPresenceConfirm,baseHash,sha} from './world63-presence-confirm-r492-patch.mjs';

const exact=process.env.XILE_R492_MAIN,origin='https://fixture-pos.invalid',clockMs=1700006400000;
const door=districtSites[0].id,counter={room:door+':1',x:420,y:250,vehicle:false};
const presencePath='/api/world/world63/society/presence',commandPath='/api/world/world63/society';
let variants;
async function pair(t){
 if(variants)return variants;
 const original=readFileSync(exact,'utf8'),dir=mkdtempSync(join(tmpdir(),'xile-presence-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 assert.equal(sha(original),baseHash);
 copyFileSync(process.env.XILE_R492_PILOT_RUNTIME||join(dirname(exact),'pop-pilot-runtime.mjs'),join(dir,'pop-pilot-runtime.mjs'));
 const patched=patchOwnPresenceConfirm(original).main;console.log(JSON.stringify({base:sha(original),candidate:sha(patched)}));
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
 const req=(app,path,body=counter,opts={})=>app.fetch(new Request(origin+path,{method:opts.method??'POST',headers:{'X-Xile-Map-Mode':opts.mode??'national-63','Origin':opts.origin??origin,'Content-Type':'application/json',...(opts.token===null?{}:{Cookie:'__Host-xile_session='+(opts.token??a.token)})},...(opts.method==='GET'?{}:{body:JSON.stringify(body)})}),env);
 return {env,a,b,fresh,db,req,setPaused:x=>paused=x,setClock:x=>worldMs=x,
  inspect:async()=>{const p=db.prepare('SELECT room,x,y,vehicle,seen FROM society_presence WHERE actor=?').get(a.id),h=db.prepare('SELECT version FROM society_world').get().version;
   const state=(await readState({prepare:orig})).state;return{position:p??null,version:h,otherBalance:db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(b.id).deposit,
   ownerBalance:db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(a.id).deposit,enterpriseCash:state.enterprises[door].cash,orders:db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(a.id).n,cid:state.people[a.id].cid,generation:state.people[a.id].generation,fullReads,authorityReads,narrowReads,injected}}};
}

const confirmPath=presencePath+'?confirm=1';
const get=(f,app,opts={})=>f.req(app,confirmPath,null,{method:'GET',...opts});
test('exact original rejects GET, candidate requires actual authenticated first-floor walking proof and retains original order CAS',{skip:!exact},async t=>{
 const [old,app]=await pair(t),f=await setup(t);
 assert.equal((await get(f,old)).status,405);
 assert.equal((await get(f,app)).status,409);
 for(const opts of [{token:null},{token:f.fresh.token},{mode:'legacy-3'}])assert.ok([401,403,409].includes((await get(f,app,opts)).status));
 // An authentic fresh position row written by old Worker lacks CID/life/epoch receipt.
 assert.equal((await f.req(old,presencePath)).status,200);assert.equal((await get(f,app)).status,409);
 const posted=await f.req(app,presencePath);assert.equal(posted.status,200);assert.ok((await posted.json()).alias);
 const before=f.db.prepare('SELECT total_changes() n FROM sqlite_master LIMIT 1').get().n;
 const r=await get(f,app);assert.equal(r.status,200,await r.clone().text());const proof=await r.json();
 assert.deepEqual([proof.cid,proof.generation,proof.room,proof.x,proof.y,proof.vehicle],['private-fixture-cid',2,counter.room,420,250,false]);
 assert.match(proof.scope,/^[a-f0-9]{64}$/);assert.ok(proof.ageMs>=0&&proof.ageMs<=5000);
 assert.match(r.headers.get('Cache-Control'),/no-store/);
 assert.equal(f.db.prepare('SELECT total_changes() n FROM sqlite_master LIMIT 1').get().n,before,'confirmation GET cannot write');
 // A different authenticated nearby user receives no private position receipt fields.
 const peer=await f.req(app,presencePath,counter,{token:f.b.token});assert.equal(peer.status,200);
 const v=await peer.json();assert.equal(v.nearby.length,1);assert.ok(!Object.hasOwn(v.nearby[0],'_deskPresenceProof'));
 assert.equal((await get(f,app,{token:f.b.token})).status,409);
 const cmd={type:'enterprise',id:door,op:'order',request:'proof-does-not-change-order'};
 const order=await f.req(app,commandPath,cmd);assert.equal(order.status,200,await order.clone().text());
 const repeat=await f.req(app,commandPath,cmd);assert.equal(repeat.status,200);assert.equal((await repeat.json()).replay,true);
 const state=await f.inspect();assert.deepEqual([state.enterpriseCash,state.ownerBalance,state.orders,state.cid,state.generation],[72,0,1,'private-fixture-cid',2]);
});
test('exact confirmation refuses stale, changed generation/CID, altered position, wrong epoch, vehicle, pause/clock, no role and wrong query; no write',{skip:!exact},async t=>{
 const [,app]=await pair(t),f=await setup(t),db=f.db;
 const heartbeat=async()=>assert.equal((await f.req(app,presencePath)).status,200);
 const deny=async()=>assert.equal((await get(f,app)).status,409);
 await heartbeat();const entity=db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(f.a.id).body;
 db.prepare("UPDATE society_entities SET body=json_set(body,'$.generation',3) WHERE kind='people' AND entity_id=?").run(f.a.id);await deny();
 db.prepare("UPDATE society_entities SET body=json_set(body,'$.generation',2,'$.cid','different-character') WHERE kind='people' AND entity_id=?").run(f.a.id);await deny();
 db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(entity,f.a.id);
 db.prepare('UPDATE society_presence SET seen=seen-6000 WHERE actor=?').run(f.a.id);await deny();await heartbeat();
 db.prepare('UPDATE society_presence SET x=421 WHERE actor=?').run(f.a.id);await deny();await heartbeat();
 const stored=db.prepare("SELECT json_extract(detail,'$._deskPresenceProof') AS proof FROM society_outfits WHERE actor=?").get(f.a.id).proof;assert.match(stored,/^[a-f0-9]{64}$/);assert.ok(!stored.includes('private-fixture-cid'));
 db.prepare("UPDATE society_receipts SET world_ms=world_ms+1 WHERE actor='' AND request_id='national-initial-world.formal.v1'").run();await deny();
 db.prepare("UPDATE society_receipts SET world_ms=world_ms-1 WHERE actor='' AND request_id='national-initial-world.formal.v1'").run();await heartbeat();
 db.prepare('UPDATE society_presence SET vehicle=1 WHERE actor=?').run(f.a.id);await deny();await heartbeat();
 f.setPaused(true);await deny();f.setPaused(false);f.setClock(clockMs-1);assert.equal((await get(f,app)).status,503);f.setClock(clockMs);
 assert.equal((await f.req(app,confirmPath+'&uid=other',null,{method:'GET'})).status,405);
 // No cached coordinates or payload-derived identity can mint a receipt.
 await f.req(app,presencePath,{leave:true});await deny();
 assert.equal((await f.inspect()).orders,0);
});

