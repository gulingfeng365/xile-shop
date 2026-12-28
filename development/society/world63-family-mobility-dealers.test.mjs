import test from 'node:test';
import assert from 'node:assert/strict';
import {address,towns} from '../../site/city2d-jobs.js';
import {familyStreetSpaces} from './world63-family-mobility-spaces.mjs';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {fleet,quoteCar,parseFleetPlate} from '../../site/city2d-fleet.js';
import {national,anchors} from '../../site/city2d-grid.js';
import {sandbox} from './preview.mjs';
import {world,checkoutFixture} from './world63-family-mobility-checkout-fixture.mjs';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {privatePassenger} from './world63-family-mobility.mjs';
import {familyOfferLimit,deliverySpace} from './world63-family-mobility-lookup.mjs';

const models=fleet.map((_,i)=>i).filter(privatePassenger);
function parking(city){
 const [i,j]=anchors[city];
 for(const site of [{i,j},address(city,8)]){
  const found=familyStreetSpaces(world,{city,model:1,i:site.i,j:site.j,rings:12}).next().value;
  if(found){
   assert.equal(found.verified,false);
   return {pose:found.pose,key:found.key};
  }
 }
 throw Error('missing legal street bay at city '+city);
}

if(national)test('all national private models keep real prices, city doors and only original legal delivery bays',t=>{
 assert.equal(towns.length,63);
 assert.ok(models.length>32&&models.length+12<=familyOfferLimit);
 const keys=new Set();
 let usable=0,unavailable=0;
 for(const city of towns.keys()){
  for(const model of models){
   const car={city,model};
   const p=chooseRegisteredDepotBay(world,car).pickup;
   const space=deliverySpace(world,city,model);
   if(!p){assert.equal(space,null);unavailable++;continue}
   assert.equal(legalRegisteredPark(world,car,{...space.pose,angle:p.heading})?.key,p.key);
   assert.equal(space.key,p.key);assert.ok(p.door&&p.city===city);
   assert.ok(quoteCar(model).total>0);
   if(model===1)keys.add(p.key);
   usable++;
  }
 }
 assert.equal(keys.size,towns.length);
 assert.equal(usable+unavailable,towns.length*models.length);
 t.diagnostic(JSON.stringify({cities:towns.length,models:models.length,usable,unavailable}));
});

// Independent snapshots of the same approved test payer at each dealer.
// No movement between snapshots and no new people or on-map cars are seeded.
if(national)test('63 dealer checkouts quote the complete catalogue, commit once and restore the issued plate and bay',async t=>{
 const rights=new Set(),plates=new Set(),titles=new Set();
 for(const city of towns.keys()){
  const env=sandbox();
  try{
   const f=await checkoutFixture(env);
   const right=parking(city);
   rights.add(right.key);
   const offers=(r,models)=>{
    const base=r.offers[0];
    r.offers=models.map(model=>({...base,model,stockRef:'stock-'+city+'-'+model,
     right:{...base.right,...right}}));
   };
   if(city===0){
    const q=await f.context(0,'unconfirmed',city);
    f.change(r=>{offers(r,models);for(const o of r.offers)o.right.verified=false});
    assert.equal((await f.service.quote(env.XILE_DB,q)).quote,null);
    assert.equal(f.count(),0);
    f.change(r=>offers(r,Array(familyOfferLimit+1).fill(1)));
    assert.equal((await f.service.quote(env.XILE_DB,q)).quote,null);
   }
   const q=await f.context(0,'catalogue-'+city,city);
   f.change(r=>offers(r,models));
   const decision=await f.service.quote(env.XILE_DB,q);
   assert.ok(decision.quote,'city '+city+' '+decision.reason);
   const input={quoteRef:decision.quote.ref},before=f.balance();
   const posted=await f.service.confirm(env.XILE_DB,q,input);
   assert.equal(posted.replayed,false);
   const car=f.title();
   assert.equal(car.city,city);
   assert.equal(parseFleetPlate(car.plate).city,city);
   assert.equal(car.vehicleParking.status,'parked');
   assert.equal(car.vehicleParking.key,chooseRegisteredDepotBay(world,car).pickup.key);
   assert.equal(legalRegisteredPark(world,car,car.vehicleParking.pose)?.key,car.vehicleParking.key);
   assert.notEqual(car.vehicleParking.key,right.key);
   assert.equal((await f.service.confirm(env.XILE_DB,q,input)).replayed,true);
   assert.equal(f.count(),1);assert.equal(f.balance(),before-quoteCar(car.model).total);
   assert.deepEqual(f.title(),car);
   plates.add(car.plate);titles.add(car.vehicleInstanceId);
  }catch(e){throw Error('dealer '+city+' '+towns[city],{cause:e})}
  finally{env.db.close()}
 }
 assert.equal(rights.size,63);assert.equal(plates.size,63);assert.equal(titles.size,63);
 t.diagnostic(JSON.stringify({cities:towns.length,rights:rights.size,plates:plates.size,isolatedPurchases:titles.size}));
});
