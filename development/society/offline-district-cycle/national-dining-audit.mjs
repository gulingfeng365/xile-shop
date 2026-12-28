// Reconcile paid plates and fresh boxes independently of order selection.
// The staff ceilings are rebuilt from the committed workers at each site.
// No customer, address or courier identity is stored in the report.
import {editionOf} from './national-editions.mjs';
import {verifyDispatch} from './national-meal-trips.mjs';
import {foodSites} from './national-food-sites.mjs';
import {foodMetrics,kitchenMetrics,marketQuotes,productionLimit} from './national-dining.mjs';
import {child,senior,workedFlag,employedFlag} from './national-roster.mjs';

const nat=x=>Number.isSafeInteger(x)&&x>=0;
const verify=(ok,what)=>{if(!ok)throw Error('household audit: '+what)};

export function verifyFoodSupply(r,capacity,prior){
 verify(kitchenMetrics.every(k=>nat(r[k]))&&foodMetrics.every(k=>nat(r[k])),'meal columns');
 if(r.day===1)verify(r.openingInventory===2*r.population-r.minor&&!r.openingKitchen&&!r.openingFresh&&!r.aidLimit,'opening shelf');
 if(prior)verify(prior.day+1===r.day&&prior.inventory===r.openingInventory&&r.openingKitchen===(prior.kitchenLeft??0)&&
  r.openingFresh===(prior.freshLeft??0)&&r.aidLimit===Math.floor(prior.spent/5),'meal continuity');
 const stock=r.openingInventory+r.received-r.sent;
 verify(nat(stock)&&r.produced+r.produceCrates===productionLimit(capacity,stock,r.population,r.minor)&&
  r.inventory+r.bought+r.kitchenPacks===stock+r.produced,'production');
 verify(r.openingKitchen<2&&r.kitchenLeft<2&&r.openingFresh<5&&r.freshLeft<5&&
  r.openingKitchen+2*r.kitchenPacks===r.kitchenLeft+r.schoolMeals+r.workMeals+r.restaurantMeals+r.deliveryMeals+r.communityMeals&&
  r.openingFresh+5*r.produceCrates===r.freshLeft+r.homeCooked,'ingredient balance');
 verify(r.spent===r.packSales+r.mealSales-r.mealAid&&r.mealAid<=r.aidLimit,'service sales');
}

export function diningAudit(book,state){
 const {report:r,careers,flags,events,cash,receipts}=state;
 const {orders,plates,aid}=receipts;
 verify(orders instanceof Uint16Array&&orders.length===cash.length&&plates instanceof Uint8Array&&
  plates.length===flags.length&&aid instanceof Uint8Array&&aid.length===cash.length,'meal vectors');
 const dispatch=editionOf(r.policy)>=14;
 const caps=foodSites(book,careers,flags,events,{dispatch});
 if(dispatch)verifyDispatch(book,r,caps,orders);
 const quotes=marketQuotes(r.city,r.day);
 for(let rank=0;rank<careers.holders.length;rank++){
  const i=(careers.relief[rank]||careers.holders[rank])-1;
  if(i>=0&&plates[i]===1)verify(--caps[book.sites[rank]].work>=0,'work lunch limit');
 }
 let offered=0;
 function home(k,h,a,start,end){
  let n=0,party=end-start,charge=0;
  for(let i=start;i<end;i++)if(plates[i]){
   verify((flags[i]>>4)>0,'missing lunch');
   if(plates[i]===1){
    verify(flags[i]&workedFlag,'off-duty lunch');
    a.workMeals++;charge+=6;
   }else{
    verify(plates[i]===2&&(flags[i]&child||!(flags[i]&(senior|employedFlag|workedFlag))&&(events[i]&7)===6)&&
     --caps[k].school>=0,'school lunch');
    if(flags[i]&child)party--;
    a.schoolMeals++;charge+=4;
   }
   n++;
  }
  const code=orders[h];
  if(code){
   const kind=code&7,w=code>>3&1,q=code>>4&15,adult=start+(code>>8);
   const counter=caps[k].windows[w];
   verify(adult<end&&!(flags[adult]&child)&&q>0&&kind>0&&kind<5,'service buyer');
   if(kind===1){
    verify(q<=2*(end-start)&&q%2===0&&(counter.fresh-=q)>=0,'produce order');
    charge+=quotes[w].price*q;a.homeCooked+=q;
   }else if(kind===4){
    verify(q<=party&&(counter.community-=q)>=0,'community order');
    charge+=q*4;a.communityMeals+=q;
   }else{
    verify(q===party&&(counter.restaurant-=q)>=0,'restaurant order');
    charge+=q*10;
    if(kind===2)a.restaurantMeals+=q;
    else{
     verify(--counter.delivery>=0,'courier order');
     a.deliveryMeals+=q;a.deliveries++;charge+=3;
    }
   }
   n+=q;a.mealOrders++;
  }
  const gross=receipts.spent[h]+charge,credit=aid[h];
  verify(credit<=gross&&credit<=64&&(!credit||cash[h]===0),'discount balance');
  offered+=aid[h];
  a.mealSales+=charge;
  a.packSales+=receipts.spent[h];
  a.mealAid+=credit;
  a.aidHomes+=Number(credit>0);
  return {n,cost:gross-credit,credit};
 }
 return {home,close:()=>verify(offered<=r.aidLimit,'discount budget')};
}
