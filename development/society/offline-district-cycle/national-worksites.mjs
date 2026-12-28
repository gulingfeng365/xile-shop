// Assign each *post* one duty catchment. A unit can cover multiple
// settlements. A later employee uses the same site as the previous one.
import links from '../../../design/world/rural-links.json' with {type:'json'};
import {districtCommute} from './national-commute.mjs';
import {check,restoreV3Ranks} from './national-roster.mjs';
const parents=rows=>new Map(rows.filter(l=>l.mode==='乡村道路').map(l=>[l.origin,l.destination]));

const nationalParents=parents(links);
export function planWorksites(d,book){
 const parent=d.roads?parents(d.roads):nationalParents;
 const commute=districtCommute(d),sites=new Uint16Array(book.capacity);
 const all=restoreV3Ranks(d,book,8);
 const index=new Map(d.places.map((p,k)=>[p.id,k]));
 // Only exchange equal numbers of posts between settlements. Geographic
 // quotas, company IDs, employees, wages and occupation do not change.
 const pass=d.places.map(()=>[]);
 for(const [k,{first}] of book.places.entries()){
  const p=d.places[k];
  for(let i=first;i<first+p.population;i++){
   const rank=all[i];
   if(rank<0)continue;
   sites[rank]=k;
   if(rank<book.posts&&!book.fixed[rank]&&book.sector[rank]!==10&&rank%8===0)pass[k].push(rank);
  }
 }
 for(const [k,p] of d.places.entries()){
  const n=index.get(parent.get(p.id));
  if(n===undefined)continue;
  const a=commute.plan(k,0,0,0,n),b=commute.plan(n,0,0,0,k);
  if(!a.reachable||!b.reachable||a.walkMinutes>75||b.walkMinutes>75)continue;
  const count=Math.min(pass[k].length,pass[n].length);
  for(let j=0;j<count;j++){
   sites[pass[k].pop()]=n;
   sites[pass[n].pop()]=k;
  }
 }
 const sizes=new Uint32Array(d.places.length);
 for(const k of sites)sizes[k]++;
 check(d.places.every((p,k)=>p.jobs===sizes[k]),'workplace-capacity');
 return {sites,commute};
}

// Time of return includes the second consecutive four-hour shift, if
// accepted. The two shifts still require only one outward and one home leg.
export function routeFor(book,origin,rank,i,double){
 const plan=book.commute.plan(origin,book.sector[rank],book.unit[rank],i%4,book.sites[rank]);
 if(!double||!plan.reachable)return plan;
 const extra=plan.end-plan.start;
 return {...plan,end:plan.end+extra,arrive:plan.arrive+extra};
}
