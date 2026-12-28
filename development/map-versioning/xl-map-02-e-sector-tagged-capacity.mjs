// Independent planning policy cohort for D explicit noncanonical map sector
// tags. No firm identity, operating right, appointments or actual production.
import {createFunctionalPolicyCatalog} from './xl-map-02-e-functional-capacity-policy.mjs';
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const kind='sector-tagged-additive';
const policy=(programme,roomUse,unit,minimumAreaM2PerUnit,maxUnitsPerRoom,requiredEquipmentKinds)=>({scope:'candidate-capacity-policy-v1',policyId:[kind,programme,roomUse,unit].join(':'),source:'XL-MAP-02 E noncanonical typed-map sector candidate assumption; not a certified business, statutory capacity, payroll, inventory or throughput',archiveKind:kind,programme,roomUse,unit,minimumAreaM2PerUnit,maxUnitsPerRoom,requiredEquipmentKinds});
const definitions=[
 policy('atlas-retail-service','sales-floor','scenario-customer-places',4,13,['sales-floor-fixtures']),
 policy('atlas-retail-service','retail-counter','scenario-retail-counters',10,1,['counter','terminal']),
 policy('atlas-agricultural-retail','produce-display','scenario-market-stalls',5,11,['market-stall-fixtures']),
 policy('atlas-agricultural-retail','service-weighing','scenario-weighing-stations',12,1,['weighing-equipment']),
 policy('atlas-agricultural-retail','cold-storage-reserve','scenario-storage-positions',4,5,['storage-fixtures','temperature-equipment']),
 policy('atlas-industrial-support','repair-workroom','scenario-repair-stations',10,5,['workbenches','repair-equipment']),
 policy('atlas-industrial-support','tool-storage','scenario-tool-storage-positions',4,5,['storage-fixtures']),
 policy('atlas-logistics-stock-support','stock-handling','scenario-handling-stations',12,4,['handling-equipment','stations']),
 policy('atlas-logistics-stock-support','stock-reserve','scenario-storage-positions',4,12,['storage-fixtures']),
 policy('atlas-logistics-dispatch-service','public-dispatch-counter','scenario-dispatch-desks',8,3,['desks','terminals']),
 policy('atlas-logistics-dispatch-service','visitor-waiting','scenario-waiting-seats',2.5,11,['chairs']),
 policy('atlas-logistics-dispatch-service','parcel-sorting','scenario-sorting-stations',10,4,['sorting-fixtures','handling-equipment']),
 policy('atlas-finance-public-service','public-service-desks','scenario-service-counters',8,3,['desks','terminals']),
 policy('atlas-finance-public-service','private-advice','scenario-advice-stations',9,2,['consultation-desks','chairs']),
 policy('atlas-local-care-service','consulting-examination','scenario-consultation-rooms',16,1,['exam-couch','clinical-equipment']),
 policy('atlas-local-care-service','waiting','scenario-waiting-seats',2.5,9,['chairs']),
 policy('atlas-learning-service','learning-room','scenario-learning-places',2,30,['desks','chairs']),
 policy('atlas-educational-civic-service','public-reading-room','scenario-reading-places',4,10,['reading-desks','chairs']),
 policy('atlas-cultural-public-service','public-multipurpose-room','scenario-activity-places',4,13,['activity-space-equipment'])
];
export const createSectorTaggedPolicyCatalog=()=>createFunctionalPolicyCatalog(definitions);
const route='/candidate-sector-tagged-capacity',pins=['revision','sectorManifestDigest','sectorPolicyDigest'];
const geo=new Map(territories.map(t=>[t.id,t]));
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const headers={'Cache-Control':'private, no-store','Vary':'Authorization, Cookie','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'",'X-Content-Type-Options':'nosniff'};
const deny=status=>new Response(null,{status,headers});
const eq=(a,b)=>pins.every(k=>a?.[k]===b?.[k]);
const fmt=x=>x===null?'未知':typeof x==='number'?x.toLocaleString('zh-CN',{maximumFractionDigits:2}):x;
function html(v,pin){
 const table=o=>'<table>'+Object.entries(o).map(([k,x])=>'<tr><th>'+esc(k)+'</th><td>'+esc(fmt(x))+'</td></tr>').join('')+'</table>';
 const option=(value,label)=>'<option value="'+esc(value)+'"'+(v.id===value?' selected':'')+'>'+esc(label)+'</option>';
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>原地图非canonical行业功能</title><style>body{font:16px system-ui;max-width:840px;padding:16px;margin:auto;color:#172a38;background:#f5f7fc}section,article{background:white;padding:12px;margin:12px 0}table{width:100%;table-layout:fixed;border-collapse:collapse}th,td{padding:7px;border-bottom:1px solid #ddd;text-align:left;overflow-wrap:anywhere}p,h1,h3{overflow-wrap:anywhere}select{max-width:100%}.track{height:12px;background:#e4e9ed}.track span{height:12px;display:block;background:#397e8b}</style><h1>原地图行业标记候选 · '+esc(v.id)+'</h1><p>仅显式原地图行业标记、非canonical实体来源。非正式企业、不可营业或交易；与原D基础/专项22或E实际工作位不相加。</p><form action="'+route+'/preview" method="get">'+Object.entries(pin).map(([k,x])=>'<input type="hidden" name="'+k+'" value="'+esc(x)+'">').join('')+'<label>行政范围 <select name="scopeId">'+option('YD','全国')+territories.filter(t=>['state','city','district'].includes(t.tier)).map(t=>option(t.id,(t.name??t.id)+' · '+t.id)).join('')+'</select></label><button>读取候选</button></form><section><h2>来源覆盖</h2>'+table({行政区:v.districtCount,已读取区:v.readDistrictCount,此独立来源样本:v.sourceBuildings,正式容量:null})+'</section>'+Object.values(v.policies).map(t=>{const m=t.metrics.areaScenarioUnits;return '<article><h3>'+esc(t.policy.programme+' · '+t.policy.roomUse)+'</h3><p>已知面积情景覆盖 '+m.knownDistricts+'/'+v.districtCount+'</p><div class="track"><span style="width:'+(100*m.knownDistricts/v.districtCount).toFixed(3)+'%"></span></div>'+table({单位:t.policy.unit,每单位面积:t.policy.minimumAreaM2PerUnit,单房最多:t.policy.maxUnitsPerRoom,匹配候选建筑:t.matchedBuildings,匹配房间:t.matchedRooms,已知面积情景:m.knownSubtotal,完整总数:m.completeDistrictTotal,设备情景:t.metrics.equipmentScenarioUnits.knownSubtotal,合规情景:t.metrics.complianceScenarioUnits.knownSubtotal,正式容量:null})+'</article>'}).join('')+'</html>';
}
export function createSectorTaggedCapacityHandler({authorize,readCurrentPin,readBoundScope,verifyBoundScope}={}){
 if([authorize,readCurrentPin,readBoundScope,verifyBoundScope].some(f=>typeof f!=='function'))throw Error('owner reader required');
 return async req=>{
  const u=new URL(req.url),preview=u.pathname===route+'/preview';if(!preview&&u.pathname!==route)return deny(404);if(req.method!=='GET')return deny(405);
  const keys=['scopeId',...pins],id=u.searchParams.get('scopeId'),pin=Object.fromEntries(pins.map(k=>[k,u.searchParams.get(k)]));
  if([...u.searchParams.keys()].length!==keys.length||keys.some(k=>u.searchParams.getAll(k).length!==1)||id!=='YD'&&!['district','city','state'].includes(geo.get(id)?.tier)||!/^[0-9a-f]{40}$/.test(pin.revision)||pins.slice(1).some(k=>!hex(pin[k])))return deny(400);
  try{
   if(await authorize(req,{scopeId:id,pin})!==true)return deny(403);if(!eq(pin,await readCurrentPin()))return deny(409);
   const v=await readBoundScope(id,pin);
   if(!eq(pin,await readCurrentPin()))return deny(409);if(await authorize(req,{scopeId:id,pin})!==true)return deny(403);
   const g=v?.group,b=v?.sourceBinding;
   if(g?.scope!=='functional-room-capacity-cohort-rollup-v1'||g.id!==id||g.revision!==pin.revision||g.archiveKind!==kind||g.policyDigest!==pin.sectorPolicyDigest||g.formalCapacity!==null||g.formalWriteAuthorized!==false||b?.scope!=='functional-cohort-source-binding-v1'||b.id!==id||b.manifestDigest!==pin.sectorManifestDigest||b.groupDigest!==g.digest||b.groupSourceDigest!==g.sourceDigest||b.policyDigest!==pin.sectorPolicyDigest)return deny(503);
   const {digest,...body}=g,{bindingDigest,...core}=b;if(h(body)!==digest||h(core)!==bindingDigest||await verifyBoundScope(v,{id,pin})!==true)return deny(503);if(!eq(pin,await readCurrentPin()))return deny(409);
   return new Response(preview?html(g,pin):JSON.stringify(v),{headers:{...headers,'Content-Type':preview?'text/html; charset=utf-8':'application/json; charset=utf-8'}});
  }catch{return deny(503)}
 };
}
