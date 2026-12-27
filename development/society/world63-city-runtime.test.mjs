import test from 'node:test';
import assert from 'node:assert/strict';

process.env.CITY_NATIONAL='1';
const {officialEntry}=await import('./entry.mjs');
const {guest,sandbox}=await import('./preview.mjs');
const {readState}=await import('./storage.mjs');
const {cityLifeMode,signedCityLife}=await import('./world63-city-runtime.mjs');
const {existingWorld63}=await import('./world63-boundary.mjs');
const {act}=await import('./model.mjs');
const {second}=await import('../../site/city2d-routine.js');

// Use the repository's shared Worker entry and its real session and storage
// checks. No preview server, trial cookie or memory-only permission is passed.
async function setup(t){
 const {db,XILE_DB}=sandbox();t.after(()=>db.close());
 const actor=await guest(db);
 let now=72*second,paused=false;
 const env={SOCIETY:'enabled',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,paused,rate:paused?0:50})}};
 const origin='https://integration.invalid';
 const unreachable=()=>assert.fail('unexpected external fetch');
 const app=officialEntry({fetch:unreachable},unreachable);
 const get=(command,cookie='__Host-xile_session='+actor.token)=>{
  const headers={cookie,origin,'content-type':'application/json'};
  const request=new Request(origin+'/api/world/society?crew=0&SOCIETY_CITY_LIFE=npc-v1',{
   method:command?'POST':'GET',headers,...(command&&{body:JSON.stringify({request:crypto.randomUUID(),...command})})});
  return app.fetch(request,env);
 };
 const poll=async()=>{
  const res=await get();assert.equal(res.status,200);
  return res.json();
 };
 const step=(t,stop=false)=>{now=t*second;paused=stop};
 const read=()=>readState(XILE_DB);
 return {env,db,actor,get,poll,step,read};
}

test('shared Worker runs signed NPC activity with no player commerce and commits a meeting once',async t=>{
 const {env,get,poll,actor,db,read,step}=await setup(t);
 assert.equal((await get(null,'trial_id='+actor.token)).status,401);
 assert.equal((await get(null,'')).status,401);
 assert.equal((await poll()).firms[0].cityVenues,undefined);
 env.SOCIETY_CITY_LIFE='isolated';
 assert.equal((await poll()).firms[0].cityVenues,undefined);
 env.SOCIETY_CITY_LIFE=signedCityLife;
 const before=await poll();
 assert.equal(before.firms[0].cityVenues.length,6);
 assert.equal(before.firms[0].cityVenues[2].market,undefined);
 const head=await read();
 assert.equal(head.state.cityLife.channel,'npc-v1');
 for(const op of ['visit','lease','buy','withdraw','sell']){
  const res=await get({type:'cityLife',op,city:0});
  assert.equal(res.status,409);
  assert.match((await res.json()).error,/隔离/);
 }
 assert.equal((await read()).version,head.version);
 assert.throws(()=>act(head.state,actor.id,{type:'cityLife',op:'visit'}),/未开放/);
 step(185);await poll();
 const accepted=await read();
 assert.equal(accepted.state.npcs[16].phone.booking.status,'accepted');
 step(185,true);await poll();
 assert.equal((await read()).version,accepted.version);
 step(295);
 const [one,two]=await Promise.all([poll(),poll()]);
 const cinema=one.firms[0].cityVenues.find(v=>v.kind==='电影院');
 assert.deepEqual(one.firms[0].cityVenues,two.firms[0].cityVenues);
 assert.equal(cinema.visits,2);assert.equal(cinema.sales,30);
 assert.equal(cinema.live.here,2);assert.equal(cinema.nearby,false);
 assert.equal(one.account.deposit,2000);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(actor.id).n,0);
 assert.equal((await read()).version,accepted.version+1);
});

test('NPC integration begins at activation and cannot opt a different world or owner rollout in',async t=>{
 const {env,poll,read,step}=await setup(t);
 env.SOCIETY_CITY_LIFE=signedCityLife;
 assert.equal((await poll()).firms[0].cityVenues,undefined);
 step(295);
 const result=await poll(),head=await read();
 assert.equal(head.state.cityLife.startedAt,295*second);
 assert.ok(result.firms[0].cityVenues.every(q=>q.visits===0));
 assert.equal(head.state.npcs[11].phone,undefined);
 assert.equal(cityLifeMode({...env,[existingWorld63]:true},head,false),false);
 assert.equal(cityLifeMode(env,{version:1,state:{...head.state,npcs:[]}},false),false);
 assert.equal(cityLifeMode(env,{version:1,state:{...head.state,firms:[]}},false),false);
 assert.equal(cityLifeMode(env,head,true),false);
 delete head.state.cityLife.channel;
 assert.equal(cityLifeMode(env,head,false),false);
});

test('switching off cancels pending plans, preserves records and does not bill disabled periods',async t=>{
 const {env,poll,read,step}=await setup(t);
 await poll();env.SOCIETY_CITY_LIFE=signedCityLife;
 await poll();step(185);await poll();
 const before=(await read()).state,venue=s=>s.cityLife.districts[0].venues[2];
 assert.equal(before.npcs[11].phone.booking.status,'accepted');
 delete env.SOCIETY_CITY_LIFE;
 step(295); // No read was made between disabling and the next shift.
 const off=await poll(),saved=await read();
 assert.equal(off.firms[0].cityVenues,undefined);
 assert.equal(off.firms[2].crew[1].plan.meeting,undefined);
 assert.equal(saved.state.npcs[11].phone.booking.status,'cancelled');
 assert.deepEqual(saved.state.npcs[11].phone.messages,before.npcs[11].phone.messages);
 await poll();assert.equal((await read()).version,saved.version);
 step(2*288+10);env.SOCIETY_CITY_LIFE=signedCityLife;
 const resumed=await poll(),after=(await read()).state;
 assert.equal(resumed.firms[0].cityVenues[2].visits,0);
 assert.equal(venue(after).contract.due,venue(before).contract.due+2);
 assert.equal(venue(after).contract.paid,venue(before).contract.paid);
 assert.equal(after.npcs[11].lastOuting,undefined);
});
