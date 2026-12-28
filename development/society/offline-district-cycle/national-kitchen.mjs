// Local, bounded district simulation. One nutritional pack is two servings,
// matching model.divideMeal. No player orders or formal account operations.
import {quote} from '../model.mjs';
import {child} from './national-roster.mjs';
import {checkJoint,combinePurchases} from './national-coop.mjs';

const nat=n=>Number.isSafeInteger(n)&&n>=0;
function check(ok){if(!ok)throw new RangeError('invalid national kitchen snapshot')}

// A step of one is sufficient for small queues. In a large settlement use a
// coprime stride to move the queue boundary through the whole population.
function rotation(length,day){
 if(length<2)return 0;
 let step=length<16?1:Math.floor(length*.618);
 for(;;step--){
  let a=length,b=step;
  while(b)[a,b]=[b,a%b];
  if(a===1)return ((day-1)%length)*step%length;
 }
}

// Stable buckets put homes with a longer run without food first. Ties
// rotate by locality and household. Each queue entry is one household,
// never one per person or per attempted purchase.
function queue(day,book,flags,pressure,cash,pantry,reports,buyers,store,scratch){
 const {families,places}=book,n=cash.length;
 check(nat(day)&&day>0&&nat(store.stock)&&nat(store.cash)&&
  flags instanceof Uint8Array&&pressure instanceof Uint8Array&&buyers instanceof Uint8Array&&
  cash instanceof Float64Array&&pantry instanceof Uint8Array&&
  pressure.length===flags.length&&buyers.length===flags.length&&pantry.length===n&&
  families.length===n+1&&families[0]===0&&families[n]===flags.length&&
  places.length===reports.length&&places.length>0&&places.length<=65535&&
  nat(store.cash+Math.min(flags.length,store.stock)*24));
 // The last worksite use is the canteen. Reuse that private, transient
 // rank buffer as queue links. The saved and opening assignments survive.
 const next=scratch?new Uint32Array(scratch.buffer,scratch.byteOffset,n):new Uint32Array(n);
 const buyer=new Uint8Array(n),need=new Uint8Array(n);
 const place=places.length<=256?new Uint8Array(n):new Uint16Array(n);
 // A district has one meal discount budget. Consuming it village by
 // village can leave an entire small settlement at the end of the line.
 // Merge equal-urgency queues in proportional rounds without sorting
 // households. Local purchases, prices and volunteers remain local.
 const waves=places.length>1?32:1;
 const heads=new Uint32Array(256*waves).fill(n),tails=new Uint32Array(heads.length).fill(n);
 let totalCash=0,covered=0;
 for(let k=0;k<places.length;k++){
  const {home,end,first}=places[k];
  check(home===covered&&nat(end)&&end>home&&end<=n&&first===families[home]&&reports[k]);
  covered=end;
 }
 check(covered===n);
 const start=rotation(places.length,day);
 for(let j=0;j<places.length;j++){
  const k=(start+j)%places.length,{home,end}=places[k],count=end-home,offset=rotation(count,day);
  for(let z=0;z<count;z++){
   const h=home+(offset+z)%count,first=families[h],size=families[h+1]-first;
   check(nat(size)&&size>=1&&size<=4&&nat(cash[h]));
   totalCash+=cash[h];
   let adult=-1,priority=0,servings=size;
   const turn=(day-1)%size;
   for(let t=0;t<size;t++){
    const i=first+(turn+t)%size;
    check(flags[i]<16&&!buyers[i]);
    if(!(flags[i]&child)){
     if(adult<0)adult=i;
     servings++;
    }
    if(pressure[i]>priority)priority=pressure[i];
   }
   check(adult!==-1);
   if(pantry[h]>=size)priority=0;
   // Higher hunger priority always precedes every round at a lower
   // priority. Within each settlement keep its rotating service order.
   const wave=Math.floor((z+.5)*waves/count);
   priority=priority*waves+(waves-1-wave);
   need[h]=servings;
   buyer[h]=adult-first;
   place[h]=k;
   if(tails[priority]===n)heads[priority]=h;
   else next[tails[priority]]=h;
   tails[priority]=h;
   next[h]=n;
  }
 }
 check(nat(totalCash));
 let head=n;
 for(let p=0;p<heads.length;p++)if(heads[p]!==n){
  next[tails[p]]=head;
  head=heads[p];
 }
 return {head,next,buyer,place,need};
}

// The designated adult's simulated preference is stable across days and
// restarts. Roughly one in three volunteers. This is local model behavior,
// never permission to spend from a registered household or player account.
function volunteers(slot,seed){
 return (Math.imul(slot+seed,2654435761)>>>0)<0x100000000/3;
}

