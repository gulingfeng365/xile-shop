import test from 'node:test';
import assert from 'node:assert/strict';
import {guest,sandbox} from '../development/society/preview.mjs';
import worker from '../development/society/worker.mjs';
import {quoteCar} from '../site/city2d-fleet.js';

const url='https://fleet-lane.invalid/api/world/society';
const origin=new URL(url).origin;
const model=0,city=0;

function request(lane, token, command, source=origin){
 return worker.fetch(new Request(url,{
  method:command?'POST':'GET',
  headers:{
   Cookie:'trial_id='+token,
   ...(command?{Origin:source,'Content-Type':'application/json'}:{})
  },
  ...(command?{body:JSON.stringify(command)}:{})
 }),lane);
}
async function ok(response){
 assert.equal(response.status,200);
 return response.json();
}

test('isolated member sessions quote, rent and purchase over the actual Worker HTTP contract',async t=>{
 const quote=quoteCar(model),rentBudget=2000,buyBudget=quote.total+2000;
 const a=sandbox(':memory:'),b=sandbox(':memory:');
 t.after(()=>{a.db.close();b.db.close()});
 let now=0;
 for(const lane of [a,b]){
  assert.equal(lane.SOCIETY,'sandbox');
  lane.WORLD_CLOCK={fetch:()=>Response.json({worldMs:now,rate:50})};
 }
 const [renter,buyer]=await Promise.all([guest(a.db,rentBudget),guest(b.db,buyBudget)]);
 assert.notEqual(renter.id,buyer.id);
 const view=(lane,actor)=>request(lane,actor.token).then(ok);
 const rent={type:'rentCar',city,model,price:quote.daily,request:'fixture-rent-01'};
 const buy={type:'registerCar',city,model,price:quote.total,request:'fixture-buy-01'};
 // The real site computes quoteCar locally. There is no quote-write endpoint.
 assert.equal((await view(a,renter)).account.deposit,rentBudget);
 assert.equal((await view(b,buyer)).account.deposit,buyBudget);
 assert.equal((await request(a,buyer.token,rent)).status,401);
 assert.equal((await request(b,renter.token,buy)).status,401);
 assert.equal((await request(a,renter.token,rent,'https://other.invalid')).status,403);
 assert.equal((await request(a,renter.token,{...rent,price:quote.daily+1,request:'fixture-stale-01'})).status,409);
 assert.equal((await view(a,renter)).account.deposit,rentBudget);
 assert.equal((await view(b,buyer)).account.deposit,buyBudget);

 const rented=await request(a,renter.token,rent).then(ok);
 assert.equal(rented.account.deposit,rentBudget-quote.daily);
 assert.equal(rented.me.caravan.rentedUntil,86400000);
 assert.equal((await view(b,buyer)).me.caravan??null,null);
 const bought=await request(b,buyer.token,buy).then(ok);
 assert.equal(bought.account.deposit,buyBudget-quote.total);
 assert.equal(bought.me.caravan.invoice.total,quote.total);
 assert.equal(bought.me.caravan.rentedUntil,undefined);
 assert.equal((await request(a,renter.token,rent).then(ok)).account.deposit,rented.account.deposit);
 assert.equal((await request(b,buyer.token,buy).then(ok)).account.deposit,bought.account.deposit);
 for(const [lane,id,kind] of [[a,renter.id,rent],[b,buyer.id,buy]]){
  const {n}=lane.db.prepare('SELECT COUNT(*) AS n FROM society_receipts WHERE actor=? AND request_id=?').get(id,kind.request);
  assert.equal(n,1);
 }
 // A plate number can legitimately be reused by two independent worlds.
 now=rented.me.caravan.rentedUntil;
 const returned=await request(a,renter.token,{type:'returnCar',plate:rented.me.caravan.plate,request:'fixture-return-01'}).then(ok);
 assert.equal(returned.me.caravan??null,null);
 assert.equal(returned.account.deposit,rented.account.deposit);
 const unrelated=await view(b,buyer);
 assert.equal(unrelated.me.caravan.plate,bought.me.caravan.plate);
 assert.equal(unrelated.account.deposit,bought.account.deposit);
});
