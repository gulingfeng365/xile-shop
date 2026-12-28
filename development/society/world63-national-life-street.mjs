// Authenticated district view of one completed model day. Only named
// aggregates and anonymous groups cross the boundary. The live scene,
// identities, unit rosters, bus seats and household receipts stay separate.
import {mealVisitRows} from './offline-district-cycle/national-meal-trips.mjs';
import {lifeMetrics,validLifeCounts,publicCounts} from './world63-national-life-closure.mjs';

const nat=n=>Number.isSafeInteger(n)&&n>=0;
const label=s=>typeof s==='string'&&s.length>0&&s.length<=140&&s.trim()===s&&!/[\u0000-\u001f]/.test(s);
const leg=x=>Array.isArray(x)&&x.length===5&&x.every((t,i)=>nat(t)&&t<=1440&&(!i||t>=x[i-1]));
const total=(list,key)=>list.reduce((n,r)=>n+r[key],0);

function readPlace(row,ids,district,day){
 if(!validLifeCounts(row,true)||row.day!==day||row.districtId!==district||!label(row.id)||!label(row.name)||
  !nat(row.shopWalk)||row.shopWalk<1||row.shopWalk>20||!nat(row.walkOnly)||row.walkOnly+row.busRiders!==row.worked||
  ![row.flows,row.rides,row.visits].every(Array.isArray))return null;
 const {id,name,districtId,shopWalk,walkOnly,bought,flows,rides,visits}=row;
 const rest=[];
 for(const f of flows){
  if(!Array.isArray(f)||f.length!==5)return null;
  const [start,end,walk,n,dest]=f;
  if(![480,540,600,660].includes(start)||!nat(end)||![240,480].includes(end-start)||
   !nat(walk)||walk<1||walk>120||!nat(n)||!n||n>row.worked||!ids.has(dest))return null;
  rest.push(n);
 }
 if(total(flows,3)!==row.worked)return null;
 for(const ride of rides){
  if(!Array.isArray(ride)||ride.length!==4)return null;
  const [i,n,out,back]=ride;
  if(!nat(i)||!flows[i]||!nat(n)||!n||n>rest[i]||flows[i][4]!==id||!leg(out)||!leg(back)||
   out[4]>flows[i][0]||back[0]!==flows[i][1])return null;
  rest[i]-=n;
 }
 if(total(rides,1)!==row.busRiders)return null;
 let previous=1079;
 for(const v of visits){
  if(!Array.isArray(v)||v.length!==2||!nat(v[0])||v[0]<=previous||v[0]>1380||
   !nat(v[1])||!v[1]||v[1]>row.shoppers)return null;
  previous=v[0];
 }
 if(total(visits,1)!==row.shoppers)return null;
 const mealVisits=mealVisitRows(row);
 if(row.mealVisits!==undefined&&!mealVisits)return null;
 return {id,name,districtId,day,...publicCounts(row),bought,walkOnly,shopWalk,flows,rides,visits,
  ...(mealVisits?{mealVisits}:{})};
}

export function readLifeStreet(data,expected,entry){
 if(data?.day!==expected.day||data.district!==expected.district||data.checkpoint!==entry.hash||
  !Array.isArray(data.places)||!data.places.length||data.places.length!==entry.settlements)return null;
 const ids=new Set(data.places.map(p=>p?.id));
 if(ids.size!==entry.settlements)return null;
 const rows=data.places.map(p=>readPlace(p,ids,expected.district,expected.day));
 if(rows.includes(null)||!lifeMetrics.every(k=>total(rows,k)===expected[k]))return null;
 return rows;
}
