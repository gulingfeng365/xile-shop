// Incremental read-only scenario selection over A's committed shadow-plan
// and stage receipts. No map mutation, no formal operating-capacity claims.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const map=new Map(territories.map(d=>[d.id,d]));
const same=(a,b)=>h(a)===h(b);
const finite=x=>typeof x==='number'&&Number.isFinite(x);
function lineage(d){const c=map.get(d)?.parentId,s=map.get(c)?.parentId;return map.get(d)?.tier==='district'&&map.get(c)?.tier==='city'&&map.get(s)?.tier==='state'?[d,c,s,'YD']:null;}
function validatedPlan(plan,receipt){
 if(plan?.schema!=='xl-map-02-shadow-object-plan-v1'||plan.activationEligible!==false||plan.formalRights!==null||receipt?.activationEligible!==false||receipt.formalRights!==null||
 !hex(plan.planId)||!hex(receipt.stageId)||!hex(plan.baseSnapshotDigest)||!hex(plan.candidateSnapshotDigest)||plan.planId!==receipt.planId||plan.baseSnapshotDigest!==receipt.rollbackSnapshotDigest||plan.candidateSnapshotDigest!==receipt.candidateSnapshotDigest||
 !same(plan.changes,receipt.changes)||!same(plan.unchangedDistricts,receipt.unchangedDistricts)||!Array.isArray(plan.edits)||new Set(plan.edits.map(e=>e.id)).size!==plan.edits.length)throw Error('A stage/plan mismatch');
 // A canonical digest is validated by the injected owner verifyStage (no duplicate hashing).
 return plan;
}
function contribution(ref,impact,block){
 const [d]=lineage(ref.districtId)??[];
 if(!d||!hex(ref.ownerReferenceDigest)||!hex(ref.objectDigest)||typeof ref.exclusiveKey!=='string'||!ref.exclusiveKey||ref.activationEligible!==false)throw Error('invalid owner candidate reference');
 if(impact?.scope!=='candidate-building-impact-v1'||impact.ownerReferenceDigest!==ref.ownerReferenceDigest||impact.buildingId!==ref.buildingId||impact.districtId!==d||impact.formalWriteAuthorized!==false||impact.before?.formalCapacity!==null||impact.comparableDelta?.officialCapacity!==null)throw Error('impact owner mismatch');
 const {digest,...body}=impact;if(h(body)!==digest||!hex(digest))throw Error('impact digest mismatch');
 let transport=null;
 if(block!==null){
  const {reviewDigest,...review}=block;
  if(!hex(reviewDigest)||h(review)!==reviewDigest||block.id!==ref.buildingId||block.districtId!==d||block.activationEligible!==false||block.formalWriteAuthorized!==false||block.actualRights!==null||block.actualOperatingCapacity!==null||block.sourcePin?.candidateDigest!==ref.ownerReferenceDigest||block.sourcePin.sourceRevision!==impact.revision||block.status!=='blocked'||!block.physicalEvidence)throw Error('B receipt mismatch');
  const status=block.reason==='observed-static-conflict'?'observed-block':block.reason==='land-rights-and-full-route-unverified'?'no-observed-block':'unknown';
  transport={status,reason:block.reason,evidenceDigest:reviewDigest};
 }
 const before=impact.before.sourceFootprintM2,after=impact.after.candidateFootprintM2,delta=impact.comparableDelta.footprintM2;
 if(![before,after,delta,impact.after.candidateGrossM2,impact.after.candidateFunctionalRooms].every(finite)||before<=0||after<=0||Math.abs(after-before-delta)>1e-6||impact.after.candidateGrossM2<=0||impact.after.candidateFunctionalRooms<0)throw Error('candidate area mismatch');
 const cap=impact.after.capacityScenario;
 if(cap!==null&&(!finite(cap.areaScenarioUnits)||cap.areaScenarioUnits<0||typeof cap.unit!=='string'||!cap.unit||typeof cap.policyId!=='string'||!cap.policyId))throw Error('bad scenario units');
 return {districtId:d,buildingId:ref.buildingId,exclusiveKey:ref.exclusiveKey,ownerReferenceDigest:ref.ownerReferenceDigest,impactDigest:digest,objectDigest:ref.objectDigest,archiveDigest:impact.archiveDigest??null,sourceFootprintM2:before,candidateFootprintM2:after,footprintDeltaM2:delta,candidateGrossM2:impact.after.candidateGrossM2,candidateFunctionalRooms:impact.after.candidateFunctionalRooms,capacityScenario:cap?{policyId:cap.policyId,unit:cap.unit,areaScenarioUnits:cap.areaScenarioUnits}:null,transport,reviewDisposition:transport&&transport.reason!=='land-rights-and-full-route-unverified'?'blocked-owner-or-physical-review':'candidate-only-unverified',formalCapacity:null};
}
export function createCandidateCombination({baseSnapshotDigest,verifyStage,resolvePhysicalReference,readImpact,readTransportBlock}={}){
 if(!hex(baseSnapshotDigest)||[verifyStage,resolvePhysicalReference,readImpact,readTransportBlock].some(x=>typeof x!=='function'))throw Error('owner readers required');
 let selected=null,prior=null;const cancelled=new Map();const groups=new Map(),groupCache=new Map();
 const group=id=>{if(!groups.has(id))groups.set(id,new Map());return groups.get(id)};
 const selectionDigest=s=>h({stageId:s?.stageId??null,rows:[...(s?.records??new Map()).values()].map(r=>[r.buildingId,r.impactDigest]).sort(([a],[b])=>a.localeCompare(b))});
 function change(old,next){
  const ids=new Set(),before=old?.records??new Map(),after=next?.records??new Map();
  for(const id of new Set([...before.keys(),...after.keys()])){
   const a=before.get(id),b=after.get(id);if(a&&b&&same(a,b))continue;
   for(const row of [a,b])if(row)for(const scope of lineage(row.districtId)){ids.add(scope);groupCache.delete(scope);if(row===a)group(scope).delete(id);else group(scope).set(id,row);}
  }
  return [...ids].sort();
 }
 return Object.freeze({
  async select({plan,receipt,expectedStageId=null}={}){
   if(expectedStageId!==(selected?.stageId??null))throw Error('stale selection');
   const startDigest=selectionDigest(selected);
   validatedPlan(plan,receipt);
   if(plan.baseSnapshotDigest!==baseSnapshotDigest||await verifyStage(plan,receipt)!==true)throw Error('owner stage not verified');
   if(receipt.stageId===selected?.stageId)return {repeated:true,changedGroups:[],stageId:receipt.stageId};
   const records=new Map(),exclusive=new Set();let visualOnly=0;
   for(const e of plan.edits){
    if(['add-visual','replace-visual','remove-visual'].includes(e.operation)){visualOnly++;continue;}
    if(e.operation!=='replace-physical-geometry')throw Error('unknown physical operation');
    const r=await resolvePhysicalReference(e,plan,receipt);
    if(!r||r.buildingId!==e.id||r.objectDigest!==e.afterObjectDigest||!plan.changes.some(x=>x.districtId===r.districtId&&x.physicalChanged===true))throw Error('A physical reference mismatch');
    if(exclusive.has(r.exclusiveKey))throw Error('mutually exclusive candidate plans');
    exclusive.add(r.exclusiveKey);
    const row=contribution(r,await readImpact(r),await readTransportBlock(r));records.set(e.id,row);
   }
   if(expectedStageId!==(selected?.stageId??null)||startDigest!==selectionDigest(selected))throw Error('selection changed during reads');
   const next={stageId:receipt.stageId,candidateSnapshotDigest:receipt.candidateSnapshotDigest,records,visualOnly};prior=selected;cancelled.clear();const changedGroups=change(selected,next);selected=next;
   return {repeated:false,changedGroups,stageId:next.stageId,visualOnlyCount:visualOnly};
  },
  rollback(expectedStageId){
   if(!selected||selected.stageId!==expectedStageId)throw Error('stale rollback');
   const changedGroups=change(selected,prior);selected=prior;prior=null;cancelled.clear();return {changedGroups,stageId:selected?.stageId??null};
  },
  readSelection(){return {stageId:selected?.stageId??null,snapshotDigest:selected?.candidateSnapshotDigest??null,selectionDigest:selectionDigest(selected),selectedCount:selected?.records.size??0,formalWriteAuthorized:false};},
  cancelCandidate({stageId,expectedSelectionDigest,buildingId,expectedImpactDigest}={}){
   if(!selected||selected.stageId!==stageId||selectionDigest(selected)!==expectedSelectionDigest)throw Error('stale selection');
   const row=selected.records.get(buildingId);if(!row||row.impactDigest!==expectedImpactDigest)throw Error('wrong impact candidate');
   const next={...selected,records:new Map(selected.records)};next.records.delete(buildingId);cancelled.set(buildingId,row);
   const changedGroups=change(selected,next);selected=next;return {stageId,selectionDigest:selectionDigest(selected),changedGroups,cancelledBuildingId:buildingId};
  },
  restoreCancelled({stageId,expectedSelectionDigest,buildingId,expectedImpactDigest}={}){
   if(!selected||selected.stageId!==stageId||selectionDigest(selected)!==expectedSelectionDigest)throw Error('stale selection');
   const row=cancelled.get(buildingId);if(!row||row.impactDigest!==expectedImpactDigest||selected.records.has(buildingId)||[...selected.records.values()].some(r=>r.exclusiveKey===row.exclusiveKey))throw Error('cancelled impact unavailable or mutually exclusive');
   const next={...selected,records:new Map(selected.records)};next.records.set(buildingId,row);cancelled.delete(buildingId);
   const changedGroups=change(selected,next);selected=next;return {stageId,selectionDigest:selectionDigest(selected),changedGroups,restoredBuildingId:buildingId};
  },
  readGroup(id){
   if(id!=='YD'&&!['state','city','district'].includes(map.get(id)?.tier))return null;
   if(groupCache.has(id))return structuredClone(groupCache.get(id));
   const rows=[...group(id).values()].sort((a,b)=>a.buildingId.localeCompare(b.buildingId)),sum=k=>rows.length?rows.reduce((n,r)=>n+r[k],0):null;
   const scenarios=new Map();for(const r of rows)if(r.capacityScenario){const v=r.capacityScenario,key=JSON.stringify([v.policyId,v.unit]);const x=scenarios.get(key)??{policyId:v.policyId,unit:v.unit,knownCandidates:0,areaScenarioUnits:0};x.knownCandidates++;x.areaScenarioUnits+=v.areaScenarioUnits;scenarios.set(key,x)}
   const result={scope:'candidate-combination-impact-v1',id,digest:h(rows),selectedPhysicalCandidates:rows.length,sourceFootprintM2:sum('sourceFootprintM2'),candidateFootprintM2:sum('candidateFootprintM2'),footprintDeltaM2:sum('footprintDeltaM2'),candidateGrossM2:sum('candidateGrossM2'),candidateFunctionalRooms:sum('candidateFunctionalRooms'),scenarioGroups:[...scenarios.values()],unknownScenarioCandidates:rows.filter(r=>!r.capacityScenario).length,observedTransportBlocks:rows.filter(r=>r.transport?.status==='observed-block').length,unknownTransport:rows.filter(r=>!r.transport||r.transport.status==='unknown').length,blockedCandidateReviews:rows.filter(r=>r.reviewDisposition==='blocked-owner-or-physical-review').length,candidateReviews:rows.map(r=>({buildingId:r.buildingId,districtId:r.districtId,ownerReferenceDigest:r.ownerReferenceDigest,impactDigest:r.impactDigest,objectDigest:r.objectDigest,archiveDigest:r.archiveDigest,transportReviewDigest:r.transport?.evidenceDigest??null,disposition:r.reviewDisposition,reason:r.transport?.reason??'transport-evidence-unavailable',sourceFootprintM2:r.sourceFootprintM2,candidateFootprintM2:r.candidateFootprintM2,footprintDeltaM2:r.footprintDeltaM2,candidateGrossM2:r.candidateGrossM2,candidateFunctionalRooms:r.candidateFunctionalRooms,capacityScenario:r.capacityScenario,formalCapacity:null,activationEligible:false})),formalCapacity:null,formalWriteAuthorized:false};
   groupCache.set(id,result);return structuredClone(result);
  }
 });
}

