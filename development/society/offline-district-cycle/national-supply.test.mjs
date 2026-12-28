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
