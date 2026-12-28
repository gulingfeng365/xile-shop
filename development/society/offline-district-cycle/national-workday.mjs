// Isolated census simulation. A slot belongs only to this layout, never a CID,
// a generated-index household, a real bank account or an appointment.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {industries,shiftMs} from '../../../site/city2d-jobs.js';
import {markets,establishment} from '../../../site/city2d-employment.js';
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';

const countKeys=['population','households','minor','retired','workingAge','employed','hired','newHires','worked','commuteLegs',
 'earned','spent','produced','bought','fedPeople','unmet','unaffordable','soldOut','hungry','cash','inventory','businessCash'];
const sum=(rows,key)=>rows.reduce((s,r)=>s+r[key],0);
function check(condition){if(!condition)throw Error('invalid-national-workday')}
function hash(...parts){
 const h=createHash('sha256');
 for(const p of parts)h.update(p);
 return h.digest('hex');
}
const employedFlag=4,workedFlag=8,child=1,senior=2;
const mealPrice=18;
const rowsFor=d=>markets.filter(r=>r.id===d.district).sort((a,b)=>a.sector-b.sector);
function jobTable(rows,vacant=false){
 const units=[],ends=[];
 let total=0;
 for(const r of rows){
  const start=total;
  for(let n=0;n<r.units;n++){
   const u=establishment(r.key,n);
   check(u.staff>=0&&u.staff<=u.slots);
   total+=vacant?u.slots-u.staff:u.staff;
   units.push(total);
  }
  check(total-start===(vacant?r.slots-r.workers:r.workers));
  ends.push(total);
 }
 return {units,ends};
}
function upper(a,n){
 let i=0,j=a.length;
 while(i<j){const mid=(i+j)>>>1;if(a[mid]<=n)i=mid+1;else j=mid}
 return i;
}
function stride(n){
 let step=7919;
 for(;;step+=2){
  let a=step,b=n;
  while(b)[a,b]=[b,a%b];
  if(a===1)return step;
 }
}
// Distribute age classes evenly within each locality. Only working-age
// slots can occupy a post. Each occupied post occurs exactly once.
function roster(d,day){
 const rows=rowsFor(d),jobs=jobTable(rows),posts=jobs.ends.at(-1),step=stride(posts);
 check(rows.length===12&&posts===sum(d.places,'employed')&&posts>0);
 const open=jobTable(rows,true),vacancies=open.ends.at(-1),gap=stride(vacancies||1);
 check(posts+vacancies===sum(d.places,'jobs'));
 const flags=Buffer.alloc(d.population),assignment=new Int32Array(d.population).fill(-1);
 const families=[],places=[];
 let i=0,worker=0,applicant=0;
 for(const p of d.places){
  const {population:n,adults,minor,retired,employed}=p;
  check([n,adults,minor,retired,employed,...p.sizes].every(v=>Number.isSafeInteger(v)&&v>=0));
  check(adults+minor+retired===n&&employed<=adults&&p.sizes.length===4);
  const first=i,home=families.length;
  for(let k=0;k<4;k++)for(let j=0;j<p.sizes[k];j++){
   families.push(i);
   i+=k+1;
  }
  check(i-first===n);
  // Fill the original vacancies in seven daily cohorts. Existing
  // workers keep their unit and role. Applicants cannot displace them.
  check(p.jobs>=employed&&p.jobs<=adults);
  const openings=p.jobs-employed;
  const intake=t=>Math.floor(openings*Math.min(7,Math.max(0,t-1))/7);
  // Reserve a non-minor in each home, without asserting guardianship.
  const dependents=n-(families.length-home);
  check(dependents>=minor);
  let a=0,b=0,seeking=0,matched=0,relative=0,nextHome=home,kids=0;
  for(let j=0;j<n;j++){
   if(first+j===families[nextHome])nextHome++;
   else if(Math.floor(++relative*minor/dependents)>kids){
    flags[first+j]=child;
    kids++;
    continue;
   }
   if(Math.floor((j+1-kids)*adults/(n-minor))>a){
    if(Math.floor((a+1)*employed/adults)>Math.floor(a*employed/adults)){
     flags[first+j]=employedFlag;
     assignment[first+j]=(worker++*step)%posts;
    }else if(Math.floor(++seeking*openings/(adults-employed))>matched){
     if(matched<intake(day)){
      flags[first+j]=employedFlag;
      assignment[first+j]=posts+(applicant*gap)%vacancies;
     }
     matched++;
     applicant++;
    }
    a++;
   }else{
    flags[first+j]=senior;
    b++;
   }
  }
  check(kids===minor&&a===adults&&b===retired&&matched===openings);
  places.push({first,home,end:families.length,hired:intake(day),newHires:intake(day)-intake(day-1)});
 }
 check(i===d.population&&worker===posts&&applicant===vacancies);
 families.push(i);
 return {rows,jobs,open,assignment,flags,families,places,posts};
}
function roleAt(rank,sector,ends){
 const start=sector?ends[sector-1]:0;
 const pct=(rank-start)*100/(ends[sector]-start);
 return pct<35?0:pct<60?1:pct<80?2:pct<95?3:4;
}
function summary(p){
 const {id,name,cityId,districtId,center,population,employed,minor,retired}=p;
 return {id,name,cityId,districtId,center,population,employed,minor,retired,workingAge:p.adults,
  households:p.sizes.reduce((a,b)=>a+b),worked:0,commuteLegs:0,earned:0,spent:0,bought:0,
  fedPeople:0,unmet:0,unaffordable:0,soldOut:0,hungry:0,cash:0,shifts:[0,0,0,0]};
}
function simulate(d,day,old){
 const {flags,families,places,assignment,jobs,open,posts}=roster(d,day);
 const cash=old?new Float64Array(old.cash.slice().buffer,0,families.length-1):new Float64Array(families.length-1);
 const pressure=old?Buffer.from(old.pressure):Buffer.alloc(d.population);
 const reports=d.places.map(summary),tasks=industries.map(()=>[0,0,0,0,0]);
 let funds=old?.report.businessCash??posts*20*44;
 let stock=old?.report.inventory??0;
 const opening=funds+(old?.report.cash??0);
 // Morning walk, four-hour duty, credit once on completion, walk home.
 for(const [k,{home,end}] of places.entries()){
  const r=reports[k];
  r.hired=places[k].hired;
  r.newHires=places[k].newHires;
  for(let h=home;h<end;h++)for(let i=families[h];i<families[h+1];i++){
   const rank=assignment[i];
   if(rank<0)continue;
   const {ends}=rank>=posts?open:jobs,local=rank>=posts?rank-posts:rank;
   const sector=upper(ends,local),role=roleAt(local,sector,ends);
   const pay=industries[sector].jobs[role].pay;
   if(funds<pay)continue;
   funds-=pay;
   cash[h]+=pay;
   tasks[sector][role]++;
   flags[i]|=workedFlag;
   r.worked++;
   r.shifts[i%4]++;
   r.commuteLegs+=2;
   r.earned+=pay;
  }
 }
 // District production is bounded by every stage of the same day's chain.
 const capacity=s=>tasks[s].reduce((a,b)=>a+b);
 const produced=Math.min(capacity(10)*24,capacity(8)*32,capacity(7)*16,capacity(6)*12);
 stock+=produced;
 // Rotate locality and household priority. Share the first round before
 // second portions. Yesterday's shortfall raises priority within a home.
 for(let j=0;j<places.length;j++){
  const k=(j+day-1)%places.length,{home,end}=places[k],r=reports[k];
  for(let z=0;z<end-home;z++){
   const h=home+(z+day-1)%(end-home),first=families[h],size=families[h+1]-first;
   let start=(day-1)%size;
   for(let t=0;t<size;t++)if(pressure[first+t]>pressure[first+start])start=t;
   for(let round=0;round<2;round++)for(let t=0;t<size;t++){
    const i=first+(start+t)%size;
    if(round&&flags[i]&child)continue;
    if(cash[h]<mealPrice){r.unmet++;r.unaffordable++;continue}
    if(!stock){r.unmet++;r.soldOut++;continue}
    stock--;
    funds+=mealPrice;
    cash[h]-=mealPrice;
    flags[i]+=16;
    r.spent+=mealPrice;
    r.bought++;
   }
   for(let i=first;i<first+size;i++){
    const meals=flags[i]>>4;
    if(meals)r.fedPeople++;
    else r.hungry++;
    pressure[i]=meals?0:Math.min(255,pressure[i]+1);
   }
   r.cash+=cash[h];
  }
 }
 const report={district:d.district,city:d.city,day,tasks,places:reports};
 for(const key of countKeys)if(!['inventory','businessCash','produced'].includes(key))report[key]=sum(reports,key);
 Object.assign(report,{inventory:stock,businessCash:funds,produced});
 check(report.cash+funds===opening&&report.unmet+report.bought===2*d.population-report.minor&&
  report.hungry+report.fedPeople===d.population&&report.worked*2===report.commuteLegs);
 return {report,flags,pressure,cash:Buffer.from(cash.buffer)};
}

