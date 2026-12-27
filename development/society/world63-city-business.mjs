// Isolated commercial concessions on existing frontages. No parcel is split,
// no authority over a home, an entire building or a player firm is granted.
import {towns} from '../../site/city2d-jobs.js';
import {seats} from '../../site/city2d-nation-data.js';
import {gatheringSite} from '../../site/city2d-routine.js';
import {pilotMap,crowdAtVenues} from './world63-city-scene.mjs';

export const pilotCities=[0,3,12,15];
const descriptions=[
 // kind, operator sector, admission per guest, local capacity, opening, closing
 ['餐厅',6,0,4,6,23],['公园',0,0,4,5,23],['电影院',11,15,4,9,24],
 ['商场',6,0,4,8,22],['体育场',11,10,4,6,22],['KTV',11,20,2,12,26]
];
const areas={金融:'商业中心',山地旅游:'文旅街',工业:'产业园',物流:'仓储区'};
const cash=n=>Number.isSafeInteger(n)&&n>=0;
const active=f=>f?.open&&!f.sealed&&!f.owner&&cash(f.cash);
const hour=at=>Math.floor(at/3600000+8)%24;
function withinHours(v,at){
 const h=hour(at);
 return (h>=v.opens&&h<v.closes)||h+24<v.closes;
}
function publish(s,d,at,venue,title,effect){
 d.bulletin={at,edition:++d.sequence,block:venue.block,title:venue.name+title,effect};
 s.news.unshift(towns[d.city]+' · '+d.bulletin.title);
 s.news.length=Math.min(24,s.news.length);
}
function service(s,d,sector){
 const office=s.firms[d.city*12+sector];
 if(!active(office)||d.spent>=d.budget||s.treasury<1)return false;
 d.spent++;s.treasury--;office.cash++;
 return true;
}
function establish(map,city){
 const area=areas[seats[city].industry];
 const sites=descriptions.map((_,block)=>gatheringSite(map,city,block));
 // Keep the free public meeting point on the existing pocket park.
 const park=sites.findIndex(q=>q?.scenery==='pocket-park');
 // Industry changes which storefronts draw people on each block.
 // The pocket park always stays on its surveyed block.
 const mix=[0,2,3,4,5],offset=pilotCities.indexOf(city);
 const venues=[];
 for(const [block,site] of sites.entries()){
  if(!site)continue;
  if(park<0)continue;
  const slot=block===park?1:block===1?park:block;
  const index=slot===1?1:mix[(mix.indexOf(slot)+offset)%mix.length];
  const [kind,sector,fee,capacity,opens,closes]=descriptions[index];
  venues.push({block,plot:site.plot,kind,name:area+kind,sector,fee,capacity,opens,closes,
   status:'申请中',sales:0,visits:0});
 }
 return {city,area,venues,budget:12,spent:0,taxes:0,sequence:0,cases:[],registrations:0};
}
function register(s,d,v){
 const base=d.city*12,tenant=s.firms[base+v.sector],landlord=s.firms[base+9];
 const publicPark=v.kind==='公园';
 const buy=!publicPark&&v.kind==='商场'&&tenant.cash>=500;
 const amount=publicPark?0:buy?240:6;
 if(!active(tenant)||!publicPark&&!active(landlord)||tenant.cash<amount||!service(s,d,0))return;
 if(amount){tenant.cash-=amount;landlord.cash+=amount}
 v.contract={type:publicPark?'公共':buy?'购买':'租赁',paid:amount,registered:s.tick,
  operator:base+v.sector,licence:++d.registrations,...(!publicPark&&!buy&&{due:s.tick+6})};
 v.status='营业';
}
function rent(s,d,v,at){
 const c=v.contract,tenant=s.firms[c.operator],landlord=s.firms[d.city*12+9];
 if(c.due==null||s.tick<c.due||!active(landlord))return;
 if(v.status==='争议中'){
  const claim=d.cases.find(q=>q.licence===c.licence&&!q.result);
  if(!claim||s.tick<=claim.filed||!service(s,d,2))return;
  claim.closed=s.tick;
  if(!active(tenant)||tenant.cash<claim.amount){
   claim.result='解除租约';v.status='待招租';v.relist=s.tick+6;
   delete v.contract;
   publish(s,d,at,v,'租约解除，暂停营业',-1);
   return;
  }
  claim.result='调解补缴';v.status='营业';
  publish(s,d,at,v,'完成调解，恢复营业',1);
 }else if(!active(tenant)||tenant.cash<6){
  v.status='争议中';
  d.cases.unshift({licence:c.licence,plot:v.plot,filed:s.tick,amount:6});
  d.cases.length=Math.min(12,d.cases.length);
  publish(s,d,at,v,'欠租立案，暂停营业',-1);
  return;
 }
 tenant.cash-=6;landlord.cash+=6;c.paid+=6;c.due=s.tick+6;
}
// Called once on admission and then at existing four-hour world boundaries.
// The budget is a spending limit on the shared treasury, never new money.
export function administer(s,map,at){
 const life=s.cityLife??={districts:{}};
 for(const city of pilotCities){
  const d=life.districts[city]??=establish(map,city);
  if(d.tick===s.tick)continue;
  d.tick=s.tick;
  const today=Math.floor((at+28800000)/86400000);
  if(today!==d.day){d.day=today;d.spent=0}
  for(const v of d.venues){
   if(!v.contract&&!(v.relist>s.tick))register(s,d,v);
   else if(v.contract)rent(s,d,v,at);
  }
  // A local event is published only if the newsroom is actually operating.
  if(d.bulletin?.at!==at&&d.publishedDay!==today&&active(s.firms[city*12+11])){
   const open=d.venues.filter(v=>v.status==='营业'&&active(s.firms[v.contract.operator]));
   if(open.length){
    publish(s,d,at,open[(today+city)%open.length],'今日开放，欢迎街坊结伴来访',1);
    d.publishedDay=today;
   }
  }
 }
}
export function offer(s,v,at,quote){
 if(v?.status!=='营业'||!v.contract)return;
 if(!withinHours(v,at))return;
 const firm=s.firms[v.contract.operator];
 if(!active(firm))return;
 const goods=v.sector===6;
 if(goods&&(!cash(firm.stock)||firm.stock<2))return;
 const price=goods?quote(firm):v.fee;
 if(cash(price))return {firm,price,goods};
}
// The caller resolves both actors and verifies co-presence. All monetary
// changes are committed by the same society CAS as the two NPC records.
export function admitPair(s,d,v,at,quote,guests,booking){
 const sale=offer(s,v,at,quote);
 if(!sale||sale.price!==booking.price||v.contract.licence!==booking.licence||
    guests.some(n=>!cash(n.funds)||n.funds<sale.price))return false;
 const {price,goods,firm}=sale;
 const total=2*price,tax=Math.floor(total/10);
 if(!cash(firm.cash+total-tax)||!cash(s.treasury+tax))return false;
 for(const n of guests){
  n.funds-=price;
  n.lastOuting={at,plot:v.plot,place:v.name,price,licence:v.contract.licence};
  n.energy=Math.min(100,(n.energy??75)+(v.kind==='餐厅'?16:5));
 }
 if(goods){firm.stock-=2;firm.lastCustomer=s.tick}
 firm.cash+=total-tax;s.treasury+=tax;d.taxes+=tax;
 v.sales+=total;v.visits+=2;
 v.lastSale={at,guests:2,total,tax,licence:v.contract.licence};
 return true;
}

