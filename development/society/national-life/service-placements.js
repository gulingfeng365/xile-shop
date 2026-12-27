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

// Prefer a site in the home district. Remaining capacity is shared within
// the city in distance order, using the same stable tie break on every run.
function byProximity(rows,edges){
 for(const e of edges)e.local=e.site.district===rows[e.i].district;
 return edges.sort((a,b)=>b.local-a.local||(a.d??Infinity)-(b.d??Infinity)||
   compare(rows[a.i].district,rows[b.i].district)||compare(a.site.id,b.site.id));
}

// First keep incumbents at their own school. A closure may force transfers.
// Only the residual quota can go to the existing FIFO queue. Nearest-site
// placement never changes queue priority or crosses a city/stage boundary.
export function placeStudents(rows,sites,stage,day,split,serve){
 const classes=rows.map(r=>r.stages[stage]),edges=[],previous=classes.map(c=>new Map((c.placements??[]).map(p=>[p.id,p.students])));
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
   const requested=previous.map((list,i)=>Math.min(old[i]-classes[i].retained,list.get(site.id)??0));
   const stayed=split(Math.min(site.capacity,total(requested)),requested);
   rows.forEach((r,i)=>{
     const d=distance(r.center,site);
     add(i,site,'retained',stayed[i],d);
     edges.push({i,site,d});
   });
 }
 byProximity(rows,edges);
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

// FIFO determines who is served before selecting a venue. Consume the
// resulting arrival-day batches in order and retain district and site totals.
export function placeVisits(rows,clinics,day,split,spare,batches){
 const edges=[],heads=rows.map(()=>0);
 for(const f of clinics){
   f.sameDay=0;f.fromQueue=0;f.waitDays=0;
   for(const [i,r] of rows.entries())edges.push({i,site:f,d:distance(r.center,f)});
 }
 for(const r of rows){
   const m=r.visits;
   m.fromQueue=r.treated-m.sameDay;
   m.placements=[];
   if(clinics.length===1){
     m.id=clinics[0].id;
     m.distanceKm=rounded(distance(r.center,clinics[0]));
   }
 }
 const remaining=rows.map(r=>r.treated);
 for(const {i,site,d} of byProximity(rows,edges)){
   const n=Math.min(remaining[i],site.capacity-site.used);
   if(!n)continue;
   const r=rows[i],p={id:site.id,distanceKm:rounded(d),treated:n,sameDay:0,fromQueue:0,waitDays:0};
   remaining[i]-=n;
   for(let needed=n;needed>0;){
     const b=batches[i][heads[i]];
     const amount=Math.min(needed,b.count);
     if(b.day===day)p.sameDay+=amount;
     else p.fromQueue+=amount;
     p.waitDays+=amount*(day-b.day);
     needed-=amount;b.count-=amount;
     if(!b.count)heads[i]++;
   }
   r.visits.placements.push(p);
   site.used+=n;
   site.sameDay+=p.sameDay;
   site.fromQueue+=p.fromQueue;
   site.waitDays+=p.waitDays;
   if(site.source==='verified')r.verifiedMedicalCapacity+=n;
 }
 const verifiedSpare=total(clinics,f=>f.source==='verified'?f.capacity-f.used:0);
 const reserved=split(verifiedSpare,spare);
 for(const [i,r] of rows.entries()){
   const m=r.visits;
   r.verifiedMedicalCapacity+=reserved[i];
   if(remaining[i]||heads[i]!==batches[i].length||total(m.byAge)!==r.treated||
      total(m.placements,p=>p.sameDay)!==m.sameDay||total(m.placements,p=>p.waitDays)!==m.waitDays)
     throw Error('门诊接诊数不守恒');
 }
 for(const site of clinics){
   if(site.sameDay+site.fromQueue!==site.used||site.used>site.capacity)throw Error('门诊网点接诊数不守恒');
   if(site.stock!==undefined){
     site.stockUsed=site.used;
     site.stockRemaining=site.stock-site.used;
     if(site.stockRemaining<0)throw Error('门诊接诊超出物资');
   }
 }
}
