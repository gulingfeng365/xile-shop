import test from 'node:test';
import assert from 'node:assert/strict';
import {fleetAct} from '../development/society/fleet.mjs';
import {quoteCar,secondHand,usedValue,fleetPlate} from '../site/city2d-fleet.js';
import {registeredOwner,titleLabel} from '../site/city2d-registered-owner.js';
import {towns} from '../site/city2d-jobs.js';
const check=(ok,message)=>{if(!ok)throw Error(message||'rejected')};
function setup(city){
 const s={people:{seller:{},buyer:{}},districts:towns.map(()=>({dealer:2000000})),
  firms:[],treasury:0,now:82000000};
 s.firms[city*12+8]={open:true,cash:6000};
 const act=(id,type,args={})=>fleetAct(s,s.people[id],{city,type,model:0,...args},check,()=>{});
 return {s,act,seller:s.people.seller,buyer:s.people.buyer,lot:s.districts[city]}
}
test('a renter is never the owner, including after expiry and reload',()=>{
 for(const city of towns.keys()){
  const {act,seller,s}=setup(city);
  const price=quoteCar(0).daily;
  act('seller','rentCar',{price,owner:'fake'});
  const car=seller.caravan;
  assert.equal(s.firms[city*12+8].cash,6000+price);
  s.now+=90000000;
  assert.deepEqual(registeredOwner(structuredClone(car)),{kind:'enterprise',firm:city*12+8,city,role:'rental'});
  assert.match(titleLabel(car),/租用不转移/);
  assert.throws(()=>act('seller','sellCar',{plate:car.plate,minimum:0}));
  act('seller','returnCar',{plate:car.plate});
  assert.equal(registeredOwner(seller.caravan),null)
 }
});
test('actual fleet handlers move the same plate household to dealer to buyer once',()=>{
 for(const city of towns.keys()){
  const {act,seller,buyer,lot,s}=setup(city);
  act('seller','registerCar',{price:quoteCar(0).total});
  const {plate}=seller.caravan;
  assert.equal(titleLabel(seller.caravan),'车主 · 本人家庭');
  act('seller','sellCar',{plate,minimum:usedValue(seller.caravan,s.now)});
  assert.equal(seller.caravan,undefined);
  assert.equal(lot.preowned.length,1);
  const car=lot.preowned[0];assert.equal(car.plate,plate);
  assert.equal(registeredOwner(car,city).role,'stock');
  assert.equal(registeredOwner(car),null);
  assert.match(titleLabel(car,city),/汽车交易中心/);
  const offer={price:secondHand(car,s.now).total,listing:car.listing};
  act('buyer','buyUsed',offer);
  assert.equal(lot.preowned.length,0);
  assert.equal(buyer.caravan.plate,plate);
  assert.equal(registeredOwner(buyer.caravan).kind,'household');
  assert.equal(buyer.caravan.ownerId,undefined);
  assert.throws(()=>act('seller','buyUsed',offer));
  assert.equal(seller.caravan,undefined)
 }
});
test('invalid, historic or ambiguous records never fabricate a verified holder',()=>{
 const car={model:0,city:0,plate:fleetPlate(0,2),insuredUntil:99};
 for(const diff of [{plate:null},{plate:'old'},{city:1},{rentedUntil:90},{ownerId:'fake'},{legacyPlateUnknown:true},{model:-1}]){
  const record=Object.freeze({...car,...diff});assert.equal(titleLabel(record),'车主待核验')
 }
 assert.equal(registeredOwner({...car,listing:2,city:2},0),null);
});
test('a conflicting live plate blocks resale with the lot unchanged',()=>{
 const {act,seller,buyer,lot}=setup(0);
 act('seller','registerCar',{price:quoteCar(0).total});buyer.caravan=structuredClone(seller.caravan);
 assert.throws(()=>act('seller','sellCar',{plate:seller.caravan.plate,minimum:0}));
 assert.equal(lot.preowned,undefined);assert.ok(seller.caravan)
});
