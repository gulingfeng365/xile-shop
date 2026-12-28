
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {makeBulkGroupPlan} from './world63-pop-bulk-scheduler.mjs';
export const nationalQualificationTarget=600000,previousRequired=32256,nationalNewTarget=nationalQualificationTarget-previousRequired;
export const nationalJobId='owner-c38-formal-bulk-20261227-national600k-v2';
// Exact previously approved formal ranges, not evidence that #959 is complete.
// A new tranche cannot start until current real receipts prove all old windows.
export const previousWindows=Object.freeze([["YD-BC-01-D01",1,512],["YD-XL-XLC-D05",17630001,17630512],["YD-YL-05-D04",24990237,24990748],["YD-BC-01-D01",4097,5632],["YD-CG-01-D01",954097,955632],["YD-CG-02-D01",2504097,2505632],["YD-CG-03-D01",3024097,3025632],["YD-FY-01-D01",4004097,4005632],["YD-HT-01-D01",5614097,5615632],["YD-HT-02-D01",7214097,7215632],["YD-HT-03-D01",7714097,7715632],["YD-JC-01-D01",8634097,8635632],["YD-JC-02-D01",9584097,9585632],["YD-JC-03-D01",10054097,10055632],["YD-JH-01-D01",10904097,10905632],["YD-QL-01-D01",13114097,13115632],["YD-SY-01-D01",14874097,14875632],["YD-XL-02-D01",16084097,16085632],["YD-XL-03-D01",16634097,16635632],["YD-XL-XLC-YX",18291427,18292962],["YD-XL2-01-D01",20634097,20635632],["YD-YJ-01-D01",22044097,22045632],["YD-YL-01-D01",23604097,23605632]].map(Object.freeze));
const index=populationIndexInfo(),dmap=new Map(index.districts.map(d=>[d.district,d]));
const interval=(r)=>[r.originDistrict,r.firstOrdinal,r.lastOrdinal,r.campaignId,r.approvalId];
export function makeNationalQualificationRanges(jobId=nationalJobId){
 if(jobId!==nationalJobId)throw Error('fixed national job required');
 let prefix=0;const out=[];
 for(const d of [...index.districts].sort((a,b)=>a.district<b.district?-1:1)){
  // Population-weighted cumulative rounding; each stratum includes prior
  // windows independently, but new windows are chosen from the largest
  // contiguous gap excluding those exact previously approved identities.
  const size=d.population,people=Math.floor((prefix+size)*nationalNewTarget/index.population)-Math.floor(prefix*nationalNewTarget/index.population);prefix+=size;
  const prior=previousWindows.filter(r=>r[0]===d.district).sort((a,b)=>a[1]-b[1]);let cursor=d.ordinalFirst,gaps=[];
  for(const [,first,last] of prior){if(first<cursor||last>d.ordinalLast)throw Error('invalid prior window');if(first>cursor)gaps.push([cursor,first-1]);cursor=last+1}
  if(cursor<=d.ordinalLast)gaps.push([cursor,d.ordinalLast]);gaps.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0])||a[0]-b[0]);
  const g=gaps[0];if(!g||!people||g[1]-g[0]+1<people)throw Error('stratum capacity');
  // Deterministic midpoint within the largest gap reduces positional bias.
  const first=g[0]+Math.floor((g[1]-g[0]+1-people)/2);
  out.push(Object.freeze({originDistrict:d.district,firstOrdinal:first,lastOrdinal:first+people-1,campaignId:jobId+'-review',approvalId:jobId+'-admit'}));
 }
 const total=out.reduce((n,r)=>n+r.lastOrdinal-r.firstOrdinal+1,0);
 if(total!==nationalNewTarget||prefix!==25000000||out.length!==296||new Set(out.map(r=>dmap.get(r.originDistrict).city)).size!==63||previousWindows.reduce((n,r)=>n+r[2]-r[1]+1,0)!==previousRequired)throw Error('national conservation');
 return Object.freeze(out)
}
export async function nationalQualificationRangeDigest(ranges=makeNationalQualificationRanges()){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(ranges.map(interval))))),b=>b.toString(16).padStart(2,'0')).join('')
}
export function nationalQualificationPlan(){
 const ranges=makeNationalQualificationRanges(),p=makeBulkGroupPlan({ranges});let waves=0,dual=0;
 for(let i=0;i<p.groups.length;i++){waves++;if(i+1<p.groups.length&&p.groups[i].every(x=>p.groups[i+1].every(y=>ranges[x.rangeIndex].originDistrict!==ranges[y.rangeIndex].originDistrict))){i++;dual++}}
 return {ranges,total:p.total,groups:p.groups.length,lanes:p.groups.flat().length,waves,dualWaves:dual,previousRequired,nationalQualificationTarget};
}
