import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ledgerFixture} from './offline.mjs';
import {commitCharge} from './posting.mjs';
import {normalize,period,ticketPrice} from './economy.mjs';

const clock={month:'2026-12',worldMs:55_000,motionMs:100};
const route=(mode='metro',runId='r1')=>normalize({mode,service:mode==='rail'?'K102':'test',
 from:'entrance-1',to:'entrance-2',km:12,runId,operatorData:{vehicleId:'train',departMs:1500,
 arriveMs:20_000,originCity:0,destinationCity:0,capacity:2,runMetres:15_000,originalTrial:mode==='rail',source:mode}});
function ride(event='one',leg=route(),options={}){
 const price=ticketPrice(leg,{month:clock.month,nowMs:clock.motionMs,...options});
 return {...clock,event,action:'ride',leg,price,cardRevision:0};
}
function harness(t){
 const f=ledgerFixture(t);
 return {...f,write:(e,user='A',seq=1,stamp=e.event)=>{
  const o=f.owner(user,seq);
  return commitCharge(f.d1,f.change(o,stamp),o,e);
 }};
}
test('two fares pay the actual same carrier; no second vehicle dispatch',async t=>{
 const {write,balances,one}=harness(t);
 assert(await write(ride()));
 assert.deepEqual(balances(),[298,5999,9]);
 assert(await write(ride('two'),'B'));
 assert.deepEqual(balances('B'),[298,6001,10]);
 assert.deepEqual(balances('A',20),[298,6000,10]);
 assert.equal(one('SELECT COUNT(*) n FROM world63_transit_runs_v1').n,1);
 assert.equal(one('SELECT count(*) n FROM world63_transit_tickets_v1').n,2);
 assert.equal(one('SELECT sum(delta) total FROM society_receipts').total,-4);
 await assert.rejects(write(ride('full'),'C'));
 assert.deepEqual(balances('C'),[300,6001,10]);
 assert.equal(one('SELECT count(*) n FROM world63_map_journeys_v1').n,2);
});
test('atomic rejection of stale sequence, nonce, price arithmetic, card, owner, run and bank',async t=>{
 const {db,write,balances,one}=harness(t);
 assert(await write(ride()));
 const expected=balances();
 await assert.rejects(write(ride('two')));
 await assert.rejects(write(ride('two'),'B',1,'stale'));
 await assert.rejects(write({...ride('two'),price:{...ride().price,amount:1}},'B'));
 await assert.rejects(write(ride('same-card',route('metro','r2')),'A',2));
 const e=ride('two');
 await assert.rejects(write({...e,leg:{...e.leg,vehicleId:'other'}},'B'));
 db.exec("UPDATE bank_accounts SET frozen=1 WHERE user_id='B'");
 await assert.rejects(write(ride('frozen'),'B'),/society_bank/);
 db.exec("UPDATE bank_accounts SET frozen=0,deposit=1 WHERE user_id='B'");
 await assert.rejects(write(ride('no-more'),'B'),/society_bank/);
 db.exec("UPDATE society_entities SET body=json_set(body,'$.owner','x') WHERE entity_id='8'");
 await assert.rejects(write(ride('owner'),'C'));
 assert.deepEqual(balances(),expected);
 for(const table of ['world63_map_journeys_v1','world63_transit_operations_v1','world63_transit_cards_v1',
  'world63_transit_runs_v1','world63_transit_tickets_v1'])assert.equal(one('SELECT count(*) n FROM '+table).n,1);
});
test('old free trial stays free and neither issues nor consumes a card transfer',async t=>{
 const {write,balances,one}=harness(t);
 const free=ride('old',route('rail'));
 assert.equal(free.price.amount,0);
 assert(await write(free));assert.equal(balances()[0],300);
 assert.equal(one('SELECT count(*) n FROM world63_transit_cards_v1').n,0);
 assert.equal(one('SELECT trial FROM world63_transit_tickets_v1').trial,1);
});
test('on-system transfer combines track length, stays within one monthly ceiling',()=>{
 const price=(metres,card,journey,mode='metro',nowMs=100)=>ticketPrice({mode,metres},
   {month:clock.month,nowMs,card,journey});
 const p=price(7000);assert.equal(p.amount,1);
 const q=price(3000,p.next,{metres:7000});assert.equal(q.amount,0);
 const r=price(1,q.next,{metres:10000});assert.equal(r.amount,1);
 const bus=price(5,r.next,null,'bus');assert.equal(bus.amount,0);assert.equal(bus.transfer,1);
 assert.equal(price(5,bus.next,null,'tram').amount,1);
 assert.equal(price(5,r.next,null,'tram',3_600_101).amount,1);
 const limit=price(70_000,{...bus.next,spent:35});
 assert.deepEqual([limit.amount,limit.cap,limit.next.spent],[1,4,36]);
 assert.equal(period(Date.UTC(2026,11,31,16)),'2027-01');
 assert.throws(()=>price(50,limit.next,null,'tram',99));
});
test('incentive held by carrier, wage once after successful attendance; failed duty returned',async t=>{
 const {write,balances,one}=harness(t);
 const job={role:'captain',contractId:'contract',employerId:8,wage:20};
 const leg={...route(),mode:'air',capacity:8,seated:8,vehicleId:'plane'};
 const work=(action,event=action,runId=leg.runId)=>({...clock,leg:{...leg,runId,dispatchId:runId},job,event,action,
   worldMs:clock.worldMs+(action==='wage'?14400000:0)+(runId==='r3'?15500000:0),
   vacancy:{capacity:1,source:'fixture'},work:{held:20,amount:action==='wage'?20:0,
    workedMs:action==='wage'?14400000:0,priorCarry:0,carry:0}});
 assert(await write(work('hire')));assert.deepEqual(balances(),[300,6000,9]);
 assert(await write(work('duty'),'A',2));assert.deepEqual(balances(),[300,5977,10]);
 await assert.rejects(write(work('leave'),'A',3));
 await assert.rejects(write(work('duty','second'),'B',1));
 assert(await write(work('wage'),'A',3));assert.deepEqual(balances(),[320,5977,11]);
 await assert.rejects(write(work('wage','again'),'A',4));
 assert(await write(work('duty','third','r3'),'A',4));
 assert(await write(work('miss','miss','r3'),'A',5));
 assert.deepEqual(balances(),[320,5974,13]);
 assert(await write(work('leave'),'A',6));
 assert.equal(one("SELECT sum(wages) n FROM world63_transit_operations_v1").n,20);
 assert.equal(one("SELECT sum(reserve) n FROM world63_transit_operations_v1").n,0);
});