// Both passes share one byte per household. A donor may give its spare
// serving and pay for one extra pack, but counts only once for the day.
const gaveSpare=1,boughtGift=2,receivedGift=3;
function shareLocally(day,book,pressure,cash,pantry,reports,store,buyer,need,buy,receipts,gifts){
 const {families,places}=book,seed=Math.imul(book.rows?.[0]?.key??0,2246822507);
 // Use existing leftovers in the same settlement before buying a gift.
 const start=rotation(places.length,day);
 for(let j=0;j<places.length;j++){
  const k=(start+j)%places.length,{home,end}=places[k],count=end-home;
  const offset=rotation(count,day),r=reports[k],waiting=[];
  let short=0;
  for(let z=0;z<count;z++){
   const h=home+(offset+z)%count,first=families[h],last=families[h+1];
   const gap=last-first-pantry[h];
   if(gap<=0)continue;
   // Existing servings go to the hungriest members. Queue only residents
   // still waiting for a first serving, not every member of a short home.
   short+=gap;
   for(let i=first;i<last;i++){
    const p=pressure[i];
    if(pantry[h]){
     let before=0;
     for(let u=first;u<last;u++)
      if(pressure[u]<p||(pressure[u]===p&&u<i))before++;
     if(before>=gap)continue;
    }
    (waiting[p]??=[]).push(h);
   }
  }
  if(!short)continue;
  let offered=0;
  for(let z=0;z<count&&offered<short;z++){
   const h=home+(offset+z)%count,spare=pantry[h]-need[h];
   if(gifts[h]||receipts?.aid?.[h]||spare<=0||!volunteers(families[h]+buyer[h],seed))continue;
   const gift=Math.min(spare,short-offered);
   pantry[h]-=gift;
   if(receipts)receipts.shared[h]-=gift;
   offered+=gift;
   gifts[h]=gaveSpare;
   r.donorHomes++;
  }
  for(let z=0;z<count&&offered<short&&store.stock;z++){
   const h=home+(offset+z)%count;
   if(receipts?.aid?.[h]||gifts[h]===boughtGift||gifts[h]===receivedGift||pantry[h]<need[h]||!volunteers(families[h]+buyer[h],seed))continue;
   const price=quote(store);
   // One extra pack at most. Keep enough cash for another day at the
   // highest unowned local quote, independently of any future pay.
   if(cash[h]<price+24*Math.ceil(need[h]/2))continue;
   buy(h,price);
   const gift=Math.min(2,short-offered);
   pantry[h]-=gift;
   if(receipts)receipts.shared[h]-=gift;
   offered+=gift;
   r.giftPacks++;
   if(!gifts[h])r.donorHomes++;
   gifts[h]=boughtGift;
  }
  r.sharedPortions+=offered;
  for(let p=waiting.length-1;p>=0&&offered;p--){
   const homes=waiting[p];
   if(!homes)continue;
   for(let i=0;i<homes.length&&offered;i++){
    const h=homes[i];
    pantry[h]++;
    gifts[h]=receivedGift;
    if(receipts)receipts.shared[h]++;
    offered--;
   }
  }
  check(offered===0);
 }
}

