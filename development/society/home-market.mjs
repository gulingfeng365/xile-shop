import {wards,apartment} from '../../site/city2d-atlas.js';

// Isolated balancing rules, in whole game yuan. Never trust a client price.
// The standard seven-day term still spans 42 six-per-day shifts.
export const homeTerm=42;
const valid=unit=>Number.isSafeInteger(unit)&&unit>=0&&unit<wards.length;
const active=(p,tick)=>p.lease&&p.lease.until>tick;
const requireHome=(ok,text)=>{if(!ok)throw Error(text)};
export function homeInventory(state){
 const occupied=new Set(),demand=new Map();
 for(const person of Object.values(state.people)){
  const add=unit=>{
   requireHome(valid(unit)&&!occupied.has(unit),'房源记录冲突，请核验');
   const city=wards[unit].city;
   occupied.add(unit);demand.set(city,(demand.get(city)||0)+1)
  };
  if(active(person,state.tick))add(person.lease.unit);
  if(person.homeTitle)add(person.homeTitle.unit)
 }
 return {occupied,demand}
}
export function homeQuote(unit,demand){
 requireHome(valid(unit),'没有此房源');
 const {city,n}=wards[unit];
 const count=demand.get(city)||0;
 const distance=Math.abs(n%6-2.5)+Math.abs(Math.floor(n/6)-2);
 const rent=60+Math.round(3*(2.5-distance))+Math.floor(count/3)*2;
 return {unit,city,rent,buy:rent*120}
}
function buyback(title){
 requireHome(valid(title.unit)&&wards[title.unit].city===title.city&&
  Number.isSafeInteger(title.paid)&&title.paid>0&&title.paid<=120*100&&
  Number.isSafeInteger(title.serial)&&title.serial>0,'产权记录待核验');
 return Math.floor(title.paid*9/10)
}
export function homeMarketView(s,id){
 const p=s.people[id]||{},title=p.homeTitle,{occupied,demand}=homeInventory(s);
 const quotes=[];
 if(!title&&!active(p,s.tick)){
  for(let unit=0;unit<wards.length;unit++){
   if(occupied.has(unit))continue;
   const {buy,rent}=homeQuote(unit,demand);
   quotes.push([unit,rent,buy])
  }
 }
 return {quotes,revision:p.homeRevision||0,term:homeTerm,
  sale:title?{unit:title.unit,serial:title.serial,price:buyback(title)}:null}
}

// Returns the bank delta to the normal atomic society transaction.
// Check every condition before mutating either counterparty.
export function settleHome(s,id,a,check=requireHome){
 const p=s.people[id];
 check(!!p&&Number.isSafeInteger(s.tick)&&s.tick>=0&&s.tick<=Number.MAX_SAFE_INTEGER-homeTerm,'无效的住房时钟或角色');
 check(a.type==='homeMarket'&&['rent','buy','sell'].includes(a.op)&&valid(a.unit),'请选择有效房源');
 const revision=p.homeRevision??0;
 check(Number.isSafeInteger(revision)&&revision>=0&&revision<Number.MAX_SAFE_INTEGER&&a.revision===revision,'房产状态已变化，请重新确认');
 const {occupied,demand}=homeInventory(s),q=homeQuote(a.unit,demand);
 const house=apartment(a.unit),firm=s.firms[house.city*12+9];
 check(firm?.open&&!firm.sealed&&Number.isSafeInteger(firm.cash),'本市营造社暂停办理');
 const sale=a.op==='sell';
 let price;
 if(sale){
  check(p.homeTitle?.unit===a.unit&&p.homeTitle.serial===a.serial&&revision===a.serial,'产权已变化，请重新核对');
  check(!(p.homeTitle.sharedUntil>s.tick),'客房仍在临时安置期内，暂不能售回');
  price=buyback(p.homeTitle);
  check(firm.cash>=price,'营造社暂无足够回购资金')
 }else{
  check(!p.homeTitle&&!active(p,s.tick),'当前已有住房');
  check(!occupied.has(a.unit),'住房已售出或租用');
  price=q[a.op]
 }
 check(a.price===price,'报价已变化，请重新确认');
 const delta=sale?price:-price;
 check(Number.isSafeInteger(firm.cash-delta),'住房金额超出范围');
 const next=revision+1;
 let message;
 if(sale){
  delete p.homeTitle;message='已售回'+house.name+'，收入 '+price+' 元'
 }else if(a.op==='rent'){
  p.lease={city:house.city,unit:a.unit,until:s.tick+homeTerm};
  message='已租住'+house.name+'七天，预付 '+price+' 元，到期不续费'
 }else{
  delete p.lease; // expired tenancy cannot identify the new home
  p.homeTitle={city:house.city,unit:a.unit,paid:price,serial:next};
  message='已购入'+house.name+'，支付 '+price+' 元'
 }
 firm.cash-=delta;p.homeRevision=next;
 return [delta,message]
}
