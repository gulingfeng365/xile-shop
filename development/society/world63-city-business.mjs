// Isolated commercial concessions on existing frontages. No parcel is split,
// no authority over a home, an entire building or a player firm is granted.
import {active,cash,publish} from './world63-city-government.mjs';
import {advanceContract,operatorReady} from './world63-city-contracts.mjs';
import {seats} from '../../site/city2d-nation-data.js';
import {localDay} from '../../site/city2d-leisure.js';
import {gatheringSite} from '../../site/city2d-routine.js';

export const pilotCities=[0,3,12,15];
const descriptions=[
 // kind, operator sector, admission per guest, local capacity, opening, closing
 ['餐厅',6,0,4,6,23],['公园',0,0,4,5,23],['电影院',11,15,4,9,24],
 ['商场',6,0,4,8,22],['体育场',11,10,4,6,22],['KTV',11,20,2,12,26]
];
const areas={金融:['商业中心',3],山地旅游:['文旅街',11],工业:['产业园',7],物流:['仓储区',8]};
const hour=at=>Math.floor(at/3600000+8)%24;
function withinHours(v,at){
 const h=hour(at);
 return (h>=v.opens&&h<v.closes)||h+24<v.closes;
}
function establish(map,city){
 const [area,industry]=areas[seats[city].industry];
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
  venues.push({city,block,plot:site.plot,kind,name:area+kind,sector,fee,capacity,opens,closes,
   status:'申请中',sales:0,visits:0});
 }
 return {city,area,industry,venues,budget:12,spent:0,taxes:0,sequence:0,cases:[],registrations:0};
}
// Called once on admission and then at existing four-hour world boundaries.
// The budget is a spending limit on the shared treasury, never new money.
export function administer(s,map,at){
 const life=s.cityLife??={districts:{}};
 for(const city of pilotCities){
  const d=life.districts[city]??=establish(map,city);
  if(d.tick===s.tick)continue;
  d.tick=s.tick;
  const today=localDay(at);
  if(today!==d.day){d.day=today;d.spent=0;d.justice=0}
  for(const v of d.venues)advanceContract(s,d,v,at,map);
  // A local event is published only if the newsroom is actually operating.
  if(d.publishedDay!==today&&active(s.firms[city*12+11])){
   const open=d.venues.filter(v=>v.status==='营业'&&operatorReady(s,v));
   if(open.length){
    publish(s,d,at,open[(today+city)%open.length],'今日开放，欢迎街坊结伴来访',1);
   }
  }
 }
}
export function offer(s,v,at,quote,count=2){
 if(v?.status!=='营业'||!v.contract)return;
 if(!withinHours(v,at))return;
 const firm=s.firms[v.contract.operator];
 if(!operatorReady(s,v))return;
 const goods=v.sector===6;
 if(goods&&(!cash(firm.stock)||firm.stock<count))return;
 const price=goods?quote(firm):v.fee;
 if(cash(price))return {firm,price,goods};
}
// The caller supplies an offer recalculated in the current transaction.
// A negative bank posting or both NPC debits commit with these same writes.
export function recordSale(s,d,v,at,sale,count){
 const {price,goods,firm}=sale;
 const total=count*price,tax=Math.floor(total/10);
 if(!cash(total)||!cash(firm.cash+total-tax)||!cash(s.treasury+tax)||
    !cash(d.taxes+tax)||!cash(v.sales+total)||!cash(v.visits+count)||
    v.contract.holder&&!cash(v.contract.revenue+total-tax))return false;
 if(goods){firm.stock-=count;firm.lastCustomer=s.tick}
 firm.cash+=total-tax;s.treasury+=tax;d.taxes+=tax;
 v.sales+=total;v.visits+=count;
 if(v.contract.holder)v.contract.revenue+=total-tax;
 v.lastSale={at,guests:count,total,tax,licence:v.contract.licence};
 return true;
}
export function admitPair(s,d,v,at,quote,guests,booking){
 const sale=offer(s,v,at,quote);
 if(!sale||sale.price!==booking.price||v.contract.licence!==booking.licence||
    guests.length!==2||guests[0]===guests[1]||
    guests.some(n=>!cash(n.funds)||n.funds<sale.price)||!recordSale(s,d,v,at,sale,2))return false;
 const {price}=sale;
 for(const n of guests){
  n.funds-=price;
  n.lastOuting={at,plot:v.plot,place:v.name,price,licence:v.contract.licence};
  n.energy=Math.min(100,(n.energy??75)+(v.kind==='餐厅'?16:5));
 }
 return true;
}

export function venueStatus(s,v){
 const operator=s.firms[v.contract?.operator];
 if(v.status!=='营业'||!operatorReady(s,v))return '休业';
 if(!withinHours(v,s.now))return '打烊';
 return v.sector===6&&operator.stock<1?'售罄':'开放';
}
