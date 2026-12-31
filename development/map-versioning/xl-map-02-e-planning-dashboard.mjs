// Read-only, owner-injected planning preview. Not mounted on the production worker.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const path='/candidate-planning-capacity', pinKeys=['revision','mapManifestDigest','baseProofDigest','specializedManifestDigest','residentialExportDigest'];
const same=(a,b)=>pinKeys.every(k=>a?.[k]===b?.[k]);
const pinned=p=>typeof p?.revision==='string'&&/^[a-f0-9]{40}$/.test(p.revision)&&pinKeys.slice(1).every(k=>hex(p[k]));
const valid=v=>v===null||Number.isFinite(v)&&v>=0;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const headers={'Cache-Control':'private, no-cache','Vary':'Authorization, Cookie','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'"};
const deny=status=>new Response(null,{status,headers:{...headers,'Cache-Control':'no-store'}});
const groups={
 model:['modelPopulation','modelHousingUnits','modelHousingResidentCapacity','modelEmployed','modelJobs','modelPupilDemand','modelSchoolSeats','modelClinicDailyDemand','modelClinicDailyCapacity','modelHousingDistrictShortfall','modelEmploymentDistrictShortfall','modelSchoolDistrictShortfall','modelClinicDistrictShortfall'],
 mapped:['mappedResidentialBuildings','legacyNumberedRoomKeys','mappedResidentialKnownFloorRectangleM2','residentialUnknownAreaBuildings','mappedSleepingPlacesLowerBound','mappedSleepingKnownFloors','mappedSleepingUnknownFloors','mappedNonresidentialBuildings','mappedNonresidentialFootprintM2','namedSchoolMappedClassroomsLowerBound','namedSchoolMappedSeatsLowerBound','mappedFixedWorksitesVerified','mappedRoleStationsLowerBound','mappedClinicWaitingStationsLowerBound','mappedClinicProviderStationsLowerBound'],
 candidate:['candidateLayoutExactAddressFloors','candidateExpansionFloors','candidateExpansionOldAddressCount','candidateExpansionBedPlaces','ruralShardCandidateAddresses','ruralShardCandidateRooms','ruralShardCandidateBeds','candidateSchoolProgrammeBuildings','candidateClinicProgrammeBuildings','candidateHospitalProgrammeBuildings','candidateOfficeProgrammeBuildings','candidateSchoolAreaPlaces','candidateClinicAreaConsultRooms','candidateOfficeAreaWorkstations'],
 formal:['formalResidents','formalOccupiedHomes','formalHousingAvailable','formalStaffedSchoolSeats','formalClinicDailyCapacity','formalDistrictJobs','formalHousingGap','formalSchoolGap','formalClinicGap','formalEmploymentGap']
};
const pick=(src,keys)=>Object.fromEntries(keys.map(k=>{if(!Object.hasOwn(src,k)||!valid(src[k]))throw Error('invalid metric');return[k,src[k]]}));
function project(view,res,pin,id){
 const b=view?.base,s=view?.specialized;
 if(view?.scope!=='base-plus-specialized-district-view-v1'||view.districtId!==id||view.revision!==pin.revision||view.formalActualCapacity!==null||view.formalWriteAuthorized!==false||
 b?.districtId!==id||b.revision!==pin.revision||b.formalWriteAuthorized!==false||!hex(b.digest)||!hex(b.modelDigest)||!hex(b.housingDigest)||!hex(b.facilityDigest)||
 !s||s.districtId!==id||s.revision!==pin.revision||s.formalCapacity!==null||s.formalWriteAuthorized!==false||!hex(s.sourceDigest)||!hex(s.archiveDistrictDigest)||
 res?.district!==id||res.summary?.district!==id||res.summary?.city!==b.cityId||res.summary?.state!==b.stateId||!hex(res.districtDigest)||!hex(res.summaryDigest)||res.summary?.actualAvailable!==null)throw Error('wrong district evidence');
 const {digest,...baseCore}=b,{sourceDigest,...specialCore}=s;
 const {summaryDigest,...resCore}=res;
 if(hash(baseCore)!==digest||hash(specialCore)!==sourceDigest||hash(resCore)!==summaryDigest)throw Error('wrong source digest');
 const sections=Object.fromEntries(Object.entries(groups).map(([k,keys])=>[k,pick(b.metrics,keys)]));
 if(Object.values(sections.formal).some(v=>v!==null))throw Error('unexpected formal values');
 const residential=pick(res.summary,['reviewOnlyCandidateFloors','candidateOldAddressCount','candidateBedPlaces','conflictFloors','zeroObservedConflictFloors','consistentBuildings','inconsistentBuildings']);
 const specialized=pick(s.metrics,['specializedBaselineSourceBuildings','specializedSupplementalSourceBuildings','genericFallbackSampledBuildings','legacyInteractionObjects','specializedExistingEnvelopeCandidateFits','specializedUnplacedCandidatePlans','specializedCandidateGrossM2','specializedCandidateFunctionalM2','specializedCandidateCirculationAndReserveM2','specializedCandidateEquipmentAreaM2','specializedCandidateRooms']);
 const programmes=Object.fromEntries(Object.entries(s.programmes).map(([k,v])=>[k,pick(v,['baselineSourceBuildings','supplementalSourceBuildings','existingEnvelopeCandidateFits','unplacedCandidatePlans','candidateGrossM2','candidateFunctionalM2','candidateCirculationAndReserveM2','candidateEquipmentAreaM2','candidateRooms'])]));
 return {scope:'district-planning-capacity-preview-v1',districtId:id,cityId:b.cityId,stateId:b.stateId,pin,sourceDigests:{district:digest,model:b.modelDigest,housing:b.housingDigest,facility:b.facilityDigest,specialized:sourceDigest,specializedArchiveDistrict:s.archiveDistrictDigest,residentialArchiveDistrict:res.districtDigest,residentialSummary:res.summaryDigest},sections,residentialReview:residential,specializedReview:specialized,programmes,
 notices:['模型需求及模型缺口不是实际人口或服务缺口','地图样本与旧门号不代表独立可用空间','住宅新候选与旧候选、非住宅专项与基础样本不得相加','候选未核权利、合规、人员和设备；未放置不等于可建设','正式容量和实际缺口未知，未知不等于零'],formalWriteAuthorized:false,activationEligible:false};
}
const labels={modelPopulation:'模型人口（人）',modelHousingUnits:'模型住房（套）',modelHousingResidentCapacity:'模型住宅可容纳人数',modelEmployed:'模型就业人数',modelJobs:'模型岗位数',modelPupilDemand:'模型学生需求（人）',modelSchoolSeats:'模型学位（席）',modelClinicDailyDemand:'模型每日诊疗需求（人次）',modelClinicDailyCapacity:'模型每日诊疗容量（人次）',mappedResidentialBuildings:'地图住宅样本栋数',mappedNonresidentialBuildings:'地图非住宅样本栋数',mappedNonresidentialFootprintM2:'地图非住宅占地（㎡）',mappedSleepingPlacesLowerBound:'地图床位下界',mappedRoleStationsLowerBound:'地图岗位工位下界',candidateSchoolAreaPlaces:'面积情景学位',candidateClinicAreaConsultRooms:'面积情景诊室数',candidateOfficeAreaWorkstations:'面积情景工位数',specializedCandidateGrossM2:'专项候选楼面（㎡）',specializedCandidateRooms:'专项候选功能房间',formalResidents:'正式人口',formalOccupiedHomes:'正式已入住住房',formalHousingAvailable:'正式可用住房',formalStaffedSchoolSeats:'正式有人员学位',formalClinicDailyCapacity:'正式诊疗容量',formalDistrictJobs:'正式岗位',formalHousingGap:'正式住房缺口',formalSchoolGap:'正式学位缺口',formalClinicGap:'正式医疗缺口',formalEmploymentGap:'正式就业缺口'};
function modelChart(m){
 const pairs=[['住宅（人）','modelPopulation','modelHousingResidentCapacity'],['就业（人/岗位）','modelEmployed','modelJobs'],['教育（人/席）','modelPupilDemand','modelSchoolSeats'],['医疗（人次/日）','modelClinicDailyDemand','modelClinicDailyCapacity']];
 return '<section><h2>模型需求与模型供给对照</h2><p>蓝色为模型需求，绿色为模型供给；其他来源不参与此图。</p>'+pairs.map(([label,a,b])=>{
  const max=Math.max(1,m[a]??0,m[b]??0);
  return '<div><h3>'+esc(label)+'</h3>'+[[m[a],'demand','模型需求'],[m[b],'supply','模型供给']].map(([x,kind,name])=>'<p>'+name+'：'+esc(x===null?'未知':x.toLocaleString('zh-CN'))+' <span class="track"><span class="'+kind+'" style="width:'+(x===null?0:100*x/max).toFixed(3)+'%"></span></span></p>').join('')+'</div>';
 }).join('')+'</section>';
}
function html(v){
 const table=(title,rows)=>'<section><h2>'+esc(title)+'</h2><table>'+Object.entries(rows).map(([k,x])=>'<tr><th>'+esc(labels[k]??k)+'</th><td>'+esc(x===null?'未知':typeof x==='number'?x.toLocaleString('zh-CN',{maximumFractionDigits:3}):x)+'</td></tr>').join('')+'</table></section>';
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>候选规划容量</title><style>body{font:16px system-ui;max-width:850px;margin:auto;padding:16px;background:#f6f8fb;color:#142135}section{background:white;padding:12px;margin:12px 0;border:1px solid #dbe2eb}th{text-align:left;font-weight:400;overflow-wrap:anywhere}td{text-align:right;padding:4px 12px}table{width:100%;table-layout:fixed;border-collapse:collapse}td{overflow-wrap:anywhere}tr{border-bottom:1px solid #ddd}td,th{padding:7px}code{overflow-wrap:anywhere}.track{display:block;background:#eee;height:12px}.demand,.supply{display:block;height:12px}.demand{background:#285cae}.supply{background:#19734d}</style><h1>候选规划容量 · '+esc(v.districtId)+'</h1><p>仅审阅，非正式上线数据。</p><ul>'+v.notices.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>'+modelChart(v.sections.model)+table('模型需求、供给和缺口',v.sections.model)+table('原地图观察 / 下界',v.sections.mapped)+table('基础候选情景',v.sections.candidate)+table('住宅新候选审阅（不可与基础相加）',v.residentialReview)+table('专项非住宅候选（不可与基础相加）',v.specializedReview)+Object.entries(v.programmes).map(([k,x])=>table('专项 · '+k,x)).join('')+table('正式容量与实际缺口',v.sections.formal)+table('来源版本',v.pin)+table('逐区摘要',v.sourceDigests)+'</html>';
}
function impactView(v,pin){
 const before=pick(v.before,['sourceFootprintM2','actualGrossM2','actualFunctionalRooms','formalCapacity']);
 const after=pick(v.after,['candidateFootprintM2','candidateGrossM2','candidateFunctionalRooms']);
 const delta=pick({...v.comparableDelta,footprintM2:Math.abs(v.comparableDelta.footprintM2)},['footprintM2','grossM2','functionalRooms','officialCapacity']);delta.footprintM2=v.comparableDelta.footprintM2;
 if(!Number.isFinite(delta.footprintM2)||!Object.values(before).slice(1).every(x=>x===null)||!Object.values(delta).slice(1).every(x=>x===null)||!hex(v.geometryDigest)||!hex(v.archiveDigest)||typeof v.buildingId!=='string'||!['existing-envelope','unplaced-alternative'].includes(v.placement))throw Error('bad impact evidence');
 const scenario=v.after.capacityScenario;
 after.capacityScenario=scenario===null?null:{policyId:String(scenario.policyId),unit:String(scenario.unit),...pick(scenario,['areaScenarioUnits','equipmentScenarioUnits','complianceScenarioUnits','fullyCheckedScenarioUnits'])};
 return {scope:v.scope,revision:v.revision,districtId:v.districtId,buildingId:v.buildingId,ownerReferenceDigest:v.ownerReferenceDigest,archiveDigest:v.archiveDigest,geometryDigest:v.geometryDigest,placement:v.placement,before,after,comparableDelta:delta,conditions:['no-land-rights-approval','equipment-and-staff-not-certified','not-activated'],formalWriteAuthorized:false,digest:v.digest,pin};
}
function impactHTML(v){
 const fmt=x=>x===null?'未知':x.toLocaleString('zh-CN',{maximumFractionDigits:3}),before=v.before,after=v.after,d=v.comparableDelta,scenario=after.capacityScenario;
 const max=Math.max(1,before.sourceFootprintM2,after.candidateFootprintM2);
 const row=(name,a,b,c)=>'<tr><th>'+esc(name)+'</th><td>'+esc(fmt(a))+'</td><td>'+esc(fmt(b))+'</td><td>'+esc(fmt(c))+'</td></tr>';
 const link=path+'/preview?'+new URLSearchParams({districtId:v.districtId,...v.pin});
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>建筑候选影响对照</title><style>body{font:16px system-ui;background:#f5f7fa;color:#142135;max-width:850px;margin:auto;padding:16px}section{background:white;margin:12px 0;padding:12px}table{width:100%;table-layout:fixed;border-collapse:collapse}td,th{padding:7px;overflow-wrap:anywhere;text-align:left;border-bottom:1px solid #ddd}.track{height:18px;background:#edf0f5}.mapped,.candidate{display:block;height:18px}.mapped{background:#426c9d}.candidate{background:#d28b2a}p{overflow-wrap:anywhere}</style><a href="'+esc(link)+'">返回本区容量看板</a><h1>建筑候选影响对照</h1><p>'+esc(v.buildingId+' · '+v.districtId)+'</p><p>仅审阅。'+(v.placement==='unplaced-alternative'?'未放置扩建候选':'原包络候选')+'；不代表建设、权利、设备、人员或通行已经核准。</p><section><h2>原占地与候选占地（同一面积尺度）</h2>'+[[before.sourceFootprintM2,'mapped','原地图占地'],[after.candidateFootprintM2,'candidate','候选方案占地']].map(([x,style,text])=>'<p>'+text+' '+esc(fmt(x))+' ㎡</p><div class="track"><span class="'+style+'" style="width:'+(100*x/max).toFixed(3)+'%"></span></div>').join('')+'</section><section><table><thead><tr><th>指标</th><th>原地图</th><th>候选方案</th><th>可比较变化</th></tr></thead>'+row('占地㎡',before.sourceFootprintM2,after.candidateFootprintM2,d.footprintM2)+row('整栋楼面㎡',before.actualGrossM2,after.candidateGrossM2,d.grossM2)+row('功能房间',before.actualFunctionalRooms,after.candidateFunctionalRooms,d.functionalRooms)+row('正式容量',before.formalCapacity,null,d.officialCapacity)+'</table></section><section><h2>候选容量条件</h2>'+(scenario?'<p>政策：'+esc(scenario.policyId)+'；单位：'+esc(scenario.unit)+'</p><p>面积情景：'+esc(fmt(scenario.areaScenarioUnits))+'，设备：'+esc(fmt(scenario.equipmentScenarioUnits))+'，合规：'+esc(fmt(scenario.complianceScenarioUnits))+'，全部已核情景：'+esc(fmt(scenario.fullyCheckedScenarioUnits))+'</p>':'<p>无适用已核容量政策，候选容量未知；不推算岗位、薪资、成本或正式运营。</p>')+'</section><p>owner候选摘要 '+esc(v.ownerReferenceDigest)+'</p><p>D档案摘要 '+esc(v.archiveDigest)+'</p><p>影响摘要 '+esc(v.digest)+'</p></html>';
}
export function createPlanningDashboardHandler({authorize,readCurrentPin,readDistrict,readResidential,readImpact=null,readBoundDistrict=null,readBoundResidential=null,verifyDistrictBinding=null,verifyResidentialBinding=null}={}){
 if([authorize,readCurrentPin,readDistrict,readResidential].some(f=>typeof f!=='function'))throw Error('owner-injected scoped readers required');
 return async request=>{
  const u=new URL(request.url);
  const impact=[path+'/impact',path+'/impact/preview'].includes(u.pathname);
  if(![path,path+'/preview',path+'/impact',path+'/impact/preview'].includes(u.pathname)||impact&&typeof readImpact!=='function')return deny(404);
  if(request.method!=='GET')return deny(405);
  const keys=['districtId',...pinKeys,...(impact?['candidateDigest']:[])],id=u.searchParams.get('districtId');
  if([...u.searchParams.keys()].length!==keys.length||keys.some(k=>u.searchParams.getAll(k).length!==1)||!/^YD-[A-Z0-9-]{1,80}$/.test(id??''))return deny(400);
  const pin=Object.fromEntries(pinKeys.map(k=>[k,u.searchParams.get(k)]));
  if(!pinned(pin)||impact&&!hex(u.searchParams.get('candidateDigest')))return deny(400);
  try{
   if(await authorize(request,{districtId:id,pin})!==true)return deny(403);
   if(!same(pin,await readCurrentPin()))return deny(409);
   if(!impact&&[readBoundDistrict,readBoundResidential,verifyDistrictBinding,verifyResidentialBinding].some(f=>typeof f!=='function'))return deny(503);
   const [district,residential]=impact?[await readImpact({districtId:id,pin,ownerReferenceDigest:u.searchParams.get('candidateDigest')}),null]:await Promise.all([readBoundDistrict(id,pin),readBoundResidential(id,pin)]);
   const view=impact?district:district?.view,res=residential?.row;

   if(!same(pin,await readCurrentPin()))return deny(409);
   if(await authorize(request,{districtId:id,pin})!==true)return deny(403);
   if(!same(pin,await readCurrentPin()))return deny(409);
   if(!view||!impact&&!res)return deny(404);
   if(!impact){
    const a=district.sourceBinding,b=residential.sourceBinding;
    if(a?.scope!=='district-base-and-specialized-source-binding-v1'||a.districtId!==id||a.revision!==pin.revision||a.baseProofDigest!==pin.baseProofDigest||a.mapManifestDigest!==pin.mapManifestDigest||a.specializedManifestDigest!==pin.specializedManifestDigest||a.baseDistrictDigest!==view.base?.digest||a.specializedSourceDigest!==view.specialized?.sourceDigest||a.specializedArchiveDistrictDigest!==view.specialized?.archiveDistrictDigest||a.viewContentDigest!==hash(view)||
     b?.scope!=='C-residential-export-source-binding-v1'||b.districtId!==id||b.revision!==pin.revision||b.residentialExportDigest!==pin.residentialExportDigest||b.summaryDigest!==res.summaryDigest||b.districtArchiveDigest!==res.districtDigest)return deny(503);
    const {bindingDigest:ad,...ac}=a,{bindingDigest:bd,...bc}=b;
    if(hash(ac)!==ad||hash(bc)!==bd||await verifyDistrictBinding(district,{districtId:id,pin})!==true||await verifyResidentialBinding(residential,{districtId:id,pin})!==true)return deny(503);
    if(!same(pin,await readCurrentPin()))return deny(409);
    if(await authorize(request,{districtId:id,pin})!==true)return deny(403);if(!same(pin,await readCurrentPin()))return deny(409);
   }
   if(impact){
    const {digest,...core}=view;
    if(view.scope!=='candidate-building-impact-v1'||view.revision!==pin.revision||view.districtId!==id||view.ownerReferenceDigest!==u.searchParams.get('candidateDigest')||view.formalWriteAuthorized!==false||hash(core)!==digest||view.before?.formalCapacity!==null||view.comparableDelta?.officialCapacity!==null)return deny(503);
   }
   const preview=u.pathname.endsWith('/preview'),payload=impact?impactView(view,pin):{...project(view,res,pin,id),sourceBindings:{baseAndSpecialized:district.sourceBinding,residential:residential.sourceBinding}};
   const body=preview?(impact?impactHTML(payload):html(payload)):JSON.stringify(payload),etag='"'+hash([pin,id,preview,body])+'"';
   if(request.headers.get('If-None-Match')===etag)return new Response(null,{status:304,headers:{...headers,ETag:etag}});
   return new Response(body,{headers:{...headers,ETag:etag,'Content-Type':preview?'text/html; charset=utf-8':'application/json; charset=utf-8'}});
  }catch{return deny(503)}
 };
}

// Verifier is the original C owner export verifier, not a parallel archive parser.
// Refresh is atomic; only changed row receipts are installed. Global export pin
// changes invalidate requests even where district row contents remain unchanged.
export function createResidentialDashboardSource({verifyCandidateCapacityExport}={}){
 if(typeof verifyCandidateCapacityExport!=='function')throw Error('C owner verifier required');
 let rows=new Map(),exportDigest=null,sourcePins=null,archiveDigest=null;
 const api=Object.freeze({
  refresh(exported,expectedDigest){
   if(!hex(expectedDigest)||expectedDigest!==exported?.exportDigest||verifyCandidateCapacityExport(exported)!==true)throw Error('C receipt pin mismatch');
   const next=new Map(),changed=[],unchanged=[];
   for(const r of exported.rows){
    if(next.has(r.district)||r.summary.district!==r.district)throw Error('duplicate district');
    const old=rows.get(r.district);
    if(old?.summaryDigest===r.summaryDigest){next.set(r.district,old);unchanged.push(r.district)}
    else {next.set(r.district,structuredClone(r));changed.push(r.district)}
   }
   if(next.size!==296)throw Error('incomplete C district scope');
   rows=next;exportDigest=expectedDigest;sourcePins=structuredClone(exported.archiveManifest?.sourcePins??null);archiveDigest=exported.archiveManifest?.digest??null;
   return {changed,unchanged,exportDigest};
  },
  readResidential(id,pin){return pin?.residentialExportDigest===exportDigest&&rows.has(id)?structuredClone(rows.get(id)):null},
  readBoundResidential(id,pin){
   const row=api.readResidential(id,pin);if(!row||pin.revision!==sourcePins?.mapRevision||!hex(archiveDigest))return null;
   const core={scope:'C-residential-export-source-binding-v1',districtId:id,revision:sourcePins.mapRevision,residentialExportDigest:exportDigest,archiveDigest,sourcePinsDigest:hash(sourcePins),summaryDigest:row.summaryDigest,districtArchiveDigest:row.districtDigest};
   return {row,sourceBinding:{...core,bindingDigest:hash(core)}};
  },
  verifyBoundResidential(value,{districtId,pin}={}){const expected=api.readBoundResidential(districtId,pin);return expected!==null&&hash(expected)===hash(value)}
 });return api;
}
