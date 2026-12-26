// A request-local allocation of *verified* stock and spend ceilings. There
// are no people, balances, clock ticks, reservations or book entries here.
// One row can stand for many equal, anonymous households. A signed-in
// member with no authority over other wallets gets their own row of size 1.
import {occupationCurrency} from './world63-occupation-economy-contract.mjs';

export const householdDemandScope='isolated-world63-household-demand-v1';
export const categories=Object.freeze(['food','housing','medical','transport','education','leisure']);
export const natural=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export const key=v=>typeof v==='string'&&v.length>0&&v.length<=160&&!/[\u0000-\u001f]/.test(v)&&v.trim()===v;
const order=(a,b)=>a<b?-1:a>b?1:0;
function check(ok){if(!ok)throw new RangeError('invalid household demand input')}
function exact(n){check(natural(n));return n}
const start=()=>({needed:0,allocated:0,priceTotal:0,stockGap:0,budgetGap:0,unverified:0,deferred:0});
const table=()=>Object.fromEntries(categories.map(c=>[c,start()]));
function add(target,part){
 for(const k of Object.keys(target))target[k]=exact(target[k]+part[k]);
}
function budget(w){
 if(w===null)return null;
 check(w?.currency===occupationCurrency&&[w.available,w.protected,w.limit,w.paidIncome].every(x=>natural(x)));
 // Pay already landed in the bank. Never add the wage a second time.
 return Math.min(w.limit,Math.max(0,w.available-w.protected));
}
function request(row){
 check(key(row?.key)&&natural(row.count,1,25000000)&&row.needs&&Object.keys(row.needs).every(c=>categories.includes(c)));
 const ceiling=budget(row.wallet),limits=row.wallet?.limits;
 if(limits!==undefined)check(limits&&typeof limits==='object'&&!Array.isArray(limits)&&
  Object.entries(limits).every(([k,v])=>categories.includes(k)&&natural(v)));
 const needs=Object.fromEntries(categories.map(c=>[c,exact(row.needs[c]??0)]));
 check(categories.every(c=>needs[c]<=128));
 return {key:row.key,count:row.count,ceiling,limits,needs,spend:0,byNeed:table(),orders:[],
  // A quarter of observed income or a tenth of liquid savings is a ceiling
  // on discretionary spending, never a credit against unearned wages.
  discretionary:ceiling===null?0:Math.max(Math.floor(row.wallet.paidIncome/4),Math.floor(ceiling/10)),
  slices:[{count:row.count,left:ceiling,short:false}]};
}
function catalog(offers){
 check(Array.isArray(offers)&&offers.length<=256&&new Set(offers.map(o=>o?.key)).size===offers.length);
 const byNeed=new Map(categories.map(c=>[c,[]]));
 for(const o of offers){
  check(key(o?.key)&&byNeed.has(o.category)&&natural(o.stock)&&natural(o.price)&&typeof o.open==='boolean'&&
    o.currency===occupationCurrency);
  byNeed.get(o.category).push({key:o.key,price:o.price,stock:o.stock,left:o.open?o.stock:0,open:o.open});
 }
 for(const values of byNeed.values())values.sort((a,b)=>a.price-b.price||order(a.key,b.key));
 return byNeed;
}
// Equal households never pool their change. If 3 meals remain for 2
// families, one gets 2, the other 1, retaining their *own* next budgets.
function allocate(row,category,offers){
 const result=row.byNeed[category],wanted=row.needs[category];
 if(!wanted)return;
 result.needed=exact(wanted*row.count);
 const next=[];
 for(const s of row.slices){
  if(category==='leisure'&&s.short){result.deferred+=s.count*wanted;next.push(s);continue}
  if(!offers.length||s.left===null){result.unverified+=s.count*wanted;next.push({...s,short:true});continue}
  // Per-purpose consent never transfers to a second category. Limit
  // is consumed across *all* providers, not restarted for each quote.
  const allowed=row.limits===undefined?s.left:(row.limits[category]??0);
  const floor=Math.max(0,s.left-allowed,category==='leisure'?s.left-row.discretionary:0);
  let parts=[{...s,need:wanted}];
  for(const offer of offers){
   if(!offer.left)continue;
   const before=offer.left;
   const after=[];
   for(const p of parts){
    const available=p.left-floor;
    const want=offer.price===0?p.need:Math.min(p.need,Math.floor(available/offer.price));
    const units=Math.min(offer.left,want*p.count);
    offer.left-=units;
    const each=Math.floor(units/p.count),extra=units%p.count;
    const split=(count,got)=>{
     if(count)after.push({count,left:p.left-got*offer.price,need:p.need-got,short:p.short});
    };
    split(extra,each+1);split(p.count-extra,each);
   }
   parts=after;
   const n=before-offer.left;
   if(n){
    const cost=exact(n*offer.price);
    result.allocated+=n;result.priceTotal=exact(result.priceTotal+cost);
    row.orders.push({category,offer:offer.key,units:n,price:offer.price,cost});
   }
  }
  const supplied=offers.some(o=>o.left>0);
  for(const {count,left,need,short} of parts){
   if(need)result[supplied?'budgetGap':'stockGap']+=count*need;
   next.push({count,left,short:short||need>0});
  }
 }
 row.slices=next;
 row.spend=exact(row.spend+result.priceTotal);
 check(result.allocated+result.stockGap+result.budgetGap+result.unverified+result.deferred===result.needed);
}

// The caller passes a single verified supply pool, e.g. one district.
// Lower budgets get first access to essential goods within a category.
// An absent offer means unknown supply, not measured zero inventory.
export function planHouseholdBaskets({claims,offers}={}){
 check(Array.isArray(claims)&&claims.length<=4096&&new Set(claims.map(c=>c?.key)).size===claims.length);
 const pool=catalog(offers),rows=claims.map(request).sort((a,b)=>
  (a.ceiling??Infinity)-(b.ceiling??Infinity)||order(a.key,b.key));
 const totals=table();
 for(const category of categories)for(const row of rows){
  allocate(row,category,pool.get(category));add(totals[category],row.byNeed[category]);
 }
 const baskets=rows.map(({key,count,ceiling,slices,spend,byNeed,orders})=>{
  check(slices.reduce((n,s)=>n+s.count,0)===count);
  if(ceiling!==null)check(slices.reduce((n,s)=>exact(n+exact(s.left*s.count)),spend)===exact(ceiling*count));
  return {key,count,ceiling,spend,byNeed,orders};
 });
 return {scope:householdDemandScope,formal:false,projectionOnly:true,currency:occupationCurrency,baskets,totals,
  spend:baskets.reduce((n,b)=>exact(n+b.spend),0),supply:[...pool].flatMap(([category,list])=>
    list.map(o=>({category,key:o.key,stock:o.stock,allocated:o.open?o.stock-o.left:0,remaining:o.open?o.left:o.stock})))};
}
