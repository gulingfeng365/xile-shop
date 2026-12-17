import {vendorEvent} from './market.mjs';
import {inCustody} from '../../site/city2d-law.js';
import {national,streetRow} from '../../site/city2d-grid.js';
import {nearestSeat} from '../../site/city2d-nation.js';
import {industries,shiftMs,isMarketStock} from '../../site/city2d-jobs.js';

// Store currency in whole game units: the limit is integer precision, not a
// product-independent policy ceiling. NPC willingness is still demand-based.
export const validMarketPrice=price=>Number.isSafeInteger(price)&&price>=1;
const canCreditTill=q=>validMarketPrice(q.price)&&Number.isSafeInteger(q.till)&&q.till>=0&&
 q.till<=Number.MAX_SAFE_INTEGER-q.price;

export function stalls(s,id){
 const list=[];
 for(const [owner,p] of Object.entries(s.people)){
  const q=p.stall;
  if(!q)continue;
  const {number,x,y,city,item,price,left}=q;
  list.push({number,x,y,city,item,price,left,mine:owner===id})
 }
 return list
}

export function vend(s,id,p,a,spot,check){
 check(national&&spot?.room==='street','请徒步到街上，等待位置同步');
 const {y}=spot,x=a.op==='open'?Math.max(32,spot.x-54):spot.x;
 if(a.op==='open'){
  const {item,price,amount}=a;
  check(!p.stall&&isMarketStock(item),'已有摊位或商品不适合摆摊');
  check(validMarketPrice(price),'单价必须是可精确记账的正整数');
  check(Number.isInteger(amount)&&amount>0&&amount<=p.bag[item],'请核对背包数量');
  check(!stalls(s,id).some(q=>Math.hypot(q.x-x,q.y-y)<110),'请与其他摊位保持距离');
  p.bag[item]-=amount;
  p.stall={number:s.nextSale++,city:nearestSeat(x,y),x,y,item,price,left:amount,till:0,sold:0};
  return [0,'已摆摊 · '+industries[item].product+' × '+amount]
 }
 const entry=Object.entries(s.people).find(([,owner])=>owner.stall?.number===a.number&&owner.stall);
 check(entry,'摊位已撤');
 const [seller,owner]=entry,q=owner.stall;
 check(Math.hypot(x-q.x,y-q.y)<=150,'请走到摊位旁');
 if(a.op==='buy'){
  check(seller!==id&&q.left&&q.price===a.price,'商品售罄或报价已变');
  check(canCreditTill(q),'请摊主先结算营业款');
  p.bag[q.item]=(p.bag[q.item]||0)+1;
  take(q,spot.alias?.slice(0,5)||'街坊');
  return [-q.price,'买到'+industries[q.item].product+' · −'+q.price+' 元']
 }
 check(id===seller,'非本人摊位');
 if(a.op==='restock'){
  check(p.bag[q.item]>0,'请先备货');
  p.bag[q.item]--;q.left++;
  return [0,'补货完成']
 }
 check(a.op==='close'||a.op==='collect','未知摊位操作');
 const amount=q.till;q.till=0;
 if(a.op==='close'){
  p.bag[q.item]=(p.bag[q.item]||0)+q.left;
  delete p.stall;
  return [amount,'已收摊 · 退回 '+q.left+' 份 · 收款 '+amount+' 元']
 }
 return [amount,'营业款入账 '+amount+' 元']
}

function take(q,buyer){
 q.left--;q.sold++;q.till+=q.price;q.last=buyer
}
export function streetSales(s){
 if(!national)return;
 const eligible=[],groups=new Map();
 for(const p of Object.values(s.people)){
  const q=p.stall;
  if(!q?.left||!canCreditTill(q)||q.npcSaleTick===s.tick)continue;
  if(s.tick>0&&q.lastDeal!==s.tick-1&&q.mediated!==s.tick-1)vendorEvent(s,p,q);
  if(q.event==='conflict')continue;
  const store=s.firms[q.city*12+q.item];
  const maxPrice=(store.open&&store.stock?22:32)+(s.tick+q.number)%6;
  if(q.price>maxPrice)continue;
  const key=[q.city,q.item,Math.floor(q.x/840),streetRow(q.y)].join('/');
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(q);
  eligible.push(key);
 }
 // Compare racks in the same existing street block without changing
 // cross-product order or claiming that a city-cohort shopper walked there.
 for(const group of groups.values())group.sort((a,b)=>b.price-a.price||b.number-a.number);
 for(const key of eligible){
  const q=groups.get(key).pop();
  let visits=q.event==='partner'?2:1;
  const base=q.city*60;
  for(let k=0;k<60&&canCreditTill(q);k++){
   const customer=s.npcs[base+(q.number+s.tick*11+k)%60];
   if(customer.funds<q.price||customer.stallVisit===s.tick||inCustody(customer.armory?.case)||customer.knockedOutUntil>s.tick*shiftMs)continue;
   // Ready-to-eat meals meet an immediate need; other stocked product
   // classes keep their existing buying rule.
   if(q.item===6&&(customer.energy??75)>85)continue;
   customer.funds-=q.price;customer.stallVisit=s.tick;
   customer.memory='逛街买了'+industries[q.item].product;
   if(q.item===6)customer.energy=Math.min(100,(customer.energy??75)+20);
   else (customer.purchases??={})[q.item]=(customer.purchases[q.item]||0)+1;
   q.npcSaleTick=s.tick;
   take(q,'本地街坊');if(!--visits||!q.left)break
  }
 }
}
