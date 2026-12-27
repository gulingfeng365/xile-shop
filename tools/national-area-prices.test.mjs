import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
process.env.CITY_NATIONAL='1';
const {estimateLivingCosts,publicDestinations}=await import('../site/city2d-urban-apartment-panel.js');
const {areaPrices}=await import('../site/city2d-area-prices.js');
const {areaPrices:generate}=await import('./national-area-prices.mjs');
const {streetPack}=await import('./national-street-pack.mjs');
const {default:data}=await import('./national-snapshot.mjs');
const {constructionDemand}=await import('../development/society/national-life/construction-demand.js');
const {quoteHome,housingMarket}=await import('../development/society/national-life/housing-market.js');
const {createMarket}=await import('../development/society/national-life/city2d-national-market.js');
const {schools}=await import('../site/city2d-schools.js');
const {address}=await import('../site/city2d-jobs.js');
const {region,simulate,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {districtAtKm}=await import('../site/city2d-district-infill-geography.js');
const {project}=await import('../site/city2d-nation.js');
test('Every public quote uses the same national model, contains no door or household record',()=>{
 const {streets}=streetPack(data,'development/society/national-life/index');
 assert.deepEqual([...areaPrices],generate());
 let prices=0,rich=0,count=0;
 for(const c of data.cities){
   const {mix,rural}=streets[c.city];
   const gap=constructionDemand(c,mix,JSON.parse(gunzipSync(Buffer.from(rural.rows,'base64'))));
   const {rows}=housingMarket(c,gap,true),market=createMarket(c.city,c.districts,c.region);
   for(const r of rows){
     const {district,locality}=r;
     const record=areaPrices.get(district);
     assert.equal(record.length,6);
     assert.ok(record.slice(4).every(a=>a.length===25&&a.every(Number.isSafeInteger)));
     if(r.affluent)rich++;
     count++;
     for(const beds of [1,2,3,4])for(const [quality,key] of ['basic','standard','premium'].entries()){
       const v=estimateLivingCosts(district,{locality,beds,quality,income:773});
       const exact=quoteHome(r,{beds,quality:key,monthlyIncome:773});
       for(const k of ['rent','price','areaM2','perM2','rentBudget'])
         assert.equal(v[k],exact[k==='perM2'?'pricePerM2':k]);
       assert.equal(v.premiumArea,r.affluent);
       assert.equal(v.city,c.city);
       assert.equal(v.mealPrice,market.firms[0].price);
       assert.equal(v.balance,773-v.total);
       assert.equal(v.total,v.food+v.essentials+v.rent);
       assert.equal(v.essentials,30*(beds+2));
       assert.ok(v.food>0&&v.food===v.meals*v.mealPrice);
       prices++;
     }
   }
 }
 assert.deepEqual([count,prices,rich],[592,7104,87]);
 const script=readFileSync('site/city2d-area-prices.js','utf8');
 assert.doesNotMatch(script,/road-|homeId|householdTotal|occupant|initialHousing|modelSize|npc-cid/);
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
 const file=readFileSync('site/city2d-urban-apartment-panel.js','utf8');
 assert.doesNotMatch(file,/localStorage|sessionStorage|indexedDB|fetch\(|\.stops|innerHTML|readUrbanApartment|catalogue/i);
 assert.doesNotMatch(readFileSync('site/city2d.js','utf8'),/mountUrbanApartmentCataloguePanel|住宅实际房号查询/);
});
test('City searches use actual public venues and school stages, never a residence or a planning target',()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 const services={schools,address,originY};
 let checked=0;
 for(const c of data.cities){
   const a=address(c.city,4),point=[a.i*840+420,originY(a.j)+220];
   const items=publicDestinations(c.city,point,services);
   assert.equal(items.length,5);
   assert.ok(areaPrices.has(districtAtKm(project(...point))));
   for(const [index,[,term]] of items.entries()){
     const venue=index<2?address(c.city,index===0?6:4):
       schools.find(s=>s.name===term&&s.city===c.city&&s.stage===index-2);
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
 const {cityOffers}=await import('../site/city2d-urban-apartment-panel.js');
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
 const {weekEstimate,cityOffers}=await import('../site/city2d-urban-apartment-panel.js');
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
