// Offline aggregate only. The caller supplies an already verified historical
// C38 private source adapter returning ordinal + householdIndex only. NEVER
// sends personal PNs, DOBs, household IDs, or individual records to output.
import {createHash} from 'node:crypto';
const N=25000000,firstBatch=600000,n=x=>Number.isSafeInteger(x)&&x>=0;
const digest=s=>createHash('sha256').update(s).digest('hex');
export function aggregateC38FirstBatchHousing(plan,{readHousehold,iterateHouseholds,sourceHash,allocationHash,cutoffWorldMs}={}){
 if(plan?.format!=='c38-world63-approved-allocation-v1'||plan.population!==N||plan.admitted!==firstBatch||!Array.isArray(plan.groups)||plan.groups.length!==592||
  typeof readHousehold!=='function'||typeof iterateHouseholds!=='function'||!/^[a-f0-9]{64}$/.test(sourceHash)||digest(JSON.stringify(plan))!==allocationHash||!n(cutoffWorldMs))throw Error('verified C38 allocation/source required');
 const all=[],districtMap=new Map();
 for(const g of plan.groups){
  if(typeof g.originDistrict!=='string'||typeof g.admitted!=='boolean'||!Array.isArray(g.sourceRanges)||!g.sourceRanges.length)throw Error('invalid source range');
  const id=g.originDistrict;
  if(!districtMap.has(id))districtMap.set(id,{district:id,people:0,households:0,bySize:{}});
  for(const r of g.sourceRanges){if(!Array.isArray(r)||r.length!==2||!r.every(n)||r[0]<1||r[1]<r[0]||r[1]>N)throw Error('invalid range');
   all.push([r[0],r[1],id,g.admitted])}
 }
 all.sort((a,b)=>a[0]-b[0]);let cursor=1,total=0;
 for(const [a,b,id,admitted] of all){
  if(a!==cursor)throw Error('coverage gap or overlap');cursor=b+1;if(!admitted)continue;
  const head=readHousehold(a),tail=readHousehold(b);if(!n(head)||!n(tail)||a>1&&readHousehold(a-1)===head||b<N&&readHousehold(b+1)===tail)throw Error('source household split');
  let current=null,count=0,expect=a;const d=districtMap.get(id);
  const add=()=>{if(count<1||count>12)throw Error('unsupported whole household');d.households++;d.bySize[count]=(d.bySize[count]||0)+1;d.people+=count;};
  for(const r of iterateHouseholds(a,b-a+1)){
   if(r?.ordinal!==expect++||!n(r.householdIndex)||r.householdIndex<current)throw Error('source ordinal/household sequence mismatch');
   if(current!==null&&r.householdIndex!==current){add();count=0}
   current=r.householdIndex;count++;
  }
  if(expect!==b+1||current!==tail)throw Error('whole source range incomplete');add();total+=b-a+1;
 }
 if(cursor!==N+1||total!==firstBatch||districtMap.size!==296)throw Error('first batch scope mismatch');
 const districts=[...districtMap.values()].sort((a,b)=>a.district.localeCompare(b.district)),bySize={};
 for(const d of districts){if(Object.entries(d.bySize).reduce((n,[s,c])=>n+Number(s)*c,0)!==d.people||Object.values(d.bySize).reduce((a,b)=>a+b,0)!==d.households)throw Error('district household conservation');for(const [s,c]of Object.entries(d.bySize))bySize[s]=(bySize[s]||0)+c;}
 return {source:'verified-historical-c38-catalog-aggregate',sourceHash,allocationHash,cutoffWorldMs,scope:'first-600000-approved-source-ranges',people:total,households:districts.reduce((a,d)=>a+d.households,0),bySize,districts,actualResidenceAssigned:false,formalHousingRights:null,sourceHouseholdsAreHistorical:true,addedPopulation:0,writes:0};
}
