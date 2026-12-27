// Bounded district cohorts, separate from the fixed civic actors. Only an
// unfilled job, a member of the seeking pool and housing headroom can move
// one resident. A trip changes daytime counts only. No title or voter moves.
import {byCity,scaleOf} from '../../site/city2d-employment.js';
import {capitals} from '../../site/city2d-cities.js';
import {seats} from '../../site/city2d-nation-data.js';
import {travelKm} from '../../site/city2d-nation.js';
import {homeMarketView,homeTerm} from './home-market.mjs';
import {wards} from '../../site/city2d-atlas.js';
import {access} from './weather.mjs';
import {pilotCities} from './world63-city-business.mjs';

function market(s,city,homes,quote){
 const d=s.cityLife.districts[city];
 const bakery=s.firms[city*12+6];
 const homesLeft=homes.flatMap(([unit,rent])=>wards[unit].city===city?[rent]:[]);
 const housing=Math.max(0,homesLeft.length-Math.max(0,d.net));
 const cost=homesLeft.length?Math.min(...homesLeft)/homeTerm+quote(bakery):Infinity;
 const jobs=[];
 let workers=0;
 const districts=new Set();
 for(const row of byCity[city]){
  districts.add(row.id);
  const {slots,workers:staff}=scaleOf(row,s.labour);
  workers+=staff;
  const f=s.firms[city*12+row.sector];
  if(slots>staff&&f.open&&!f.sealed&&f.hiring)jobs.push({row,free:slots-staff});
 }
 jobs.sort((a,b)=>b.free-a.free);
 const vacancies=jobs.reduce((n,j)=>n+j.free,0);
 const seekers=[...districts].filter(id=>s.seeking?.[id]>0);
 const score=100*vacancies/Math.max(1,workers)+housing/10-cost;
 return {city,d,housing,cost,score,seekers,workers,vacancies,jobs,connected:access(s,city)};
}
function distance(a,b){
 const start=capitals[a.city];
 return travelKm(start.i*840+300,start.j*720+360,capitals[b.city]);
}
function relocate(s,src,targets){
 if(!src.seekers.length)return;
 const dst=targets.filter(t=>t.housing>0&&t.vacancies>0&&t.score>src.score)
  .sort((a,b)=>b.score-a.score)[0];
 if(!dst)return;
 const origin=src.seekers[0],job=dst.jobs.find(j=>j.free>0),{key,id}=job.row;
 s.labour??={};
 const [extra=0,delta=0]=s.labour[key]??[];
 s.seeking[origin]--;s.labour[key]=[extra,delta+1];
 job.free--;dst.housing--;dst.vacancies--;dst.workers++;
 src.d.net--;dst.d.net++;
 const move={from:origin,to:id,market:key,tick:s.tick};
 src.d.lastDeparture=move;dst.d.lastArrival=move;
}
function depart(s,src,targets,purpose){
 const business=purpose==='出差';
 const appeal=t=>business?t.vacancies/Math.max(1,t.workers)*100:
  t.d.venues.filter(v=>v.status==='营业').length+(seats[t.city].industry.includes('旅游')?4:0);
 const routes=targets.map(t=>({t,km:distance(src,t),attraction:appeal(t)}))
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
  relocate(s,src,targets);
  for(const purpose of ['出差','旅游'])depart(s,src,targets,purpose);
 }
}
