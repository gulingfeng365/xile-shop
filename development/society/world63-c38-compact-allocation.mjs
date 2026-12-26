// Compact proposed allocation. Never infer an existing same-person relation from ordinal equality.
// Old C38 origin resolver must be privately authenticated against signed archive and identityRoot.
const P=25000000,n=(x,a=1,b=P)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const size=r=>r[1]-r[0]+1;
const sum=r=>r.reduce((a,x)=>a+size(x),0);
const merged=rows=>{let out=[];for(const [a,b]of [...rows].sort((x,y)=>x[0]-y[0])){if(!n(a)||!n(b,a))throw Error('bad interval');const t=out.at(-1);if(t&&t[1]+1>=a){if(t[1]>=a)throw Error('overlap');t[1]=b}else out.push([a,b]);}return out};
function minus(ranges,first,last){let out=[],remaining=last-first+1;for(const [a,b]of ranges){if(b<first||a>last)out.push([a,b]);else{remaining-=Math.min(last,b)-Math.max(first,a)+1;if(a<first)out.push([a,first-1]);if(b>last)out.push([last+1,b]);}}if(remaining)throw Error('range not owned');return out}
function complement(a,b,ranges){let out=[],cursor=a;for(const [x,y]of ranges){if(x<cursor||y<x||y>b)throw Error('invalid existing range');if(x>cursor)out.push([cursor,x-1]);cursor=y+1;}if(cursor<=b)out.push([cursor,b]);return out}
const find=(ranges,ordinal)=>{let lo=0,hi=ranges.length-1;while(lo<=hi){let mid=(lo+hi)>>1,r=ranges[mid];if(ordinal<r[0])hi=mid-1;else if(ordinal>r[1])lo=mid+1;else return mid;}return -1};
const prefix=r=>{let n=0;return r.map(x=>{let p=n;n+=size(x);return p})};
const rank=(r,p,x)=>{let i=find(r,x);return i<0?null:p[i]+x-r[i][0]};
const select=(r,p,x)=>{if(!Number.isSafeInteger(x)||x<0)return null;let lo=0,hi=p.length-1;while(lo<=hi){let m=(lo+hi)>>1;if(x<p[m])hi=m-1;else if(x>=p[m]+size(r[m]))lo=m+1;else return r[m][0]+x-p[m]}return null};
export function buildC38Allocation({districts,readHousehold}={}){
 if(!Array.isArray(districts)||districts.length!==296||typeof readHousehold!=='function')throw Error('real frozen districts and source household resolver required');
 let groups=[],cursor=1,formalCursor=1,totalAdmitted=0;
 for(const d of districts){if(d.ordinalFirst!==formalCursor||!n(d.ordinalLast,d.ordinalFirst)||typeof d.originDistrict!=='string')throw Error('unfrozen district order');
  const ranges=merged(d.ranges),other=complement(d.ordinalFirst,d.ordinalLast,ranges);let count=sum(ranges);totalAdmitted+=count;
  for(const [admitted,target]of [[true,ranges],[false,other]]){let length=sum(target);if(!length)continue;groups.push({originDistrict:d.originDistrict,admitted,formalRanges:target,sourceRanges:[[cursor,cursor+length-1]],nominalFirst:cursor,nominalLast:cursor+length-1});cursor+=length;}
  formalCursor=d.ordinalLast+1;
 }
 if(cursor!==P+1||formalCursor!==P+1||totalAdmitted!==600000)throw Error('population or approved range mismatch');
 const cache=new Map(),hh=i=>{if(i<1||i>P)return null;if(!cache.has(i)){const v=readHousehold(i);if(!Number.isSafeInteger(v)||v<0)throw Error('unverified source household');cache.set(i,v)}return cache.get(i)};
 let swaps=0,boundarySplits=0;
 for(let i=0;i<groups.length-1;i++){
  const left=groups[i],right=groups[i+1],b=left.nominalLast,h=hh(b);
  if(h!==hh(b+1))continue;
  boundarySplits++;
  let end=b+1;while(end<P&&hh(end+1)===h)end++;
  const amount=end-b;if(amount>3||end>=right.nominalLast)throw Error('source household or tiny quota unsupported');
  const singles=[];for(let p=b-1;p>=Math.max(left.nominalFirst+5,b-500)&&singles.length<amount;p--){const x=hh(p);if(x!==h&&hh(p-1)!==x&&hh(p+1)!==x&&find(left.sourceRanges,p)>=0)singles.push(p)}
  if(singles.length!==amount)throw Error('incomplete whole-family boundary correction');
  right.sourceRanges=minus(right.sourceRanges,b+1,end);
  for(const p of singles){left.sourceRanges=minus(left.sourceRanges,p,p);right.sourceRanges=merged([...right.sourceRanges,[p,p]])}
  left.sourceRanges=merged([...left.sourceRanges,[b+1,end]]);swaps+=amount;
 }
 let all=[];for(const g of groups){if(sum(g.sourceRanges)!==sum(g.formalRanges))throw Error('cohort size mismatch');for(const r of g.sourceRanges)all.push([...r,g.originDistrict,g.admitted]);delete g.nominalFirst;delete g.nominalLast}
 all.sort((a,b)=>a[0]-b[0]);let at=1;for(const [a,b,d,m]of all){if(a!==at)throw Error('source coverage gap/overlap');if(a>1&&hh(a-1)===hh(a))throw Error('source family split');at=b+1;}
 if(at!==P+1)throw Error('source coverage incomplete');
 return {format:'c38-world63-approved-allocation-v1',population:P,admitted:600000,boundarySplitsCorrected:boundarySplits,swaps,groups:groups.map(({originDistrict,admitted,sourceRanges})=>({originDistrict,admitted,sourceRanges}))};
}
export function allocationResolver(plan,districts){
 if(plan?.format!=='c38-world63-approved-allocation-v1'||plan.population!==P||plan.admitted!==600000||!Array.isArray(plan.groups))throw Error('invalid proposal');
 const by=new Map(districts.map(d=>[d.originDistrict,d])),groups=[],sourceRows=[],formalRows=[];
 for(const g of plan.groups){const d=by.get(g.originDistrict);if(!d)throw Error('unknown district');const ranges=merged(d.ranges),target=g.admitted?ranges:complement(d.ordinalFirst,d.ordinalLast,ranges),source=merged(g.sourceRanges);if(sum(target)!==sum(source))throw Error('allocation-count');const q={...g,source,target,sourcePrefix:prefix(source),targetPrefix:prefix(target)};groups.push(q);for(const x of source)sourceRows.push([x[0],x[1],q]);}
 sourceRows.sort((a,b)=>a[0]-b[0]);let at=1,total=0;for(const x of sourceRows){if(x[0]!==at)throw Error('source coverage');at=x[1]+1;if(x[2].admitted)total+=size(x)}if(at!==P+1||total!==600000)throw Error('source count');
 const districtRows=[...districts].map(x=>[x.ordinalFirst,x.ordinalLast,x]);const gmap=new Map(groups.map(g=>[g.originDistrict+':'+g.admitted,g]));if(gmap.size!==groups.length)throw Error('duplicate group');
 return {fromSource(o){let i=find(sourceRows,o);if(i<0)return null;const g=sourceRows[i][2],r=rank(g.source,g.sourcePrefix,o),formalOrdinal=select(g.target,g.targetPrefix,r);return {sourceOrdinal:o,formalOrdinal,originDistrict:g.originDistrict,admitted:g.admitted}},
 fromFormal(o){let i=find(districtRows,o);if(i<0)return null;const d=districtRows[i][2],a=find(d.ranges,o)>=0,g=gmap.get(d.originDistrict+':'+a);if(!g)return null;const r=rank(g.target,g.targetPrefix,o),sourceOrdinal=select(g.source,g.sourcePrefix,r);return {sourceOrdinal,formalOrdinal:o,originDistrict:g.originDistrict,admitted:a}}}
}
export function findC38OrdinalByPn(pn,read,worldMs){
 if(!/^PN[0-9]{9}$/.test(pn)||typeof read!=='function')return null;const target=Number(pn.slice(2))-1;if(target<0||target>=37881356)return null;
 let lo=1,hi=P,steps=0;while(lo<=hi){let i=(lo+hi)>>1,row=read(i,worldMs);steps++;if(row.ordinal!==i||row.uid!==row.profile.cid||row.profile.cid!=='PN'+String(row.profile.sourceIndex+1).padStart(9,'0'))throw Error('source identity mismatch');if(row.profile.sourceIndex<target)lo=i+1;else if(row.profile.sourceIndex>target)hi=i-1;else return {ordinal:i,steps};}return null;
}
