// A paid cover shift occupies an existing post only during its holder's
// rest day. It cannot create an appointment or replace the holder tomorrow.
import {attributes,eligible,preference,wage} from './national-careers.mjs';
import {child,senior,check,resting} from './national-roster.mjs';

const supply=[6,7,8,10],output=[12,16,32,24];
export {resting};

// Checkout support and production cover are mutually exclusive in a
// district-day. A joint pair is one checkout. A support shift consumes
// twelve distinct local checkouts across ALL roles, even if the customer
// bought multiple packs. Daily totals never carry over as new orders.
function retailLimits(prior){
 if(!prior.inventory||!prior.places?.length||prior.jointPacks===undefined)return;
 const local=Uint32Array.from(prior.places,p=>Math.max(0,Math.floor(Math.min(p.bought,p.shoppers-p.jointPacks)/12)));
 if(!local.some(Boolean))return;
 const cases=[0,prior.shoppers-prior.jointPacks,prior.produced,prior.bought,prior.bought];
 // Till reconciliation, flour acceptance, shelf work and sales accounting.
 const roles=cases.map((n,j)=>Math.max(0,Math.floor(n/12)-prior.tasks[6][j]));
 if(roles.some(Boolean))return {local,roles};
}

export function assignRelief({day,origin,book:b,careers:c,prior,cash,pressure,assignment,events,commitment,
 previousRelief,rankLinks,support}){
 const relief=previousRelief?.fill(0)??new Uint32Array(b.capacity);
 c.relief=relief;
 if(support)support.retailSupport=0;
 if(!prior||day<2)return 0;
 const target=prior.bought+(prior.kitchenPacks??0)+prior.soldOut+(prior.sent??0);
 // First count the shifts needed for *recorded* unfilled shop orders and
 // exports. A warehouse surplus is not a reason to add another producer.
 const shortage=Math.max(0,target-prior.inventory-prior.produced);
 const service=!shortage&&support&&retailLimits(prior);
 if(!shortage&&!service)return 0;
 const links=new Uint32Array(b.places.length*60),next=rankLinks??new Uint32Array(b.capacity);
 const budget=service&&c.revenue.slice(),offered=service&&new Uint32Array(b.places.length);
 const left=output.map((rate,j)=>{
  if(service)return j===0?service.roles.reduce((a,n)=>a+n):0;
  // Some upstream stages already have spare throughput.
  const shifts=prior.tasks[supply[j]].reduce((x,y)=>x+y,0)-(j===0?prior.retailSupport??0:0);
  return Math.max(0,Math.ceil((target-prior.inventory)/rate)-shifts);
 });
 if(!left.some(n=>n>0))return 0;
 for(let rank=0;rank<b.capacity;rank++){
  const s=b.sector[rank],j=supply.indexOf(s),holder=c.holders[rank]-1;
  if(j<0||!left[j]||holder<0||b.fixed[rank]||events[holder]||!resting(origin,holder,day))continue;
  const u=b.unit[rank];
  if(c.funds[u]<commitment[u])continue;
  if(service){
   // Protect seven full days at the maximum double shift. Do not post
   // more cover wages than this employer actually took in yesterday.
   if(!service.local[b.sites[rank]]||!service.roles[b.role[rank]]||
    c.funds[u]<7*40*b.seats[u]||budget[u]<wage(b,rank))continue;
   budget[u]-=wage(b,rank);
   offered[b.sites[rank]]++;
  }
  const key=b.sites[rank]*60+s*5+b.role[rank];
  next[rank]=links[key];
  links[key]=rank+1;
 }
 if(service){
  // Avoid visiting every seeker after the last local post was taken.
  if(!offered.some(Boolean))return 0;
  for(let k=0;k<offered.length;k++)service.local[k]=Math.min(service.local[k],offered[k]);
 }
 // Each seeker can cover at most one local role. Prioritize households
 // that missed meals. Rotate equal cases instead of using the lowest ID.
 let covered=0;
 const order=new Uint8Array(cash.length);
 for(let h=0;h<cash.length;h++){
  const first=b.families[h],end=b.families[h+1];
  let days=0;
  for(let i=first;i<end;i++)days=Math.max(days,pressure[i]);
  if(service){
   order[h]=255;
   if(!days||cash[h]>=15)continue;
   let held=false;
   for(let i=first;i<end;i++)if(assignment[i]>=0)held=true;
   if(!held)order[h]=days>=5?3:days>=3?2:days===2?1:0;
   continue;
  }
  order[h]=days>=7?3:days?2:cash[h]<(end-first)*18?1:0;
 }
 for(let priority=3;priority>=0;priority--){
  const start=(day+origin)%b.places.length;
  for(let z=0;z<b.places.length;z++){
   if(!left.some(n=>n>0))return covered;
   const k=(start+z)%b.places.length,{home,end}=b.places[k],length=end-home;
   const offset=(Math.imul(day+origin,2654435761)>>>0)%length;
   for(let n=0;n<length;n++){
    if(service&&!service.local[k])break;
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
       if(rank<0||(service&&!service.roles[role])||!eligible(traits,sector,role))continue;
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
     if(service){
      service.local[k]--;
      service.roles[b.role[best]]--;
      support.retailSupport++;
     }
     covered++;
     break;
    }
   }
  }
 }
 return covered;
}
