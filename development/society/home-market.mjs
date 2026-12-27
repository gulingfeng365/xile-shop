import {wards,apartment} from '../../site/city2d-atlas.js';

// Housing rules, in whole game yuan. Never trust a client price.
// The standard seven-day term still spans 42 six-per-day shifts.
export const homeTerm=42;
// One specifically listed unit per surveyed building, never the entire building.
const floors='111111411141111111111111111111111111111114111111111111111111111111141111111111141111111114141111141111114111111111111111111111441111111411141111111111111111111111114111111111111111111111444141141141144411111111414111444411141441111114111144441114414111111411441441111111111111141111441411141144111111141414111111111411111141111111141441414114111411141441114111111141111441114141111411141411411111111111141111111444111111111111414411114111141111111111141111141141111114111441111111111111111111144441111411111111411111141111141441111111111141114414444111114444141411111114141111111141144111111411141141111441414114111411111111111411111111111111111411111111111111141111111111141111111411111144141414441111441111111411111114111111111111114141141111111111111111411414111111111411411111141414144111111111111141111141411111144111144114111411114111411111444111414114111141111441441114111144444141111111111414111111414111111111111141111111111111141141144111141411411111111114144114144111111411111111444111414411114441114411111111141111144111111111111111111111111111444114114141111111111111111411144111114111111411111111411111111111111141111411111111111111111111111111111411111141111111141111111111114141411111111111111111144111111441114111111111144411111111111111111111441111444111144141111141111111111111111111141441111141111111141111444111114411114111411111441111141111141111114411111111411114114111111111111111111111111111414111114444111411111111111111114114114111111111414111111111114111114141111411111111411111144141411111111111111111411141444111144111114411111111411111144141111441111111111111111111144144111141111114111414141141444141141411411111111141111141414111111141114411111441111111411111141114111441111111141111144111111441141411411111111411144111114141111111141111111111414111111441111111111111144411441111114111111441111111111111444114414141111441111111141111411111111141111111411111';
function listing(unit){
 const door=apartment(unit).id,floor=Number(floors[unit]),room=floor+'01';
 return {door,floor,room,home:door+'#'+room}
}
export function housingAccess(person){
 const title=person?.homeTitle;
 if(!title)return person?.lease;
 if(!valid(title.unit)||title.serial!==person.homeRevision||!Number.isSafeInteger(title.serial)||title.serial<1)return null;
 return {...title,until:'owner-'+title.serial}
}
const valid=unit=>Number.isSafeInteger(unit)&&unit>=0&&unit<wards.length;
const active=(p,tick)=>p.lease&&p.lease.until>tick;
const requireHome=(ok,text)=>{if(!ok)throw Error(text)};
const housingOccupants=s=>Object.values(s.people).concat(s.formalNpcHousing??[]);
export function homeInventory(state){
 const occupied=new Set(),demand=new Map();
 for(const person of housingOccupants(state)){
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
 const quotes=[],births=new Set(housingOccupants(s).flatMap(q=>q.birthHome?[q.birthHome.home??q.birthHome.door]:[]));
 if(!title&&!active(p,s.tick)){
  for(let unit=0;unit<wards.length;unit++){
   if(occupied.has(unit))continue;
   const firm=s.firms[wards[unit].city*12+9];
   if(!firm?.open||firm.sealed)continue;
   if(births.size){
    const {home,door}=listing(unit);
    if(births.has(home)||births.has(door))continue
   }
   const {buy,rent}=homeQuote(unit,demand);
   quotes.push([unit,rent,buy])
  }
 }
 return {quotes,revision:p.homeRevision||0,term:homeTerm,
  sale:title?{unit:title.unit,serial:title.serial,price:buyback(title),
   ...(p.finance?.loan?.kind==='mortgage'?{mortgaged:true}:{})}:null}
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
  check(p.finance?.loan?.kind!=='mortgage','按揭未结清，暂不能售回住房');
  check(p.homeTitle?.unit===a.unit&&p.homeTitle.serial===a.serial&&revision===a.serial,'产权已变化，请重新核对');
  check(!(p.homeTitle.sharedUntil>s.tick),'客房仍在临时安置期内，暂不能售回');
  price=buyback(p.homeTitle);
  check(firm.cash>=price,'营造社暂无足够回购资金')
 }else{
  check(!p.homeTitle&&!active(p,s.tick),'当前已有住房');
  check(!occupied.has(a.unit),'住房已售出或租用');
  price=q[a.op]
 }
 const listed=listing(a.unit);
 check(!housingOccupants(s).some(q=>q.birthHome?.home===listed.home||
   q.birthHome?.door===listed.door&&!q.birthHome.home),'该户已登记居住');
 check(a.price===price,'报价已变化，请重新确认');
 const delta=sale?price:-price;
 check(Number.isSafeInteger(firm.cash-delta),'住房金额超出范围');
 const next=revision+1;
 let message;
 if(sale){
  delete p.homeTitle;message='已售回'+house.name+'，收入 '+price+' 元'
 }else if(a.op==='rent'){
  p.lease={city:house.city,unit:a.unit,until:s.tick+homeTerm,...listing(a.unit)};
  message='已租住'+house.name+'七天，预付 '+price+' 元，到期不续费'
 }else{
  delete p.lease; // expired tenancy cannot identify the new home
  p.homeTitle={city:house.city,unit:a.unit,paid:price,serial:next,...listing(a.unit)};
  message='已购入'+house.name+'，支付 '+price+' 元'
 }
 firm.cash-=delta;p.homeRevision=next;
 return [delta,message]
}
export function share(person,event,tick,kind,check){
 const home=person.homeTitle??(person.lease?.until>=event.due?person.lease:null);
 check(kind==='shelter'&&event.due>tick&&home?.city===event.city&&!(home.sharedUntil>tick),'需要本市可用住房，且入住期覆盖活动');
 home.sharedUntil=event.due
}
