// Assign district cohorts, never individual residents. Distances are from
// the district centre to the mapped block centre, not actual travel times.
import {pixelsPerKm,streetTop} from '../../../site/city2d-grid.js';
const total=(a,f=x=>x)=>a.reduce((n,x)=>n+f(x),0);
function distance(origin,site){
 if(!origin)return null;
 const x=(site.i*840+420)/pixelsPerKm,y=(streetTop(site.j)+220)/pixelsPerKm;
 return Math.hypot(origin[0]-x,origin[1]-y);
}
const compare=(a,b)=>a<b?-1:a>b?1:0;
const load=(f,kind,n)=>{f.used+=n;f[kind]+=n};
const rounded=d=>d===null?null:Math.round(d*10)/10;

// First keep incumbents at their own school. A closure may force transfers.
// Only the residual quota can go to the existing FIFO queue. Nearest-site
// placement never changes queue priority or crosses a city/stage boundary.
export function placeStudents(rows,sites,stage,day,split,serve){
 const classes=rows.map(r=>r.stages[stage]),edges=[],previous=classes.map(c=>c.placements??[]);
 const old=classes.map(c=>c.enrolled),counters=classes.map(()=>new Map());
 for(const c of classes){
   c.retained=0;c.transferred=0;c.admitted=0;c.displaced=0;
 }
 function add(i,site,kind,n,d){
   if(!n)return;
   const row=counters[i].get(site.id)??{id:site.id,distanceKm:rounded(d),students:0,retained:0,transferred:0,admitted:0};
   row.students+=n;row[kind]+=n;
   counters[i].set(site.id,row);
   classes[i][kind]+=n;
   load(site,kind,n);
 }
 for(const site of sites){
   site.retained=0;site.transferred=0;site.admitted=0;
   const requested=previous.map((list,i)=>Math.min(old[i]-classes[i].retained,list.find(a=>a.id===site.id)?.students??0));
   const stayed=split(Math.min(site.capacity,total(requested)),requested);
   rows.forEach((r,i)=>{
     const d=distance(r.center,site);
     add(i,site,'retained',stayed[i],d);
     edges.push({i,site,d});
   });
 }
 edges.sort((a,b)=>(a.d??Infinity)-(b.d??Infinity)||
   compare(rows[a.i].district,rows[b.i].district)||compare(a.site.id,b.site.id));
 function place(counts,kind){
   for(const {i,site,d} of edges){
     const n=Math.min(counts[i],site.capacity-site.used);
     if(n){add(i,site,kind,n,d);counts[i]-=n}
   }
   if(counts.some(n=>n!==0))throw Error('学段安排超过实际网点容量');
 }
 const free=()=>total(sites,f=>f.capacity-f.used);
 const moving=classes.map((c,i)=>old[i]-c.retained);
 place(split(Math.min(total(moving),free()),moving),'transferred');
 for(const [i,c] of classes.entries()){
   c.displaced=moving[i]-c.transferred;
   if(c.displaced)c.queue.push([day,[c.displaced]]);
 }
 const fresh=classes.map(()=>0);
 serve(classes.map(c=>c.queue),free(),(i,n)=>{fresh[i]+=n});
 place(fresh,'admitted');
 const spare=split(free(),classes.map(c=>c.demand));
 const unfilled=total(sites,f=>f.source==='verified'?f.capacity-f.used:0);
 const reserved=split(unfilled,spare);
 const verified=new Set(sites.filter(f=>f.source==='verified').map(f=>f.id));
 for(const [i,c] of classes.entries()){
   c.placements=Array.from(counters[i].values()).sort((a,b)=>compare(a.id,b.id));
   c.enrolled=c.retained+c.transferred+c.admitted;
   c.waiting=c.demand-c.enrolled;
   c.capacity=c.enrolled+spare[i];
   rows[i].verifiedSchoolCapacity+=reserved[i]+total(c.placements,p=>verified.has(p.id)?p.students:0);
   if(old[i]+c.admitted!==c.enrolled+c.displaced||c.waiting<0)throw Error('学段人数不守恒');
 }
}

// Each mapped city currently has one central hospital. Attribute observed
// completions, including the treatment of older queue entries, to that site.
export function placeVisits(rows,clinics){
 if(clinics.length!==1)throw Error('需要核对城市门诊网点');
 const site=clinics[0];
 site.sameDay=0;site.fromQueue=0;site.waitDays=0;
 for(const r of rows){
   const m=r.visits;
   m.id=site.id;m.distanceKm=rounded(distance(r.center,site));
   m.fromQueue=r.treated-m.sameDay;
   site.sameDay+=m.sameDay;
   site.fromQueue+=m.fromQueue;
   site.waitDays+=m.waitDays;
   if(total(m.byAge)!==r.treated||m.fromQueue<0)throw Error('门诊接诊数不守恒');
 }
 if(site.sameDay+site.fromQueue!==site.used)throw Error('门诊网点接诊数不守恒');
 if(site.stock!==undefined){
   site.stockUsed=site.used;
   site.stockRemaining=site.stock-site.used;
   if(site.stockRemaining<0)throw Error('门诊接诊超出物资');
 }
}
