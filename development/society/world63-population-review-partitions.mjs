// Read-only partition scheduler for the approved full C38 population domain.
// A slice is a work request to the identity/qualification owner, never a job,
// identity record, reservation, payroll entry, or proof of actual review.
export const populationReviewPartitionAuthority=Symbol('full formal C38 review partition owner');
const N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const K=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const total=25_000_000,limit=512,maximum=2_000_000;
const fail=reason=>({ok:false,reason,planningOnly:true,writes:0,actualReviewed:0,actualEmployment:null,authorizesEmployment:false,authorizesPay:false});
function districtsOf(scope,baseline){if(!scope||!K(scope.epochId)||!N(scope.epochAt,1)||!N(scope.version,1)||!N(scope.worldMs,scope.epochAt)||!N(scope.activationVersion,1,scope.version)||!/^([a-f0-9]{64})$/.test(scope.scopeHash??'')||scope.totalAdmitted!==total||!Array.isArray(scope.districts)||scope.districts.length!==296||!Array.isArray(baseline)||baseline.length!==296)return null;
 const bmap=new Map(),dmap=new Map();let expected=1;for(const row of baseline){if(!Array.isArray(row)||!K(row[0])||bmap.has(row[0])||!N(row[1],0,62)||!N(row[2],1,total))return null;bmap.set(row[0],{city:row[1],first:expected,last:expected+row[2]-1});expected+=row[2]}
 if(expected!==total+1||new Set([...bmap.values()].map(x=>x.city)).size!==63)return null;
 for(const d of scope.districts){let b=bmap.get(d.originDistrict);if(!b||dmap.has(d.originDistrict)||d.ordinalFirst!==b.first||d.ordinalLast!==b.last||!N(d.firstAdmitted)||!N(d.appendAdmitted)||d.firstAdmitted+d.appendAdmitted!==b.last-b.first+1)return null;dmap.set(d.originDistrict,{id:d.originDistrict,city:b.city,first:b.first,last:b.last,count:b.last-b.first+1})}
 return [...dmap.values()].sort((a,b)=>a.first-b.first).map((d,i)=>({...d,index:i}))
}
function sameDomain(scope,c){return c?.scopeHash===scope.scopeHash&&c.epochId===scope.epochId&&c.epochAt===scope.epochAt}
function cursorOf(scope,ds,input){const c=input??{scopeHash:scope.scopeHash,epochId:scope.epochId,epochAt:scope.epochAt,reviewed:0,offsets:ds.map(()=>0)};if(!sameDomain(scope,c)||!Array.isArray(c.offsets)||c.offsets.length!==ds.length||c.offsets.some((x,i)=>!N(x,0,ds[i].count))||!N(c.reviewed,0,total)||c.offsets.reduce((s,x)=>s+x,0)!==c.reviewed)return null;return {...c,offsets:c.offsets.slice()}}
export function planPopulationReviewPartitions({scope,baseline,cursor,target=maximum,batchSize=limit,capacity}={},authority){
 if(authority!==populationReviewPartitionAuthority||!N(target,1,maximum)||!N(batchSize,1,limit))return fail('authority-or-bound');
 const ds=districtsOf(scope,baseline);if(!ds)return fail('unverified-full-domain');const c=cursorOf(scope,ds,cursor);if(!c)return fail('invalid-cursor');const remaining=total-c.reviewed,wanted=Math.min(remaining,target);
 // Largest remainder across remaining district sizes. Every integer operation
 // is below 25M*2M = 50T < Number.MAX_SAFE_INTEGER. No overlapping cursor advance.
 let q=ds.map(d=>{const n=d.count-c.offsets[d.index],product=n*wanted;return {i:d.index,n,quota:remaining?Math.floor(product/remaining):0,remainder:remaining?product%remaining:0}});let extras=wanted-q.reduce((s,x)=>s+x.quota,0);for(const a of [...q].sort((a,b)=>b.remainder-a.remainder||a.i-b.i)){if(extras===0)break;if(a.quota<a.n){a.quota++;extras--}}
 if(extras!==0||q.some(a=>a.quota>a.n))return fail('distribution-inconsistent');
 let slices=[],cityRequested=Array(63).fill(0),totals=Array(296).fill(0),end=c.offsets.slice();for(const d of ds){const n=q[d.index].quota,start=d.first+c.offsets[d.index];for(let i=0;i<n;i+=batchSize){const count=Math.min(batchSize,n-i),first=start+i,last=first+count-1;slices.push({sliceId:scope.scopeHash+':'+d.id+':'+first+'-'+last,originDistrict:d.id,city:d.city,first,last,count,scopeHash:scope.scopeHash,epochId:scope.epochId,epochAt:scope.epochAt,planningWorldVersion:scope.version});cityRequested[d.city]+=count;totals[d.index]+=count}end[d.index]+=n}
 if(totals.reduce((s,x)=>s+x,0)!==wanted||slices.some(x=>x.count>limit)||new Set(slices.map(x=>x.sliceId)).size!==slices.length)return fail('slice-conservation');
 const useCapacity=capacity?.worldVersion===scope.version&&capacity.worldMs===scope.worldMs&&Array.isArray(capacity.cities)&&capacity.cities.length===63&&capacity.cities.every((x,i)=>x.city===i&&N(x.uniqueWorkstations)&&x.actualVacancies===null);
 return {ok:true,scopeHash:scope.scopeHash,epochId:scope.epochId,epochAt:scope.epochAt,planningWorldVersion:scope.version,planned:wanted,slices,cityRequested,districtRequested:totals,startCursor:c,nextCursor:{...c,reviewed:c.reviewed+wanted,offsets:end},capacityByCity:useCapacity?capacity.cities.map((x,i)=>({city:i,requestedReview:cityRequested[i],physicalWorkstations:x.uniqueWorkstations,actualVacancies:null})):null,capacitySameVersion:useCapacity===true,planningOnly:true,requiresVerifiedDownstreamReceipt:true,actualReviewed:0,actualEmployment:null,writes:0,authorizesEmployment:false,authorizesPay:false};
}
// Caller supplies trusted owner receipts (not arbitrary user parameters). A
// cursor advances only at a fully completed verified epoch-bound slice batch.
// Identical retries yield the same next cursor; duplicate or missing receipts fail.
export function reconcilePopulationReviewPartitionReceipts(plan,receipts,authority){
 if(authority!==populationReviewPartitionAuthority||!plan?.ok||!Array.isArray(plan.slices)||!Array.isArray(receipts)||receipts.length>plan.slices.length)return fail('invalid-review-receipts');let expected=new Map(plan.slices.map(s=>[s.sliceId,s])),seen=new Set(),receiptIds=new Set(),reviewed=0;
 for(const a of receipts){let s=expected.get(a?.sliceId);if(!s||seen.has(a.sliceId)||a.source!=='formal-population-review-batch-owner'||a.committed!==true||a.verified!==true||a.scopeHash!==s.scopeHash||a.epochId!==s.epochId||a.epochAt!==s.epochAt||a.originDistrict!==s.originDistrict||a.first!==s.first||a.last!==s.last||a.count!==s.count||!K(a.receiptId)||receiptIds.has(a.receiptId)||a.actualReviewed!==s.count)return fail('unverified-slice-receipt');seen.add(a.sliceId);receiptIds.add(a.receiptId);reviewed+=a.count}
 const pending=plan.slices.filter(s=>!seen.has(s.sliceId));
 if(reviewed+pending.reduce((n,s)=>n+s.count,0)!==plan.planned)return fail('review-total-mismatch');
 // Persist these verified receipts with the existing batch owner; missing
 // ones alone are redispatched. No partial cursor advancement or double count.
 return {ok:true,complete:pending.length===0,verifiedReviewed:reviewed,pending,actualEmployment:null,writes:0,authorizesEmployment:false,authorizesPay:false};
}
export function acknowledgePopulationReviewPartitions(plan,receipts,authority){
 const r=reconcilePopulationReviewPartitionReceipts(plan,receipts,authority);if(!r.ok||!r.complete)return fail('missing-verified-receipts');
 return {ok:true,cursor:plan.nextCursor,actualReviewed:r.verifiedReviewed,actualEmployment:null,writes:0,authorizesEmployment:false,authorizesPay:false}
}
