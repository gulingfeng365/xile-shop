import test from 'node:test';
import assert from 'node:assert/strict';
import regions from '../../../design/world/regions.json' with {type:'json'};
import {cities} from '../../../site/city2d-jobs.js';
import {planSupply} from './national-supply.mjs';

const seat='YD-XL-XLC-YX',close='YD-XL-XLC-NW',far='YD-XL-XLC-SQ',next='YD-XL-03-D01';
function fixture(day=1){
 return regions.filter(r=>r.tier==='district').map(r=>({
  day,district:r.id,city:cities.findIndex(c=>c.id===r.cityId),population:r.population,
  businessCash:1000,earned:40,inventory:0,bought:0,soldOut:0,produced:0,
  tasks:Array.from({length:12},()=>[0,0,0,0,0])
 }));
}
function get(rows,id){return rows.find(r=>r.district===id)}
function offer(rows,id=seat){
 const r=get(rows,id);
 r.tasks[8][1]=1;
 r.inventory=100;
 return r;
}
function demand(rows,id=next){
 const r=get(rows,id);
 r.soldOut=80;
 return r;
}

test('road length includes both district feeders and excludes rail, air and overlong return trips',()=>{
 const rows=fixture();
 offer(rows,close);
 demand(rows,far);
 assert.deepEqual(planSupply(rows),[{from:close,to:far,meals:30,price:240,km:45.680448}]);
 get(rows,far).soldOut=0;
 demand(rows,'YD-HT-01-D01');
 assert.deepEqual(planSupply(rows),[]);
});

test('intercity dispatch requires weather access at both ends, same-city deliveries remain local',()=>{
 for(const day of [1,2,3,4]){
  const rows=fixture(day);
  offer(rows);
  demand(rows);
  const route={from:seat,to:next,meals:30,price:240,km:46.886483};
  assert.deepEqual(planSupply(rows),day===1||day===4?[route]:[]);
  get(rows,next).soldOut=0;
  demand(rows,close);
  assert.equal(planSupply(rows)[0].meals,30);
 }
});

test('use only funded whole orders, remaining shifts, available credit and surplus stock',()=>{
 const rows=fixture(),source=offer(rows),buyer=demand(rows);
 const volumes=()=>planSupply(rows).reduce((n,q)=>n+q.meals,0);
 buyer.businessCash=buyer.earned+47;
 assert.equal(volumes(),0);
 buyer.businessCash++;
 assert.equal(volumes(),6);
 buyer.businessCash=1000;
 source.produced=21;
 assert.equal(volumes(),6);
 source.produced=32;
 assert.equal(volumes(),0);
 source.produced=0;
 source.tasks[8]=[0,0,1,0,0];
 assert.equal(volumes(),0);
 source.tasks[8]=[0,1,0,0,0];
 source.inventory=28;
 source.bought=21;
 assert.equal(volumes(),12);
 buyer.inventory=Number.MAX_SAFE_INTEGER-5;
 assert.equal(volumes(),0);
 buyer.inventory=0;
 source.businessCash=Number.MAX_SAFE_INTEGER-47;
 assert.equal(volumes(),0);
});

test('one truck cannot drive two routes and two senders cannot spend the same order budget',()=>{
 const rows=fixture(),source=offer(rows);
 const first=demand(rows,close);
 first.soldOut=7;
 const second=demand(rows,far);
 assert.deepEqual(planSupply(rows),[{from:seat,to:close,meals:6,price:48,km:20.212535}]);
 first.soldOut=0;
 offer(rows,close);
 second.businessCash=second.earned+48*6;
 assert.deepEqual(planSupply(rows).map(q=>q.meals),[30,6]);
 second.businessCash=second.earned+47;
 assert.deepEqual(planSupply(rows),[]);
 assert.equal(source.inventory,100);
});

test('all 296 districts reconcile, manifests survive report reordering and do not mutate the snapshot',()=>{
 const rows=fixture();
 for(const r of rows){
  if(r.district===seat||r.district.endsWith('-D01')){
   r.soldOut=2000;
   r.businessCash=10000;
  }else{
   r.inventory=100;
   r.bought=15;
   r.tasks[8][1]=3;
   r.produced=32;
  }
 }
 const before=structuredClone(rows);
 const plan=planSupply(rows);
 assert.deepEqual(rows,before);
 assert.deepEqual(planSupply(rows.toReversed()),plan);
 assert.equal(rows.length,296);
 assert.equal(new Set(rows.map(r=>r.city)).size,63);
 assert.equal(rows.reduce((n,r)=>n+r.population,0),25000000);
 assert.ok(new Set(plan.map(t=>get(rows,t.from).city)).size>50);
 assert.equal(new Set(plan.map(q=>q.from+'>'+q.to)).size,plan.length);
 for(const q of plan){
  assert.ok(q.meals>=6&&q.meals%6===0&&q.price===q.meals*8);
  assert.notEqual(q.from,q.to);
  assert.ok(q.km>0&&q.km<=117.5);
  const from=get(rows,q.from),to=get(rows,q.to);
  from.inventory-=q.meals;
  from.businessCash+=q.price;
  to.inventory+=q.meals;
  to.businessCash-=q.price;
  assert.ok(from.inventory>=Math.ceil(from.bought/2));
  assert.ok(to.businessCash>=to.earned&&to.inventory<=to.soldOut);
 }
 for(const key of ['inventory','businessCash']){
  const sum=rs=>rs.reduce((n,r)=>n+r[key],0);
  assert.equal(sum(rows),sum(before));
 }
});

