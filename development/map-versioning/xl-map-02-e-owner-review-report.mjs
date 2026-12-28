// Cross-owner candidate review checklist. Consumes exact source evidence;
// never changes A stages, B roads, C housing, D plans or E formal capacities.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const stage=(owner,status,reason,evidence=[])=>({owner,status,reason,evidenceDigests:evidence.filter(hex),formalApproval:false});
function physicalImpact(p,ref){
 if(p?.scope!=='candidate-building-impact-v1'||p.ownerReferenceDigest!==ref.ownerReferenceDigest||p.buildingId!==ref.objectId||p.districtId!==ref.districtId||p.revision!==ref.revision||p.formalWriteAuthorized!==false||p.before.formalCapacity!==null||p.comparableDelta.officialCapacity!==null)return null;
 const {digest,...core}=p;return h(core)===digest?p:null;
}
function roadReceipt(r,ref){
 if(!r)return null;
 const {reviewDigest,...core}=r;
 if(!hex(reviewDigest)||h(core)!==reviewDigest||r.id!==ref.objectId||r.districtId!==ref.districtId||r.sourcePin?.sourceRevision!==ref.revision||r.sourcePin?.candidateDigest!==ref.ownerReferenceDigest||r.status!=='blocked'||!r.physicalEvidence||r.actualRights!==null||r.actualOperatingCapacity!==null||r.activationEligible!==false||r.formalWriteAuthorized!==false)return null;
 return r;
}
function housingProposal(p,ref){
 if(p?.scope!=='candidate-new-residential-site-review-v1'||p.status!=='unplaced-source-development-site-review'||p.sourceSiteId!==ref.objectId||p.districtId!==ref.districtId||p.proposalDigest!==ref.ownerReferenceDigest||p.sourcePin?.sourceRevision!==ref.revision||p.stopBoxIsCadastralParcel!==false||p.placement!==null||p.actualOwnership!==null||p.actualAvailable!==null||p.formalWriteAuthorized!==false||p.mayActivate!==false)return null;
 const {proposalDigest,...core}=p;return h(core)===proposalDigest?p:null;
}
function asReference(ref){
 return ref&&typeof ref.districtId==='string'&&typeof ref.objectId==='string'&&typeof ref.revision==='string'&&hex(ref.ownerReferenceDigest)&&['D-existing-building','C-new-residential-site','B-road-dependency'].includes(ref.kind);
}
async function project(ref,record,verifyOwnerReference,pin){
 if(!asReference(ref)||await verifyOwnerReference(ref,record,pin)!==true)return null;
 const out={kind:ref.kind,objectId:ref.objectId,districtId:ref.districtId,ownerReferenceDigest:ref.ownerReferenceDigest,stages:{},candidateScenario:null,activationEligible:false,formalWriteAuthorized:false};
 if(ref.kind==='D-existing-building'){
  const p=physicalImpact(record.impact,ref);if(!p)return null;
  const b=record.roadReview?roadReceipt(record.roadReview,ref):null;if(record.roadReview&&!b||b&&b.sourcePin.shardDigest!==pin.mapShardDigest)return null;
  const a=record.aObject;
  if(a&&(!hex(a.objectDigest)||!hex(a.snapshotDigest)||a.objectId!==ref.objectId||a.districtId!==ref.districtId||a.ownerReferenceDigest!==ref.ownerReferenceDigest||a.activationEligible!==false))return null;
  out.stages.geometry=stage('D/A','candidate-geometry-verified','original-map-footprint-and-candidate-floor-plan',[p.geometryDigest,p.archiveDigest,a?.objectDigest]);
  out.stages.addressAndLand=stage('A/原权利owner','unknown','original-address-retained-but-parcel-rights-and-cadastral-permission-unverified',[ref.ownerReferenceDigest]);
  out.stages.traffic=stage('B',b?'blocked-or-incomplete':'unknown',b?.reason??'road-owner-review-unavailable',[b?.reviewDigest]);
  out.stages.capacity=stage('D/E/设施运营owner','unknown','candidate-area-only-equipment-staff-rights-and-operation-unverified',[p.digest]);
  out.candidateScenario={originalFootprintM2:p.before.sourceFootprintM2,candidateFootprintM2:p.after.candidateFootprintM2,candidateGrossM2:p.after.candidateGrossM2,candidateFunctionalRooms:p.after.candidateFunctionalRooms,actualCapacity:null};
  out.objectLink=a?{snapshotDigest:a.snapshotDigest,objectDigest:a.objectDigest}:null;
 }else if(ref.kind==='C-new-residential-site'){
  const p=housingProposal(record.proposal,ref);if(!p||p.sourcePin.manifestDigest!==pin.manifestDigest||p.sourceShardDigest!==pin.mapShardDigest)return null;
  const review=record.review;if(!review||review.status!=='blocked-unplaced'||review.formalWriteAuthorized!==false||review.mayActivate!==false||review.actualOwnership!==null||typeof review.reason!=='string'||review.placement!==null)return null;
  out.stages.geometry=stage('C/A','candidate-geometry-verified','unplaced-housing-design-and-source-stop-box-only-not-cadastral-parcel',[p.proposalDigest,p.sourceGeometryDigest,p.design?.designDigest]);
  out.stages.addressAndLand=stage('C/原权利owner','blocked-or-incomplete',review.reason,[p.proposalDigest]);
  out.stages.traffic=stage('B/C','unknown','new-entrance-road-emergency-and-collision-evidence-unavailable');
  out.stages.capacity=stage('C/E','unknown','unplaced-design-households-beds-not-existing-dwellings-or-supply',[p.proposalDigest]);
  out.candidateScenario={designCandidateHouseholds:p.design.candidateHouseholds,designCandidateBeds:p.design.candidateBedPlaces,designCandidateGrossM2:p.design.grossM2,approvedOrPlaced:false,actualResidentialCapacity:null,actualLandAvailability:null};
  out.objectLink=null;
 }else{
  const b=roadReceipt(record.roadReview,ref);if(!b||b.sourcePin.shardDigest!==pin.mapShardDigest)return null;
  out.stages.geometry=stage('B/A','candidate-geometry-verified','original-source-and-shadow-road-review',[b.reviewDigest]);
  out.stages.addressAndLand=stage('A/原权利owner','unknown','road-rights-and-registered-access-unverified');
  out.stages.traffic=stage('B','blocked-or-incomplete',b.reason,[b.reviewDigest]);
  out.stages.capacity=stage('B/交通运营owner','unknown','no-verified-service-operation-or-approved-passenger-capacity');
  out.candidateScenario=null;out.objectLink=null;
 }
 out.stages.activation=stage('正式审批与发布owner','not-authorized','no-formal-activation-or-write');
 return {...out,digest:h(out)};
}
// Owner refs are scoped; an unavailable record invalidates this report rather
// than serving previous review as current. Nothing asks owners to take action.
export function createDistrictOwnerReviewSource({revision,readReferences,readRecord,verifyOwnerReference}={}){
 if(typeof revision!=='string'||[readReferences,readRecord,verifyOwnerReference].some(f=>typeof f!=='function'))throw Error('owner source required');
 const cache=new Map(),generation=new Map();let recordReads=0;
 return Object.freeze({
  async readDistrict({districtId,pin}={}){
   if(typeof districtId!=='string'||pin?.revision!==revision)return null;
   try{
    const run=(generation.get(districtId)??0)+1;generation.set(districtId,run);
    const refs=await readReferences({districtId,pin});if(!Array.isArray(refs)||refs.some(r=>!asReference(r)||r.districtId!==districtId||r.revision!==revision||!hex(r.referenceDigest))||new Set(refs.map(r=>[r.kind,r.objectId,r.ownerReferenceDigest].join('|'))).size!==refs.length)return null;
    const old=cache.get(districtId),refDigest=h(refs);if(pin.reviewSetDigest!==refDigest||generation.get(districtId)!==run)return null;const samePin=old&&h(old.pin)===h(pin),stablePin=old&&['revision','manifestDigest','mapShardDigest','ownerSourceDigest'].every(k=>old.pin[k]===pin[k]);if(old?.refDigest===refDigest&&samePin)return structuredClone(old);
    const priorRows=new Map((stablePin?old.items:[]).map(x=>[x.kind+'|'+x.objectId+'|'+x.ownerReferenceDigest,x]));
    const items=[];
    for(const r of refs){
     const key=r.kind+'|'+r.objectId+'|'+r.ownerReferenceDigest,previous=priorRows.get(key);
     if(previous?.referenceDigest===r.referenceDigest){items.push(previous);continue}
     recordReads++;const record=await readRecord(r,pin),row=await project(r,record,verifyOwnerReference,pin);if(!row)return null;
     items.push({...row,referenceDigest:r.referenceDigest});
    }
    const tasks=new Map();for(const x of items)for(const [stageName,s] of Object.entries(x.stages)){
     if(s.status==='candidate-geometry-verified')continue;
     const core={objectId:x.objectId,stage:stageName,owner:s.owner,status:s.status,reason:s.reason,evidenceDigests:s.evidenceDigests},key=h(core);
     if(tasks.has(key))tasks.get(key).kinds.push(x.kind);else tasks.set(key,{...core,kinds:[x.kind]});
    }
    const core={scope:'district-owner-candidate-review-report-v1',districtId,pin,refDigest,items,reviewTasks:[...tasks.values()],formalWriteAuthorized:false,activationEligible:false};
    if(generation.get(districtId)!==run)return null;const result={...core,digest:h(core)};cache.set(districtId,result);return structuredClone(result);
   }catch{return null}
  },
  stats:()=>({cachedDistricts:cache.size,recordReads})
 });
}