const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const route='/candidate-combination-impact';
const keys=['scopeId','stageId','revision','baseProofDigest','residentialExportDigest','nonresidentialArchiveDigest'];
const pinKeys=keys.slice(1);
const headers={'Cache-Control':'private, no-store','Vary':'Authorization, Cookie','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'",'X-Content-Type-Options':'nosniff'};
const deny=status=>new Response(null,{status,headers});
const equalPin=(a,b)=>pinKeys.every(k=>a?.[k]===b?.[k])&&(a?.selectionDigest??null)===(b?.selectionDigest??null)&&(a?.snapshotDigest??null)===(b?.snapshotDigest??null);
function page(v,pin){
 const fmt=x=>x===null?'未知':typeof x==='number'?x.toLocaleString('zh-CN',{maximumFractionDigits:3}):x;
 const rows=(o)=>Object.entries(o).map(([k,x])=>'<tr><th>'+esc(k)+'</th><td>'+esc(fmt(x))+'</td></tr>').join('');
 const parent=map.get(v.id)?.parentId;
 const target=id=>route+'/preview?'+new URLSearchParams({scopeId:id,...pin});
 const filterLink=(f,label)=>'<a href="'+esc(route+'/preview?'+new URLSearchParams({scopeId:v.id,...pin,filter:f}))+'">'+esc(label)+'</a>';
 const exportLink=route+'/export?'+new URLSearchParams({scopeId:v.id,...pin,filter:v.filter});
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>多个候选影响审阅</title><style>body{font:16px system-ui;background:#f5f7fb;max-width:820px;padding:16px;margin:auto;color:#1a2b40}section{background:white;padding:12px;margin:12px 0}table{table-layout:fixed;width:100%;border-collapse:collapse}th,td{overflow-wrap:anywhere;text-align:left;padding:7px;border-bottom:1px solid #ddd}a{padding:8px;display:inline-block}p,h1{overflow-wrap:anywhere}</style><h1>多个候选影响审阅 · '+esc(v.id)+'</h1>'+(parent?'<a href="'+esc(target(parent))+'">查看上级候选影响</a>':'')+ '<nav>'+filterLink('all','全部')+filterLink('blocked','阻塞候选')+filterLink('rejected','仅拒绝')+'<a href="'+esc(exportLink)+'">导出公开对照JSON</a></nav><p>仅同一 A 影子阶段内互斥排除后的已选物理方案，视觉修改不改变容量。未选择方案不进入计算；不与基础地图样本、C/D候选统计相加。</p><section><h2>选中候选影响</h2><table>'+rows({原地图对应占地:v.sourceFootprintM2,候选占地:v.candidateFootprintM2,占地变化:v.footprintDeltaM2,候选楼面:v.candidateGrossM2,候选功能房间:v.candidateFunctionalRooms,选中物理方案:v.selectedPhysicalCandidates,正式容量:v.formalCapacity,交通存在观察阻塞:v.observedTransportBlocks,交通未知:v.unknownTransport,阻止或缺证候选:v.blockedCandidateReviews,情景未知:v.unknownScenarioCandidates})+'</table></section><section><h2>按政策和单位分开的候选面积情景</h2>'+(v.scenarioGroups.length?v.scenarioGroups.map(x=>'<table>'+rows(x)+'</table>').join(''):'<p>未知，未推算正式服务。</p>')+'</section>'+(v.districtContext?'<section><h2>本区原模型、C/D候选背景（独立，不计入选中方案）</h2><table>'+rows(v.districtContext)+'</table></section>':'')+(v.rejectedCandidates.length?'<section><h2>拒绝/缺证，未暂存、未选择</h2>'+v.rejectedCandidates.map(r=>'<p>'+esc(r.buildingId)+' · '+esc(r.districtId)+' · '+esc(r.reason)+'</p>').join('')+'</section>':'')+(v.candidateReviews.length?'<section><h2>审阅选中方案（无建设批准）</h2>'+v.candidateReviews.map(r=>'<p>'+esc(r.buildingId)+' · '+esc(r.reason)+(pin.snapshotDigest?'<a href="'+esc('/shadow-object/object?'+new URLSearchParams({snapshotDigest:pin.snapshotDigest,id:r.buildingId}))+'">查看A原候选对象</a>':'')+'</p>' ).join('')+'</section>':'')+'<p>选中候选摘要 '+esc(v.digest)+'</p></html>';
}
export function createCandidateCombinationPreviewHandler({authorize,readCurrentPin,readGroup,readDistrictContext,readRejectedCandidates=()=>[]}={}){
 if([authorize,readCurrentPin,readGroup,readDistrictContext,readRejectedCandidates].some(f=>typeof f!=='function'))throw Error('owner scoped readers required');
 return async req=>{
  const u=new URL(req.url),preview=u.pathname===route+'/preview';
  const exporting=u.pathname===route+'/export';
  if(!preview&&!exporting&&u.pathname!==route)return deny(404);if(req.method!=='GET')return deny(405);
  const optional=['selectionDigest','snapshotDigest','filter'];
  if([...u.searchParams.keys()].some(k=>![...keys,...optional].includes(k)||u.searchParams.getAll(k).length!==1)||keys.some(k=>u.searchParams.getAll(k).length!==1))return deny(400);
  const scopeId=u.searchParams.get('scopeId'),pin=Object.fromEntries(pinKeys.map(k=>[k,u.searchParams.get(k)])),filter=u.searchParams.get('filter')??'all';
  if(u.searchParams.has('selectionDigest'))pin.selectionDigest=u.searchParams.get('selectionDigest');
  if(u.searchParams.has('snapshotDigest'))pin.snapshotDigest=u.searchParams.get('snapshotDigest');
  if(pin.selectionDigest!==undefined&&!hex(pin.selectionDigest)||pin.snapshotDigest!==undefined&&!hex(pin.snapshotDigest)||!['all','blocked','rejected'].includes(filter))return deny(400);
  if(scopeId!=='YD'&&!['state','city','district'].includes(map.get(scopeId)?.tier)||!/^[0-9a-f]{40}$/.test(pin.revision)||pinKeys.filter(k=>k!=='revision').some(k=>!hex(pin[k])))return deny(400);
  try{
   if(await authorize(req,{scopeId,pin})!==true)return deny(403);
   if(!equalPin(pin,await readCurrentPin()))return deny(409);
   const v=await readGroup(scopeId,pin);
   const c=map.get(scopeId)?.tier==='district'?await readDistrictContext(scopeId,pin):null;
   const rejected=await readRejectedCandidates(scopeId,pin);
   if(!equalPin(pin,await readCurrentPin()))return deny(409);
   if(await authorize(req,{scopeId,pin})!==true)return deny(403);
   if(!equalPin(pin,await readCurrentPin()))return deny(409);
   if(!v||v.scope!=='candidate-combination-impact-v1'||v.id!==scopeId||v.formalCapacity!==null||v.formalWriteAuthorized!==false)return deny(404);
   let districtContext=null;
   if(c!==null){
    if(c.districtId!==scopeId||c.actualAvailable!==null||c.formalCapacity!==null||c.residentialExportDigest!==pin.residentialExportDigest||c.baseProofDigest!==pin.baseProofDigest||c.nonresidentialArchiveDigest!==pin.nonresidentialArchiveDigest)return deny(503);
    districtContext={modelPopulation:c.modelPopulation,reviewOnlyCandidateFloors:c.reviewOnlyCandidateFloors,candidateBedPlaces:c.candidateBedPlaces,baseCandidateSchoolAreaPlaces:c.baseCandidateSchoolAreaPlaces,formalCapacity:null};
    if(Object.values(districtContext).some(x=>x!==null&&(!finite(x)||x<0)))return deny(503);
   }
   if(!Array.isArray(rejected)||rejected.some(r=>r.scope!=='rejected-candidate-review-v1'||r.revision!==pin.revision||!lineage(r.districtId)?.includes(scopeId)||r.staged!==false||r.selected!==false||r.formalCapacity!==null||r.activationEligible!==false||r.formalWriteAuthorized!==false||!hex(r.ownerReferenceDigest)||!hex(r.transportReviewDigest)))return deny(503);
   const rejectedCandidates=rejected.map(r=>({buildingId:r.buildingId,districtId:r.districtId,reason:r.reason,ownerReferenceDigest:r.ownerReferenceDigest,transportReviewDigest:r.transportReviewDigest,staged:false,selected:false,formalCapacity:null}));
   const whitelist=['scope','id','digest','selectedPhysicalCandidates','sourceFootprintM2','candidateFootprintM2','footprintDeltaM2','candidateGrossM2','candidateFunctionalRooms','unknownScenarioCandidates','observedTransportBlocks','unknownTransport','blockedCandidateReviews','formalCapacity','formalWriteAuthorized'];
   const publicSummary=Object.fromEntries(whitelist.map(k=>[k,v[k]]));
   const candidateReviews=v.candidateReviews.filter(r=>filter==='all'||filter==='blocked'&&r.disposition==='blocked-owner-or-physical-review').map(r=>({buildingId:r.buildingId,districtId:r.districtId,ownerReferenceDigest:r.ownerReferenceDigest,impactDigest:r.impactDigest,objectDigest:r.objectDigest,archiveDigest:r.archiveDigest,transportReviewDigest:r.transportReviewDigest,disposition:r.disposition,reason:r.reason,sourceFootprintM2:r.sourceFootprintM2,candidateFootprintM2:r.candidateFootprintM2,footprintDeltaM2:r.footprintDeltaM2,candidateGrossM2:r.candidateGrossM2,candidateFunctionalRooms:r.candidateFunctionalRooms,capacityScenario:r.capacityScenario?{policyId:r.capacityScenario.policyId,unit:r.capacityScenario.unit,areaScenarioUnits:r.capacityScenario.areaScenarioUnits}:null,formalCapacity:null,activationEligible:false}));
   const scenarioGroups=v.scenarioGroups.map(r=>({policyId:r.policyId,unit:r.unit,knownCandidates:r.knownCandidates,areaScenarioUnits:r.areaScenarioUnits}));
   const payload={...publicSummary,scenarioGroups,candidateReviews,districtContext,rejectedCandidates:filter==='blocked'?[]:rejectedCandidates,pin,filter,unfilteredSummary:true};
   return new Response(preview?page(payload,pin):JSON.stringify(payload),{headers:{...headers,...(exporting?{'Content-Disposition':'attachment; filename="candidate-impact-'+scopeId+'.json"'}:{}),'Content-Type':preview?'text/html; charset=utf-8':'application/json; charset=utf-8'}});
  }catch{return deny(503)}
 };
}

// Separate rejected owner-candidate preflight: never enters A staged/selected
// index or group totals. Exact B receipt and owner candidate pin required.
export function describeRejectedCandidate({reference,review,verifyOwnerReference}={}){
 if(typeof verifyOwnerReference!=='function'||verifyOwnerReference(reference)!==true||!lineage(reference?.districtId)||!hex(reference.ownerReferenceDigest)||review?.id!==reference.buildingId||review.districtId!==reference.districtId||review.sourcePin?.candidateDigest!==reference.ownerReferenceDigest||review.sourcePin.sourceRevision!==reference.revision||review.status!=='blocked'||review.activationEligible!==false||review.actualRights!==null||review.formalWriteAuthorized!==false||review.actualOperatingCapacity!==null)return null;
 const {reviewDigest,...core}=review;if(!hex(reviewDigest)||h(core)!==reviewDigest)return null;
 return {scope:'rejected-candidate-review-v1',revision:reference.revision,districtId:reference.districtId,buildingId:reference.buildingId,ownerReferenceDigest:reference.ownerReferenceDigest,transportReviewDigest:reviewDigest,reason:review.reason,staged:false,selected:false,formalCapacity:null,activationEligible:false,formalWriteAuthorized:false};
}
