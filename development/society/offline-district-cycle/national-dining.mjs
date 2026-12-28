// One closed model day. Employers, households and stores share the same
// food ledger. The menu does not authorize a formal sale or a bank transfer.
import {child,senior,workedFlag,employedFlag,check} from './national-roster.mjs';
import {booth} from '../../../site/city2d-market.js';
import {foodSites} from './national-food-sites.mjs';

export const workLunch=1,schoolLunch=2;
export const produce=1,dineIn=2,takeout=3,community=4;
export const mealKinds=[null,'cooking','restaurant','delivery','community'];
export const foodMetrics=['workMeals','schoolMeals','homeCooked','restaurantMeals','deliveryMeals','deliveries',
 'communityMeals','mealOrders','mealSales','mealAid','aidHomes','packSales'];
export const kitchenMetrics=['openingInventory','kitchenPacks','produceCrates','freshLeft','kitchenLeft',
 'openingFresh','openingKitchen','aidLimit'];
export const lunchPrice=[0,6,4];
const dinnerMetric=['','homeCooked','restaurantMeals','deliveryMeals','communityMeals'];

// A counter reservation consumes one local time window. Produce trades
// use the market's existing quote for two identical seasonal ingredients.
// Table and courier orders use the ten-coin meal service. A delivery
// dispatch costs three once per household. Canteen prices are model rates.
export function marketQuotes(city,day){
 const tick=(day-1)*6;
 return [4,4].map(offset=>booth(city,0,tick+offset));
}
export function servicePrice(kind,count,price){
 return kind===produce?price*count:kind===community?4*count:10*count+(kind===takeout?3:0);
}
export function unpackOrder(code){
 if(!code)return null;
 const kind=code&7,window=code>>3&1,count=code>>4&15,adult=code>>8;
 check(kind>=produce&&kind<=community&&count>0&&count<=8&&adult<=3&&
  (kind===produce?count%2===0:count<=4),'invalid-dining-receipt');
 const start=1020+window*60;
 return {kind,window,count,adult,start,end:start+60};
}
export function memberAtLunch(flags,events){
 return flags&workedFlag?workLunch:(flags&child||!(flags&(senior|employedFlag))&&(events&7)===6)?schoolLunch:0;
}

// Two days of ordinary stocks at opening only. Existing checkpoints,
// including an empty shop, always resume their actual closing stock.
// Stop replenishing a full warehouse. A smaller slice of the shift can
// still handle fresh food, which cannot be taken from old prepared packs.
export const openingInventory=(population,minor)=>2*population-minor;
export function productionLimit(capacity,stock,population,minor){
 const daily=Math.ceil((2*population-minor)/2);
 return Math.min(capacity,Math.max(Math.ceil(daily/3),3*daily-stock));
}

// Meal discounts are limited to the previous day's realized local sales.
// The clearing ledger only discounts completed purchases. No unused credit
// enters a household wallet or a unit's revenue, or rolls to tomorrow.
export function aidCeiling(prior){
 return Math.floor((prior?.spent??0)/5);
}
// This is a price reduction on a completed sale. An unclaimed offer
// cannot crowd out another family. The household always pays what it
// can first. The cap covers up to four regular two-serving purchases.
export function mealDiscount(prior,cash,aid){
 const limit=aidCeiling(prior);
 let left=limit;
 function available(h){return Math.min(left,64-aid[h])}
 function redeem(h,price){
  const gap=Math.max(0,price-cash[h]);
  check(gap<=available(h),'meal-discount-limit');
  aid[h]+=gap;left-=gap;
  return gap;
 }
 return {limit,available,redeem,used:()=>limit-left};
}

