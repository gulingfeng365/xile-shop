// Reconcile anonymous, aggregate C38 planning counts to the sealed physical
// stock. There are no names, household records, leases or occupancy claims.
// An ordinal is local to a settlement, design band and size in this revision.
import {buildingPrefix,unitId} from '../../../site/city2d-map-contract.js';

const count=n=>Number.isSafeInteger(n)&&n>=0;
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const grade=k=>k>>2,size=k=>k%4+1,bin=g=>g.grade*4+g.householdSize-1;
const bins=24,empty=()=>Array(bins).fill(0);
const fits=(d,s)=>grade(s)>=grade(d)&&size(s)>=size(d);

// Usually each design has an exact destination. Some indivisible old blocks
// took the largest grade and size of several cohorts. Find the remaining
// integral matching without relaxing either requirement. A simple greedy
// choice can strand a larger household that needs a scarce larger flat.
export function fitProfiles(mix,available){
  check(available.length===bins&&available.every(count),'invalid housing supply');
  const families=empty(),need=empty(),left=available.slice(),matrix=empty().map(empty);
  for(const g of mix){
    const k=bin(g);
    check(count(g.grade)&&g.grade<6&&count(g.householdSize)&&g.householdSize>=1&&g.householdSize<=4&&
      count(g.households)&&count(g.remaining)&&g.remaining>=g.households&&g.households>0&&!need[k],
      'invalid housing demand');
    families[k]=g.households;need[k]=g.remaining;
    const direct=Math.min(need[k],left[k]);
    matrix[k][k]=direct;left[k]-=direct;need[k]-=direct;
  }
  function assign(d,n,used){
    for(let s=d+1;s<bins;s++){
      if(!fits(d,s)||used[s]||!available[s])continue;
      used[s]=true;
      if(left[s]){
        const take=Math.min(n,left[s]);
        matrix[d][s]+=take;left[s]-=take;
        return take;
      }
      for(let i=0;i<s;i++)if(matrix[i][s]){
        const take=assign(i,Math.min(n,matrix[i][s]),used);
        if(take){matrix[i][s]-=take;matrix[d][s]+=take;return take}
      }
    }
    return 0;
  }
  for(let d=bins-1;d>=0;d--)while(need[d]){
    const take=assign(d,need[d],empty());
    check(take>0,'missing adequate dwelling for income and size');
    need[d]-=take;
  }
  return {families,matrix,surplus:left};
}

// Each address is visited exactly once. New serials and old building IDs
// are disjoint. The inspected design has already proved all its room keys
// distinct. Keep at most one settlement's inventory in memory.
export function pairSettlement(shard,place,demand,proofs,visit){
  check(demand.settlement.id===place.id&&demand.settlement.districtId===shard.district&&
    demand.settlement.kind===place.kind,'misplaced housing quota');
  const prefix=buildingPrefix(place.id),stock=empty().map(()=>[]),available=empty(),old=new Set();
  let serial=1,buildings=0;
  for(const r of place.blocks){
    check(r[7]===serial,'duplicate or missing building serial');
    for(const row of [r[5],r[6]])for(const code of row){
      const previous=code<0?shard.legacy[-code-1]:null;
      const index=code<0?previous?.[1]:code,spec=shard.specs[index];
      check(spec,'unknown physical design');
      const door=previous?previous[0]:prefix+(serial++).toString(36);
      if(previous){
        check(!old.has(door)&&!door.startsWith('xlb-')&&!door.includes('#'),'duplicate old dwelling door');
        old.add(door);
      }
      if(spec.kind!=='housing')continue;
      const k=bin(spec),proof=proofs[index];
      check(proof?.units.length===spec.units,'missing physical dwelling proof');
      stock[k].push({door,spec,proof,legacy:!!previous});
      available[k]+=spec.units;
      buildings++;
    }
  }
  check(place.highWater===serial-1,'incomplete serial inventory');
  const {families,matrix,surplus}=fitProfiles(demand.mix,available);
  const seen=empty();
  let units=0,households=0,people=0,reserves=0,excess=0,upgrades=0;
  for(const [s,list] of stock.entries()){
    if(!list.length)continue;
    const queue=[s,...matrix.map((_,i)=>i).filter(i=>i!==s)].filter(i=>matrix[i][s]>0);
    let i=0;
    for(const building of list)for(const flat of building.proof.units){
      const {door,spec}=building;
      const home=flat.room===null?door:unitId(door,flat.room);
      check(flat.room!==null||door==='home'&&spec.unnumbered,'invalid unnumbered dwelling');
      const d=queue[i];
      let kind='retainedSurplus',ordinal=null;
      if(d!=null){
        check(fits(d,s)&&flat.beds>=size(d),'household does not fit');
        if(--matrix[d][s]===0)i++;
        ordinal=++seen[d];
        if(ordinal<=families[d]){
          kind='projected';
          households++;people+=size(d);
          if(d!==s)upgrades++;
        }else {kind='reserve';reserves++}
      }else {surplus[s]--;excess++}
      if(visit)visit(building,flat,home,kind,d==null?null:grade(d),d==null?null:size(d),ordinal);
      units++;
    }
    check(i===queue.length&&surplus[s]===0,'incorrect dwelling bucket');
  }
  check(demand.mix.every(g=>seen[bin(g)]===g.remaining)&&households===demand.households&&
    people===demand.settlement.population&&households+reserves===demand.targetUnits&&
    units===demand.targetUnits+excess,'unpaired settlement household');
  return {buildings,units,households,people,reserves,retainedSurplus:excess,upgrades};
}
