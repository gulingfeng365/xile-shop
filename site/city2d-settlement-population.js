// Deterministic national settlement population. Counts are analytical and
// O(settlements); individual residents are materialized only on demand.
import {national} from './city2d-grid.js';
import {wards,villages,areaAt} from './city2d-atlas.js';
import {seats} from './city2d-nation-data.js';
import {mapCities} from './city2d-cities.js';

export const LEGACY_BLOCK_POPULATION=19;
export const SCENE_RESIDENT_CAP=48;
const DAY=86400000;

function hash(text){
 let n=2166136261;
 for(let i=0;i<text.length;i++)n=Math.imul(n^text.charCodeAt(i),16777619);
 return n>>>0;
}

export function cityScale(city){
 const main=seats[city]?.main||50000;
 const t=Math.log10(Math.max(10000,main)/10000)/Math.log10(2160000/10000);
 return Math.min(1,Math.max(0,t));
}

export function cityTier(city){
 const main=seats[city]?.main||0;
 if(main>=1000000)return 'mega';
 if(main>=250000)return 'large';
 if(main>=80000)return 'medium';
 return 'small';
}

export function isSettlementCenter(i,j){
 const area=areaAt(i,j);
 return !!(area&&area.i===i&&area.j===j);
}

export function settlementRegularCount(area){
 if(!area)return 0;
 if(!national)return LEGACY_BLOCK_POPULATION;
 const scale=cityScale(area.city);
 const jitter=hash(area.city+':'+area.i+':'+area.j+'#r')%7;
 return area.village?28+Math.round(scale*36)+jitter:72+Math.round(scale*110)+jitter;
}

export function settlementIntermittentCount(area){
 if(!area)return 0;
 if(!national)return 0;
 const scale=cityScale(area.city);
 const jitter=hash(area.city+':'+area.i+':'+area.j+'#o')%5;
 return area.village?12+Math.round(scale*14)+jitter:22+Math.round(scale*28)+jitter;
}

export function blockResidentCount(i,j){
 const area=areaAt(i,j);
 if(!area)return 0;
 if(!national)return LEGACY_BLOCK_POPULATION;
 if(area.i===i&&area.j===j)return settlementRegularCount(area);
 return LEGACY_BLOCK_POPULATION;
}

// Keep all original slots and deterministically sample the remaining
// existing analytical district population; no new formal residents.
export function sceneResidentSlots(i,j,requested=LEGACY_BLOCK_POPULATION){
 const population=blockResidentCount(i,j);
 if(!population)return [];
 const base=Math.min(population,LEGACY_BLOCK_POPULATION,requested);
 const n=requested===LEGACY_BLOCK_POPULATION&&national?Math.min(population,SCENE_RESIDENT_CAP,base+Math.ceil((population-base)*.18)):Math.min(population,SCENE_RESIDENT_CAP,requested);
 const ids=Array.from({length:base},(_,k)=>k);
 const additional=n-base,rest=population-base;
 for(let k=0;k<additional;k++)ids.push(base+Math.floor((k+.5)*rest/additional));
 return ids
}
export function sceneOccasionalSlots(area){
 const n=settlementIntermittentCount(area);
 if(!n)return [];
 const cap=Math.min(n,18,Math.max(5,Math.ceil(n*.36)));
 return Array.from({length:cap},(_,k)=>Math.floor((k+.5)*n/cap))
}
export function isStudentSlot(area,slot){
 if(!national||!area||slot<LEGACY_BLOCK_POPULATION)return false;
 if(slot>=settlementRegularCount(area))return false;
 return hash(area.i+'-'+area.j+'-'+slot+'#stu')%3===0;
}

export function studentCount(area){
 if(!national||!area)return 0;
 const n=settlementRegularCount(area);
 let count=0;
 for(let slot=LEGACY_BLOCK_POPULATION;slot<n;slot++)if(isStudentSlot(area,slot))count++;
 return count;
}

export function occasionalId(area,slot){
 return 'occasional-'+area.i+'-'+area.j+'-'+slot;
}

export function parseOccasionalId(id){
 const m=/^occasional-(\d{1,5})-(-?\d{1,5})-(\d{1,3})$/.exec(id);
 if(!m)return;
 const i=+m[1],j=+m[2],slot=+m[3],area=areaAt(i,j);
 if(!national||!area||area.i!==i||area.j!==j||slot>=settlementIntermittentCount(area))return;
 if(id!==occasionalId(area,slot))return;
 return {i,j,slot,area,seed:i*4051+j*17+slot+90000};
}

export function dayIndexAt(now){
 if(!Number.isFinite(now))return 0;
 return Math.floor((now+28800000)/DAY);
}

export function isWeekendIndex(dayIndex){
 return ((dayIndex%7)+7)%7>=5;
}

export function isWeekendAt(now){
 return isWeekendIndex(dayIndexAt(now));
}

const OCCASIONAL_KINDS=['errand','shop','visit','travel','shift'];
export function occasionalKind(person){
 return OCCASIONAL_KINDS[(person?.seed||0)%OCCASIONAL_KINDS.length];
}

