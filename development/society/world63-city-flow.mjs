// A move consumes one vacant job and either a jobseeker or an existing
// occupied post. Trips only affect daytime counts. Named actors, titles
// and voters never move with these district-level cohorts.
import {byCity,scaleOf} from '../../site/city2d-employment.js';
import {jobAt} from '../../site/city2d-jobs.js';
import {capitals} from '../../site/city2d-cities.js';
import {seats} from '../../site/city2d-nation-data.js';
import {travelKm} from '../../site/city2d-nation.js';
import {homeMarketView,homeTerm} from './home-market.mjs';
import {wards} from '../../site/city2d-atlas.js';
import {access} from './weather.mjs';
import {operatorReady} from './world63-city-contracts.mjs';
import {pilotCities} from './world63-city-business.mjs';

function market(s,city,homes,quote){
 const d=s.cityLife.districts[city];
 const bakery=s.firms[city*12+6];
 const homesLeft=homes.flatMap(([unit,rent])=>wards[unit].city===city?[rent]:[]);
 const housing=Math.max(0,homesLeft.length-Math.max(0,d.net));
 // One food purchase a day and one rent per lease, expressed per four-hour
 // shift so a high vacancy rate cannot outweigh an unaffordable offer.
 const cost=homesLeft.length&&bakery.open&&!bakery.sealed?
  Math.min(...homesLeft)/homeTerm+quote(bakery)/6:Infinity;
 const jobs=[],origins=new Map();
 let workers=0;
 const districts=new Set();
 for(const row of byCity[city]){
  districts.add(row.id);
  const {slots,workers:staff}=scaleOf(row,s.labour);
  workers+=staff;
  const f=s.firms[city*12+row.sector];
  // No automatic appointment to public office. Keep the fixed five-person
  // roster outside the pool of anonymous workers who can change jobs.
  if(row.sector<3||!f.open||f.sealed)continue;
  if(staff>5&&!origins.has(row.sector))origins.set(row.sector,row);
  if(slots>staff&&f.hiring&&jobAt(f,0).pay>=cost)jobs.push({row,free:slots-staff});
 }
 jobs.sort((a,b)=>b.free-a.free);
 const vacancies=jobs.reduce((n,j)=>n+j.free,0);
 const seekers=[...districts].filter(id=>s.seeking?.[id]>0);
 return {city,d,housing,cost,seekers,workers,vacancies,jobs,origins,connected:access(s,city)};
}
function distance(a,b){
 const start=capitals[a.city];
 return travelKm(start.i*840+300,start.j*720+360,capitals[b.city]);
}
const appeal=t=>100*t.vacancies/Math.max(1,t.workers)+t.housing/10-t.cost;
function adjustWorkers(s,key,change){
 s.labour??={};
 const [extra=0,delta=0]=s.labour[key]??[];
 s.labour[key]=[extra,delta+change];
}
function relocate(s,src,targets,quote){
 const seeking=src.seekers[0];
 // A worker with a job must have a same-industry offer. Compare food and
 // rent savings over one lease with the local carrier's moving estimate.
 // This is a decision cost only, not a booking or a charge to any account.
 const options=targets.filter(t=>t.housing>0&&t.vacancies>0&&appeal(t)>appeal(src))
  .sort((a,b)=>appeal(b)-appeal(a)||distance(src,a)-distance(src,b));
 for(const dst of options){
  const job=dst.jobs.find(j=>j.free>0&&(seeking!=null||src.origins.has(j.row.sector)));
  if(!job)continue;
  const {sector,key,id}=job.row;
  let prior;
  if(seeking!=null)s.seeking[seeking]--;
  else{
   const carrier=s.firms[src.city*12+8];
   if(!carrier.open||carrier.sealed||carrier.worksUntil>s.tick)continue;
   const moving=quote(carrier)*Math.max(1,Math.ceil(distance(src,dst)/240));
   if(!Number.isFinite(src.cost)||(src.cost-dst.cost)*homeTerm<=moving)continue;
   prior=src.origins.get(sector);
   adjustWorkers(s,prior.key,-1);
   src.workers--;
  }
  adjustWorkers(s,key,1);
  job.free--;dst.housing--;dst.vacancies--;dst.workers++;
  src.d.net--;dst.d.net++;
  const move={from:seeking??prior.id,to:id,fromCity:src.city,toCity:dst.city,
   reason:prior?'同业换岗':'异地就业',prior:prior?.key,market:key,sector,tick:s.tick};
  src.d.lastDeparture=move;dst.d.lastArrival=move;
  return;
 }
}
function depart(s,src,targets,purpose){
 const business=purpose==='出差';
 const attraction=t=>business?t.vacancies/Math.max(1,t.workers)*100:
  t.d.venues.filter(v=>v.status==='营业'&&operatorReady(s,v)).length+(seats[t.city].industry.includes('旅游')?4:0);
 const routes=targets.map(t=>({t,km:distance(src,t),attraction:attraction(t)}))
  .filter(q=>q.attraction>0&&Number.isFinite(q.km)&&Number.isFinite(q.t.cost));
 const score=q=>q.attraction-q.t.cost*.1-q.km/200;
 const best=routes.sort((a,b)=>score(b)-score(a))[0];
 if(!best||src.workers<=src.d.away||score(best)<=0)return;
 const travel=Math.max(1,Math.ceil(best.km/240));
 const arrives=s.tick+travel,leaves=arrives+(business?1:3);
 s.cityLife.trips.push({from:src.city,to:best.t.city,purpose,arrives,leaves,returns:leaves+travel});
 src.d.away++;
}
export function advanceFlows(s,quote){
 const life=s.cityLife;
 if(life.flowTick===s.tick)return;
 life.flowTick=s.tick;
 life.trips=(life.trips??[]).filter(q=>q.returns>s.tick);
 for(const d of Object.values(life.districts)){
  d.net??=0;d.visitors=0;d.away=0;
 }
 for(const trip of life.trips){
  life.districts[trip.from].away++;
  if(trip.arrives<=s.tick&&s.tick<trip.leaves)life.districts[trip.to].visitors++;
 }
 if(s.tick%6!==0)return;
 // An anonymous market view also excludes protected birth homes.
 const {quotes:homes}=homeMarketView(s,null);
 const all=pilotCities.map(city=>market(s,city,homes,quote));
 for(const src of all){
  if(!src.connected)continue;
  const targets=all.filter(t=>t!==src&&t.connected&&Number.isFinite(distance(src,t)));
  relocate(s,src,targets,quote);
  for(const purpose of ['出差','旅游'])depart(s,src,targets,purpose);
 }
}

export function cityJourneys(s,city){
 const rows=[];
 for(const t of s.cityLife.trips){
  if(t.from!==city&&t.to!==city)continue;
  const stage=s.tick<t.arrives?'去程':s.tick<t.leaves?'停留':'返程';
  const until=stage==='去程'?t.arrives:stage==='停留'?t.leaves:t.returns;
  rows.push({from:t.from,to:t.to,purpose:t.purpose,stage,until});
 }
 return rows;
}
