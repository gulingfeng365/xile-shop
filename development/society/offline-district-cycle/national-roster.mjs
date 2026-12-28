// The opening book is immutable. Settlement slots are coordinates *within
// this isolated projection*, never CID, title, or registered home keys.
import {markets,establishment} from '../../../site/city2d-employment.js';
import {jobAt} from '../../../site/city2d-jobs.js';

export const child=1, senior=2, employedFlag=4, workedFlag=8;
export const resting=(origin,i,day)=>(origin+i+day)%7===0;
export const sum=(rows,key)=>rows.reduce((s,r)=>s+r[key],0);
export function check(condition,reason='invalid-national-workday'){
 if(!condition)throw Error(reason);
}
export function upper(a,n){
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
function roleAt(rank,total){
 const pct=rank*100/total;
 return pct<35?0:pct<60?1:pct<80?2:pct<95?3:4;
}
const firstKeys=new Map();
for(const r of markets){
 const key=r.city*12+r.sector;
 if(!firstKeys.has(key))firstKeys.set(key,r.key);
}

// Preserve occupied/vacant ranks, employers and the role histogram from v3.
// A post has one holder at most. The five fixed positions per city and
// industry are reserved inside the baseline, never added on top of it.
function jobBook(d,legacyRoles){
 const rows=markets.filter(r=>r.id===d.district).sort((a,b)=>a.sector-b.sector);
 const posts=sum(rows,'workers'),capacity=sum(rows,'slots'),units=sum(rows,'units');
 check(rows.length===12&&posts===sum(d.places,'employed')&&posts>0&&capacity===sum(d.places,'jobs'));
 const sector=new Uint8Array(capacity),role=new Uint8Array(capacity);
 const unit=units<=65536?new Uint16Array(capacity):new Uint32Array(capacity);
 const seats=new Uint32Array(units),staff=new Uint32Array(units),unitSector=new Uint8Array(units);
 const fixed=new Uint8Array(capacity),firstUnit=[];
 let occupied=0,open=posts,u=0;
 for(const r of rows){
  const start=occupied,next=open;
  firstUnit.push(u);
  for(let n=0;n<r.units;n++,u++){
   const b=establishment(r.key,n);
   check(b.staff>=0&&b.staff<=b.slots);
   unitSector[u]=r.sector;
   seats[u]=b.slots;
   staff[u]=b.staff;
   for(let j=0;j<b.slots;j++){
    const current=j<b.staff,rank=current?occupied++:open++;
    sector[rank]=r.sector;
    role[rank]=current?roleAt(rank-start,r.workers):roleAt(rank-next,r.slots-r.workers);
    unit[rank]=u;
    if(current&&rank-start<5&&firstKeys.get(r.city*12+r.sector)===r.key)fixed[rank]=1;
   }
  }
  check(occupied-start===r.workers&&open-next===r.slots-r.workers);
  if(!legacyRoles&&fixed[start]){
   // The existing five civic seats are distinct functions at one unit.
   // Exchange labels with other occupied slots of the same market. Never
   // expand employment, draw on vacancies, or regrade a saved employee.
   check(unit[start]===unit[start+4]&&role[start+4]===0,'civic-unit-capacity');
   for(let j=1;j<5;j++){
    const source=role.indexOf(j,start+5);
    check(source>=start+5&&source<occupied,'civic-role-missing');
    role[start+j]=j;
    role[source]=0;
   }
  }
 }
 check(occupied===posts&&open===capacity&&u===units);
 return {rows,posts,capacity,units,sector,role,unit,fixed,firstUnit,seats,staff,unitSector};
}

// A household always stays together. Multiple single-person households
// can share dwelling space but keep separate wallets. Four residents is
// a projection bound, not an assertion of physical bed availability.
export function dwelling(p,h){
 const [singles,pairs,threes,fours]=p.sizes;
 const multi=pairs+threes+fours,other=p.housingUnits-multi;
 check(Number.isInteger(h)&&h>=0&&h<singles+multi&&other>=0&&4*p.housingUnits>=p.population);
 let unit;
 if(h>=singles)unit=h-singles;
 else if(h<4*other)unit=multi+h%other;
 else{
  const x=h-4*other;
  unit=x<2*pairs?Math.floor(x/2):pairs+x-2*pairs;
 }
 check(unit>=0&&unit<p.housingUnits);
 const [houses,low]=p.homes,perBlock=p.floors[1]*p.perFloor[1];
 let type=0,number=unit,level=1,door=1;
 if(unit>=houses){
  type=unit<houses+low*perBlock?1:2;
  const offset=unit-houses-(type===2?low*perBlock:0),perLevel=p.perFloor[type];
  number=Math.floor(offset/(perLevel*p.floors[type]));
  level=1+Math.floor(offset/perLevel)%p.floors[type];
  door=1+offset%perLevel;
 }
 check(number<p.homes[type]);
 return {model:true,settlement:p.id,unit:unit+1,type:['house','low-rise','high-rise'][type],
  building:number+1,level,door,tenure:null};
}

export function openingRoster(d,{legacyRoles=false}={}){
 const book=jobBook(d,legacyRoles),{posts,capacity}=book,step=stride(posts);
 const flags=new Uint8Array(d.population),assignment=new Int32Array(d.population).fill(-1);
 const households=d.places.reduce((s,p)=>s+p.sizes.reduce((a,b)=>a+b,0),0);
 const families=new Uint32Array(households+1),places=[];
 let i=0,worker=0,head=0;
 for(const p of d.places){
  const {population:n,adults,minor,retired,employed}=p;
  check([n,adults,minor,retired,employed,...p.sizes].every(v=>Number.isSafeInteger(v)&&v>=0));
  check(adults+minor+retired===n&&employed<=adults&&p.sizes.length===4&&p.jobs>=employed&&p.jobs<=adults);
  const first=i,home=head;
  for(let k=0;k<4;k++)for(let j=0;j<p.sizes[k];j++){
   families[head++]=i;
   i+=k+1;
  }
  check(i-first===n);
  const dependents=n-(head-home);
  check(dependents>=minor);
  let a=0,b=0,relative=0,nextHome=home,kids=0;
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
    }
    a++;
   }else{
    flags[first+j]=senior;
    b++;
   }
  }
  check(kids===minor&&a===adults&&b===retired);
  places.push({first,home,end:head});
 }
 check(i===d.population&&worker===posts&&head===households&&capacity<=d.population);
 families[head]=i;
 return {...book,assignment,flags,families,places};
}

