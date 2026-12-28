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
export function createPlanningDashboardHandler({authorize,readCurrentPin,readDistrict,readResidential,readImpact=null}={}){
 if([authorize,readCurrentPin,readDistrict,readResidential].some(f=>typeof f!=='function'))throw Error('owner-injected scoped readers required');
 return async request=>{
  const u=new URL(request.url);
  const impact=u.pathname===path+'/impact';
  if(![path,path+'/preview',path+'/impact'].includes(u.pathname)||impact&&typeof readImpact!=='function')return deny(404);
  if(request.method!=='GET')return deny(405);
  const keys=['districtId',...pinKeys,...(impact?['candidateDigest']:[])],id=u.searchParams.get('districtId');
  if([...u.searchParams.keys()].length!==keys.length||keys.some(k=>u.searchParams.getAll(k).length!==1)||!/^YD-[A-Z0-9-]{1,80}$/.test(id??''))return deny(400);
  const pin=Object.fromEntries(pinKeys.map(k=>[k,u.searchParams.get(k)]));
  if(!pinned(pin)||impact&&!hex(u.searchParams.get('candidateDigest')))return deny(400);
  try{
   if(await authorize(request,{districtId:id,pin})!==true)return deny(403);
   if(!same(pin,await readCurrentPin()))return deny(409);
   const [view,res]=impact?[await readImpact({districtId:id,pin,ownerReferenceDigest:u.searchParams.get('candidateDigest')}),null]:await Promise.all([readDistrict(id,pin),readResidential(id,pin)]);

   if(!same(pin,await readCurrentPin()))return deny(409);
   if(await authorize(request,{districtId:id,pin})!==true)return deny(403);
   if(!same(pin,await readCurrentPin()))return deny(409);
   if(!view||!impact&&!res)return deny(404);
   if(impact){
    const {digest,...core}=view;
    if(view.scope!=='candidate-building-impact-v1'||view.revision!==pin.revision||view.districtId!==id||view.ownerReferenceDigest!==u.searchParams.get('candidateDigest')||view.formalWriteAuthorized!==false||hash(core)!==digest||view.before?.formalCapacity!==null||view.comparableDelta?.officialCapacity!==null)return deny(503);
   }
   const payload=impact?view:project(view,res,pin,id),preview=u.pathname.endsWith('/preview');
   const body=preview?html(payload):JSON.stringify(payload),etag='"'+hash([pin,id,preview,body])+'"';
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
 let rows=new Map(),exportDigest=null;
 return Object.freeze({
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
   rows=next;exportDigest=expectedDigest;
   return {changed,unchanged,exportDigest};
  },
  readResidential(id,pin){return pin?.residentialExportDigest===exportDigest&&rows.has(id)?structuredClone(rows.get(id)):null}
 });
}
