import test from 'node:test';
import assert from 'node:assert/strict';
import {sandbox,guest} from './preview.mjs';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {readAuthorizedOccupationCity} from './world63-occupation-city-feed.mjs';

const now=1700000000000,version=7,city=22;
const params=(uid)=>({uid,city,version,processedMs:now});
async function pair(t,{removeActor=false,advance=false,reset=true}={}){
 const a=sandbox(),b=sandbox();t.after(()=>{a.db.close();b.db.close()});
 const {id,token}=await guest(a.db,1000);
 // These are two independently initialized temporary DBs. Copy only the QA
 // account's synthetic rows to enact its ordinary owner-GET on either snapshot.
 const copyUser=a.db.prepare('SELECT * FROM users WHERE id=?').get(id);
 const cols=Object.keys(copyUser);
 b.db.prepare('INSERT INTO users('+cols.join(',')+') VALUES('+cols.map(()=>'?').join(',')+')').run(...cols.map(k=>copyUser[k]));
 b.db.prepare('INSERT INTO bank_accounts VALUES(?,?,?,0,\'\')').run(id,1000,id);
 for(const [i,e] of [a,b].entries()){
  e.db.prepare('INSERT INTO society_receipts VALUES (?,?,?,?,?,?)').run('','national-initial-world.formal.v1','initial-national-world',0,1,now-2000);
  if(i&&reset){
   e.db.prepare('INSERT INTO society_world VALUES (1,1,?)').run(JSON.stringify({now,format:2}));
   e.db.prepare('INSERT INTO society_receipts VALUES (?,?,?,?,?,?)').run('','national-initial-world.formal.v2','initial-national-world',0,2,now-1000);
  }
  const s=create(now);s.labour={};s.seeking={};
  if(!(i&&removeActor))s.people[id]={...newBlankPlayer(),cid:'isolated-fixture-cid',generation:2};
  if(i&&advance)s.now=now+1;
  e.XILE_DB.batch(writeState(e.XILE_DB,s,version+(i&&advance?1:0)));
 }
 let current=a,switched=false,summaryReads=0;
 const bridge={prepare(q){
  const selected=current;
  if(!q.startsWith('WITH h AS MATERIALIZED'))return selected.XILE_DB.prepare(q);
  return {bind(x,y,z){return {async all(){
   const results=selected.db.prepare(q).all({'1':x,'2':y,'3':z});summaryReads++;
   if(!switched){current=b;switched=true;}
   return {results};
  }}}};
 }};
 return {a,b,bridge,id,token,count:()=>summaryReads};
}

test('after the city summary, a newer retained epoch with same snapshot counter and processed time rejects old projection',async t=>{
 const f=await pair(t);
 // Both snapshots use same version, same time and same QA account. The only
 // authority change is the latest canonical initialization epoch.
 const r=await readAuthorizedOccupationCity(f.bridge,params(f.id));
 assert.equal(f.count(),1);
 assert.equal(r,null,'retained v1 receipt is not the current canonical v2 epoch');
});

test('actual owner city route fails closed on same-counter reset during data projection',async t=>{
 const f=await pair(t);
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_DB:f.bridge,
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now+2000,rate:50,revision:2})}};
 const r=await world63OwnerEntry({}).fetch(new Request('https://fixture.invalid/api/world/world63/society?feed=occupation-city&city=22',{headers:{
  Cookie:'__Host-xile_session='+f.token,'X-Xile-Map-Mode':'national-63'}}),env);
 assert.equal(r.status,503);
 assert.equal(f.count(),1,'same counter reset cannot be treated as an ordinary higher version retry');
});

test('actual owner city route can retry only on a genuinely newer world version',async t=>{
 const f=await pair(t,{reset:false,advance:true});
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_DB:f.bridge,
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now+2000,rate:50,revision:2})}};
 const r=await world63OwnerEntry({}).fetch(new Request('https://fixture.invalid/api/world/world63/society?feed=occupation-city&city=22',{headers:{
  Cookie:'__Host-xile_session='+f.token,'X-Xile-Map-Mode':'national-63'}}),env);
 assert.equal(r.status,200);
 const out=(await r.json()).occupationCitySummary;
 assert.equal(out.worldVersion,version+1);assert.equal(out.asOfWorldMs,now+1);
 assert.equal(f.count(),2);
});

test('a removed QA actor fails closed even if the world counter is reused',async t=>{
 const f=await pair(t,{reset:false,removeActor:true});
 assert.equal(await readAuthorizedOccupationCity(f.bridge,params(f.id)),null);assert.equal(f.count(),1);
});