// All meal channels reserve from a single finite supply. A farm lot can
// either become one standard pack OR be sold as one five-item fresh crate
// (market.mjs). A canteen or restaurant portions existing packs in two.
// It cannot issue extra food by selling the same pack at a different price.
export function serveMeals({d,book,careers,flags,events,assignment,receipts,day,cash,pantry,
 homeAt,places,prior,stock,output}){
 const capacity=foodSites(book,careers,flags,events,{dispatch:true});
 const {families}=book,{plates,orders}=receipts;
 const quotes=marketQuotes(d.city,day);
 const openingFresh=prior?.freshLeft??0,openingKitchen=prior?.kitchenLeft??0;
 const discount=mealDiscount(prior,cash,receipts.aid);
 let prepared=openingKitchen,fresh=openingFresh,produceCrates=0,kitchenPacks=0;
 let remaining=stock+output;
 function draw(count,raw){
  const lots=raw?Math.max(0,Math.ceil((count-fresh)/5)):Math.max(0,Math.ceil((count-prepared)/2));
  if(lots>remaining||raw&&produceCrates+lots>output)return false;
  remaining-=lots;
  if(raw){produceCrates+=lots;fresh+=5*lots-count}
  else{kitchenPacks+=lots;prepared+=2*lots-count}
  return true;
 }
 const start=(Math.imul(day,2654435761)>>>0)%places.length;
 // First serve people actually present at school or on a paid shift.
 // Reserve work seats at the destination even for a cross-settlement job.
 for(let step=0;step<places.length;step++){
  const k=(start+step)%places.length,r=places[k],{home,end}=book.places[k];
  for(const key of foodMetrics)r[key]=0;
  r.mealVisits=[[1020,0,0,0,0,0],[1080,0,0,0,0,0]];
  r.dispatch=[[],[],[],[]];
  const n=end-home,turn=(Math.imul(day+k,2246822507)>>>0)%n;
  for(let j=0;j<n;j++){
   const h=home+(turn+j)%n;
   for(let i=families[h];i<families[h+1];i++){
    const meal=memberAtLunch(flags[i],events[i]);
    if(!meal)continue;
    const price=lunchPrice[meal];
    if(cash[h]<price&&(pantry[h]>=families[h+1]-families[h]||cash[h]+discount.available(h)<price))continue;
    const site=meal===workLunch?book.sites[assignment[i]]:k;
    const seats=capacity[site],room=meal===workLunch?'work':'school';
    if(!seats[room]||!draw(1,false))continue;
    seats[room]--;plates[i]=meal;
    r[meal===workLunch?'workMeals':'schoolMeals']++;
    r.mealSales+=price;cash[h]-=price-discount.redeem(h,price);
    pantry[h]++;
   }
  }
 }
 // Each household chooses one evening service or uses the retail shelf.
 // A table or a courier needs the whole party home. A grocery order needs
 // only one available adult. Orders that cannot be filled are never billed.
 for(let step=0;step<places.length;step++){
  const k=(start+step)%places.length,r=places[k],{home,end}=book.places[k];
  const n=end-home,turn=(Math.imul(day+k,3266489909)>>>0)%n;
  for(let j=0;j<n;j++){
   const h=home+(turn+j)%n,first=families[h],last=families[h+1],size=last-first;
   let need=2*size,party=size,latest=0,actor=-1;
   for(let t=0;t<size;t++){
    const i=first+(day-1+t)%size;
    latest=Math.max(latest,homeAt[i]);
    if(flags[i]&child){need--;if(plates[i])party--;continue}
    if(actor<0||homeAt[i]<homeAt[actor])actor=i;
   }
   const missing=need-pantry[h],budget=cash[h];
   const short=Math.max(0,size-pantry[h]);
   const cover=short?budget+discount.available(h):budget;
   if(missing<=0||cover<4)continue;
   const token=(Math.imul(first+1,2246822507)^Math.imul(day,3266489909))>>>0;
   const modest=receipts.aid[h]>0||budget<15*size;
   const preference=token%100;
   for(let w=0;w<2;w++){
    const from=1020+60*w;
    if(homeAt[actor]>from)continue;
    const site=capacity[k].windows[w],price=quotes[w].price;
    let kind=0,count=0;
    if(!modest&&preference<23&&latest<=from&&missing>=party&&site.restaurant>=party){
     const service=preference<9&&site.delivery?takeout:dineIn;
     if(budget>=servicePrice(service,party,price)&&draw(party,false)){
      kind=service;count=party;site.restaurant-=party;
      if(service===takeout){
       // Each round trip has one available local courier and one order.
       // The second wave can use a courier only after the first returns.
       const dispatched=r.mealVisits[w][4],staff=site.drivers.length;
       const wave=Number(dispatched>=staff);
       check(dispatched<2*staff,'delivery-staff');
       r.dispatch[2*w+wave].push(site.drivers[dispatched%staff],h);
       r.mealVisits[w][4]++;
       if(!wave)r.mealVisits[w][5]++;
       site.delivery--;r.deliveries++;
      }
     }
    }
    if(!kind&&(modest||preference<83)){
     // Only use a discount for an otherwise missing first
     // serving here. The shop handles second rounds after everyone.
     const lots=Math.max(Math.floor(budget/(2*price)),Math.min(Math.ceil(short/2),Math.floor(cover/(2*price))));
     const pieces=2*Math.min(Math.ceil(missing/2),lots);
     if(pieces&&site.fresh>=pieces&&draw(pieces,true)){
      kind=produce;count=pieces;site.fresh-=pieces;
     }
    }
    if(!kind&&(modest||preference>=90)&&site.community){
     const trays=Math.max(Math.floor(budget/4),Math.min(short,Math.floor(cover/4)));
     const meals=Math.min(party,missing,site.community,trays);
     if(meals&&draw(meals,false)){kind=community;count=meals;site.community-=meals}
    }
    if(!kind)continue;
    const paid=servicePrice(kind,count,price);
    orders[h]=kind|(w<<3)|(count<<4)|((actor-first)<<8);
    r[dinnerMetric[kind]]+=count;r.mealOrders++;
    if(kind!==takeout)r.mealVisits[w][kind===community?3:kind]+=kind===dineIn?size:1;
    r.mealSales+=paid;cash[h]-=paid-discount.redeem(h,paid);pantry[h]+=count;
    // Retail fallback and joint orders happen only after the trip or
    // delivery. Household members cannot occupy a table and shop at once.
    if(kind===dineIn||kind===takeout)for(let i=first;i<last;i++)homeAt[i]=from+60;
    else homeAt[actor]=from+60;
    break;
   }
  }
 }
 return {remaining,produced:output-produceCrates,kitchenPacks,produceCrates,
  openingFresh,openingKitchen,freshLeft:fresh,kitchenLeft:prepared,discount,aidLimit:discount.limit};
}

export function closeMeals({book,places,cash,receipts,discount}){
 let redeemed=0;
 for(const [k,{home,end}] of book.places.entries()){
  const r=places[k];
  for(let h=home;h<end;h++)if(receipts.aid[h]){
   check(cash[h]===0,'unused-meal-credit');
   r.mealAid+=receipts.aid[h];r.aidHomes++;
  }
  redeemed+=r.mealAid;
  r.packSales=r.spent;
  r.spent+=r.mealSales-r.mealAid;
 }
 check(redeemed===discount.used(),'unmatched-meal-credit');
 return redeemed;
}
