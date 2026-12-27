import {test} from 'node:test';
import assert from 'node:assert/strict';

process.env.CITY_NATIONAL='1';
const {processWorld}=await import('./worker.mjs');
const {guest,sandbox}=await import('./preview.mjs');
const {readState}=await import('./storage.mjs');
const {memoryCityLife}=await import('./world63-city-admission.mjs');
const {pilotMap}=await import('./world63-city-scene.mjs');
const {gatheringSite,second}=await import('../../site/city2d-routine.js');
const {existingWorld63}=await import('./world63-boundary.mjs');

const ticket=(v,fields={})=>({type:'cityLife',op:'visit',city:0,plot:v.plot,licence:v.licence,price:v.price,...fields});
async function fixture(t,time=295){
 const env=sandbox();
 const db=env.db;
 t.after(()=>db.close());
 env.SOCIETY_CITY_LIFE='isolated';
 let now=72*second;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});
 const actor=(await guest(db)).id;
 const read=()=>readState(env.XILE_DB);
 const call=(id=actor,command)=>processWorld(env,id,command,[0]);
 const post=(a,id=actor)=>call(id,{request:crypto.randomUUID(),...a});
 const balance=id=>db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit;
 const sign=async(kind,id=actor)=>(await call(id)).firms[0].cityVenues.find(v=>v.kind===kind);
 const step=at=>{now=at*second};
 await call();step(time);await call();
 const map=pilotMap((await read()).state);
 function arrive(v,id=actor,overrides={}){
  const site=gatheringSite(map,0,v.block);
  const door=map.at(...site.places[0]).stops[v.plot];
  const {room,x,y,vehicle,seen}={room:'street',x:door[0],y:door[1],vehicle:0,seen:Date.now(),...overrides};
  db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(id,crypto.randomUUID(),room,x,y,vehicle,seen);
 }
 return {env,db,actor,post,call,read,balance,sign,arrive,step};
}

test('trial attendance requires fresh walking presence, server price and an active memory-only preview',async t=>{
 const {env,call,post,sign,arrive,actor,balance,read}=await fixture(t);
 const v=await sign('电影院'),before=await read();
 assert.equal(v.nearby,false);
 const a=ticket(v);
 for(const props of [{room:'unrelated:1'},{vehicle:1},{x:0,y:0},{seen:Date.now()-30000}]){
  arrive(v,actor,props);
  await assert.rejects(post({...a,x:1,y:2}),/门口/);
 }
 arrive(v);
 assert.ok((await sign(v.kind)).nearby);
 for(const q of [{price:0},{licence:v.licence+1},{price:'15'}])await assert.rejects(post({...a,...q}),/报价/);
 await assert.rejects(post({...a,city:3}),/门面/);
 await assert.rejects(post({...a,firm:11}),/门面/);
 env.SOCIETY_CITY_LIFE='off';
 await assert.rejects(post(a),/隔离/);
 env.SOCIETY_CITY_LIFE='isolated';
 env[memoryCityLife]=false;
 await assert.rejects(post(a),/隔离/);
 assert.equal((await call()).firms[0].cityVenues,undefined);
 env[memoryCityLife]=true;
 env[existingWorld63]=true;
 await assert.rejects(post(a),/隔离/);
 assert.equal(balance(actor),2000);
 assert.equal((await read()).version,before.version);
});

test('bank debit, admission pass, taxes and merchant revenue commit once across concurrent retries',async t=>{
 const {post,sign,read,arrive,actor,balance,db}=await fixture(t);
 const v=await sign('电影院');arrive(v);
 const a=ticket(v,{request:crypto.randomUUID()}),before=(await read()).state;
 const results=await Promise.all([post(a),post(a)]);
 assert.equal(results.filter(r=>r.replay).length,1);
 const after=(await read()).state;
 assert.equal(balance(actor),1985);
 assert.equal(after.treasury,before.treasury+1);
 assert.equal(after.firms[11].cash,before.firms[11].cash+14);
 assert.equal(after.people[actor].cityVisits.length,1);
 assert.equal(after.cityLife.districts[0].taxes,before.cityLife.districts[0].taxes+1);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=? AND delta=-15').get(actor).n,1);
 const next=await sign(v.kind);
 assert.equal(next.visits,v.visits+1);
 assert.equal(next.sales,v.sales+15);
 assert.equal(next.available,v.available-1);
 assert.equal(next.paidToday,15);
 assert.equal(next.live.here,v.live.here);
 await assert.rejects(post(ticket(v)),/已经来过/);
 await assert.rejects(post({...a,price:20}),/请求编号/);
 assert.equal(balance(actor),1985);
});

test('a failed bank posting leaves inventory, venue and seats unchanged; a fresh shopper consumes one unit',async t=>{
 const {post,read,sign,arrive,actor,db,balance}=await fixture(t);
 const v=await sign('商场'),a=ticket(v);
 const poor=(await guest(db,1)).id;
 arrive(v,poor);arrive(v,actor);
 const before=await read();
 await assert.rejects(post(a,poor),/银行/);
 db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(actor);
 await assert.rejects(post(a),/银行/);
 assert.equal((await read()).version,before.version);
 assert.equal(balance(poor),1);
 db.prepare('UPDATE bank_accounts SET frozen=0 WHERE user_id=?').run(actor);
 await post(a);
 const after=(await read()).state;
 assert.equal(after.firms[6].stock,before.state.firms[6].stock-1);
 assert.equal(balance(actor),2000-v.price);
 assert.equal((await sign('商场',poor)).paidToday,undefined);
});

test('NPC reservations block overselling and free park admission leaves the wallet untouched',async t=>{
 const {post,sign,arrive,actor,balance,read,step}=await fixture(t);
 const v=await sign('公园');arrive(v);
 assert.equal(v.available,0);
 await assert.rejects(post(ticket(v)),/满座/);
 step(355);
 const empty=await sign('公园');
 assert.equal(empty.available,4);
 arrive(empty);await post(ticket(empty));
 assert.equal(balance(actor),2000);
 assert.equal((await sign('公园')).paidToday,0);
 assert.equal((await read()).state.people[actor].cityVisits[0].price,0);
 step(400);
 assert.equal((await sign('公园')).available,4);
});
