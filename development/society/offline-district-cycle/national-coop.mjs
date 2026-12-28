// Two willing households can split one shelf purchase in the local model.
// A signed receipt names the other household. Neither cash nor servings
// pass as a gift, and neither household can join a second purchase today.
import {quote} from '../model.mjs';

const stride=32;
const maxCode=0x7fffffff;
function check(ok){if(!ok)throw new RangeError('invalid national joint purchase')}

export function decodeJoint(value){
 if(value===0)return null;
 const code=Math.abs(value),price=code%stride;
 check(Number.isInteger(value)&&code<=maxCode&&code>=stride&&(price===15||price===18||price===24));
 const lead=value>0;
 return {partner:Math.floor(code/stride)-1,price,paid:lead?Math.ceil(price/2):Math.floor(price/2),lead};
}

// Validate before any ordinary checkout. The largest possible encoded
// partner must still fit in the positive range of the signed column.
export function checkJoint(joint,consent,n){
 check(joint instanceof Int32Array&&joint.length===n&&n*stride+24<=maxCode&&joint.every(v=>v===0));
 if(consent!==undefined)check(consent instanceof Uint8Array&&consent.length===n&&consent.every(v=>v<=1));
}

// First portions are assigned to those with the longest hunger streak.
// The priority of an offer is that of the next *unserved* member. A
// household has at most four members, so this needs no sort or allocation.
function priority(pressure,start,end,served){
 let best=0;
 for(let i=start;i<end;i++){
  if(pressure[i]<=best)continue;
  let ahead=0;
  for(let j=start;j<end;j++)if(pressure[j]>=pressure[i])ahead++;
  if(ahead>served)best=pressure[i];
 }
 return best;
}

export function combinePurchases({families,head,next,place,pressure,cash,pantry,store,joint,consent,buy,topUp=null,gifts=null}){
 if(!store.stock)return;
 const buckets=[];
 for(let h=head;h<cash.length;h=next[h]){
  const first=families[h],end=families[h+1];
  if(cash[h]<7||cash[h]>=24||joint[h]||consent&&!consent[h])continue;
  if(topUp){
   if(pantry[h]<end-first||pantry[h]>=topUp[h]||gifts?.[h])continue;
  }else if(pantry[h]>=end-first)continue;
  const p=topUp?0:priority(pressure,first,end,pantry[h]);
  (buckets[p]??=[]).push(h);
 }
 const order=[];
 for(let p=buckets.length-1;p>=0;p--)if(buckets[p])for(const h of buckets[p])order.push(h);
 // Quotes can cross the till threshold once and then the two stock
 // thresholds. Rebuild short local queues only at a price change so
 // previously unaffordable offers can bid at a newly discounted price.
 while(order.length&&store.stock){
  const price=quote(store),half=Math.floor(price/2),groups=[];
  for(let i=0;i<order.length;i++){
   const h=order[i];
   if(joint[h]||cash[h]<half||cash[h]>=price)continue;
   const group=groups[place[h]]??={leads:[],small:[],a:0,b:0};
   (cash[h]>=price-half?group.leads:group.small).push(i);
  }
  for(let i=0;i<order.length&&store.stock;i++){
   const h=order[i];
   if(joint[h]||cash[h]<half||cash[h]>=price)continue;
   const g=groups[place[h]],leads=g.leads.length-g.a,small=g.small.length-g.b;
   if(!leads||leads+small<2)continue;
   // At 15, a pair of seven-coin wallets cannot pay. Preserve enough
   // eight-coin bidders for the possible remaining discounted purchases,
   // then take the longest waiting compatible partner.
   const possible=small?Math.min(leads,Math.floor((leads+small)/2),store.stock-13):0;
   const smaller=small&&(leads===possible||g.small[g.b]<g.leads[g.a+1]);
   const lead=order[g.leads[g.a++]],partner=order[smaller?g.small[g.b++]:g.leads[g.a++]];
   check(lead!==partner&&place[lead]===place[partner]&&!joint[lead]&&!joint[partner]&&
    cash[lead]>=price-half&&cash[partner]>=half&&cash[lead]<price&&cash[partner]<price);
   buy(lead,price,partner);
   joint[lead]=(partner+1)*stride+price;
   joint[partner]=-((lead+1)*stride+price);
   if(price!==quote(store))break;
  }
  if(price===quote(store))break;
 }
}