// Irregular windows: not locked to the morning/evening rush. Each person
// has a personal offset so the occasional pool appears across the day.
export function occasionalSchedule(person,now){
 const dayIndex=dayIndexAt(now);
 const local=Math.floor((((now%DAY)+DAY)%DAY+28800000)%DAY/50000);
 const kind=occasionalKind(person);
 const salt=hash(person.id+'#'+dayIndex);
 const duration=kind==='shift'?220+salt%80:70+salt%90;
 const start=kind==='shift'?72*(5+(salt%4)*4)+(salt%40):
  kind==='travel'?72*(8+salt%10)+(salt%50):
  72*(6+salt%14)+(salt%60);
 const active=local>=start&&local<Math.min(1728,start+duration);
 const intent=kind==='shop'||kind==='errand'?'shop':kind==='visit'?'visit':
  kind==='travel'?'travel':kind==='shift'?'commute_work':'civic_visit';
 const phase=!active?'在家休息':kind==='shop'?'出门购物':kind==='errand'?'出门办事':
  kind==='visit'?'探访亲友':kind==='travel'?'跨聚居点出行':'轮班上岗';
 return {active,kind,intent:active?intent:'return_home',phase,progress:active?Math.min(1,(local-start)/Math.max(1,duration)):1,
  start,duration,dayIndex,weekend:isWeekendIndex(dayIndex)};
}

function activeShare(count,rate,jitter){
 if(count<=0)return 0;
 return Math.min(count,Math.max(count?1:0,Math.round(count*rate)+(jitter%3)-1));
}

function dailyGroups(area,dayIndex,base){
 if(base)return dayShares(area,dayIndex,...base);
 const regular=settlementRegularCount(area);
 const students=studentCount(area);
 const workers=Math.max(0,regular-students);
 const intermittent=settlementIntermittentCount(area);
 if(!national)return [Math.min(regular,Math.round(regular*0.8)),0];
 return dayShares(area,dayIndex,workers,students,intermittent);
}
function dayShares(area,dayIndex,workers,students,intermittent){
 const weekend=isWeekendIndex(dayIndex);
 const jitter=hash(area.i+':'+area.j+':'+dayIndex+'#act');
 const activeWorkers=activeShare(workers,weekend?0.74:0.94,jitter);
 const activeStudents=activeShare(students,weekend?0.68:0.97,jitter>>>3);
 const activeOccasional=activeShare(intermittent,weekend?0.73:0.64,jitter>>>6);
 return [activeWorkers+activeStudents,activeOccasional];
}
export function settlementDailyActive(area,dayIndex){
 const [regular,occasional]=dailyGroups(area,dayIndex);
 return regular+occasional;
}

export function nationalCensus(){
 const cityCount=mapCities.length;
 const cities=Array.from({length:cityCount},(_,city)=>({
  city,tier:cityTier(city),regular:0,workers:0,students:0,intermittent:0,
  settlements:0,emptySettlements:0
 }));
 let emptySettlements=0,regular=0,students=0,workers=0,intermittent=0;
 const settlements=[...wards,...villages];
 for(const area of settlements){
  const n=settlementRegularCount(area);
  const s=studentCount(area);
  const o=settlementIntermittentCount(area);
  const row=cities[area.city];
  if(!row)continue;
  row.settlements++;
  row.regular+=n;row.students+=s;row.workers+=Math.max(0,n-s);row.intermittent+=o;
  if(n<=0){row.emptySettlements++;emptySettlements++}
  regular+=n;students+=s;workers+=Math.max(0,n-s);intermittent+=o;
 }
 const emptyCities=cities.filter(c=>c.regular<=0||c.settlements<=0).length;
 return {
  cities:cityCount,settlements:settlements.length,wards:wards.length,villages:villages.length,
  emptySettlements,emptyCities,regular,workers,students,commuters:workers+students,
  intermittent,pool:regular+intermittent,perCity:cities
 };
}

// Stable analytical totals only. No individual positions or daily decisions are cached.
let population;
function baseline(){
 if(!population){
  const areas=[...wards,...villages].map(area=>{
   const students=studentCount(area);
   return [area,[settlementRegularCount(area)-students,students,settlementIntermittentCount(area)]];
  });
  population={areas,census:nationalCensus()};
 }
 return population;
}
export function nationalDailyActive(dayIndex){
 let regularActive=0,intermittentActive=0;
 const {areas,census}=baseline();
 for(const [area,base] of areas){
  const [regular,occasional]=dailyGroups(area,dayIndex,national?base:null);
  regularActive+=regular;
  intermittentActive+=occasional;
 }
 const active=regularActive+intermittentActive;
 const weekend=isWeekendIndex(dayIndex);
 return {dayIndex,weekend,active,regularActive,intermittentActive,
  commuters:census.commuters,students:census.students,pool:census.pool};
}

export function nationalActivitySeries({days=14,startMs=10*3600000}={}){
 const startDay=dayIndexAt(startMs);
 const series=[];
 for(let d=0;d<days;d++)series.push(nationalDailyActive(startDay+d));
 const actives=series.map(s=>s.active);
 return {
  days,startDay,series,
  minActive:Math.min(...actives),maxActive:Math.max(...actives),
  weekdayMin:Math.min(...series.filter(s=>!s.weekend).map(s=>s.active),Infinity),
  weekendMin:Math.min(...series.filter(s=>s.weekend).map(s=>s.active),Infinity)
 };
}
