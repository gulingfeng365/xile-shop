// A paid cover shift occupies an existing post only during its holder's
// rest day. It cannot create an appointment or replace the holder tomorrow.
import {attributes,eligible,preference,wage} from './national-careers.mjs';
import {child,senior,check,resting} from './national-roster.mjs';

const supply=[6,7,8,10],output=[12,16,32,24];
export {resting};

export function assignRelief({day,origin,book:b,careers:c,prior,cash,pressure,assignment,events,commitment,previousRelief}){
 const relief=previousRelief?.fill(0)??new Uint32Array(b.capacity);
 c.relief=relief;
 if(!prior||day<2)return 0;
 const target=prior.bought+prior.soldOut+(prior.sent??0);
 // First count the shifts needed for *recorded* unfilled shop orders and
 // exports. A warehouse surplus is not a reason to add another producer.
 const shortage=Math.max(0,target-prior.inventory-prior.produced);
 if(!shortage)return 0;
 const links=new Uint32Array(b.places.length*60),next=new Uint32Array(b.capacity);
 const left=output.map((rate,j)=>{
  // Some upstream stages already have spare throughput.
  const shifts=prior.tasks[supply[j]].reduce((x,y)=>x+y,0);
  return Math.max(0,Math.ceil((target-prior.inventory)/rate)-shifts);
 });
 if(!left.some(n=>n>0))return 0;
 for(let rank=0;rank<b.capacity;rank++){
  const s=b.sector[rank],j=supply.indexOf(s),holder=c.holders[rank]-1;
  if(j<0||!left[j]||holder<0||b.fixed[rank]||events[holder]||!resting(origin,holder,day))continue;
  const u=b.unit[rank];
  if(c.funds[u]<commitment[u])continue;
  const key=b.sites[rank]*60+s*5+b.role[rank];
  next[rank]=links[key];
  links[key]=rank+1;
 }
 // Each seeker can cover at most one local role. Prioritize households
 // that missed meals. Rotate equal cases instead of using the lowest ID.
 let covered=0;
 const order=new Uint8Array(cash.length);
 for(let h=0;h<cash.length;h++){
  const first=b.families[h],end=b.families[h+1];
  let days=0;
  for(let i=first;i<end;i++)days=Math.max(days,pressure[i]);
  order[h]=days>=7?3:days?2:cash[h]<(end-first)*18?1:0;
 }
 for(let priority=3;priority>=0;priority--){
  const start=(day+origin)%b.places.length;
  for(let z=0;z<b.places.length;z++){
   if(!left.some(n=>n>0))return covered;
   const k=(start+z)%b.places.length,{home,end}=b.places[k],length=end-home;
   const offset=(Math.imul(day+origin,2654435761)>>>0)%length;
   for(let n=0;n<length;n++){
    const h=home+(offset+n)%length;
    if(order[h]!==priority)continue;
    const first=b.families[h],size=b.families[h+1]-first;
    for(let j=0;j<size;j++){
     const i=first+(j+day)%size;
     if(assignment[i]!==-1||events[i]||b.flags[i]&(child|senior)||resting(origin,i,day))continue;
     const traits=attributes(i,c.experience[i],origin);
     let best=-1,score=-1,key=-1,group=-1;
     for(let g=0;g<supply.length;g++){
      if(!left[g])continue;
      const sector=supply[g];
      for(let role=4;role>=0;role--){
       const index=k*60+sector*5+role,rank=links[index]-1;
       if(rank<0||!eligible(traits,sector,role))continue;
       const value=wage(b,rank)+preference(traits,sector);
       if(value>score){
        best=rank;
        key=index;
        group=g;
        score=value;
       }
       break;
      }
     }
     if(best<0)continue;
     const shift=(c.holders[best]-1)%4;
     if(!b.commute.plan(k,b.sector[best],b.unit[best],shift,k).reachable)continue;
     check(!relief[best]&&b.sites[best]===k&&left[group]>0,'double-cover');
     links[key]=next[best];
     relief[best]=i+1;
     assignment[i]=best;
     left[group]--;
     covered++;
     break;
    }
   }
  }
 }
 return covered;
}
