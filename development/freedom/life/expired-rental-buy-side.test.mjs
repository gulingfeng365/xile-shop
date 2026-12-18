import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {fleet,permitted,quoteCar,parseFleetPlate} from '../../../site/city2d-fleet.js';
import {activeDepotTitle} from '../../../site/city2d-depot-title.js';

test('expired rental cannot be used, renewed or bought over; returning it permits a new title and a distinct plate',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const [buyer,other]=await Promise.all([guest(env.db,500000),guest(env.db,500000)]);
 const city=0,model=fleet.findIndex(row=>row[4]==='sedan'),prices=quoteCar(model);
 let now=3600000;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50,paused:false});
 const origin='http://127.0.0.1';
 async function call(who,body){
  const r=await worker.fetch(new Request(origin+'/api/world/society',{
   ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
   headers:{origin,'content-type':'application/json',cookie:'trial_id='+who.token}
  }),env);
  return {status:r.status,body:await r.json()};
 }
 const operation=(who,type,request,props)=>call(who,{type,request,...props});
 const rent=await operation(buyer,'rentCar','rent-one-day',{city,model,price:prices.daily});
 assert.equal(rent.status,200);
 const original=rent.body.me.caravan;
 assert.equal(original.city,city);assert.equal(parseFleetPlate(original.plate).city,city);
 assert.equal(rent.body.account.deposit,500000-prices.daily);
 assert.equal(rent.body.me.caravan.rentedUntil,now+86400000);
 const title=data=>activeDepotTitle(data,index=>permitted(index,data.me,data.firms[data.me.firm]),model);
 now=original.rentedUntil-1;
 assert.ok(title((await call(buyer)).body));
 now=original.rentedUntil;
 const atExpiry=(await call(buyer)).body;
 assert.equal(title(atExpiry),null,'exact boundary removes usable title, not the record needed to return it');
 assert.equal(atExpiry.me.caravan.plate,original.plate);
 assert.deepEqual(atExpiry.rideBoard,[]);
 for(const [type,price] of [['registerCar',prices.total],['rentCar',prices.daily]]){
  const request='expired-before-return-'+type;
  const result=await operation(buyer,type,request,{city,model,price});
  assert.equal(result.status,409);
  assert.match(result.body.error,/已有车辆/);
  assert.equal(env.db.prepare('SELECT request_id FROM society_receipts WHERE actor=? AND request_id=?').get(buyer.id,request),undefined);
 }
 const held=(await call(buyer)).body;
 assert.equal(held.account.deposit,atExpiry.account.deposit);
 assert.equal(held.me.caravan.plate,original.plate);
 const wrong=await operation(other,'returnCar','unowned-return',{plate:original.plate});
 assert.equal(wrong.status,409);

 const returned=await operation(buyer,'returnCar','return-expired',{plate:original.plate});
 assert.equal(returned.status,200);
 assert.ok(returned.body.me.caravan==null);
 assert.equal(returned.body.account.deposit,held.account.deposit);
 assert.equal(title(returned.body),null);
 const charge=await operation(buyer,'registerCar','purchase-after-return',{city,model,price:prices.total});
 assert.equal(charge.status,200);
 assert.equal(charge.body.account.deposit,500000-prices.daily-prices.total);
 const replacement=charge.body.me.caravan;
 assert.notEqual(replacement.plate,original.plate);
 assert.equal(parseFleetPlate(replacement.plate).city,city);
 assert.equal(replacement.invoice.total,prices.total);
 assert.equal(replacement.rentedUntil,undefined);
 assert.ok(title(charge.body));
 assert.equal(title((await call(other)).body),null);
 const payments=env.db.prepare("SELECT request_id,delta FROM society_receipts WHERE actor=? AND delta!=0 ORDER BY version").all(buyer.id);
 assert.deepEqual(payments.map(row=>[row.request_id,row.delta]),[['rent-one-day',-prices.daily],['purchase-after-return',-prices.total]]);
});
