// Same source object, three mutually exclusive reference alternatives. Only
// compare pairs where original room IDs and area policy units were retained.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const geo=new Map(territories.map(t=>[t.id,t])),districts=territories.filter(t=>t.tier==='district'),anc=id=>[id,geo.get(id)?.parentId,geo.get(geo.get(id)?.parentId)?.parentId,'YD'];
const auth={actualLandRights:null,actualOperatingCapacity:null,actualVerticalRouteVerified:null,actualStructuralApproval:null,actualFireApproval:null,actualNewEntranceAccess:null,formalWriteAuthorized:false,activationEligible:false};
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),close=(a,b)=>Math.abs(a-b)<1e-6;
function compare(low,stack){
 if(low.sourceBuildingId!==stack.sourceBuildingId||low.candidateDigest!==stack.lowRiseComparison?.lowRiseCandidateDigest||stack.lowRiseComparison.alternativesMutuallyExclusive!==true||stack.alternativeMode!=='stacked-by-original-function-floor'||low.actualCapacity!==null||stack.actualCapacity!==null||low.formallyPlaced!==false||stack.formallyPlaced!==false||low.programme!==stack.programme||low.functionalRooms!==stack.functionalRooms||!close(low.referenceSingleBuildingCandidateGrossM2,stack.referenceSingleBuildingCandidateGrossM2)||!close(low.originalMappedFootprintM2,stack.originalMappedFootprintM2)||!close(low.buildingGroundM2,stack.lowRiseComparison.lowRiseBuildingGroundM2)||!close(low.campusEnvelopeM2,stack.lowRiseComparison.lowRiseCampusEnvelopeM2))return null;
 const policies=[],m=new Map(low.policies.map(p=>[p.policyId,p]));
 for(const p of stack.policies){
  const l=m.get(p.policyId);
  if(!l||l.unit!==p.unit||l.matchingRooms!==p.matchingRooms||l.referenceSingleBuildingAreaScenarioUnits!==p.referenceSingleBuildingAreaScenarioUnits||l.campusAreaScenarioUnits!==p.campusAreaScenarioUnits||p.campusAreaScenarioUnits!==p.referenceSingleBuildingAreaScenarioUnits||l.formalCapacity!==null||p.formalCapacity!==null)return null;
  policies.push({policyId:p.policyId,unit:p.unit,referenceSingleBuildingAreaScenarioUnits:p.referenceSingleBuildingAreaScenarioUnits,lowRiseAreaScenarioUnits:l.campusAreaScenarioUnits,stackedAreaScenarioUnits:p.campusAreaScenarioUnits,matchingRooms:p.matchingRooms,actualCapacity:null});
 }
 if(policies.length!==low.policies.length)return null;
 return {sourceBuildingId:stack.sourceBuildingId,programme:stack.programme,campusType:stack.campusType,originalMappedFootprintM2:low.originalMappedFootprintM2,originalSingleCandidateGrossM2:low.referenceSingleBuildingCandidateGrossM2,lowRiseCandidateDigest:low.candidateDigest,stackedCandidateDigest:stack.candidateDigest,lowRiseBuildings:low.candidateBuildings,stackedBuildings:stack.candidateBuildings,stackedMultiLevelBuildings:stack.stackedMultiLevelBuildings,stackedCandidateStoreys:stack.candidateStoreys,lowRiseBuildingGroundM2:low.buildingGroundM2,stackedBuildingGroundM2:stack.buildingGroundM2,groundDeltaM2:stack.buildingGroundM2-low.buildingGroundM2,lowRiseCampusEnvelopeM2:low.campusEnvelopeM2,stackedCampusEnvelopeM2:stack.campusEnvelopeM2,envelopeDeltaM2:stack.campusEnvelopeM2-low.campusEnvelopeM2,lowRiseCandidateGrossM2:low.campusCandidateGrossM2,stackedCandidateGrossM2:stack.campusCandidateGrossM2,grossDeltaM2:stack.campusCandidateGrossM2-low.campusCandidateGrossM2,stackedRoofPlateM2:stack.candidateRoofPlateM2,stackedVerticalCoreReserveM2:stack.candidateVerticalCoreReserveM2,policies,...auth};
}
export function createStackedCampusComparisonContext({revision,boundaryManifestDigest,policyDigest,readLowRiseScope,verifyLowRiseScope,readStackedScope,verifyStackedScope}={}){
 if(!revision||![boundaryManifestDigest,policyDigest].every(hex)||[readLowRiseScope,verifyLowRiseScope,readStackedScope,verifyStackedScope].some(f=>typeof f!=='function'))throw Error('exact D/E campus owner readers required');
 let rows=new Map(),pin=null;const groups=new Map(),cache=new Map();
 for(const d of districts)for(const id of anc(d.id)){if(!groups.has(id))groups.set(id,[]);groups.get(id).push(d.id)}
 const api=Object.freeze({
  async refresh({lowRiseManifest,stackedManifest,expectedLowRiseDigest,expectedStackedDigest}){
   const {digest:lowDigest,...lm}=lowRiseManifest??{}, {digest:stackDigest,...sm}=stackedManifest??{};
   if(!hex(lowDigest)||!hex(stackDigest)||lowDigest!==expectedLowRiseDigest||stackDigest!==expectedStackedDigest||h(lm)!==lowDigest||h(sm)!==stackDigest||lm.scope!=='campus-candidate-national-index-v1'||sm.scope!==lm.scope||sm.lowRiseManifestDigest!==lowDigest||sm.alternativeMode!=='stacked-by-original-function-floor'||sm.mutuallyExclusiveWithLowRise!==true||lm.revision!==revision||sm.revision!==revision||lm.boundaryManifestDigest!==boundaryManifestDigest||sm.boundaryManifestDigest!==boundaryManifestDigest||lm.baseManifestDigest!==sm.baseManifestDigest||lm.specializedManifestDigest!==sm.specializedManifestDigest||lm.districts?.length!==296||sm.districts?.length!==296||lm.actualCapacity!==null||sm.actualCapacity!==null||lm.formalWriteAuthorized!==false||sm.formalWriteAuthorized!==false)throw Error('mutually exclusive campus manifests mismatch');
   const lp={revision,boundaryManifestDigest,campusManifestDigest:lowDigest,policyDigest},sp={revision,boundaryManifestDigest,campusManifestDigest:stackDigest,policyDigest},lowRefs=new Map(lm.districts.map(r=>[r.districtId,r])),next=new Map(),changed=[],touched=new Set();
   for(const r of sm.districts){
    const id=r.districtId,l=lowRefs.get(id);if(geo.get(id)?.tier!=='district'||next.has(id)||!l||r.sourceFacilities!==l.sourceFacilities||r.candidateCount+r.stackedNotApplicableCount+r.unresolvedCount+r.existingEnvelopeFitCount!==r.sourceFacilities)throw Error('stacked district cohort mismatch');
    const old=rows.get(id),ref=h([l.digest,r.digest,policyDigest]);
    if(old?.ref===ref){next.set(id,old);continue}
    const [lowBound,stackBound]=await Promise.all([readLowRiseScope(id,lp),readStackedScope(id,sp)]),low=lowBound?.group,stack=stackBound?.group;
    if(!low||!stack||low.id!==id||stack.id!==id||low.candidateFacilities!==l.candidateCount||stack.candidateFacilities!==r.candidateCount||await verifyLowRiseScope(lowBound,{id,pin:lp})!==true||await verifyStackedScope(stackBound,{id,pin:sp})!==true)throw Error('district comparison source binding mismatch');
    const lowById=new Map(low.districtComparisons.map(x=>[x.sourceBuildingId,x])),comparisons=stack.districtComparisons.map(x=>compare(lowById.get(x.sourceBuildingId)??{},x));
    if(comparisons.some(x=>!x)||new Set(comparisons.map(x=>x.sourceBuildingId)).size!==comparisons.length)throw Error('stacked alternatives comparison mismatch');
    const core={districtId:id,ref,sourceFacilities:r.sourceFacilities,matchedStackedFacilities:r.candidateCount,notApplicable:r.stackedNotApplicableCount,unresolved:r.unresolvedCount,comparisons,...auth};
    next.set(id,{...core,digest:h(core)});changed.push(id);for(const a of anc(id))touched.add(a);
   }
   if(next.size!==296)throw Error('incomplete stacked campus comparison');rows=next;pin={revision,boundaryManifestDigest,lowRiseManifestDigest:lowDigest,stackedManifestDigest:stackDigest,policyDigest};for(const id of touched)cache.delete(id);
   return {changedDistricts:changed,touchedScopes:[...touched],unchangedDistricts:296-changed.length};
  },
  readScope(id,q){
   if(!pin||Object.keys(pin).some(k=>pin[k]!==q?.[k])||rows.size!==296||!groups.has(id))return null;
   let g=cache.get(id);
   if(!g){
    const ds=groups.get(id).map(d=>rows.get(d)),c=ds.flatMap(r=>r.comparisons),policies=new Map();
    for(const r of c)for(const p of r.policies){const v=policies.get(p.policyId)??{policyId:p.policyId,unit:p.unit,referenceSingleBuildingAreaScenarioUnits:0,lowRiseAreaScenarioUnits:0,stackedAreaScenarioUnits:0,matchingRooms:0,sourceFacilities:0,actualCapacity:null};for(const k of ['referenceSingleBuildingAreaScenarioUnits','lowRiseAreaScenarioUnits','stackedAreaScenarioUnits','matchingRooms'])v[k]+=p[k];v.sourceFacilities++;policies.set(p.policyId,v)}
    const fields=['originalMappedFootprintM2','originalSingleCandidateGrossM2','lowRiseBuildingGroundM2','stackedBuildingGroundM2','groundDeltaM2','lowRiseCampusEnvelopeM2','stackedCampusEnvelopeM2','envelopeDeltaM2','lowRiseCandidateGrossM2','stackedCandidateGrossM2','grossDeltaM2','stackedRoofPlateM2','stackedVerticalCoreReserveM2'];
    const core={scope:'three-way-stacked-campus-comparison-v1',id,districtCount:ds.length,sourceFacilities:sum(ds,r=>r.sourceFacilities),matchedStackedFacilities:c.length,notApplicable:sum(ds,r=>r.notApplicable),unresolved:sum(ds,r=>r.unresolved),lowRiseBuildings:sum(c,r=>r.lowRiseBuildings),stackedBuildings:sum(c,r=>r.stackedBuildings),stackedMultiLevelBuildings:sum(c,r=>r.stackedMultiLevelBuildings),stackedCandidateStoreys:sum(c,r=>r.stackedCandidateStoreys),areas:Object.fromEntries(fields.map(k=>[k,c.length?sum(c,r=>r[k]):null])),policies:[...policies.values()],sourceRefs:ds.map(r=>({districtId:r.districtId,digest:r.digest})),districtComparisons:geo.get(id)?.tier==='district'?c:undefined,allThreeMutuallyExclusive:true,areaSumsNotParcelUnion:true,roofNotAdditionalStorey:true,verticalCoreReserveIncludedInCommonArea:true,actualOriginalOrCandidateCapacity:null,...auth};
    g={...core,digest:h(core)};cache.set(id,g);
   }
   const core={id,...pin,groupDigest:g.digest};return {group:structuredClone(g),binding:{...core,bindingDigest:h(core)}};
  },
  verifyScope(bound,{id,pin}){const current=api.readScope(id,pin);return !!current&&h(current)===h(bound)}
 });return api;
}
const PATH='/candidate-campus-three-way',pins=['revision','boundaryManifestDigest','lowRiseManifestDigest','stackedManifestDigest','policyDigest'],headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'"},deny=status=>new Response(null,{status,headers});
function html(g,pin){
 const esc=x=>String(x??'未知').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),v=x=>x===null?'未知':Math.round(x*100)/100;
 const labels={originalMappedFootprintM2:'原地图足迹（非正式总楼面）',originalSingleCandidateGrossM2:'原单栋候选楼面',lowRiseBuildingGroundM2:'低层多栋候选栋足迹',stackedBuildingGroundM2:'叠层候选栋足迹',groundDeltaM2:'叠层减增地面',lowRiseCampusEnvelopeM2:'低层局部包络',stackedCampusEnvelopeM2:'叠层局部包络',envelopeDeltaM2:'叠层减增局部包络',lowRiseCandidateGrossM2:'低层候选毛面积',stackedCandidateGrossM2:'叠层候选毛面积',grossDeltaM2:'叠层减增毛面积',stackedRoofPlateM2:'叠层屋顶参考板（不是额外楼层）',stackedVerticalCoreReserveM2:'叠层垂直核心预留（已含公区）'};
 return '<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>三种设施候选比较</title><style>body{font:16px system-ui;max-width:960px;margin:1rem auto;padding:0 1rem;box-sizing:border-box;overflow-wrap:anywhere}section{margin:1rem 0;padding:1rem;border:1px solid #ccc}article{padding:.5rem;border-bottom:1px solid #ddd}select,button{max-width:100%}</style><h1>三种设施候选比较 · '+esc(g.id)+'</h1><p>同一原设施的单栋、低层多栋、竖向多栋三套方案互斥，不能相加。实际容量、地权、结构、消防、实际垂直通行和新入口未知。</p><form method="get"><label>行政范围 <select name="scopeId">'+[{id:'YD',name:'全国'},...territories.filter(t=>['state','city','district'].includes(t.tier))].map(t=>'<option value="'+esc(t.id)+'"'+(t.id===g.id?' selected':'')+'>'+esc(t.name??t.id)+'</option>').join('')+'</select></label>'+pins.map(k=>'<input type="hidden" name="'+k+'" value="'+esc(pin[k])+'">').join('')+'<button>读取候选</button></form><a href="'+PATH+'/export?'+esc(new URLSearchParams({scopeId:g.id,...pin}))+'">导出三方案比较</a><section><h2>匹配候选来源</h2><p>原设施 '+g.sourceFacilities+'，同源三方案 '+g.matchedStackedFacilities+'，原功能不适用叠层 '+g.notApplicable+'，未解 '+g.unresolved+'。叠层 '+g.stackedMultiLevelBuildings+' 多层候选栋，'+g.stackedCandidateStoreys+' 候选层；屋顶不计额外楼层。</p></section><section><h2>同源面积 m²（逐方案合计，不是地块并集）</h2>'+Object.entries(g.areas).map(([k,x])=>'<article>'+esc(labels[k]??k)+'：'+esc(v(x))+'</article>').join('')+'</section><section><h2>同一功能政策单位（单栋→低层多栋→竖向多栋）</h2>'+g.policies.map(p=>'<article>'+esc(p.policyId)+'<br>'+p.referenceSingleBuildingAreaScenarioUnits+' → '+p.lowRiseAreaScenarioUnits+' → '+p.stackedAreaScenarioUnits+' '+esc(p.unit)+'；实际容量未知</article>').join('')+'</section></html>';
}
export function createStackedCampusComparisonHandler({authorize,readCurrentPin,readScope,verifyScope}={}){
 if([authorize,readCurrentPin,readScope,verifyScope].some(f=>typeof f!=='function'))throw Error('D/E source-bound readers required');
 return async req=>{
  const u=new URL(req.url),preview=u.pathname===PATH+'/preview',exp=u.pathname===PATH+'/export';
  if(!preview&&!exp&&u.pathname!==PATH)return deny(404);if(req.method!=='GET')return deny(405);
  const id=u.searchParams.get('scopeId'),pin=Object.fromEntries(pins.map(k=>[k,u.searchParams.get(k)])),same=p=>p&&pins.every(k=>p[k]===pin[k]);
  if([...u.searchParams.keys()].length!==pins.length+1||['scopeId',...pins].some(k=>u.searchParams.getAll(k).length!==1)||id!=='YD'&&!['state','city','district'].includes(geo.get(id)?.tier)||!/^[a-f0-9]{40}$/.test(pin.revision)||pins.slice(1).some(k=>!hex(pin[k])))return deny(400);
  try{
   if(await authorize(req,{id,pin})!==true)return deny(403);if(!same(await readCurrentPin()))return deny(409);
   const bound=await readScope(id,pin);if(!same(await readCurrentPin()))return deny(409);if(await authorize(req,{id,pin})!==true)return deny(403);
   const g=bound?.group,b=bound?.binding;if(!g||g.id!==id||g.scope!=='three-way-stacked-campus-comparison-v1'||Object.entries(auth).some(([k,v])=>g[k]!==v)||g.actualOriginalOrCandidateCapacity!==null||!b||!same(b)||b.id!==id||b.groupDigest!==g.digest)return deny(503);
   const {digest,...core}=g,{bindingDigest,...bc}=b;
   if(h(core)!==digest||h(bc)!==bindingDigest||await verifyScope(bound,{id,pin})!==true)return deny(503);if(!same(await readCurrentPin()))return deny(409);
   return new Response(preview?html(g,pin):JSON.stringify(bound),{headers:{...headers,'Content-Type':preview?'text/html; charset=utf-8':'application/json; charset=utf-8',...(exp?{'Content-Disposition':'attachment; filename="campus-three-way-'+id+'.json"'}:{})}});
  }catch{return deny(503)}
 };
}
