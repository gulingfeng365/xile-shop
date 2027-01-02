// Dormant source-only precommit metadata reviewer for native freight allocation.
// No DB handle, query, SQL statement construction, receipt mint, route or activation.
// The original private source producers do not exist in current R1263.
export const categories=Object.freeze(["formal-motion","ordinary-street","private-commercial-moving","public-transit","registered-parked","closures-signals"]);
export const requiredOriginalStages=Object.freeze([
 "original-parking-owner-guard","original-pending-receipt","original-region-invalidation","original-entity-writes","original-world-head","native-allocation-projection"
]);
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const T=x=>typeof x==="string"&&x.length>0&&x.length<=250;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isSafeInteger)&&r[0]<=r[2]&&r[1]<=r[3];
const inside=(p,r)=>p[0]>=r[0]&&p[0]<r[2]&&p[1]>=r[1]&&p[1]<r[3];
const scopeFields=["epochId","epochAt","worldVersion","worldMs","city","manifestDigest","releaseDigest","clockRevision","fromRealMs","throughRealMs","fromMotionMs","motionMs"];
const exactScope=(a,b)=>!!a&&scopeFields.every(k=>a[k]===b[k]);
const blocked=(reason,metadataMatches=false)=>Object.freeze({source:"native-freight-precommit-metadata-review-v1",reason,metadataMatches,canCompose:false,committable:false,authorized:false,statementPlan:null,writes:0});
export function nativeFreightOwnerReady(){return false}
// Ensure the claimed required rectangle has no uncovered edge/interior/cell metadata and no extra cell.
// This is NOT original signed-cell authentication: the real private owner must supply that proof.
function exactCellCover(bounds,cells){
 if(!rect(bounds)||bounds[2]-bounds[0]>720||bounds[3]-bounds[1]>720||!Array.isArray(cells)||!cells.length||cells.length>9)return false;
 const keys=new Set();
 for(let i=0;i<cells.length;i++){
  const c=cells[i],r=c?.bounds;
  if(!T(c?.cellKey)||!/^(0|[1-9][0-9]*)$/.test(c.cellKey)||!N(Number(c.cellKey))||String(Number(c.cellKey))!==c.cellKey||keys.has(c.cellKey)||
    !rect(r)||r[2]-r[0]!==840||![560,720].includes(r[3]-r[1])||r[0]%840!==0||
    r[0]>bounds[2]||r[2]<=bounds[0]||r[1]>bounds[3]||r[3]<=bounds[1])return false;
  keys.add(c.cellKey);
  for(const p of cells.slice(0,i)){const a=p.bounds;if(Math.max(a[0],r[0])<Math.min(a[2],r[2])&&Math.max(a[1],r[1])<Math.min(a[3],r[3]))return false}
 }
 const cuts=(lo,hi,axes)=>{
  const v=[...new Set([lo,hi,...cells.flatMap(c=>axes.map(i=>c.bounds[i])).filter(a=>a>lo&&a<hi)])].sort((a,b)=>a-b);
  return [...v,...v.slice(1).map((b,i)=>(v[i]+b)/2)];
 };
 for(const x of cuts(bounds[0],bounds[2],[0,2]))for(const y of cuts(bounds[1],bounds[3],[1,3]))if(cells.filter(c=>inside([x,y],c.bounds)).length!==1)return false;
 return true;
}
function interval(s){
 return T(s?.epochId)&&N(s.epochAt,1)&&N(s.worldVersion,1)&&N(s.worldMs,s.epochAt)&&N(s.city)&&s.city<=62&&H(s.manifestDigest)&&H(s.releaseDigest)&&N(s.clockRevision)&&
 N(s.fromRealMs,1)&&N(s.throughRealMs,s.fromRealMs+1)&&s.throughRealMs-s.fromRealMs<=2000&&N(s.fromMotionMs)&&N(s.motionMs,s.fromMotionMs+1)&&s.motionMs-s.fromMotionMs<=2000;
}
function sourceShape(m,s,c){
 return m?.cellKey===c.cellKey&&categories.includes(m.category)&&exactScope(m.scope,s)&&equal(m.bounds,c.bounds)&&T(m.sourceOwner)&&N(m.sourceRevision,1)&&T(m.receiptId)&&H(m.sourceDigest)&&
 m.complete===true&&m.valid===true&&m.unknownUnlocated===0&&m.unknownInvalid===0&&m.rejectedCandidates===0&&m.saturated===false&&N(m.positiveCount)&&N(m.indexedAllCount)&&
 m.positiveCount===m.indexedAllCount&&m.indexedAllCount<=(m.category==="registered-parked"?64:256);
}
// Match #2775's original stable parked interval metadata against the exact same source watermark.
// Actual private signed map cell and same-DB source owner receipts still mandatory.
function parkedMatch(m,s,c){
 const a=m?.start,b=m?.end;
 for(const x of [a,b])if(!x||!exactScope(x.scope,s)||x.cellKey!==c.cellKey||!equal(x.bounds,c.bounds)||x.generation!==m.sourceRevision||
  x.fullSourceDigest!==m.sourceDigest||x.unknownUnlocated!==0||x.unknownInvalid!==0||x.rejectedCandidates!==0||x.saturated!==false||
  x.fullCellVerified!==true||x.positiveCount!==m.positiveCount||x.indexedAllCount!==m.indexedAllCount||!H(x.sourceReceiptHash))return false;
 return a.realMs===s.fromRealMs&&b.realMs===s.throughRealMs&&a.motionMs===s.fromMotionMs&&b.motionMs===s.motionMs&&a.sourceReceiptHash!==b.sourceReceiptHash;
}
// Copy only bounded plain data; no getters/functions/class instances, no caller methods.
function snapshot(input){
 let nodes=0;
 const copy=(v,depth)=>{
  if(++nodes>10000||depth>20)throw Error("scope limit");
  if(v===null||typeof v==="boolean"||typeof v==="string"&&v.length<=1000||typeof v==="number"&&Number.isFinite(v))return v;
  if(!v||typeof v!=="object")throw Error("non-data");
  const descriptors=Object.getOwnPropertyDescriptors(v),keys=Reflect.ownKeys(descriptors);
  if(Array.isArray(v)){
   if(Object.getPrototypeOf(v)!==Array.prototype||v.length>512||keys.length!==v.length+1)throw Error("array shape");
   return Array.from({length:v.length},(_,i)=>{const d=descriptors[i];if(!d||!Object.hasOwn(d,"value"))throw Error("array field");return copy(d.value,depth+1)});
  }
  if(Object.getPrototypeOf(v)!==Object.prototype||keys.length>60)throw Error("object shape");
  return Object.fromEntries(keys.map(k=>{const d=descriptors[k];if(typeof k!=="string"||!d.enumerable||!Object.hasOwn(d,"value"))throw Error("object field");return [k,copy(d.value,depth+1)]}));
 };
 return copy(input,0);
}
export function reviewNativeFreightPrecommitMetadata(input){
 try{
  input=snapshot(input);
  const {scope:s,stage:t,geometry:g,requiredBounds,cells,frames,watermarks,activeOtherLeaseCount}=input??{};
  if(!interval(s)||!T(t?.actor)||!T(t.cid)||!N(t.generation,1)||!T(t.vehicleInstanceId)||!T(t.plate)||!N(t.purchased)||!N(t.model)||t.city!==s.city||
    !T(t.requestId)||!["preparePickup","startArrivalFoot","park"].includes(t.op)||t.priorWorldVersion!==s.worldVersion||t.pendingReceiptVersion!==s.worldVersion+1||
    t.pendingReceiptDelta!==0||t.pendingReceiptAlreadyAccepted!==false||t.pendingEntityRevision!==t.pendingReceiptVersion||t.pendingWorldHead!==t.pendingReceiptVersion||
    !H(t.actualFootReceiptDigest)||!H(t.originalMotionTopologyHash)||!equal(t.stageOrder,requiredOriginalStages))return blocked("original-pending-stage-metadata-unmatched");
  // Keep original formal motion topology and current native signed manifest separate.
  if(!g||g.manifestDigest!==s.manifestDigest||g.releaseDigest!==s.releaseDigest||g.city!==s.city||g.doorId!=="district-"+s.city+"-8"||
    !N(g.bayOrdinal,1)||g.bayOrdinal>32||g.bayId!=="bay/"+g.doorId+"/"+g.bayOrdinal||!T(g.district)||!H(g.geometryDigest)||
    !H(g.originalHullReceiptDigest)||!H(g.originalSideDoorReceiptDigest)||!equal(g.requiredBounds,requiredBounds)||
    ![g.footprintBounds,g.doorApproachBounds,g.accessPathBounds].every(rect)||!rect(requiredBounds)||
    !equal(requiredBounds,[Math.min(g.footprintBounds[0],g.doorApproachBounds[0],g.accessPathBounds[0]),Math.min(g.footprintBounds[1],g.doorApproachBounds[1],g.accessPathBounds[1]),Math.max(g.footprintBounds[2],g.doorApproachBounds[2],g.accessPathBounds[2]),Math.max(g.footprintBounds[3],g.doorApproachBounds[3],g.accessPathBounds[3])]))return blocked("native-physical-stage-metadata-unmatched");
  if(!exactCellCover(requiredBounds,cells))return blocked("required-signed-cell-coverage-unproved");
  if(!Array.isArray(frames)||frames.length!==cells.length||!Array.isArray(watermarks)||watermarks.length!==cells.length*categories.length||activeOtherLeaseCount!==0)return blocked("source-or-competing-lease-metadata-unmatched");
  for(const c of cells){
   const f=frames.filter(q=>q?.cellKey===c.cellKey);
   if(f.length!==1||!exactScope(f[0].scope,s)||!equal(f[0].bounds,c.bounds)||!N(f[0].revision,1)||!H(f[0].frameHash)||f[0].valid!==true)return blocked("frame-head-metadata-unmatched");
   for(const category of categories){
    const rows=watermarks.filter(q=>q?.cellKey===c.cellKey&&q.category===category);
    if(rows.length!==1||!sourceShape(rows[0],s,c))return blocked("unknown-or-incomplete-source");
    if(category==="registered-parked"&&!parkedMatch(rows[0],s,c))return blocked("registered-parked-stable-interval-unproved");
   }
  }
  return blocked("genuine-original-private-owners-and-same-db-commit-proof-absent",true);
 }catch{return blocked("malformed-metadata")}
}