const path='/candidate-owner-review';
const pinKeys=['revision','manifestDigest','mapShardDigest','reviewSetDigest','ownerSourceDigest'];
const headers={'Cache-Control':'private, no-store','Vary':'Authorization, Cookie','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'",'X-Content-Type-Options':'nosniff'};
const deny=status=>new Response(null,{status,headers});
const equal=(a,b)=>pinKeys.every(k=>a?.[k]===b?.[k]);
const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const stageNames={geometry:'几何候选核验',addressAndLand:'原地址与合法用地',traffic:'交通、入口与依赖',capacity:'设备、人员和容量',activation:'正式审批与发布'};
const statusNames={'candidate-geometry-verified':'候选几何已核（非正式）','blocked-or-incomplete':'阻塞或证据不全','unknown':'未知','not-authorized':'未获授权'};
function html(v){
 const item=x=>'<article><h2>'+escape(x.objectId+' · '+x.kind)+'</h2>'+(x.objectLink?'<a href="'+escape('/shadow-object/object?'+new URLSearchParams({snapshotDigest:x.objectLink.snapshotDigest,id:x.objectId}))+'">查看A原候选对象</a>':'')+'<table>'+Object.entries(x.stages).map(([k,s])=>'<tr><th>'+escape(stageNames[k])+'</th><td>'+escape(statusNames[s.status])+'<br>'+escape(s.owner)+'<br>'+escape(s.reason)+'</td></tr>').join('')+'</table>'+(x.candidateScenario?'<p>以下仅设计情景，未审批、未放置、不是实际供应。</p><table>'+Object.entries(x.candidateScenario).map(([k,n])=>'<tr><th>'+escape(k)+'</th><td>'+escape(n===null?'未知':n)+'</td></tr>').join('')+'</table>':'')+'</article>';
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>分阶段候选审查</title><style>body{font:16px system-ui;max-width:900px;margin:auto;padding:16px;background:#f6f8fb;color:#18283a}article,section{padding:12px;margin:12px 0;background:white}table{width:100%;table-layout:fixed;border-collapse:collapse}th,td{text-align:left;padding:8px;overflow-wrap:anywhere;border-bottom:1px solid #ddd}p,h1,h2,li{overflow-wrap:anywhere}</style><h1>分阶段候选审查 · '+escape(v.districtId)+'</h1><p>仅审阅。地图、原地址、权利、交通、容量各自由原owner核验；本报告不升级审批、不创建正式设施，也不改任何原记录。</p><a href="'+escape(path+'/export?'+new URLSearchParams({districtId:v.districtId,...v.pin}))+'">导出只读公开审查报告</a>'+v.items.map(item).join('')+'<section><h2>仍须原owner核验</h2><ul>'+v.reviewTasks.map(t=>'<li>'+escape(t.owner+' · '+t.objectId+' · '+stageNames[t.stage]+' · '+t.reason)+'</li>').join('')+'</ul></section><p>审查摘要 '+escape(v.digest)+'</p></html>';
}
export function createDistrictOwnerReviewHandler({authorize,readCurrentPin,readDistrict}={}){
 if([authorize,readCurrentPin,readDistrict].some(f=>typeof f!=='function'))throw Error('owner readers required');
 return async req=>{
  const u=new URL(req.url),preview=u.pathname===path+'/preview',exporting=u.pathname===path+'/export';if(!preview&&!exporting&&u.pathname!==path)return deny(404);if(req.method!=='GET')return deny(405);
  const keys=['districtId',...pinKeys],id=u.searchParams.get('districtId'),pin=Object.fromEntries(pinKeys.map(k=>[k,u.searchParams.get(k)]));
  if([...u.searchParams.keys()].length!==keys.length||keys.some(k=>u.searchParams.getAll(k).length!==1)||!/^YD-[A-Z0-9-]+$/.test(id??'')||!/^[0-9a-f]{40}$/.test(pin.revision)||pinKeys.slice(1).some(k=>!hex(pin[k])))return deny(400);
  try{
   if(await authorize(req,{districtId:id,pin})!==true)return deny(403);if(!equal(pin,await readCurrentPin(id)))return deny(409);
   const v=await readDistrict({districtId:id,pin});
   if(!equal(pin,await readCurrentPin(id)))return deny(409);if(await authorize(req,{districtId:id,pin})!==true)return deny(403);if(!equal(pin,await readCurrentPin(id)))return deny(409);
   if(!v||v.scope!=='district-owner-candidate-review-report-v1'||v.districtId!==id||!equal(pin,v.pin)||v.activationEligible!==false||v.formalWriteAuthorized!==false)return deny(404);
   const {digest,...core}=v;if(h(core)!==digest)return deny(503);
   return new Response(preview?html(v):JSON.stringify(v),{headers:{...headers,...(exporting?{'Content-Disposition':'attachment; filename="candidate-review-'+id+'.json"'}:{}),'Content-Type':preview?'text/html; charset=utf-8':'application/json; charset=utf-8'}});
  }catch{return deny(503)}
 };
}

// A's activation/readiness coordinator may inject this read-only evidence
// view. It is not an approval receipt and cannot satisfy a formal gate.
export function createOwnerReadinessEvidenceReader({readDistrictReport,readCurrentPin,readNewHousingContext=null}={}){
 if(typeof readDistrictReport!=='function'||typeof readCurrentPin!=='function')throw Error('owner report readers required');
 return async ({districtId,objectId,ownerReferenceDigest,expectedReportDigest,pin}={})=>{
  if(typeof objectId!=='string'||!hex(ownerReferenceDigest)||!hex(expectedReportDigest)||!pin||typeof districtId!=='string')return null;
  const matchesPin=x=>equal(pin,x)&&(pin.newHousingExportDigest??null)===(x?.newHousingExportDigest??null);
  if(!matchesPin(await readCurrentPin(districtId)))return null;
  const report=await readDistrictReport({districtId,pin});
  if(!matchesPin(await readCurrentPin(districtId)))return null;
  if(report?.scope!=='district-owner-candidate-review-report-v1'||report.districtId!==districtId||report.digest!==expectedReportDigest||!matchesPin(report.pin)||report.formalWriteAuthorized!==false||report.activationEligible!==false)return null;
  const {digest,...core}=report;if(h(core)!==digest)return null;
  const matching=report.items.filter(x=>x.objectId===objectId&&x.ownerReferenceDigest===ownerReferenceDigest);
  if(!matching.length||matching.some(x=>x.activationEligible!==false||x.formalWriteAuthorized!==false))return null;
  const ownerStages=matching.flatMap(x=>Object.entries(x.stages).map(([stageName,s])=>({kind:x.kind,stage:stageName,owner:s.owner,status:s.status,reason:s.reason,evidenceDigests:s.evidenceDigests,formalApproval:false})));
  let housingContext=null;
  if(matching.some(x=>x.kind==='C-new-residential-site')&&pin.newHousingExportDigest!==undefined&&typeof readNewHousingContext==='function'){
   housingContext=await readNewHousingContext({districtId,pin});
   if(!housingContext||housingContext.formalWriteAuthorized!==false||housingContext.actualAvailable!==null||housingContext.actualNewAddresses!==null||housingContext.actualOccupants!==null)return null;
  }
  if(!matchesPin(await readCurrentPin(districtId)))return null;
  const evidence={scope:'E-candidate-domain-readiness-evidence-v1',districtId,objectId,ownerReferenceDigest,reportDigest:digest,sourcePin:pin,
   evidenceKind:'candidate-evidence-only-not-formal-owner-receipt',candidateGeometryChecked:ownerStages.some(s=>s.stage==='geometry'&&s.status==='candidate-geometry-verified'),ownerStages,
   candidateReferenceType:matching.some(x=>x.kind==='C-new-residential-site')?'original-development-source-id-not-new-registered-address':'original-map-object-id',
   candidateStageCount:matching.length,unresolvedStageCount:ownerStages.filter(s=>s.status!=='candidate-geometry-verified').length,newHousingReviewedCandidateContext:housingContext,
   formalApproval:false,allFormalReceiptsVerified:false,actualRights:null,actualCapacity:null,activationEligible:false,formalWriteAuthorized:false};
  return {...evidence,evidenceDigest:h(evidence)};
 };
}
// Independently consumed C export, not the older residential retrofit totals.
export function createNewHousingReadinessContext({verifyNewHousingImpactExport}={}){
 if(typeof verifyNewHousingImpactExport!=='function')throw Error('C owner verifier required');
 let rows=new Map(),sourcePins=null,exportDigest=null;
 const groups=new Map(),cache=new Map(),geo=new Map(territories.map(t=>[t.id,t]));
 const ancestry=d=>[d,geo.get(d)?.parentId,geo.get(geo.get(d)?.parentId)?.parentId,'YD'];
 const metrics=['reviewedCandidatePlacements','candidateBuildings','candidateResidentialUnits','candidateBeds','candidateGrossM2'];
 for(const d of territories.filter(t=>t.tier==='district'))for(const id of ancestry(d.id)){
  const g=groups.get(id)??{districtCount:0,refs:new Map(),totals:Object.fromEntries(metrics.map(k=>[k,0]))};g.districtCount++;groups.set(id,g);
 }
 function apply(row,sign){for(const id of ancestry(row.districtId)){const g=groups.get(id);cache.delete(id);if(sign===1)g.refs.set(row.districtId,row.summaryDigest);else g.refs.delete(row.districtId);for(const k of metrics)g.totals[k]+=sign*row.summary[k];}}
 const api=Object.freeze({
  refresh(exported,expectedDigest){
   if(!hex(expectedDigest)||exported?.exportDigest!==expectedDigest||exported.scenarioMode!=='current-authoritative-candidate-review'||verifyNewHousingImpactExport(exported)!==true)throw Error('C new housing receipt mismatch');
   const next=new Map(),changed=[],unchanged=[];
   for(const r of exported.rows){
    const s=r.summary;if(r.districtId!==s?.districtId||next.has(r.districtId)||s.formalWriteAuthorized!==false||s.actualAvailable!==null||s.actualNewAddresses!==null||s.actualOccupants!==null||s.actualOwnership!==null)throw Error('invalid C district review context');
    const old=rows.get(r.districtId);if(old?.summaryDigest===r.summaryDigest){next.set(r.districtId,old);unchanged.push(r.districtId);}
    else{next.set(r.districtId,structuredClone(r));changed.push(r.districtId);}
   }
   if(next.size!==296||next.size!==territories.filter(t=>t.tier==='district').length||[...next.keys()].some(d=>geo.get(d)?.tier!=='district'))throw Error('incomplete C evidence scope');
   for(const id of changed){if(rows.has(id))apply(rows.get(id),-1);apply(next.get(id),1);}
   rows=next;sourcePins=structuredClone(exported.sourcePins);exportDigest=expectedDigest;
   return {changed,unchanged,exportDigest};
  },
  readDistrict({districtId,pin}={}){
   const r=rows.get(districtId);if(!r||pin?.newHousingExportDigest!==exportDigest||pin.revision!==sourcePins.mapRevision||pin.manifestDigest!==sourcePins.manifestDigest)return null;
   const s=r.summary;
   return {scope:'C-new-residential-reviewed-candidate-context-v1',districtId,summaryDigest:r.summaryDigest,exportDigest,reviewedCandidatePlacements:s.reviewedCandidatePlacements,candidateBuildings:s.candidateBuildings,candidateResidentialUnits:s.candidateResidentialUnits,candidateBeds:s.candidateBeds,candidateGrossM2:s.candidateGrossM2,actualAvailable:null,actualNewAddresses:null,actualOccupants:null,actualOwnership:null,formalWriteAuthorized:false};
  },
  readScope({id,pin}={}){
   const g=groups.get(id);if(!g||pin?.newHousingExportDigest!==exportDigest||pin.revision!==sourcePins?.mapRevision||pin.manifestDigest!==sourcePins?.manifestDigest)return null;
   if(!cache.has(id)){
    const core={scope:'C-new-residential-reviewed-candidate-rollup-v1',id,districtCount:g.districtCount,readDistrictCount:g.refs.size,sourceDigest:h([...g.refs].sort(([a],[b])=>a.localeCompare(b))),...g.totals,actualAvailable:null,actualNewAddresses:null,actualOccupants:null,actualOwnership:null,formalWriteAuthorized:false};cache.set(id,{...core,digest:h(core)});
   }
   return structuredClone(cache.get(id));
  },
  readBoundScope({id,pin}={}){
   const group=api.readScope({id,pin});if(!group)return null;
   const body={scope:'C-new-housing-source-binding-v1',id,revision:sourcePins.mapRevision,manifestDigest:sourcePins.manifestDigest,exportDigest,groupDigest:group.digest,groupSourceDigest:group.sourceDigest};
   return {group,sourceBinding:{...body,bindingDigest:h(body)}};
  },
  verifyBoundScope(value,{id,pin}={}){const expected=api.readBoundScope({id,pin});return expected!==null&&h(expected)===h(value)}
 });return api;
}