test('reject partial checkpoints, duplicate or mismatched district, mixed days and invalid resources',()=>{
 for(const change of [
  r=>r.pop(),r=>{r[1]=r[0]},r=>{r[2].day=3},r=>{r[3].city=100},r=>{r[4].population++},
  r=>{r[5].businessCash=-1},r=>{r[6].inventory=0.1},r=>{r[7].soldOut=NaN},
  r=>{r[8].tasks[8][0]=Number.MAX_SAFE_INTEGER},r=>{r[9].tasks[8]=[]},r=>{r[10].bought=null}
 ]){
  const rows=fixture();
  change(rows);
  assert.throws(()=>planSupply(rows),/national supply/);
 }
});

// Keep unrelated districts supplied at home. The two channels report
// different units: home cooking in servings, other kitchens in packs.
function kitchens(day=1){
 return fixture(day).map(r=>({...r,policy:'c38-local-day-v13',minor:0,
  homeCooked:2*r.population,kitchenPacks:0,produceCrates:0}));
}
function pickup(rows,id=close,packs=20){
 const r=get(rows,id);
 r.homeCooked-=2*packs;
 r.tasks[8][1]=1;
 return r;
}

test('later checkpoint editions and public Worker rows retain the same kitchen freight accounting',()=>{
 const rows=kitchens();
 pickup(rows);get(rows,seat).inventory=100;
 const expected=planSupply(rows);
 assert.ok(expected.length&&expected[0].pickup);
 assert.deepEqual(planSupply(rows.map(row=>({...row,policy:'c38-local-day-v14'}))),expected);
 assert.deepEqual(planSupply(rows.map(({policy,...row})=>row)),expected);
});

test('buyer collection debits its own spare freight once after meal and fresh produce commitments',()=>{
 const rows=kitchens(),buyer=pickup(rows);
 get(rows,seat).inventory=100;
 const route={from:seat,to:close,meals:30,price:240,km:20.212535,pickup:30};
 // Twenty packs for tomorrow plus ten held back. Both passes share
 // the same vehicle and the one joint purchase order for this lane.
 assert.deepEqual(planSupply(rows),[route]);
 buyer.produced=2;
 buyer.produceCrates=1;
 assert.deepEqual(planSupply(rows),[{...route,meals:24,price:192,pickup:24}]);
 buyer.produceCrates=29;
 assert.deepEqual(planSupply(rows),[]);
 buyer.tasks[8]=[0,0,8,0,0];
 assert.deepEqual(planSupply(rows),[]);
});

test('one lane can use both fleets without charging twice, invading payroll or exporting the reserve',()=>{
 const rows=kitchens(),seller=offer(rows),buyer=pickup(rows,close,40);
 const route={from:seat,to:close,meals:60,price:480,km:20.212535,pickup:30};
 assert.deepEqual(planSupply(rows),[route]);
 buyer.businessCash=buyer.earned+47;
 assert.deepEqual(planSupply(rows),[]);
 buyer.businessCash=buyer.earned+288;
 assert.deepEqual(planSupply(rows),[{...route,meals:36,price:288,pickup:6}]);
 buyer.businessCash=1000;
 seller.inventory=57;
 seller.homeCooked-=40;
 seller.produced=2;
 assert.equal(planSupply(rows)[0].meals,24);
 seller.kitchenPacks=16;
 seller.bought=8;
 assert.equal(planSupply(rows)[0].meals,18);
 seller.businessCash=Number.MAX_SAFE_INTEGER-47;
 assert.deepEqual(planSupply(rows),[]);
});

