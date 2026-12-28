import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {estimateLivingCosts,publicDestinations} from '../site/city2d-area-budget.js';
import {areaPrices} from '../site/city2d-area-prices.js';
const {schools}=await import('../site/city2d-schools.js');
const {address}=await import('../site/city2d-jobs.js');
const {region,simulate,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {districtAtKm}=await import('../site/city2d-district-infill-geography.js');
const {project}=await import('../site/city2d-nation.js');

// This fixture needs only the visitor-facing table. The separate national
// model pipeline validates the original quotes when regenerating the data.
test('296 districts expose 7,104 consistent indicative quotes without a household index',()=>{
 const cities=new Set();
 let count=0,premium=0;
 assert.equal(areaPrices.size,296);
 for(const [district,record] of areaPrices){
   assert.equal(record.length,6);
   const [city,name,mealPrice,rate,urban,rural]=record;
   cities.add(city);
   assert.ok(name&&Number.isSafeInteger(mealPrice)&&mealPrice>0&&Number.isSafeInteger(rate)&&rate>0);
   for(const [locality,row] of Object.entries({urban,rural})){
     assert.ok(row.length===25&&row.every(Number.isSafeInteger)&&[0,1].includes(row[0]));
     premium+=row[0];
     let offset=1;
     for(let beds=1;beds<=4;beds++)for(let quality=0;quality<3;quality++){
       const v=estimateLivingCosts(district,{locality,beds,quality,income:773});
       assert.equal(v.city,city);
       assert.equal(v.name,name);
       assert.equal(v.premiumArea,row[0]===1);
       assert.equal(v.rent,row[offset++]);
       assert.equal(v.price,row[offset++]);
       assert.ok(v.rent>0&&v.price>0);
       assert.equal(v.perM2,Math.round(v.price/[30,60,72,83.8][beds-1]));
       assert.equal(v.meals,Math.round(30*beds*rate/10000));
       assert.equal(v.food,v.meals*mealPrice);
       assert.equal(v.balance,773-v.total);
       assert.equal(v.total,v.food+30*(2+beds)+v.rent);
       assert.equal(v.rentBudget,231);
       count++;
     }
   }
 }
 assert.deepEqual([cities.size,premium,count],[63,87,7104]);
 assert.doesNotMatch(readFileSync('site/city2d-area-prices.js','utf8'),/road-|homeId|householdTotal|occupant|initialHousing|modelSize|npc-cid/);
});
test('No false zero income, no undersized home and no hidden calculator storage',()=>{
 const key=[...areaPrices.keys()][0];
 for(const fields of [{income:-1},{income:0.7},{income:Infinity},{people:3,beds:2},{quality:'1'},{locality:'invalid'}])
   assert.equal(estimateLivingCosts(key,fields),null);
 assert.equal(estimateLivingCosts(null),null);
 const blank=estimateLivingCosts(key);
 assert.equal(blank.balance,null);
 assert.equal(estimateLivingCosts(key,{income:0}).balance,-blank.total);
 assert.ok(estimateLivingCosts(key,{income:100000}).balance>0);
 const file=readFileSync('site/city2d-area-budget.js','utf8');
 assert.doesNotMatch(file,/localStorage|sessionStorage|indexedDB|fetch\(|\.stops|innerHTML|readUrbanApartment|catalogue/i);
 const scene=readFileSync('site/city2d.js','utf8');
 assert.match(scene,/mountAreaBudget/);
 assert.doesNotMatch(scene,/mountUrbanApartmentCataloguePanel|city2d-urban-apartment-|住宅实际房号查询/);
});
test('City searches use actual public venues and school stages, never a residence or a planning target',()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 const services={schools,address,originY};
 let checked=0;
 for(const city of new Set([...areaPrices.values()].map(record=>record[0]))){
   const a=address(city,4),point=[a.i*840+420,originY(a.j)+220];
   const items=publicDestinations(city,point,services);
   assert.equal(items.length,5);
   assert.ok(areaPrices.has(districtAtKm(project(...point))));
   for(const [index,[,term]] of items.entries()){
     const venue=index<2?address(city,index===0?6:4):
       schools.find(s=>s.name===term&&s.city===city&&s.stage===index-2);
     assert.equal(venue.name,term);
     const t=world.at(venue.i*840+420,originY(venue.j)+220);
     assert.ok(t.stops[venue.id],term);
     assert.equal(world.venues.get(venue.id).use,['retail','healthcare','education','education','education'][index]);
     checked++;
   }
 }
 assert.equal(checked,315);
 assert.deepEqual(publicDestinations(63,[0,0],services),[]);
});
test('Only this city’s existing seven-day offers and advertised meals are summarized',async()=>{
 const {cityOffers}=await import('../site/city2d-area-budget.js');
 const {wards}=await import('../site/city2d-atlas.js');
 const {homeMarketView}=await import('../development/society/home-market.mjs');
 const {quote}=await import('../development/society/model.mjs');
 const f={city:0,sector:6,open:true,sealed:0,stock:8,owner:null};
 const bakery={...f,price:quote(f)};
 const s={tick:19,people:{test:{},other:{lease:{unit:0,until:20}}},firms:Array.from({length:63*12},()=>({open:true}))};
 const market=homeMarketView(s,'test');
 const {homes,meal}=cityOffers(0,wards,market,bakery);
 const rows=market.quotes.filter(([unit])=>wards[unit].city===0);
 const price=i=>rows.map(row=>row[i]);
 assert.equal(rows.length,29);
 assert.deepEqual(homes,{count:29,minRent:Math.min(...price(1)),maxRent:Math.max(...price(1)),
   minPrice:Math.min(...price(2)),maxPrice:Math.max(...price(2))});
 assert.deepEqual(meal,{price:18,stock:8});
 assert.deepEqual(cityOffers(0,wards,homeMarketView(s,'other'),{...bakery,stock:0}),
  {homes:{count:0},meal:{price:18,stock:0}});
 for(const h of [{term:43,quotes:[]},{term:42,quotes:[rows[0],rows[0]]},{term:42,quotes:[[1890,1,200]]},
   {term:42,quotes:[[1,-1,200]]},{term:42,quotes:[[1,8,undefined]]},
   {...market,revision:-1},{...market,sale:{unit:1,price:99}},null])
   assert.deepEqual(cityOffers(0,wards,h,bakery),{homes:null,meal});
 assert.deepEqual(cityOffers(0,null,market,bakery),{homes:null,meal});
 for(const change of [{city:1},{sector:1},{sealed:1},{open:false},{stock:-1},{price:0}])
   assert.equal(cityOffers(0,wards,market,{...bakery,...change}).meal,null);
 s.firms[9].open=false;
 assert.deepEqual(cityOffers(0,wards,homeMarketView(s,'test'),undefined),{homes:{count:0},meal:null});
});

test('Seven-day estimates compare visible rent bands and food without transferring a single unit',async()=>{
 const {weekEstimate,cityOffers}=await import('../site/city2d-area-budget.js');
 const key=[...areaPrices.keys()][0];
 const price=18,bakery={city:0,sector:6,open:true,price,stock:8};
 const wards=[{city:0},{city:0},{city:1},{city:0},{city:0}];
 const market={term:42,quotes:[[1,70,9000],[2,2,15],[3,85,7000],[4,70,9500],[0,55,7200]]};
 const offers=cityOffers(0,wards,market,bakery,true);
 assert.deepEqual(offers.homes.bands,[[55,1],[70,2],[85,1]]);
 const view=(income,people=2,o=offers)=>weekEstimate(key,{people,income},o);
 const blank=view(null),small=view(1000),large=view(4000);
 assert.equal(blank.underRent,null);
 assert.equal(blank.withinBudget,null);
 assert.equal(small.underRent,3);
 assert.equal(small.rentLimit,70);
 // 143 × 30% × 7/30 gives 10.01. Rounding income to 33 first would give 9.
 assert.equal(view(143).weeklyIncome,33);
 assert.equal(view(143).rentLimit,10);
 assert.equal(small.weeklyIncome,233);
 assert.equal(small.withinBudget,0);
 assert.equal(large.underRent,4);
 assert.equal(large.withinBudget,4);
 assert.deepEqual(large.range,[55,85].map(x=>x+large.food+28));
 assert.equal(large.short,large.meals-8);
 assert.equal(view(0).underRent,0);
 assert.equal(view(1000,5),null);
 assert.equal(view(-1),null);
 assert.equal(view(1000,2,{...offers,meal:null}).range,null);
 assert.equal(view(1000,2,{...offers,meal:null}).underRent,3);
 assert.equal(view(1000,2,{...offers,meal:{price:Number.MAX_SAFE_INTEGER,stock:7}}).range,null);
 const closed=cityOffers(0,wards,{...market,quotes:[]},bakery,true);
 assert.equal(view(1000,2,closed).withinBudget,null);
 const out=cityOffers(0,wards,market,{...bakery,stock:0},true);
 assert.equal(view(1000,2,out).short,blank.meals);
 for(const bands of [[[55,4]],[[55,2],[55,1],[85,1]],[[55,-1],[85,5]],[[55,1],[85,1]]]){
   assert.equal(view(1000,2,{...offers,homes:{...offers.homes,bands}}).range,null);
 }
 for(const k of areaPrices.keys())for(let people=1;people<=4;people++){
   const x=weekEstimate(k,{people,income:1200},offers);
   assert.ok(x.meals>0&&x.short>=0&&x.food===price*x.meals);
   assert.ok(x.underRent===3&&x.withinBudget<=x.underRent);
 }
});
