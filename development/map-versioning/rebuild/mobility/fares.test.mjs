import test from 'node:test';
import assert from 'node:assert/strict';
import {quoteRide,metroFareDistance,baseFare,transferMs,routeMetres,monthlyLimit,fareDescription} from '../../../../site/city2d-rebuild-fares.js';
const month='2026-12',t=2500;
const card=Object.freeze({month,lastMs:t,spent:0,connection:null});
const ride=(mode,km,prev=card,nowMs=t,mon=month)=>quoteRide({mode,km,month:mon,nowMs,card:prev});
test('single rides, route distance and proposed intercity tariffs use integer coins',()=>{
 assert.equal(ride('tram',1,null).amount,1);
 assert.equal(ride('bus',1,null).amount,1);
 assert.equal(ride('helicopter',300).amount,45);
 assert.equal(ride('hsr',42.35963610989886).base,5);
 assert.equal(ride('hsr',300).amount,30);
 assert.equal(ride('air',300).amount,85);
 assert.equal(ride('air',300.001).amount,86);
 assert.equal(ride('rail',100).amount,5);
 assert.equal(ride('metro',200).amount,5);
 assert.equal(baseFare('metro',metroFareDistance([4500.4,5499.6])),1);
 assert.equal(baseFare('metro',metroFareDistance([8500,1500.6])),2);
 assert.equal(ride('metro',10).amount,1);
 for(const v of [undefined,null,'3',NaN,0,-5,Infinity,10001])assert.throws(()=>routeMetres(v));
 assert.throws(()=>ride('toString',5));assert.throws(()=>metroFareDistance([10,-2]));
});
test('one interchange per paid trip, no endless free chains, including exact boundary',()=>{
 const paid=ride('bus',.7);
 const free=ride('tram',1,paid.next,t+transferMs);
 assert.equal(free.amount,0);assert.equal(free.next.spent,1);
 assert.equal(ride('bus',1,free.next,t+transferMs).amount,1);
 assert.equal(ride('tram',1,paid.next,t+transferMs+1).amount,1);
 assert.equal(ride('bus',1,paid.next,t).amount,1);
 assert.equal(ride('metro',15,paid.next).amount,1);
 assert.deepEqual(ride('hsr',15,paid.next).next,paid.next);
 assert.equal(ride('air',15,paid.next).transfer,0);
 assert.equal(card.spent,0);assert.equal(paid.next.spent,1);
});
test('true game month change resets cap. A capped account cannot clear its history by moving clocks backwards',()=>{
 let c={...card,spent:35};
 const last=ride('metro',41,c,t+1);
 assert.equal(last.amount,1);
 assert.equal(last.cap,4);
 assert.equal(last.next.spent,monthlyLimit);
 assert.match(fareDescription(last),/月封顶/);
 assert.equal(ride('tram',1,last.next,t+2).amount,0);
 assert.equal(ride('air',90,last.next,t+2).amount,54);
 assert.equal(ride('bus',1,last.next,t+transferMs+2,'2027-01').next.spent,1);
 for(const invalid of [{...c,spent:-1},{...c,lastMs:t+1},{...c,month:'2027-01'},{...c,month:'2026-13'},
  {...c,spent:50},{...c,connection:{at:t+1,mode:'bus'}}])assert.throws(()=>ride('bus',1,invalid));
});
test('arbitrary long urban chains obey both discount ordering and monthly cap',()=>{
 let c=card,sum=0;
 for(let i=0;i<500;i++){
  const q=ride(['tram','metro','bus'][i%3],(i%40)+.001,c,t+100*i);
  assert.equal(q.base,q.transfer+q.cap+q.amount);assert.ok(q.amount>=0);
  sum+=q.amount;c=q.next;assert.equal(sum,c.spent);assert.ok(sum<=monthlyLimit);
 }
 assert.equal(sum,monthlyLimit);
});
