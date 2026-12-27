import {towns} from '../../site/city2d-jobs.js';
import {pilotMap,crowdAtVenues} from './world63-city-scene.mjs';
import {venueStatus} from './world63-city-business.mjs';
import {cityJourneys} from './world63-city-flow.mjs';
import {reservedSeats,atDoor,visitToday} from './world63-city-admission.mjs';
import {contractBoard} from './world63-city-contracts.mjs';

// Publish only city totals and signs. The public roster already carries
// current activity. Messages, readings, political views and peers stay private.
export function cityReport(s,projected,focus,spot,viewer){
 const rows=[],map=pilotMap(s);
 for(const d of Object.values(s.cityLife.districts)){
  const signs=[];
  const local=!focus||focus.includes(d.city);
  const counts=local?crowdAtVenues(s,projected.firms,d.city,map):null;
  for(const v of d.venues){
   const operator=v.contract?.operator;
   const status=venueStatus(s,v);
   const price=v.sector===6?projected.firms[operator]?.price:v.fee;
   const live=counts?.get(v.plot);
   const nearby=local&&atDoor(map,d,v,spot);
   const available=local?Math.max(0,v.capacity-reservedSeats(s,d,v,s.now).size):undefined;
   const visit=local&&visitToday(projected.me,v.plot,s.now);
   signs.push({plot:v.plot,block:v.block,name:v.name,kind:v.kind,status,visits:v.visits,sales:v.sales,
    ...(local&&{live:live??{here:0,walking:0,waiting:0},nearby,available,licence:v.contract?.licence,
      ...(viewer&&{market:contractBoard(s,v,viewer)}),
      ...(visit&&{paidToday:visit.price})}),
    opens:v.opens,closes:v.closes,price,
    contract:v.contract?.type??v.status});
  }
  const office=projected.firms[d.city*12];
  office.cityVenues=signs;
  office.citySummary={area:d.area,industry:d.industry,spent:d.spent,budget:d.budget,taxes:d.taxes,registrations:d.registrations,
   disputes:d.cases.filter(c=>!c.result).length,net:d.net,visitors:d.visitors,away:d.away,headline:d.bulletin?.title};
  if(!local)continue;
  office.citySummary.justice=d.justice;
  office.citySummary.cases=d.cases.slice(0,6).map(({plot,amount,result,licence})=>
   ({kind:d.venues.find(v=>v.plot===plot)?.kind,amount,result,licence}));
  const residents=s.npcs.slice(d.city*60,d.city*60+60);
  const sum=residents.reduce((n,r)=>n+(r.civicApproval??50),0);
  office.citySummary.readership={sample:residents.length,approval:Math.round(sum*10/residents.length)/10,
   readers:residents.filter(r=>r.phone?.article?.readAt>s.now-86400000).length};
  office.citySummary.headlines=d.headlines?.map(({at,title,direct=0,forwarded=0})=>({at,title,direct,forwarded}));
  const moves=[d.lastArrival,d.lastDeparture].filter(Boolean).sort((a,b)=>b.tick-a.tick);
  office.citySummary.moves=moves.map(({fromCity,toCity,reason,sector,tick})=>({fromCity,toCity,reason,sector,tick}));
  office.citySummary.journeys=cityJourneys(s,d.city);
  const popular=d.venues.filter(v=>v.visits).sort((a,b)=>b.lastSale.at-a.lastSale.at)[0];
  const event=popular?popular.name+'累计接待 '+popular.visits+' 人次，营业额 '+popular.sales+' 元':d.bulletin?.title;
  if(event)rows.push(towns[d.city]+' · '+event+' · 当前访客 '+d.visitors+' 人');
 }
 projected.news=[...rows,...projected.news].slice(0,24);
}
