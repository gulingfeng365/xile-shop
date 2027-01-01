// Hierarchical candidate functional policy view (national/state/city/district)
// over E's incremental cohort rollups and original base model read. No second
// aggregation or full archive request is performed by this HTTP adapter.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const geo=new Map(territories.map(t=>[t.id,t]));
const route='/candidate-functional-summary';
const pins=['revision','mapManifestDigest','baseProofDigest','baseManifestDigest','specializedManifestDigest','policyDigest','newHousingExportDigest'];
const eq=(a,b)=>pins.every(k=>a?.[k]===b?.[k]);
const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const headers={'Cache-Control':'private, no-store','Vary':'Authorization, Cookie','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'",'X-Content-Type-Options':'nosniff'};
const deny=status=>new Response(null,{status,headers});
function verifiedGroup(bound,id,pin,kind){
 const g=bound?.group,b=bound?.sourceBinding,expectedManifest=kind==='base'?pin.baseManifestDigest:pin.specializedManifestDigest;
 if(g?.scope!=='functional-room-capacity-cohort-rollup-v1'||g.id!==id||g.revision!==pin.revision||g.policyDigest!==pin.policyDigest||g.archiveKind!==kind||g.formalCapacity!==null||g.formalWriteAuthorized!==false||
  b?.scope!=='functional-cohort-source-binding-v1'||b.id!==id||b.revision!==pin.revision||b.archiveKind!==kind||b.policyDigest!==pin.policyDigest||b.manifestDigest!==expectedManifest||b.groupDigest!==g.digest||b.groupSourceDigest!==g.sourceDigest)return null;
 const {digest,...body}=g,{bindingDigest,...binding}=b;return h(body)===digest&&h(binding)===bindingDigest?g:null;
}
function verifiedBase(bound,id,pin){
 const base=bound?.base,b=bound?.sourceBinding;
 if(!base||base.formalWriteAuthorized!==false||base.id!==id&&base.districtId!==id||b?.scope!=='base-model-proof-source-binding-v1'||b.id!==id||b.revision!==pin.revision||b.baseProofDigest!==pin.baseProofDigest||b.baseDigest!==base.digest||b.baseContentDigest!==h(base))return null;
 const {bindingDigest,...core}=b;return h(core)===bindingDigest?base:null;
}
function verifiedHousing(bound,id,pin){
 const c=bound?.group,b=bound?.sourceBinding;
 if(c?.scope!=='C-new-residential-reviewed-candidate-rollup-v1'||c.id!==id||c.actualAvailable!==null||c.actualOccupants!==null||c.actualNewAddresses!==null||c.formalWriteAuthorized!==false||
 b?.scope!=='C-new-housing-source-binding-v1'||b.id!==id||b.revision!==pin.revision||b.manifestDigest!==pin.mapManifestDigest||b.exportDigest!==pin.newHousingExportDigest||b.groupDigest!==c.digest||b.groupSourceDigest!==c.sourceDigest)return null;
 const {digest,...core}=c,{bindingDigest,...binding}=b;return h(core)===digest&&h(binding)===bindingDigest?c:null;
}
function projectGroup(g,programme){
 return {archiveKind:g.archiveKind,sourceDigest:g.sourceDigest,digest:g.digest,districtCount:g.districtCount,readDistrictCount:g.readDistrictCount,unknownSourceDistrictCount:g.unknownSourceDistrictCount,sourceBuildings:g.sourceBuildings,legacyInteractionOnly:g.legacyInteractionOnly,unconfiguredBuildings:g.unconfiguredBuildings,
  policies:Object.values(g.policies).filter(t=>programme==='all'||t.policy.programme===programme).map(t=>({policyId:t.policy.policyId,programme:t.policy.programme,roomUse:t.policy.roomUse,unit:t.policy.unit,source:t.policy.source,minimumAreaM2PerUnit:t.policy.minimumAreaM2PerUnit,maxUnitsPerRoom:t.policy.maxUnitsPerRoom,matchedBuildings:t.matchedBuildings,matchedRooms:t.matchedRooms,knownAreaBuildings:t.knownAreaBuildings,metrics:t.metrics,formalCapacity:null})),formalCapacity:null};
}
const fmt=x=>x===null?'未知':typeof x==='number'?x.toLocaleString('zh-CN',{maximumFractionDigits:3}):x;
function html(v){
 const table=o=>'<table>'+Object.entries(o).map(([k,x])=>'<tr><th>'+escape(k)+'</th><td>'+escape(fmt(x))+'</td></tr>').join('')+'</table>';
 const measures=o=>'<table><thead><tr><th>指标</th><th>已知小计</th><th>完整该范围总数</th><th>已知/未知区</th></tr></thead>'+Object.entries(o).map(([k,m])=>'<tr><th>'+escape(k)+'</th><td>'+escape(fmt(m.knownSubtotal))+'</td><td>'+escape(fmt(m.completeDistrictTotal))+'</td><td>'+m.knownDistricts+'/'+m.unknownDistricts+'</td></tr>').join('')+'</table>';
 const cohort=(g,title)=>'<section><h2>'+title+'</h2>'+table({行政区总数:g.districtCount,已读源区:g.readDistrictCount,缺来源区:g.unknownSourceDistrictCount,该来源地图样本:g.sourceBuildings,仅交互标记非占地:g.legacyInteractionOnly,正式容量:null})+g.policies.map(r=>'<article><h3>'+escape(r.programme+' · '+r.roomUse+' · '+r.unit)+'</h3><p>'+escape(r.source)+'</p><p>区覆盖：'+r.metrics.areaScenarioUnits.knownDistricts+'/'+g.districtCount+'（不是运营覆盖）</p><div class="track"><span style="width:'+(100*r.metrics.areaScenarioUnits.knownDistricts/g.districtCount).toFixed(3)+'%"></span></div>'+table({每单位面积:r.minimumAreaM2PerUnit,单房最多情景单位:r.maxUnitsPerRoom,匹配样本建筑:r.matchedBuildings,匹配房间:r.matchedRooms})+measures(r.metrics)+'</article>').join('')+'</section>';
 const option=(id,label)=>'<option value="'+escape(id)+'"'+(v.id===id?' selected':'')+'>'+escape(label)+'</option>';
 const categories=['all',...v.programmes].map(p=>'<option value="'+escape(p)+'"'+(v.programme===p?' selected':'')+'>'+escape(p==='all'?'全部功能':p)+'</option>').join('');
 const settings=Object.entries(v.pin).map(([k,x])=>'<input type="hidden" name="'+escape(k)+'" value="'+escape(x)+'">').join('');
 const exportUrl=route+'/export?'+new URLSearchParams({scopeId:v.id,programme:v.programme,...v.pin});
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>全国功能容量情景</title><style>body{font:16px system-ui;max-width:900px;margin:auto;padding:16px;background:#f6f8fb;color:#142135}section,article{background:white;margin:12px 0;padding:12px}article{border:1px solid #ddd}th,td{padding:7px;text-align:left;overflow-wrap:anywhere;border-bottom:1px solid #ddd}table{width:100%;table-layout:fixed;border-collapse:collapse}select{max-width:100%}.track{height:12px;background:#e2e8ed}.track span{height:12px;display:block;background:#276ca5}p,h1,h3{overflow-wrap:anywhere}</style><h1>功能容量情景 · '+escape(v.id)+'</h1><p>不同政策、单位以及基础/专项档案不相加；已知小计不代表全域，未知不补零，正式容量始终未知。</p><form action="'+route+'/preview" method="get">'+settings+'<label>行政层级 <select name="scopeId">'+option('YD','全国 YD')+['state','city','district'].map(t=>'<optgroup label="'+({state:'州',city:'市',district:'区'}[t])+'">'+territories.filter(x=>x.tier===t).map(x=>option(x.id,(x.name??x.id)+' · '+x.id)).join('')+'</optgroup>').join('')+'</select></label><label>功能类别 <select name="programme">'+categories+'</select></label><button>读取所选摘要</button></form><a href="'+escape(exportUrl)+'">导出当前公开摘要JSON</a><section><h2>原模型供需（独立）</h2>'+measures(v.modelCoverage)+'</section><section><h2>原地图已知下界（独立）</h2>'+measures(v.mappedCoverage)+'</section>'+cohort(v.specialized,'专项功能政策来源')+cohort(v.base,'基础功能和交通政策来源')+'<section><h2>独立C新建住宅审阅情景（不计入现有床位）</h2>'+table({已核回执区:v.newHousing.readDistrictCount,reviewedCandidatePlacements:v.newHousing.reviewedCandidatePlacements,candidateResidentialUnits:v.newHousing.candidateResidentialUnits,candidateBeds:v.newHousing.candidateBeds,candidateGrossM2:v.newHousing.candidateGrossM2,actualAvailable:null,actualNewAddresses:null,actualOccupants:null})+'<p>0表示本批实际通过候选审阅数，不代表实际住宅、土地供给为零。</p></section><section><h2>正式运营容量</h2><p>未知</p></section></html>';
}
export function createFunctionalCapacitySummaryHandler({authorize,readCurrentPin,readFunctionalScope,readBaseScope,readNewHousingScope,verifyFunctionalScope,verifyBaseScope,verifyNewHousingScope}={}){
 if([authorize,readCurrentPin,readFunctionalScope,readBaseScope,readNewHousingScope,verifyFunctionalScope,verifyBaseScope,verifyNewHousingScope].some(f=>typeof f!=='function'))throw Error('owner scope readers required');
 return async req=>{
  const u=new URL(req.url),preview=u.pathname===route+'/preview',exporting=u.pathname===route+'/export';if(!preview&&!exporting&&u.pathname!==route)return deny(404);if(req.method!=='GET')return deny(405);
  const keys=['scopeId','programme',...pins],id=u.searchParams.get('scopeId'),programme=u.searchParams.get('programme'),pin=Object.fromEntries(pins.map(k=>[k,u.searchParams.get(k)]));
  if([...u.searchParams.keys()].length!==keys.length||keys.some(k=>u.searchParams.getAll(k).length!==1)||id!=='YD'&&!['state','city','district'].includes(geo.get(id)?.tier)||!/^[\w-]{1,70}$/.test(programme??'')||!/^[0-9a-f]{40}$/.test(pin.revision)||pins.slice(1).some(k=>!hex(pin[k])))return deny(400);
  try{
   if(await authorize(req,{scopeId:id,pin})!==true)return deny(403);if(!eq(pin,await readCurrentPin()))return deny(409);
   const [f,b,housing]=await Promise.all([readFunctionalScope(id,pin),readBaseScope(id,pin),readNewHousingScope(id,pin)]);
   if(!eq(pin,await readCurrentPin()))return deny(409);if(await authorize(req,{scopeId:id,pin})!==true)return deny(403);if(!eq(pin,await readCurrentPin()))return deny(409);
   const s=verifiedGroup(f?.specialized,id,pin,'specialized-additive'),a=verifiedGroup(f?.base,id,pin,'base'),base=verifiedBase(b,id,pin),c=verifiedHousing(housing,id,pin);
   if(!s||!a||!base||!c)return deny(503);
   if(await verifyFunctionalScope(f,{id,pin})!==true||await verifyBaseScope(b,{id,pin})!==true||await verifyNewHousingScope(housing,{id,pin})!==true)return deny(503);
   if(!eq(pin,await readCurrentPin()))return deny(409);
   const programmes=[...new Set([...Object.values(s.policies),...Object.values(a.policies)].map(t=>t.policy.programme))].sort();
   if(programme!=='all'&&!programmes.includes(programme))return deny(400);
   const pick=keys=>Object.fromEntries(keys.map(k=>{const raw=base.metrics?.[k];return[k,typeof raw==='number'?raw:raw?.knownSubtotal??null]}));
   const coverage=keys=>Object.fromEntries(keys.map(k=>{const raw=base.metrics?.[k];return [k,typeof raw==='number'?{knownDistricts:1,unknownDistricts:0,knownSubtotal:raw,completeDistrictTotal:raw}:raw===null||raw===undefined?{knownDistricts:0,unknownDistricts:1,knownSubtotal:null,completeDistrictTotal:null}:{knownDistricts:raw.knownDistrictCount,unknownDistricts:raw.unknownDistrictCount,knownSubtotal:raw.knownSubtotal,completeDistrictTotal:raw.completeDistrictTotal}]}));
   const modelKeys=['modelPopulation','modelEmployed','modelJobs','modelPupilDemand','modelSchoolSeats','modelClinicDailyDemand','modelClinicDailyCapacity'],mappedKeys=['mappedSleepingPlacesLowerBound','mappedRoleStationsLowerBound','mappedClinicWaitingStationsLowerBound','mappedClinicProviderStationsLowerBound','namedSchoolMappedSeatsLowerBound'];
   const out={scope:'functional-capacity-summary-v1',id,pin,programme,programmes,model:pick(modelKeys),mappedLowerBounds:pick(mappedKeys),modelCoverage:coverage(modelKeys),mappedCoverage:coverage(mappedKeys),sourceBindings:{specialized:f.specialized.sourceBinding,base:f.base.sourceBinding,model:b.sourceBinding,newHousing:housing.sourceBinding},specialized:projectGroup(s,programme),base:projectGroup(a,programme),newHousing:{...c,actualAvailable:null,actualNewAddresses:null,actualOccupants:null},formalCapacity:null,formalWriteAuthorized:false};
   return new Response(preview?html(out):JSON.stringify(out),{headers:{...headers,...(exporting?{'Content-Disposition':'attachment; filename="functional-capacity-'+id+'.json"'}:{}),'Content-Type':preview?'text/html; charset=utf-8':'application/json; charset=utf-8'}});
  }catch{return deny(503)}
 };
}