test('vehicle cycle shares the same cost and releases occupied places at exact alighting',async t=>{
 const {write,one}=harness(t);
 const trip=(from,departMs,arriveMs,runId,service)=>normalize({mode:'bus',service,from,to:'end',runId,km:2,
   operatorData:{vehicleId:'one-shuttle',dispatchService:'duty',dispatchId:'cycle1',departMs,arriveMs,
     originCity:0,destinationCity:0,capacity:1,runMetres:11000,originalTrial:false,source:'rural'}});
 assert(await write(ride('a',trip('one',300,1000,'t1','leg1'))));
 await assert.rejects(write(ride('overlap',trip('two',999,1800,'t2','leg2')),'B'));
 assert(await write(ride('b',trip('two',1000,1800,'t2','leg2')),'B'));
 assert.deepEqual(Object.values(one('SELECT COUNT(*),SUM(dispatch),SUM(revenue) FROM world63_transit_operations_v1')),[2,1,2]);
 assert.equal(one('SELECT COUNT(*) n FROM world63_transit_runs_v1').n,1);
 assert.deepEqual(Object.values(one('SELECT COUNT(*),MIN(seat),MAX(seat) FROM world63_transit_tickets_v1')),[2,1,1]);
});

test('standing after seat exhaustion costs the same; reject overload and reuse seats',async t=>{
 const {db,write,one}=harness(t);
 const leg={...route(),capacity:48,seated:16};
 // Unique isolated actor keys preserve the production uniqueness guards.
 const first='100';
 for(let i=0;i<50;i++){
  const name=(0x100+i).toString(16);
  db.prepare('INSERT INTO bank_accounts(user_id,deposit) VALUES(?,300)').run(name);
  if(i<48)assert(await write(ride('guest'+i,leg),name));
  else if(i===48)await assert.rejects(write(ride('full',leg),name));
  else assert(await write(ride('next',{...leg,from:'next-platform',departMs:leg.arriveMs,arriveMs:30000}),name));
 }
 assert.equal(one('SELECT deposit FROM bank_accounts WHERE user_id=?',first).deposit,298);
 assert.deepEqual(Object.values(one("SELECT count(*),min(paid),max(paid) FROM world63_transit_tickets_v1 WHERE place='stand'")),[32,2,2]);
 assert.deepEqual(Object.values(one("SELECT place,seat FROM world63_transit_tickets_v1 WHERE ticket='next'")),['seat',1]);
 assert.equal(one("SELECT COUNT(*) n FROM world63_transit_operations_v1 WHERE event='full'").n,0);
});
test('a fractional wage survives a missed flight and rehiring, with one paid claim',async t=>{
 const {write,balances,one,db}=harness(t);
 const job={role:'cabin',contractId:'cabin1',employerId:8,wage:26};
 const vacancy={capacity:1,source:'isolated'};
 let seq=0;
 const apply=(action,runId,work,employee=job)=>write({...clock,worldMs:clock.worldMs+seq*5000000,
  leg:{...route(),mode:'air',capacity:8,seated:8,vehicleId:'plane',runId,dispatchId:runId},
  job:employee,event:'e'+(seq+1),action,vacancy,work},'A',++seq);
 assert(await apply('hire','contract'));
 assert(await apply('duty','leg1',{held:19}));
 const partial={held:19,amount:0,priorCarry:0,workedMs:200000,carry:5200000};
 await assert.rejects(apply('accrued','leg1',{...partial,carry:1}));seq--;
 assert(await apply('accrued','leg1',partial));assert.equal(balances()[1],5997);
 assert(await apply('duty','leg2',{held:12}));
 assert(await apply('miss','leg2',{held:12,priorCarry:partial.carry,amount:0,workedMs:0,carry:partial.carry}));
 assert(await apply('leave','role'));
 const j2={...job,contractId:'cabin2'};
 assert(await apply('hire','contract2',null,j2));
 assert.equal(one("SELECT carry FROM world63_transit_jobs_v1 WHERE contract='cabin2'").carry,5200000);
 assert(await apply('duty','leg3',{held:20},j2));
 const payment={held:20,amount:6,workedMs:3124000,carry:24000,priorCarry:5200000};
 assert(await apply('pending','leg3',payment,j2));
 assert.equal(one('SELECT sum(reserve) n FROM world63_transit_operations_v1').n,6);
 const before=balances();
 await assert.rejects(apply('claim','leg3',{amount:5},j2));seq--;
 db.exec("UPDATE bank_accounts SET frozen=1 WHERE user_id='A'");
 await assert.rejects(apply('claim','leg3',payment,j2));seq--;
 db.exec("UPDATE bank_accounts SET frozen=0 WHERE user_id='A'");
 assert(await apply('claim','leg3',payment,j2));
 await assert.rejects(apply('claim','leg3',payment,j2));
 assert.equal(balances()[0],306);assert.equal(balances()[1],before[1]);
 assert.equal(one('SELECT sum(reserve) n FROM world63_transit_operations_v1').n,0);
});