test('a pickup cannot reuse a driver on another road, ignore weather or outrank first servings',()=>{
 const rows=kitchens();
 pickup(rows,seat);
 get(rows,close).inventory=6;
 get(rows,far).inventory=30;
 assert.deepEqual(planSupply(rows),[{from:close,to:seat,meals:6,price:48,km:20.212535,pickup:6}]);
 const scarce=kitchens();
 offer(scarce);
 get(scarce,close).homeCooked-=80;
 get(scarce,far).homeCooked=0;
 assert.deepEqual(planSupply(scarce).map(q=>q.to),[far]);
 for(const day of [1,2,3,4]){
  const intercity=kitchens(day);
  get(intercity,seat).inventory=30;
  pickup(intercity,next);
  assert.equal(planSupply(intercity).length,day===1||day===4?1:0);
  get(intercity,seat).inventory=0;
  get(intercity,'YD-HT-01-D01').inventory=30;
  assert.deepEqual(planSupply(intercity),[]);
 }
});

test('servings, pack demand and old dispatch rules survive report projection and reordering',()=>{
 const rows=kitchens(),buyer=pickup(rows);
 get(rows,seat).inventory=100;
 buyer.minor=16;
 assert.equal(planSupply(rows)[0].meals,18);
 buyer.soldOut=18;
 assert.equal(planSupply(rows)[0].meals,30);
 const projected=rows.map(({policy,...r})=>r);
 assert.deepEqual(planSupply(projected.toReversed()),planSupply(rows));
 const old=fixture();
 offer(old);
 demand(old,close);
 const legacy=planSupply(old);
 for(let v=3;v<=12;v++){
  for(const r of old)r.policy='c38-local-day-v'+v;
  assert.deepEqual(planSupply(old),legacy);
 }
 for(const [field,value] of [['kitchenPacks',-1],['homeCooked',buyer.population*2],
  ['produceCrates',0.5],['minor',undefined],['bought',Number.MAX_SAFE_INTEGER]]){
  const invalid=structuredClone(rows);
  get(invalid,close)[field]=value;
  assert.throws(()=>planSupply(invalid),/national supply/);
 }
});

test('tomorrow’s weather can advance a collection but cannot reopen a blocked lane',()=>{
 const rows=kitchens(1);
 get(rows,seat).inventory=30;
 pickup(rows,close);
 pickup(rows,next);
 // Each buyer needs 20 packs before the buffer. Only the intercity
 // customer loses access tomorrow. The four full orders go there first.
 assert.deepEqual(planSupply(rows).map(q=>[q.to,q.meals]),[[next,24],[close,6]]);
 for(const r of rows)r.day=2;
 assert.deepEqual(planSupply(rows).map(q=>[q.to,q.meals]),[[close,30]]);
});

test('nationwide kitchen replenishment conserves stock, payments, driver trips and freight throughput',()=>{
 const rows=kitchens();
 for(const r of rows){
  r.homeCooked=0;
  r.minor=Math.floor(r.population/5);
  r.produced=12;
  r.produceCrates=4;
  r.tasks[8]=[0,3,0,0,0];
  if(r.district!==seat&&!r.district.endsWith('-D01')){
   const daily=Math.ceil((2*r.population-r.minor)/2);
   r.inventory=daily-r.produced+Math.ceil(daily/2)+36;
  }
 }
 const before=structuredClone(rows),moves=planSupply(rows);
 assert.deepEqual(rows,before);
 assert.deepEqual(planSupply(rows.toReversed()),moves);
 assert.equal(new Set(moves.map(q=>q.from+'/'+q.to)).size,moves.length);
 assert.ok(new Set(moves.map(q=>get(rows,q.to).city)).size>50);
 for(const m of moves){
  assert.ok(m.km>0&&m.km<=117.5&&m.meals>0&&m.price===8*m.meals);
  assert.ok(m.pickup>=0&&m.pickup<=m.meals&&m.pickup%6===0&&m.meals%6===0);
  const a=get(rows,m.from),b=get(rows,m.to);
  a.inventory-=m.meals;a.businessCash+=m.price;
  b.inventory+=m.meals;b.businessCash-=m.price;
  for(const [r,count] of [[a,m.meals-m.pickup],[b,m.pickup]]){
   r.hauled=(r.hauled??0)+count;
   r.trips=(r.trips??0)+Math.ceil(count/30);
  }
 }
 for(const [i,r] of rows.entries()){
  const daily=Math.ceil((2*r.population-r.minor)/2);
  if(before[i].inventory)assert.ok(r.inventory>=daily-r.produced+Math.ceil(daily/2));
  assert.ok(r.businessCash>=r.earned&&(r.trips??0)<=r.tasks[8][1]);
  assert.ok((r.hauled??0)+r.produced+r.produceCrates<=r.tasks[8][1]*32);
 }
 for(const key of ['inventory','businessCash']){
  const total=rs=>rs.reduce((n,r)=>n+r[key],0);
  assert.equal(total(rows),total(before));
 }
});
