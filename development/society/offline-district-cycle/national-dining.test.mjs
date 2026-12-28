import test from 'node:test';
import assert from 'node:assert/strict';
import {feedDistrict} from './national-kitchen.mjs';
import {child,senior,workedFlag,employedFlag} from './national-roster.mjs';
import {mealDiscount,closeMeals,marketQuotes,servicePrice,unpackOrder,memberAtLunch,
 workLunch,schoolLunch,produce,dineIn,takeout,community,openingInventory,productionLimit} from './national-dining.mjs';

function shop(homes,balances,spending,{inventory=40,streak=[],eaten=[]}={}){
 const families=[0],flags=Uint8Array.from(homes.flat());
 for(const family of homes)families.push(families.at(-1)+family.length);
 const size=homes.length,book={families,places:[{first:0,home:0,end:size}]};
 const receipts={aid:new Uint8Array(size),plates:new Uint8Array(flags.length),spent:new Uint8Array(size),
  packs:new Uint8Array(size),shared:new Int8Array(size),joint:new Int32Array(size)};
 const cash=Float64Array.from(balances),pantry=new Uint8Array(size),prior=spending===null?null:{spent:spending};
 const reports=[{mealSales:0,mealAid:0,aidHomes:0}],discount=mealDiscount(prior,cash,receipts.aid);
 const pressure=new Uint8Array(flags.length);
 pressure.set(streak);
 for(const [h,i,kind] of eaten){
  const price=kind===workLunch?6:4;
  cash[h]-=price-discount.redeem(h,price);
  receipts.plates[i]=kind;
  pantry[h]++;reports[0].mealSales+=price;
 }
 const final=feedDistrict({book,day:1,flags,pressure,cash,pantry,receipts,discount,inventory,
  buyers:new Uint8Array(flags.length),reports,businessCash:7000,sharing:true});
 const total=closeMeals({book,places:reports,cash,receipts,discount}),[r]=reports;
 assert.equal(r.spent,balances.reduce((s,x,i)=>s+x-cash[i],0));
 assert.equal(final.inventory+r.bought,inventory);
 assert.equal(r.spent+total,r.packSales+r.mealSales);
 assert.ok(total<=discount.limit);
 return {r,total,cash,receipts,flags,pressure,final};
}

test('a school plate uses only its shortfall and leaves the rest of the budget for other households',()=>{
 const {r,total,cash,receipts,flags,final}=shop([[child,senior],[senior]],[3,1],150,{eaten:[[0,0,schoolLunch]]});
 assert.deepEqual([...receipts.aid],[16,14]);
 assert.equal(total,30);assert.equal(r.aidHomes,2);
 assert.deepEqual([...cash],[0,0]);
 assert.deepEqual([...flags].map(x=>x>>4),[1,2,2]);
 assert.equal(r.hungry,0);assert.equal(r.unmet,0);
 assert.equal(final.businessCash,7001);
});
test('a discounted pack goes to the first serving queue before a second round',()=>{
 const {r,total,cash,flags,receipts}=shop([[senior,senior],[senior]],[15,2],65);
 assert.equal(r.hungry,0);assert.equal(r.unmet,2);
 assert.deepEqual([...flags].map(x=>x>>4),[1,1,2]);
 assert.deepEqual([...cash],[0,0]);assert.equal(total,13);
 assert.deepEqual([...receipts.aid],[0,13]);
});
test('no fictitious proceeds, no food or coupons when the sale is impossible',()=>{
 for(const [spending,inventory] of [[null,20],[60,20],[150,0]]){
  const {r,total,cash,final,receipts}=shop([[senior]],[2],spending,{inventory});
  assert.equal(r.hungry,1);assert.equal(total,0);assert.equal(cash[0],2);
  assert.equal(r.spent,0);assert.equal(receipts.aid[0],0);assert.equal(final.businessCash,7000);
 }
 const x=shop([[senior],[senior]],[2,2],65,{streak:[0,4]});
 assert.deepEqual([...x.receipts.aid],[0,13]);assert.equal(x.r.hungry,1);
 assert.deepEqual([...x.pressure],[1,0]);
});
test('discount has a household cap and cannot be redeemed against an absent previous day',()=>{
 const aid=new Uint8Array(1),cash=new Float64Array(1);
 assert.throws(()=>mealDiscount(null,cash,aid).redeem(0,1),/meal-discount-limit/);
 const discount=mealDiscount({spent:1000},cash,aid);
 for(let i=0;i<4;i++)assert.equal(discount.redeem(0,15),15);
 assert.equal(discount.available(0),4);assert.throws(()=>discount.redeem(0,5),/meal-discount-limit/);
 assert.equal(discount.used(),60);assert.equal(aid[0],60);
});
test('attendance is required for a staff or school plate, a paid lunch stays with the diner',()=>{
 const worker=workedFlag|employedFlag;
 assert.equal(memberAtLunch(employedFlag,32),0);
 assert.equal(memberAtLunch(worker,16),workLunch);
 assert.equal(memberAtLunch(workedFlag,0),workLunch);
 assert.equal(memberAtLunch(0,6),schoolLunch);
 assert.equal(memberAtLunch(child,0),schoolLunch);
 assert.equal(memberAtLunch(senior,6),0);
 const x=shop([[child,worker]],[6],0,{inventory:0,streak:[5,0],eaten:[[0,1,workLunch]]});
 assert.deepEqual([...x.flags].map(f=>f>>4),[0,1]);assert.equal(x.r.spent,6);
});
test('one courier fee per order, checked prices and finite opening production',()=>{
 for(const {price} of marketQuotes(0,1)){
  assert.equal(servicePrice(produce,6,price),6*price);
  assert.equal(servicePrice(community,3,price),12);
  assert.equal(servicePrice(dineIn,4,price),40);
  assert.equal(servicePrice(takeout,4,price),43);
 }
 assert.equal(unpackOrder(0),null);
 assert.deepEqual(unpackOrder(0x34b),{kind:3,window:1,count:4,adult:3,start:1080,end:1140});
 for(const code of [1,0x11,0x52,0x1f,0x423])assert.throws(()=>unpackOrder(code),/invalid-dining-receipt/);
 assert.equal(openingInventory(10,3),17);
 assert.equal(productionLimit(4,0,10,3),4);
 assert.equal(productionLimit(20,30,10,3),3);
});