// Spend only for the shortfall after the household's existing servings.
// A pack bought in the first round may already cover a second serving.
export function feedDistrict({day,book,flags,pressure,cash,pantry,reports,inventory,businessCash,buyers,
 sharing=false,receipts,jointConsent,discount,scratch,splitTopUp=false}){
 check(typeof sharing==='boolean'&&typeof splitTopUp==='boolean');
 const joint=receipts?.joint;
 if(joint!==undefined)checkJoint(joint,jointConsent,cash.length);
 if(receipts){
  for(const [key,Type] of [['spent',Uint8Array],['packs',Uint8Array],['shared',Int8Array]])
   check(receipts[key] instanceof Type&&receipts[key].length===cash.length&&receipts[key].every(n=>n===0));
 }
 const store={stock:inventory,cash:businessCash};
 const {head,next,buyer,place,need}=queue(day,book,flags,pressure,cash,pantry,reports,buyers,store,scratch);
 const {families}=book,n=cash.length;
 for(const r of reports)Object.assign(r,{spent:0,bought:0,soldOut:0,unaffordable:0,unmet:0,
  fedPeople:0,hungry:0,cash:0,shoppers:0,portions:0,pantry:0,stockGap:0,
  sharedPortions:0,donorHomes:0,giftPacks:0});
 if(joint)for(const r of reports)r.jointPacks=0;
 function visit(h,r){
  const i=families[h]+buyer[h];
  if(!buyers[i]){
   buyers[i]=1;
   r.shoppers++;
  }
 }
 function buy(h,price,partner=-1,rebate=0){
  const r=reports[place[h]],split=partner<0?0:Math.floor(price/2);
  if(receipts){
   check(receipts.spent[h]+price-split<256&&receipts.packs[h]<5);
   if(split){
    check(receipts.spent[partner]+split<256&&h!==partner);
    receipts.spent[partner]+=split;
    cash[partner]-=split;
    pantry[partner]++;
    visit(partner,r);
    r.jointPacks++;
   }
   receipts.spent[h]+=price-split;
   receipts.packs[h]++;
  }
  cash[h]-=price-split-rebate;
  store.cash+=price-rebate;
  store.stock--;
  pantry[h]+=split?1:2;
  r.spent+=price;
  r.bought++;
  visit(h,r);
 }
 const gifts=sharing?new Uint8Array(n):null;
 for(let round=0;round<2&&store.stock;round++){
  for(let h=head;h<n&&store.stock;h=next[h]){
   // A gift is for an unmet first portion only. Even if later sales
   // unlock a cheaper quote, do not turn that gift into a second meal.
   if(round&&gifts?.[h]===receivedGift)continue;
   const requested=round?need[h]:families[h+1]-families[h];
   while(pantry[h]<requested&&store.stock){
    const price=quote(store);
    if(cash[h]>=price){buy(h,price);continue}
    // First portions follow the pressure queue before any top-ups.
    // A shared purchase is a final split, never another coupon.
    if(!discount||joint?.[h]||cash[h]+discount.available(h)<price)break;
    buy(h,price,-1,discount.redeem(h,price));
   }
  }
  // A joint order buys first portions too. Let households that cannot
  // individually afford a pack share one before the second dinner round.
  if(!round&&joint)combinePurchases({families,head,next,place,pressure,cash,pantry,store,joint,consent:jointConsent,buy});
  // Volunteers whose own full day is covered can still buy a first
  // portion for a neighbour before second servings exhaust the shelf.
  if(!round&&sharing&&store.stock)shareLocally(day,book,pressure,cash,pantry,reports,store,buyer,need,buy,receipts,gifts);
 }
 // Other volunteers may now have covered their own second servings.
 // Leftovers can still help even when the shop has sold out.
 if(sharing)shareLocally(day,book,pressure,cash,pantry,reports,store,buyer,need,buy,receipts,gifts);
 // Only use the remaining stock, after every existing route including
 // first-serving gifts. A household already helped by a gift or an
 // earlier split cannot spend on a second joint purchase today.
 if(splitTopUp&&joint&&store.stock)combinePurchases({families,head,next,place,pressure,cash,pantry,
  store,joint,consent:jointConsent,buy,topUp:need,gifts});
 for(let h=0;h<n;h++){
  const r=reports[place[h]],first=families[h],end=families[h+1],size=end-first;
  const missing=Math.max(0,need[h]-pantry[h]),served=need[h]-missing;
  if(missing){
   // A wallet cannot be counted twice against the same unavailable pack.
   const packs=store.stock?0:Math.min(Math.ceil(missing/2),Math.floor(cash[h]/quote(store)));
   const gap=Math.min(missing,2*packs);
   r.soldOut+=packs;
   r.stockGap+=gap;
   r.unaffordable+=missing-gap;
   r.unmet+=missing;
  }
  pantry[h]-=served;
  r.portions+=served;
  r.pantry+=pantry[h];
  r.cash+=cash[h];
  const fed=Math.min(served,size);
  r.fedPeople+=fed;
  r.hungry+=size-fed;
  if(!missing){
   for(let i=first;i<end;i++){
    flags[i]+=flags[i]&child?16:32;
    pressure[i]=0;
   }
   continue;
  }
  // Under scarcity, no second portion before everyone has eaten. Within
  // each round, longest hungry streak first, rotating ties day by day.
  const turn=(day-1)%size;
  let reserved=0;
  if(receipts?.plates)for(let i=first;i<end;i++)if(receipts.plates[i]){
   // A lunch at school or work is already eaten. It cannot go into
   // another person's serving, even if that person was hungrier.
   flags[i]+=16;reserved++;
  }
  check(reserved<=served);
  for(let t=reserved;t<served;t++){
   const round=t<size?0:1;
   let best=-1;
   for(let z=0;z<size;z++){
    const i=first+(turn+z)%size;
    if((flags[i]>>4)!==round||round&&(flags[i]&child))continue;
    if(best===-1||pressure[i]>pressure[best])best=i;
   }
   flags[best]+=16;
  }
  for(let i=first;i<end;i++)pressure[i]=(flags[i]>>4)?0:Math.min(255,pressure[i]+1);
 }
 return {inventory:store.stock,businessCash:store.cash};
}
