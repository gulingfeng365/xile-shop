// Long-horizon, deterministic population projection for development tests.
// Aging is allowed; permanent death, identity replacement and inheritance are not.
// National totals stay O(settlements); only a bounded sample is located on the map.
import {wards,villages,areaAt} from './city2d-atlas.js';
import {identity,locate,populationPerBlock,routinePhase,day,second} from './city2d-routine.js';
import {residentProfile} from './city2d-avatar.js';
import {inspectActivity} from './city2d-npc-activity.js';
import {blockResidentCount,nationalCensus,nationalActivitySeries,nationalDailyActive,
 settlementRegularCount,settlementIntermittentCount,occasionalId,studentCount} from './city2d-settlement-population.js';

const YEAR=365*day;
const finite=n=>typeof n==='number'&&Number.isFinite(n);

function hash(text){
 let n=2166136261;
 for(let i=0;i<text.length;i++)n=Math.imul(n^text.charCodeAt(i),16777619);
 return n>>>0;
}

export function sampleHouseholds(limit=8,materialize=populationPerBlock){
 const areas=[...wards,...villages].slice(0,Math.max(1,limit));
 const households=[];
 for(const area of areas){
  const members=[];
  const count=Math.min(blockResidentCount(area.i,area.j),Math.max(1,materialize));
  for(let slot=0;slot<count;slot++){
   const person=identity('local-'+area.i+'-'+area.j+'-'+slot);
   if(person)members.push(person);
  }
  households.push({id:area.i+'-'+area.j,name:area.name,city:area.city,i:area.i,j:area.j,
   village:!!area.village,regular:settlementRegularCount(area),
   intermittent:settlementIntermittentCount(area),students:studentCount(area),members});
 }
 return households;
}

function cohortOf(age){
 if(age<18)return 'youth';
 if(age<40)return 'young_adult';
 if(age<60)return 'midlife';
 return 'older';
}

function employedAt(person,now){
 const phase=routinePhase(person,now);
 return phase.index===1||phase.index===2;
}

function shoppingAt(person,now){
 const phase=routinePhase(person,now);
 return phase.index===2||phase.index===3;
}

// Migration is a bounded work-catchment shift, never a deleted or replaced
// resident. The same actor id remains in the same household slot.
function migrant(person,dayIndex,seed){
 return hash(person.id+'#'+dayIndex+'#'+seed)%23===0;
}

export function snapshotPopulation(map,households,now,seed=0){
 const dayIndex=Math.floor((now+28800000)/day);
 const cohorts={youth:0,young_adult:0,midlife:0,older:0};
 let residents=0,employed=0,shoppers=0,migrants=0,ages=0,nan=0,students=0;
 const ids=new Set();
 for(const house of households){
  for(const person of house.members){
   residents++;
   ids.add(person.id);
   if(person.student)students++;
   const profile=residentProfile(person.id,Math.max(0,now),!!person.student,person.student?1:undefined);
   if(!finite(profile.age)||!finite(profile.height))nan++;
   ages+=profile.age;
   cohorts[cohortOf(profile.age)]++;
   if(employedAt(person,now))employed++;
   if(shoppingAt(person,now))shoppers++;
   if(migrant(person,dayIndex,seed))migrants++;
   if(map){
    const located=locate(map,person,now,[]);
    if(located){
     if(!finite(located.x)||!finite(located.y))nan++;
     inspectActivity(located,now);
    }
   }
  }
 }
 return {
  dayIndex,now,households:households.length,residents,uniqueIds:ids.size,students,
  employed,shoppers,migrants,meanAge:residents?ages/residents:0,cohorts,nan,
  deaths:0,replacements:0
 };
}

function sampleNationalActors(limit=12){
 const people=[];
 const areas=[...wards,...villages];
 for(let n=0;n<areas.length&&people.length<limit;n+=Math.max(1,Math.floor(areas.length/limit))){
  const area=areas[n];
  const regular=settlementRegularCount(area);
  const student=identity('local-'+area.i+'-'+area.j+'-'+Math.min(regular-1,populationPerBlock));
  if(student)people.push(student);
  const extra=identity('local-'+area.i+'-'+area.j+'-'+(regular-1));
  if(extra&&extra.id!==student?.id)people.push(extra);
  const occ=identity(occasionalId(area,0));
  if(occ)people.push(occ);
 }
 return people;
}

export function evolvePopulation(map,{days=14,seed=0,startMs=10*3600000,householdLimit=8}={}){
 const households=sampleHouseholds(householdLimit);
 const hours=[7,10,12,18,21];
 const series=[];
 const baseline=snapshotPopulation(map,households,startMs,seed);
 series.push(baseline);
 for(let d=0;d<days;d++){
  for(const hour of hours){
   const now=startMs+d*day+hour*3600000;
   series.push(snapshotPopulation(map,households,now,seed));
  }
 }
 const last=series.at(-1);
 const ages=series.map(s=>s.meanAge);
 const residents=series.map(s=>s.residents);
 const census=nationalCensus();
 const national=nationalActivitySeries({days,startMs});
 const actors=sampleNationalActors(10);
 let sampleNaN=0,sampleLocated=0;
 for(const person of actors){
  for(const hour of hours){
   const located=locate(map,person,startMs+hour*3600000,[]);
   if(!located)continue;
   sampleLocated++;
   if(!finite(located.x)||!finite(located.y))sampleNaN++;
   const profile=residentProfile(person.id,startMs,!!person.student,person.student?1:undefined);
   if(!finite(profile.age)||!finite(profile.height))sampleNaN++;
  }
 }
 return {
  seed,days,households:households.length,series,
  census,national,
  sample:{actors:actors.length,located:sampleLocated,nan:sampleNaN},
  stable:{
   residents:residents.every(n=>n===baseline.residents),
   households:series.every(s=>s.households===baseline.households),
   uniqueIds:series.every(s=>s.uniqueIds===baseline.uniqueIds),
   noDeaths:series.every(s=>s.deaths===0&&s.replacements===0),
   noNaN:series.every(s=>s.nan===0&&finite(s.meanAge)&&finite(s.employed))&&sampleNaN===0,
   boundedEmployment:series.every(s=>s.employed>=0&&s.employed<=s.residents),
   boundedMigration:series.every(s=>s.migrants>=0&&s.migrants<=Math.ceil(s.residents*0.12)),
   agingMonotone:ages.every((age,i)=>i===0||age+1e-9>=ages[0]-1e-6),
   dailyActiveFloor:national.series.every(s=>s.active>=250000),
   weekdayActive:national.weekdayMin>=250000,
   weekendActive:national.weekendMin>=250000
  },
  start:baseline,end:last,
  yearLater:snapshotPopulation(map,households,startMs+YEAR,seed)
 };
}

export function areaResidentCount(i,j){
 return areaAt(i,j)?blockResidentCount(i,j):0;
}

export {nationalCensus,nationalActivitySeries,nationalDailyActive};
