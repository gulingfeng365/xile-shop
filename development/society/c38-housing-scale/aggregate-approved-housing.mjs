import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const n=x=>Number.isSafeInteger(x)&&x>=0;
// Only explicitly selected, audited district/whole-household source ranges.
// This does not admit anyone, generate identities, or change formal housing.
export function aggregateApprovedHousing(groups,{total,expectedPeople,expectedSelectionSha,sourceHash,cutoffWorldMs,readHousehold,iterateHouseholds}){
 if(!Array.isArray(groups)||!n(total)||total!==25000000||!n(expectedPeople)||expectedPeople<1||expectedPeople>total||
    !/^[a-f0-9]{64}$/.test(sourceHash)||sha(JSON.stringify(groups))!==expectedSelectionSha||!n(cutoffWorldMs)||typeof readHousehold!=='function'||typeof iterateHouseholds!=='function')throw Error('exact verified selection and source required');
 const selected=[],districts=new Map();
 for(const g of groups){
  if(!g||typeof g.district!=='string'||!Array.isArray(g.ranges)||!g.ranges.length||districts.has(g.district))throw Error('one verified selection per district required');
  districts.set(g.district,{district:g.district,people:0,households:0,bySize:{}});
  for(const r of g.ranges){if(!Array.isArray(r)||r.length!==2||!r.every(n)||r[0]<1||r[1]<r[0]||r[1]>total)throw Error('invalid source range');selected.push([...r,g.district]);}
 }
 selected.sort((a,b)=>a[0]-b[0]);let end=0,people=0;
 // Adjacent ranges of the same district may share a source household if
 // they are simply artifacts of the audited compression; merge only those.
 const merged=[];
 for(const r of selected){if(r[0]<=end)throw Error('source range overlap');end=r[1];const prior=merged.at(-1);if(prior&&prior[1]+1===r[0]&&prior[2]===r[2])prior[1]=r[1];else merged.push(r)}
 for(const [first,last,district] of merged){
  const a=readHousehold(first),b=readHousehold(last);
  if(!n(a)||!n(b)||first>1&&readHousehold(first-1)===a||last<total&&readHousehold(last+1)===b)throw Error('whole source household would split across domains');
  const d=districts.get(district);let current=null,count=0,expect=first;
  const flush=()=>{if(count<1||count>4)throw Error('unexpected historical source household size');d.households++;d.bySize[count]=(d.bySize[count]||0)+1;d.people+=count};
  for(const x of iterateHouseholds(first,last-first+1)){
   if(x.ordinal!==expect++||!n(x.householdIndex)||current!==null&&x.householdIndex<current)throw Error('source sequence mismatch');
   if(current!==null&&x.householdIndex!==current){flush();count=0}current=x.householdIndex;count++
  }
  if(expect!==last+1||current!==b)throw Error('range incomplete');flush();people+=last-first+1;
 }
 const rows=[...districts.values()].sort((a,b)=>a.district.localeCompare(b.district)),bySize={};
 for(const d of rows){if(Object.entries(d.bySize).reduce((a,[s,c])=>a+Number(s)*c,0)!==d.people||Object.values(d.bySize).reduce((a,b)=>a+b,0)!==d.households)throw Error('district conservation');for(const [s,c] of Object.entries(d.bySize))bySize[s]=(bySize[s]||0)+c}
 if(people!==expectedPeople||rows.reduce((a,d)=>a+d.people,0)!==people)throw Error('selection population mismatch');
 return {source:'verified-historical-c38-selected-households',sourceHash,selectionHash:expectedSelectionSha,cutoffWorldMs,people,households:rows.reduce((a,d)=>a+d.households,0),bySize,districts:rows,actualResidenceAssigned:false,sourceHouseholdsAreHistorical:true,formalHousingRights:null,addedPopulation:0,writes:0};
}
