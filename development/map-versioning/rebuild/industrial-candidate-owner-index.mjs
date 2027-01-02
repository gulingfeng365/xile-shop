import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex'),check=(ok,m)=>{if(!ok)throw Error(m)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
/** Read-only geometry reservation identity index. No new formal identity, site, owner, right or assignment. */
export function indexOriginalIndustrialCandidateOwners({previous,shared,railRepair,schoolCorrection}){
 check(sha(JSON.stringify(previous))==='b0c089e27079c103d3dc5d0996ddd0932f285a2e226ac8f7afcef1d316d6f396'&&sha(JSON.stringify(shared))==='67b8c975eed2318d90ad35954fb7ca606348d49493e9c563d2e5785f01d343f5'&&sha(JSON.stringify(railRepair))==='776475d4fffea9b06ab2ebe6bd2efb119a2d70f4ffcbc1341beeb91c982f1946'&&sha(JSON.stringify(schoolCorrection))==='41ec2b57e70e1df4533e10ccec118f41ac13467f159b744fa855e95e1678eabb','exact original and current source evidence required');
 const corrections=schoolCorrection.districts.flatMap(d=>d.corrections.filter(v=>v.kind==='factory').map(c=>({district:d.district,old:c.old,next:c.next})));
 corrections.push({district:'YD-XL2-01-D01',old:railRepair.old,next:railRepair.next});
 const index=previous.districts.map(d=>({district:d.district,sourceDigest:d.sourceDigest,dedicated:d.plans.map(v=>corrections.find(c=>c.district===d.district&&eq(c.old,v))?.next??v).filter(v=>v.annex).map(v=>({q:v.annex.q,factoryId:v.factoryId,settlementId:v.settlementId,originalDoor:v.originalDoor,originalSerial:v.originalSerial,originalQ:v.originalQ})),shared:(shared.districts.find(v=>v.district===d.district)?.groups??[]).map(v=>({q:v.q,settlementId:v.settlementId,members:v.members.map(w=>({factoryId:w.factoryId,originalDoor:w.originalDoor,originalSerial:w.originalSerial}))}))}));
 check(sha(JSON.stringify(index))==='f1edbbc2620d50f9e1b82d22cbb2ce57880dc2822c11f3183c65a525dc65321c','exact current source index differs');
 const ids=new Set();let dedicated=0,groups=0,members=0;
 for(const d of index){
  for(const v of d.dedicated){const k=d.district+'|'+v.factoryId;check(!ids.has(k),'duplicate original factory identity');ids.add(k);dedicated++;}
  for(const g of d.shared){groups++;check(g.members.length>=1&&g.members.length<=4,'invalid source group size');for(const v of g.members){const k=d.district+'|'+v.factoryId;check(!ids.has(k),'duplicate original factory identity');ids.add(k);members++;}}
 }
 check(index.length===296&&dedicated===7119&&groups===1537&&members===2592,'current source index scope differs');
 return index;
}
/** Exact q lookup within authenticated index; returns original source identity only. */
export function lookupOriginalIndustrialReservation(index,district,q){
 check(sha(JSON.stringify(index))==='f1edbbc2620d50f9e1b82d22cbb2ce57880dc2822c11f3183c65a525dc65321c','exact complete owner index required');
 const d=index.find(v=>v.district===district);if(!d)return null;
 const a=d.dedicated.find(v=>eq(v.q,q)),b=d.shared.find(v=>eq(v.q,q));check(!(a&&b),'duplicate source geometry');
 return a?{kind:'dedicated',...a,sourceOnly:true,mayActivate:false}:b?{kind:'shared',...b,sourceOnly:true,mayActivate:false}:null;
}
