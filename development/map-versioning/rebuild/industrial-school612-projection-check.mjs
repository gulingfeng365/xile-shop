import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),check=(ok,m)=>{if(!ok)throw Error(m)};
const rawProofSHA='e73bc7ef47bff0196936b207577d604ba66c8488ffa83f69c227845e33a72619';
/** Exact source projection only; no school or industrial land/state/rights changes. */
export function verifySchool612IndustrialCrosscheck({projectionBytes,schoolSourceBytes,industrialOverlayBytes}){
 check(sha(projectionBytes)===rawProofSHA,'exact source projection evidence differs');const proof=JSON.parse(projectionBytes);
 check(Array.isArray(schoolSourceBytes)&&schoolSourceBytes.length===proof.sourceReports.length&&sha(industrialOverlayBytes)===proof.industrialOverlayRawSHA,'exact original school/industrial evidence differs');
 let components=[];
 for(const [i,r] of proof.sourceReports.entries()){
  const bytes=schoolSourceBytes[i];check(sha(bytes)===r.rawSHA,'original school raw bytes differ '+r.path);
  const doc=JSON.parse(bytes);
  if(r.replacesDistrict)components=components.filter(v=>v.district!==r.replacesDistrict);
  for(const selector of r.selectors){const group=selector==='root'?doc:doc[selector];check(Array.isArray(group?.districts),'original school selector differs');for(const d of group.districts)for(const row of d.rows)for(const c of row.components??[]){check(typeof row.sourceId==='string'&&Array.isArray(c.q)&&c.q.length===4&&c.q.every(Number.isSafeInteger)&&c.q[2]>0&&c.q[3]>0,'invalid original school component');components.push({district:d.id,sourceId:row.sourceId,q:c.q});}}
 }
 components.sort((a,b)=>a.district.localeCompare(b.district)||a.sourceId.localeCompare(b.sourceId)||a.q[0]-b.q[0]||a.q[1]-b.q[1]||a.q[2]-b.q[2]||a.q[3]-b.q[3]);
 check(components.length===612&&new Set(components.map(v=>v.district+':'+v.q.join(','))).size===612&&sha(JSON.stringify(components))===proof.componentProjectionSHA&&eq(components,proof.components),'exact original 612 projection differs');
 const next=JSON.parse(industrialOverlayBytes).newReplacements;check(next.length===197,'exact new industrial count differs');
 const hit=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1],overlaps=[];
 for(const n of next)for(const v of components)if(n.district===v.district&&hit(n.newQ,v.q))overlaps.push([n,v]);
 check(overlaps.length===0&&proof.actualGridOverlapCount===0,'school and new industrial q overlap');
 return {componentCount:components.length,newIndustrialCandidateCount:next.length,actualGridOverlapCount:0,sourceOnly:true,mayActivate:false};
}