// Publish only city totals and signs. The public roster already carries
// current activity. Messages, readings, political views and peers stay private.
export function cityReport(s,projected,focus){
 const rows=[],map=pilotMap(s);
 for(const d of Object.values(s.cityLife.districts)){
  const signs=[];
  const local=!focus||focus.includes(d.city);
  const counts=local?crowdAtVenues(s,projected.firms,d.city,map):null;
  for(const v of d.venues){
   const operator=v.contract?.operator;
   const open=v.status==='营业'&&active(s.firms[operator]);
   const status=!open?'休业':!withinHours(v,s.now)?'打烊':
    v.sector===6&&s.firms[operator].stock<2?'售罄':'开放';
   const price=v.sector===6?projected.firms[operator]?.price:v.fee;
   const live=counts?.get(v.plot);
   signs.push({plot:v.plot,block:v.block,name:v.name,kind:v.kind,status,visits:v.visits,sales:v.sales,
    ...(local&&{live:live??{here:0,walking:0,waiting:0}}),
    opens:v.opens,closes:v.closes,price,
    contract:v.contract?.type??v.status});
  }
  const office=projected.firms[d.city*12];
  office.cityVenues=signs;
  office.citySummary={area:d.area,spent:d.spent,budget:d.budget,taxes:d.taxes,registrations:d.registrations,
   disputes:d.cases.filter(c=>!c.result).length,net:d.net,visitors:d.visitors,away:d.away,headline:d.bulletin?.title};
  if(!local)continue;
  const popular=d.venues.filter(v=>v.visits).sort((a,b)=>b.lastSale.at-a.lastSale.at)[0];
  const event=popular?popular.name+'累计接待 '+popular.visits+' 人次，营业额 '+popular.sales+' 元':d.bulletin?.title;
  if(event)rows.push(towns[d.city]+' · '+event+' · 当前访客 '+d.visitors+' 人');
 }
 projected.news=[...rows,...projected.news].slice(0,24);
}