// Only invoked for pre-existing v3 checkpoints. Preserve every job that
// was already taken before the change in policy, including v3 new hires.
export function restoreV3Ranks(d,book,day){
 const {assignment,posts,capacity,places,flags}=book,out=assignment.slice();
 const vacancies=capacity-posts,gap=stride(vacancies||1);
 let applicant=0;
 for(const [k,p] of d.places.entries()){
  let seeking=0,matched=0;
  const openings=p.jobs-p.employed,available=p.adults-p.employed;
  const intake=Math.floor(openings*Math.min(7,Math.max(0,day-1))/7);
  for(let i=places[k].first;i<places[k].first+p.population;i++){
   if(flags[i]!==0)continue;
   if(Math.floor(++seeking*openings/available)>matched){
    if(matched<intake)out[i]=posts+(applicant*gap)%vacancies;
    matched++;applicant++;
   }
  }
  check(matched===openings);
 }
 check(applicant===vacancies);
 return out;
}

export function postInfo(book,rank){
 if(rank===-1)return null;
 check(Number.isInteger(rank)&&rank>=0&&rank<book.capacity);
 const sector=book.sector[rank],role=book.role[rank],row=book.rows[sector];
 const n=book.unit[rank]-book.firstUnit[sector],workplace=establishment(row.key,n);
 return {rank,sector,role,unitIndex:n,initialVacancy:rank>=book.posts,reserved:!!book.fixed[rank],
  workplace,...jobAt(workplace,role)};
}
