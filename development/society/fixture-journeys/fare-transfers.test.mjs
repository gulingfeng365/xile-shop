import test from 'node:test';
import assert from 'node:assert/strict';
import {plan,runner} from './planner.mjs';
import {disposableFareFixture} from './fare.mjs';
const pt=(id,x,y=0)=>({id,x,y});
const [home,A,B,B2,C,end]=[pt('家',0),pt('甲站',100),pt('乙站东',500),pt('乙站西',550),pt('丙站',990),pt('目的地',1080)];
const price={A:3,B:4}; // Pure specimen credits; not approved or real currency.
const service=(serviceId,mode,from,to)=>({serviceId,mode,from:from.id,to:to.id,physical:true,
 vehicleId:'car:'+serviceId,departureId:'dep:'+serviceId,cost:180});
const legs=[service('A','公交',A,B),service('B','公交',B2,C)];
const itinerary=allowed=>plan({begin:home,end,stops:[A,B,B2,C],departures:[...legs,
 {...service('faker','出租车',A,C),physical:false}],allowed});
function fixture(){
 const f={ms:1,p:home,v:null,running:true,trace:[],target:null,rider:null};
 const finance=disposableFareFixture({
  now:()=>f.ms,online:()=>f.running,
  presence:uid=>uid==='actor'?{stop:f.p.id,x:f.p.x,y:f.p.y}:null,
  vehicle:(id)=>f.v?.departureId===id?f.v:null
 });
 finance.db.exec("INSERT INTO wallet VALUES('actor',10),('other',20)");
 const q=finance.db.prepare('INSERT INTO quote VALUES(?,?,?,?,?,?,?,?,?,?,?,0)');
 legs.forEach((l,i)=>q.run('quote:'+l.serviceId,'actor','fixture-route','leg:'+i,l.departureId,
  l.serviceId,l.vehicleId,l.from,l.to,price[l.serviceId],200));
 const balance=()=>finance.db.prepare("SELECT balance FROM wallet WHERE uid='actor'").get().balance;
 const at=(p,mode='stopped')=>{f.p=p;f.v=null};
 const bus=(l,p,open=true)=>{f.v={service:l.serviceId,id:l.vehicleId,stopped:open,open,departureId:l.departureId,
    at:p.id,stops:[l.from,l.to],door:p,seats:1}};
 return {f,finance,balance,at,bus};
}
test('filtering an unconnected mode never introduces a fallback vehicle or teleport',()=>{
 assert.equal(itinerary(new Set(['出租车'])),null);
 assert.equal(itinerary(new Set(['出租车','高铁'])),null);
 assert.equal(itinerary(new Set()),null);
 const trip=itinerary(new Set(['公交']));
 assert.deepEqual(trip.legs.map(s=>s.kind),['walk','ride','walk','ride','walk']);
 assert.deepEqual(trip.legs.filter(s=>s.kind==='ride').map(s=>s.vehicleId),['car:A','car:B']);
});
test('physical bus transfer requires separate open doors, actual walk at interchange, stable following and last-mile movement',()=>{
 const {f,finance,balance,at,bus}=fixture();
 const trip=itinerary(new Set(['公交']));
 const r=runner(trip.legs,{
  walk:id=>{f.target=id;f.trace.push('walk:'+id)},
  at:id=>f.p.id===id,stoppedDoor:l=>f.v?.open&&f.v.stopped&&f.v.id===l.vehicleId&&f.v.at===(l.at??l.from),
  chargeAndReserve:l=>finance.board('actor','quote:'+l.serviceId),
  depart:l=>{f.rider=l.vehicleId;f.trace.push('board:'+l.vehicleId)},
  follow:id=>assert.equal(f.rider,id)
 });
 try{
  r.start();r.tick();assert.equal(f.p.id,home.id);
  at(A);r.tick();assert.equal(r.state,'wait');assert.equal(balance(),10);
  bus(legs[0],A,false);r.tick();assert.equal(r.state,'wait');assert.equal(balance(),10);
  bus(legs[1],A);r.tick();assert.equal(r.state,'wait');assert.equal(balance(),10);
  bus(legs[0],A);r.tick();r.tick();assert.equal(r.state,'ride');assert.equal(balance(),7);
  at(B);bus(legs[0],B);r.tick();assert.equal(r.state,'walk');assert.equal(f.p.id,B.id);
  bus(legs[1],B2);r.tick();assert.equal(r.state,'walk');assert.equal(balance(),7);
  at(B2);r.tick();bus(legs[1],B2);r.tick();assert.equal(r.state,'ride');assert.equal(balance(),3);
  at(C);bus(legs[1],C);r.tick();assert.equal(f.p.id,C.id);assert.equal(r.state,'walk');
  at(end);r.tick();assert.equal(r.state,'arrived');
  assert.deepEqual(f.trace,['walk:甲站','board:car:A','walk:乙站西','board:car:B','walk:目的地']);
 }finally{finance.db.close()}
});
test('no payment for waiting, fraud by wrong fixture uid/door, expired/cancelled/paused service or rollback',()=>{
 const {f,finance,balance,at,bus}=fixture();
 const {board,cancel,db}=finance;
 try{
  assert.equal(board('actor','quote:A').reason,'wait');
  at(A);bus(legs[0],A);
  assert.equal(board('other','quote:A').reason,'no-quote');
  f.p={...A,x:A.x+15};assert.equal(board('actor','quote:A').reason,'wrong-door');
  f.p=A;
  f.running=false;assert.equal(board('actor','quote:A').reason,'paused');f.running=true;
  f.ms=200;assert.equal(board('actor','quote:A').reason,'expired');f.ms=7;
  assert.equal(board('actor','quote:A',{afterDebit(){throw Error('commit fail fixture')}}).reason,'rollback');
  assert.equal(balance(),10);assert.equal(db.prepare('SELECT count(*) n FROM reservation').get().n,0);
  assert.deepEqual(board('actor','quote:A'),{ok:true,id:'quote:A',charged:3,replay:false});
  assert.deepEqual(board('actor','quote:A'),{ok:true,id:'quote:A',charged:3,replay:true});
  assert.equal(balance(),7);assert.equal(cancel('actor','quote:A'),false);
  assert.equal(cancel('actor','quote:B'),true);assert.equal(board('actor','quote:B').reason,'cancelled');
  assert.equal(db.prepare('SELECT count(*) n FROM reservation').get().n,1);
 }finally{db.close()}
});
test('seat exhaustion or insufficient credits cannot leave a duplicate reservation or debit',()=>{
 const {f,finance,balance,at,bus}=fixture();
 try{
  at(A);bus(legs[0],A);f.v.seats=0;
  assert.equal(finance.board('actor','quote:A').reason,'full');
  f.v.seats=1;finance.db.prepare("UPDATE wallet SET balance=2 WHERE uid='actor'").run();
  assert.equal(finance.board('actor','quote:A').reason,'insufficient');
  assert.equal(balance(),2);
  assert.equal(finance.db.prepare('SELECT count(*) n FROM reservation').get().n,0)
 }finally{finance.db.close()}
});
test('a second real fixture UID cannot acquire the already reserved last seat',()=>{
 let ms=8;
 const fixture=disposableFareFixture({
  now:()=>ms,vehicle:()=>({id:'bus-x',service:'x',stopped:true,open:true,at:'a',stops:['b'],door:{x:1,y:2},seats:1}),
  presence:()=>({stop:'a',x:1,y:2})
 });
 const {db,board}=fixture;
 try{
  db.exec("INSERT INTO wallet VALUES('a',10),('b',10)");
  const q=db.prepare('INSERT INTO quote VALUES(?,?,?,?,?,?,?,?,?,?,?,0)');
  q.run('a','a','j','l','d','x','bus-x','a','b',3,10);
  q.run('b','b','j','l','d','x','bus-x','a','b',3,10);
  assert.equal(board('a','a').ok,true);
  assert.equal(board('b','b').reason,'full');
  ms=70;
  assert.equal(board('a','a').replay,true);
  assert.equal(db.prepare("SELECT balance FROM wallet WHERE uid='b'").get().balance,10);
  assert.equal(db.prepare("SELECT balance FROM wallet WHERE uid='a'").get().balance,7);
 }finally{db.close()}
});
