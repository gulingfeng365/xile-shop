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

const application=(sign,firm,op='lease')=>({type:'cityLife',city:0,plot:sign.plot,licence:sign.licence,
 revision:sign.market.revision,op,firm,due:sign.market.due,price:sign.market[op]});
async function found(ctx,owner=ctx.actor,sector=11,name='鹊桥文旅'){
 const result=await ctx.post({type:'found',city:0,name,sector},owner);
 const firm=result.firms.findIndex(f=>f.name===name&&f.mine);
 assert.ok(firm>0);
 return firm;
}

test('rival applications for one frontage serialize; the losing company cannot cancel, replay, or see the other owner',async t=>{
 const ctx=await fixture(t);
 const {actor,db,post,sign,read,balance}=ctx;
 const other=(await guest(db)).id;
 const first=await found(ctx),second=await found(ctx,other,11,'长桥影业');
 const cinema=await sign('电影院');
 const request=application(cinema,first);
 await assert.rejects(post({...request,price:1}),/报价/);
 await assert.rejects(post({...request,due:100}),/到期/);
 await assert.rejects(post({...request,firm:second}),/自己的/);
 await assert.rejects(post({...request,firm:11}),/自己的/);
 await assert.rejects(post({...request,plot:(await sign('餐厅')).plot,licence:(await sign('餐厅')).licence}),/行业/);
 const offers=[request,application(cinema,second,'buy')],ids=[actor,other];
 const both=await Promise.allSettled(offers.map((a,i)=>post(a,ids[i])));
 const win=both.findIndex(q=>q.status==='fulfilled'),lost=1-win;
 assert.notEqual(win,-1);
 assert.equal(both[lost].status,'rejected');
 const board=await sign('电影院',ids[win]),privateView=await sign('电影院',ids[lost]);
 assert.equal(board.market.application,offers[win].firm);
 assert.equal(privateView.market.pending,true);
 assert.equal(privateView.market.application,undefined);
 assert.ok(!JSON.stringify(board).includes(ids[win]));
 const cancel=application(board,offers[win].firm,'withdraw');
 await assert.rejects(post({...cancel,firm:offers[lost].firm},ids[lost]),/没有/);
 await post(cancel,ids[win]);
 assert.equal((await sign('电影院')).market.pending,false);
 await assert.rejects(post(offers[lost],ids[lost]),/登记已变化/);
 const state=(await read()).state;
 for(const i of [first,second])assert.equal(state.firms[i].cash,500);
 for(const id of ids)assert.equal(balance(id),1500);
});

test('a single-term lease starts on expiry, captures ticket revenue, and never charges an automatic renewal',async t=>{
 const ctx=await fixture(t);
 const {actor,post,sign,read,arrive,balance,step,db}=ctx;
 const firm=await found(ctx),cinema=await sign('电影院');
 const a=application(cinema,firm);
 await post(a);
 assert.equal((await read()).state.firms[firm].cash,500);
 assert.equal((await sign('电影院')).market.operator,undefined);
 step(6*288);
 const active=await sign('电影院');
 assert.equal(active.market.operator,firm);
 assert.equal(active.market.due,12);
 assert.notEqual(active.licence,cinema.licence);
 assert.equal(balance(actor),1500);
 const customer=(await guest(db)).id;
 step(6*288+90);
 arrive(active,customer);
 await assert.rejects(post(ticket(cinema),customer),/报价/);
 const before=(await read()).state;
 await post(ticket(active),customer);
 const after=(await read()).state;
 assert.equal(after.firms[firm].cash,before.firms[firm].cash+14);
 assert.equal((await sign('电影院')).market.revenue,14);
 assert.equal((await sign('电影院',customer)).market.revenue,undefined);
 assert.equal(after.cityLife.districts[0].venues[2].contract.paid,6);
 step(12*288);
 const returned=await sign('电影院');
 assert.equal(returned.market.operator,undefined);
 assert.notEqual(returned.licence,active.licence);
 assert.ok((await read()).state.people[actor].history.some(q=>q.includes('未续扣')));
});

test('purchase and buyback transfer business funds once with server-owned prices',async t=>{
 const ctx=await fixture(t);
 const {actor,post,read,sign,balance,step}=ctx;
 const firm=await found(ctx);
 await post({type:'invest',firm});
 const start=await sign('电影院');
 await post(application(start,firm,'buy'));
 step(6*288);
 const owned=await sign('电影院');
 assert.equal(owned.contract,'购买');
 assert.equal(owned.market.operator,firm);
 assert.equal(owned.market.buyback,192);
 const sale={...application(owned,firm,'sell'),price:192,request:crypto.randomUUID()};
 await assert.rejects(post({...sale,price:500}),/回购价/);
 const before=(await read()).state;
 assert.equal(before.cityLife.districts[0].venues[2].contract.paid,240);
 const [a,b]=await Promise.all([post(sale),post(sale)]);
 assert.equal(Number(a.replay)+Number(b.replay),1);
 const after=(await read()).state;
 assert.equal(after.firms[9].cash,before.firms[9].cash-192);
 assert.equal(after.firms[firm].cash,before.firms[firm].cash+192);
 assert.equal(balance(actor),1400);
 assert.equal((await sign('电影院')).status,'休业');
 await assert.rejects(post({...sale,request:crypto.randomUUID()}),/登记已变化/);
});

test('handover rechecks funds, the business owner, reopening round and registration conditions',async()=>{
 const {create,advance,act}=await import('./model.mjs');
 const {administer}=await import('./world63-city-business.mjs');
 const {cityReport}=await import('./world63-city-report.mjs');
 const {view}=await import('./model.mjs');
 const s=create(72*second),owner='sole-proprietor';
 advance(s,s.now,new Map(),{cityLife:true});
 act(s,owner,{type:'found',city:0,sector:11,name:'柳岸剧场'});
 const firm=s.firms.length-1;
 const data=view(s,owner,[0]);cityReport(s,data,[0],null,owner);
 const cinema=data.firms[0].cityVenues.find(v=>v.kind==='电影院');
 act(s,owner,application(cinema,firm,'buy'));
 for(const why of ['cash','owner','round','sealed','treasury','office','landlord']){
  const state=structuredClone(s),company=state.firms[firm];
  if(why==='cash')company.cash=239;
  if(why==='owner')company.owner='another-owner';
  if(why==='round')company.round=1;
  if(why==='sealed')company.sealed=1;
  if(why==='treasury')state.treasury=0;
  if(why==='office')state.firms[0].open=false;
  if(why==='landlord')state.firms[9].sealed=1;
  const before=company.cash;
  state.tick=6;state.now=state.tick*14400000;
  administer(state,pilotMap(state),state.now);
  const v=state.cityLife.districts[0].venues.find(v=>v.plot===cinema.plot);
  assert.equal(company.cash,before,why);
  assert.equal(v.application,undefined,why);
  assert.equal(v.contract.operator,11,why);
  assert.ok(state.people[owner].history[0].includes('未扣款'),why);
 }
});
