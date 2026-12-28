// Regenerate the distribution from the money assigned to all households.
// This is an opening model audit, not an estimate of player bank assets.
import assert from 'node:assert/strict';
import {nationalLayout} from './national-layout.mjs';
import {incomeByDistrict} from './national-savings.mjs';
import {child,senior,employedFlag,openingRoster,resting} from './national-roster.mjs';
import {openingWallets,adultShare} from './national-wallets.mjs';
import {distributionStats,TARGET,groupOf} from '../world63-c38-income-distribution.mjs';

const add=(hist,x,n)=>hist.set(x,(hist.get(x)??0)+n);
const distribution=hist=>distributionStats([...hist].map(([income,people])=>({income,people})));
function counters(){
 return {people:0,households:0,adults:0,dependents:0,retired:0,employed:0,onRestDay:0,
  withoutJob:0,openingCash:0,minimumAdult:Infinity,maximumAdult:0,unfundedAdults:0,unfundedChildren:0};
}

export async function auditOpeningWallets(){
 const [layout,rows]=await Promise.all([nationalLayout(),incomeByDistrict()]);
 let origin=1;
 const income=new Map(),equivalentCash=new Map(),bands=Array(6).fill(0);
 const areas=[counters(),counters()],cities=new Set();
 for(const d of layout){
  const b=openingRoster(d),source=rows.get(d.district);
  cities.add(d.city);
  const actual=[source.rural,source.urban].map(r=>r.groups.map(()=>[0,0,0]));
  openingWallets(d,b,source,(h,side,band,size,adults,scale,eq,cash)=>{
   const area=areas[side],g=actual[side][band];
   g[0]+=size;g[1]++;g[2]+=Number(size===1);
   bands[groupOf(eq/100,TARGET.median)]+=size;
   assert.equal(groupOf(eq/100,TARGET.median),band);
   add(income,eq/100,size);
   add(equivalentCash,cash/scale,size);
   area.people+=size;area.households++;area.openingCash+=cash;
   let adult=0,balance=0;
   for(let i=b.families[h];i<b.families[h+1];i++){
    const flags=b.flags[i];
    if(flags&child){
     area.dependents++;
     if(cash<=0||adults===0)area.unfundedChildren++;
     continue;
    }
    const value=adultShare(cash,adults,adult++);
    balance+=value;
    if(value<=0)area.unfundedAdults++;
    area.minimumAdult=Math.min(area.minimumAdult,value);
    area.maximumAdult=Math.max(area.maximumAdult,value);
    area.adults++;
    if(flags&employedFlag){
     area.employed++;
     if(resting(origin,i,1))area.onRestDay++;
    }else if(flags&senior)area.retired++;
    else area.withoutJob++;
   }
   assert.equal(adult,adults);assert.equal(cash,balance);
  });
  for(const [side,src] of [source.rural,source.urban].entries())assert.deepEqual(actual[side],
   src.groups.map(g=>[g.people,g.households,g.singleHouseholds??0]),d.district);
  origin+=d.population;
 }
 const counts=counters();
 for(const k of Object.keys(counts))counts[k]=k==='minimumAdult'?Math.min(...areas.map(a=>a[k])):
  k==='maximumAdult'?Math.max(...areas.map(a=>a[k])):areas[0][k]+areas[1][k];
 const monthly=distribution(income),opening=distribution(equivalentCash);
 assert.deepEqual([cities.size,layout.length,counts.people,counts.households,counts.adults,counts.dependents,
  counts.employed,counts.retired,counts.unfundedAdults,counts.unfundedChildren],
  [63,296,25000000,13227834,19176433,5823567,11791445,2761857,0,0]);
 assert.equal(counts.adults,counts.employed+counts.retired+counts.withoutJob);
 for(const s of [monthly,opening])assert.ok(Math.abs(s.gini-TARGET.gini)<=.002&&Math.abs(s.s80s20-TARGET.s80s20)<=.025);
 return {formal:false,day:0,cities:cities.size,districts:layout.length,...counts,urban:areas[1],rural:areas[0],
  target:TARGET,modeledEquivalentIncome:monthly,openingEquivalentCash:opening,peopleByIncomeBand:bands};
}

if(import.meta.main)console.log(JSON.stringify(await auditOpeningWallets(),null,2));
