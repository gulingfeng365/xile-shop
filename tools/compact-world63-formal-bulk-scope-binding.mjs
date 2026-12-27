// Pure canonical wire compaction, does not approve or sign a scope.
export function compactFormalBulkSchedulerBinding(full){
 const s=typeof full==='string'?JSON.parse(full):full,m=s?.manifest;
 if(!m||!Array.isArray(m.ranges)||m.ranges.length!==20||!m.ranges.every(r=>r.campaignId===m.jobId+'-review'&&r.approvalId===m.jobId+'-admit'))throw Error('exact full #958 scope required');
 const {ranges,...manifest}=m;
 const wire=JSON.stringify({...s,manifest,rangeTriplets:ranges.map(r=>[r.originDistrict,r.firstOrdinal,r.lastOrdinal])});
 if(new TextEncoder().encode(wire).length>5000)throw Error('compact binding still too large');
 return wire;
}