function digest(row){return hash(String(row.day),row.body,row.flags,row.pressure,row.cash)}
function decode(row){
 if(!row)return null;
 check(row.digest===digest(row));
 const report=JSON.parse(row.body);
 check(report.day===row.day&&row.cash.length===report.households*8&&row.flags.length===report.population&&
  row.pressure.length===report.population);
 return {...row,report};
}
export async function openNationalWorkday(file){
 const {nationalLayout}=await import('./national-layout.mjs');
 const layout=await nationalLayout(),index=populationIndexInfo().districts;
 check(markets.length===3552&&layout.length===296);
 const version=hash('c38-local-day-v3',JSON.stringify(layout),JSON.stringify(markets),JSON.stringify(industries));
 const db=new DatabaseSync(file);
 try{
  db.exec(`PRAGMA busy_timeout=5000;
   CREATE TABLE IF NOT EXISTS local_census_version(id INTEGER PRIMARY KEY CHECK(id=1),version TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS local_census_day(district TEXT PRIMARY KEY,day INTEGER NOT NULL,
    body TEXT NOT NULL,flags BLOB NOT NULL,pressure BLOB NOT NULL,cash BLOB NOT NULL,digest TEXT NOT NULL);`);
  db.prepare('INSERT OR IGNORE INTO local_census_version VALUES(1,?)').run(version);
  check(db.prepare('SELECT version FROM local_census_version').get().version===version);
  const read=db.prepare('SELECT * FROM local_census_day WHERE district=?');
  const save=db.prepare(`INSERT INTO local_census_day VALUES(?,?,?,?,?,?,?)
   ON CONFLICT(district) DO UPDATE SET day=excluded.day,body=excluded.body,flags=excluded.flags,
    pressure=excluded.pressure,cash=excluded.cash,digest=excluded.digest
   WHERE local_census_day.day=excluded.day-1 AND local_census_day.digest=?`);
  function advance(day,limit=296){
   check(Number.isSafeInteger(day)&&day>=1&&Number.isInteger(limit)&&limit>0);
   const heads=new Map(db.prepare('SELECT district,day FROM local_census_day').all().map(r=>[r.district,r.day]));
   check(layout.every(d=>[day-1,day].includes(heads.get(d.district)??0)));
   let processed=0;
   for(const d of layout){
    if(heads.get(d.district)===day)continue;
    const old=decode(read.get(d.district));
    check((old?.day??0)===day-1);
    const {report,flags,pressure,cash}=simulate(d,day,old);
    const body=JSON.stringify(report);
    const result=save.run(d.district,day,body,flags,pressure,cash,digest({day,body,flags,pressure,cash}),old?.digest??'');
    check(result.changes===1);
    if(++processed===limit)break;
   }
   return processed;
  }
  function snapshot(day){
   db.exec('BEGIN');
   try{
    const reports=[];
    for(const d of layout){
     const state=decode(read.get(d.district));
     if(state?.day!==day)continue;
     check(state.report.district===d.district&&state.report.population===d.population);
     reports.push(state.report);
    }
    const places=reports.flatMap(r=>r.places);
    const totals={formal:false,day,complete:reports.length===296,cities:new Set(reports.map(r=>r.city)).size,
     districts:reports.length,settlements:places.length};
    for(const key of countKeys)totals[key]=sum(reports,key);
    totals.pending=25000000-totals.population;
    return {totals,places,reports};
   }finally{db.exec('ROLLBACK')}
  }
  function resident(slot,minute){
   check(Number.isInteger(slot)&&slot>=1&&slot<=25000000&&Number.isInteger(minute)&&minute>=0&&minute<1440);
   const k=index.findIndex(d=>d.ordinalLast>=slot),d=layout[k],i=slot-index[k].ordinalFirst;
   const state=decode(read.get(d.district));
   if(!state)return null;
   const {families,assignment,jobs,open,posts,rows,places}=roster(d,state.day);
   const h=upper(families,i)-1,place=d.places[places.findIndex(p=>p.end>h)];
   const rank=assignment[i],flags=state.flags[i],worked=!!(flags&workedFlag);
   let job=null,activity=flags&child?'study':flags&senior?'retired':'seeking';
   if(minute<480||minute>=960)activity='home';
   if(rank>=0){
    const {ends,units}=rank>=posts?open:jobs,local=rank>=posts?rank-posts:rank;
   const sector=upper(ends,local),role=roleAt(local,sector,ends);
    const unit=upper(units,local)-sum(rows.slice(0,sector),'units');
    const start=480+60*(i%4),end=start+shiftMs/60000;
    job={sector,role,initialVacancy:rank>=posts,workplace:establishment(rows[sector].key,unit),...industries[sector].jobs[role],start,end};
    activity=!worked?'cancelled':minute<start-30?'home':minute<start?'outbound':
     minute<end?'working':minute<end+30?'returning':'home';
   }
   if(minute>=1080&&minute<1140&&(flags>>4))activity='shopping';
   return {formal:false,ageGroup:flags&child?'minor':flags&senior?'retired':'workingAge',day:state.day,slot,place:place.id,householdFirst:index[k].ordinalFirst+families[h],
    members:families[h+1]-families[h],closingCash:new DataView(state.cash.buffer,state.cash.byteOffset).getFloat64(8*h,true),
    job,activity,worked,meals:flags>>4,daysWithoutFood:state.pressure[i]};
  }
  return {advance,snapshot,resident,close:()=>db.close()};
 }catch(e){db.close();throw e}
}

if(import.meta.main){
 const [, ,file,target,html]=process.argv;
 check(file&&Number.isSafeInteger(+target)&&+target>0);
 const run=await openNationalWorkday(file);
 try{
  run.advance(+target);
  const {totals,places}=run.snapshot(+target);
  console.log(JSON.stringify(totals));
  if(html&&totals.complete){
   const {streetHtml}=await import('./national-street.mjs');
   writeFileSync(html,streetHtml(places),{flag:'wx'});
  }
 }finally{run.close()}
}
