// Explicit scenario policy catalogue, not a legal/operating standard. Values
// below are conservative game-planning assumptions per named functional room.
// No capacity is derived from a building name, floor count or gross floor area.
import {createHash} from 'node:crypto';
import {address,industries} from '../../site/city2d-jobs.js';
import {territories} from '../../site/city2d-territories.js';
import {mapCities} from '../../site/city2d-cities.js';
import {evaluateCandidateCapacity} from './xl-map-02-e-candidate-capacity.mjs';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sha=s=>createHash('sha256').update(s).digest('hex');
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const row=(programme,roomUse,unit,minimumAreaM2PerUnit,maxUnitsPerRoom,requiredEquipmentKinds,archiveKind='specialized-additive')=>({scope:'candidate-capacity-policy-v1',policyId:[archiveKind,programme,roomUse,unit].join(':'),source:'XL-MAP-02 E explicit game-planning scenario; per-functional-room area assumption; not a local standard, legal limit, certified occupancy or operating throughput',archiveKind,programme,roomUse,unit,minimumAreaM2PerUnit,maxUnitsPerRoom,requiredEquipmentKinds});
const spec=[
 row('kindergarten','early-years-teaching-and-resources','scenario-child-places',3,18,['child-tables','child-seats']),
 ...['primary-school','lower-secondary-school','upper-secondary-school'].map(p=>row(p,'classroom','scenario-pupil-places',2,30,['desks','chairs'])),
 row('vocational-school','technical-teaching-workshop','scenario-trainee-stations',5,20,['training-benches','training-equipment']),
 row('vocational-school','general-classroom','scenario-pupil-places',2,30,['desks','chairs']),
 row('university','teaching-seminar','scenario-seminar-seats',2.5,25,['desks','chairs']),
 row('university','seminar','scenario-seminar-seats',2.5,25,['desks','chairs']),
 row('masters-institute','graduate-seminar','scenario-seminar-seats',2.5,20,['desks','chairs']),
 row('doctoral-research-institute','research-seminar','scenario-seminar-seats',2.5,20,['desks','chairs']),
 row('municipal-service','public-service-windows','scenario-service-counters',8,5,['service-desks','terminals']),
 row('municipal-service','visitor-waiting','scenario-waiting-seats',2.5,14,['chairs']),
 row('community-police-service','private-interview','scenario-interview-rooms',18,1,['interview-room-equipment']),
 row('judicial-public-service','legal-consultation','scenario-consultation-stations',10,3,['consultation-desks','chairs']),
 row('finance-service','service-desks','scenario-service-counters',8,4,['service-desks','terminals']),
 row('food-retail-production','retail-counter','scenario-retail-counters',8,3,['checkout-counters','terminals']),
 row('food-retail-production','customer-area','scenario-customer-places',4,8,['customer-area-fixtures']),
 row('supermarket','sales','scenario-customer-places',4,55,['sales-floor-fixtures']),
 row('supermarket','checkout','scenario-retail-counters',10,6,['checkout-counters','terminals']),
 ...['tenant-sales-A','tenant-sales-B'].map(r=>row('multi-tenant-shopping-centre',r,'scenario-customer-places',4,30,['sales-floor-fixtures'])),
 row('fire-rescue-public-service','vehicle-garage-reserve','scenario-garage-bays',35,3,['garage-bay-equipment']),
 row('construction-service','design-workroom','scenario-design-workstations',8,6,['workstations','work-equipment']),
 row('produce-market-agricultural-service','produce-hall','scenario-market-stalls',8,13,['stalls','service-equipment']),
 row('media-cultural-service','editorial-office','scenario-editorial-workstations',8,8,['workstations','work-equipment']),
 row('manufacturing-workshop','production','scenario-production-stations',20,12,['production-stations','machine-equipment']),
 row('manufacturing-workshop','warehouse','scenario-storage-positions',4,30,['storage-fixtures']),
 row('freight-logistics-terminal','freight-handling','scenario-handling-stations',20,8,['handling-stations','handling-equipment']),
 row('freight-logistics-terminal','stock','scenario-storage-positions',4,30,['storage-fixtures']),
 row('hospital-outpatient-and-ward','consulting-examination','scenario-consultation-rooms',16,1,['exam-couch','clinical-equipment']),
 row('hospital-outpatient-and-ward','waiting','scenario-waiting-seats',2.5,24,['chairs']),
 row('hospital-outpatient-and-ward','patient-room','scenario-bed-places',10,3,['beds','clinical-equipment']),
 // Broad-source compatibility / missing specialty classifications: separate
 // archive denominator. Never sum this with a specialized version of an ID.
 row('terminal','waiting','scenario-passenger-waiting-places',2.5,72,['passenger-waiting-fixtures'],'base'),
 row('airport','waiting','scenario-passenger-waiting-places',2.5,80,['passenger-waiting-fixtures'],'base'),
 row('school','classroom','scenario-pupil-places',2,30,['desks','chairs'],'base'),
 row('clinic','consulting-examination','scenario-consultation-rooms',16,1,['exam-couch','clinical-equipment'],'base'),
 row('clinic','waiting','scenario-waiting-seats',2.5,12,['chairs'],'base'),
 row('office','workstations','scenario-office-stations',8,7,['workstations','work-equipment'],'base')
];
const valid=p=>p?.scope==='candidate-capacity-policy-v1'&&['base','specialized-additive','sector-tagged-additive'].includes(p.archiveKind)&&['policyId','source','programme','roomUse','unit'].every(k=>typeof p[k]==='string'&&p[k].length>0)&&Number.isFinite(p.minimumAreaM2PerUnit)&&p.minimumAreaM2PerUnit>0&&Number.isSafeInteger(p.maxUnitsPerRoom)&&p.maxUnitsPerRoom>0&&Array.isArray(p.requiredEquipmentKinds)&&p.requiredEquipmentKinds.length>0&&new Set(p.requiredEquipmentKinds).size===p.requiredEquipmentKinds.length;
export const planningFunctionalPolicies=()=>structuredClone(spec);
export function createFunctionalPolicyCatalog(policies=spec){
 if(!Array.isArray(policies)||!policies.length||policies.some(p=>!valid(p))||new Set(policies.map(p=>p.policyId)).size!==policies.length||new Set(policies.map(p=>[p.archiveKind,p.programme,p.roomUse].join('|'))).size!==policies.length)throw Error('invalid or overlapping scenario policy');
 const ordered=structuredClone(policies).sort((a,b)=>a.policyId.localeCompare(b.policyId)),digest=h(ordered);
 return Object.freeze({digest,policies:()=>structuredClone(ordered),forProgramme:(kind,p)=>structuredClone(ordered.filter(r=>r.archiveKind===kind&&r.programme===p))});
}
// Read each district archive once for all applicable policies. Explicit
// evidence reader may return separately verified equipment/compliance records;
// absent evidence remains null, never becomes zero or an operating capacity.
function boundFunctionalDistrict(row,manifestDigest){
 const core={scope:'functional-district-source-binding-v1',districtId:row.districtId,revision:row.revision,archiveKind:row.archiveKind,policyDigest:row.policyDigest,manifestDigest,archiveDistrictDigest:row.archiveDistrictDigest,sourceDigest:row.sourceDigest,rowDigest:row.digest};
 return {row:structuredClone(row),sourceBinding:{...core,bindingDigest:h(core)}};
}
export function createFunctionalCapacitySource({manifestJson,manifestDigest,catalog,readArchive,decodeDistrictArchive,readEvidence=null,evidenceRefs=[]}={}){
 if(typeof manifestJson!=='string'||!hex(manifestDigest)||sha(manifestJson)!==manifestDigest||!hex(catalog?.digest)||typeof catalog?.policies!=='function'||typeof catalog.forProgramme!=='function'||typeof readArchive!=='function'||typeof decodeDistrictArchive!=='function')throw Error('owner policy/archive required');
 const m=JSON.parse(manifestJson),kind=m.archiveKind??'base',refs=new Map(m.districts.map(x=>[x.districtId,x]));
 if(m.scope!=='isolated-architecture-archive-manifest-v1'||m.formalWriteAuthorized!==false||m.completeNationalScope!==true||refs.size!==296||m.districts.length!==296||!['base','specialized-additive','sector-tagged-additive'].includes(kind)||[...refs.values()].some(r=>!hex(r.digest)))throw Error('wrong archive scope');
 const evidencePins=new Map(evidenceRefs.map(r=>[r.districtId,r.digest]));if(evidencePins.size!==evidenceRefs.length||[...evidencePins].some(([d,x])=>!refs.has(d)||!hex(x))||evidencePins.size&&typeof readEvidence!=='function')throw Error('wrong evidence refs');
 const policies=catalog.policies().filter(p=>p.archiveKind===kind);
 const districtSource=r=>h([kind,r.digest,catalog.digest,evidencePins.get(r.districtId)??null]);
 const references=()=>[...refs.values()].map(r=>({districtId:r.districtId,sourceDigest:districtSource(r)}));
 let archiveReads=0;const verifiedRows=new Map();
 const api=Object.freeze({
  kind,revision:m.mapRevision,manifestDigest,policyDigest:catalog.digest,references,
  async readDistrict({districtId,revision,sourceDigest,policyDigest}={}){
   const ref=refs.get(districtId);if(!ref||revision!==m.mapRevision||policyDigest!==catalog.digest||sourceDigest!==districtSource(ref))return null;
   try{
    archiveReads++;const raw=await readArchive({districtId,digest:ref.digest,mapRevision:revision});
    if(typeof raw!=='string'||sha(raw)!==ref.digest)return null;
    const a=decodeDistrictArchive(raw,ref.digest);
    if(!a||a.districtId!==districtId||a.cityId!==ref.cityId||a.mapRevision!==revision||(a.archiveKind??'base')!==kind||a.formalWriteAuthorized!==false||new Set(a.plans?.map(x=>x.id)).size!==a.plans?.length)return null;
    const totals=Object.fromEntries(policies.map(p=>[p.policyId,{policy:p,matchedBuildings:0,matchedRooms:0,knownAreaBuildings:0,evidencePinPresentBuildings:0,evidenceRecordMatchedBuildings:0,areaScenarioUnits:null,equipmentScenarioUnits:null,complianceScenarioUnits:null,fullyCheckedScenarioUnits:null,formalCapacity:null}]));
    let skippedLegacy=0;const noPolicy=new Set(),sectorPolicies=[];const cityIndex=mapCities.findIndex(c=>c.id===a.cityId);
    for(const plan of a.plans){
     if(plan.sourceDistrictId!==districtId||plan.actualOperatingCapacity!==null||plan.constructionEligible!==false)return null;
     if(plan.sourceKind==='legacy-interaction-box-only'){skippedLegacy++;continue;}
     const applied=catalog.forProgramme(kind,plan.programme);if(!applied.length){noPolicy.add(plan.id);continue;}
     const placement=plan.existingEnvelopeGeometryFits?'existing-envelope':'unplaced-alternative';
     for(const p of applied){
      const t=totals[p.policyId];t.matchedBuildings++;
      const evidenceDigest=evidencePins.get(districtId)??null;
      const observed=evidenceDigest===null?null:await readEvidence({districtId,revision,archiveDigest:ref.digest,evidenceDigest,buildingId:plan.id,placement,policyId:p.policyId});
      const scoped=observed?.districtId===districtId&&observed.revision===revision&&observed.archiveDigest===ref.digest&&observed.evidenceDigest===evidenceDigest&&observed.buildingId===plan.id&&observed.policyId===p.policyId&&Array.isArray(observed.records)?observed.records:[];
      if(evidenceDigest!==null)t.evidencePinPresentBuildings++;
      const checked=evaluateCandidateCapacity(plan,placement,p,scoped);if(scoped.length&&checked)t.evidenceRecordMatchedBuildings++;
      const result=checked??evaluateCandidateCapacity(plan,placement,p,[]);
      // no matching named rooms => unknown for this policy/programme, not zero.
      if(!result?.rows.length)continue;
      t.matchedRooms+=result.rows.length;t.knownAreaBuildings++;
      t.areaScenarioUnits=(t.areaScenarioUnits??0)+result.areaScenarioUnits;
      const sector=plan.classification?.source==='original-fixed-worksite-sector-registry'?plan.classification.sector:null;
      if(kind==='specialized-additive'&&Number.isSafeInteger(sector)&&sector>=0&&sector<industries.length&&cityIndex>=0&&address(cityIndex,sector).id===plan.id){
       sectorPolicies.push({sector,siteId:plan.id,policyId:p.policyId,unit:p.unit,matchedRooms:result.rows.length,areaScenarioUnits:result.areaScenarioUnits,equipmentScenarioUnits:result.equipmentScenarioUnits,complianceScenarioUnits:result.complianceScenarioUnits,formalCapacity:null});
      }
      // Evidence is tracked independently, with completeness counters.
      for(const k of ['equipmentScenarioUnits','complianceScenarioUnits','fullyCheckedScenarioUnits']){
       const count=k+'KnownBuildings';t[count]??=0;if(result[k]!==null){t[count]++;t[k]=(t[k]??0)+result[k];}
      }
     }
    }
    for(const t of Object.values(totals)){
     for(const k of ['equipmentScenarioUnits','complianceScenarioUnits','fullyCheckedScenarioUnits'])if((t[k+'KnownBuildings']??0)!==t.matchedBuildings)t[k]=null;
     t.completeAreaScenarioUnits=t.matchedBuildings>0&&t.knownAreaBuildings===t.matchedBuildings?t.areaScenarioUnits:null;
    }
    const core={scope:'functional-room-capacity-district-v1',districtId,cityId:a.cityId,revision,archiveKind:kind,archiveDistrictDigest:ref.digest,evidenceDigest:evidencePins.get(districtId)??null,policyDigest:catalog.digest,sourceDigest,sourceBuildings:a.plans.length-skippedLegacy,legacyInteractionOnly:skippedLegacy,unconfiguredBuildings:noPolicy.size,totals,sectorPolicies,formalCapacity:null,formalWriteAuthorized:false};
    const result={...core,digest:h(core)};verifiedRows.set(districtId,h(result));return result;
   }catch{return null}
  },
  bindVerifiedDistrict(row,{expectedManifestDigest}={}){
   const verified=verifiedRows.get(row?.districtId);if(expectedManifestDigest!==manifestDigest||!verified||verified!==h(row))return null;
   return boundFunctionalDistrict(row,manifestDigest);
  },
  verifyBoundDistrict(value,{districtId,expectedManifestDigest}={}){
   const row=value?.row,actual=row?.districtId===districtId?api.bindVerifiedDistrict(row,{expectedManifestDigest}):null;return actual!==null&&h(actual)===h(value);
  },
  stats:()=>({archiveReads})
 });return api;
}

// Cache only exact per-district observations. A source manifest update can
// change one district reference; no other archive is reread or recalculated.
const geo=new Map(territories.map(t=>[t.id,t]));
const districtIds=territories.filter(t=>t.tier==='district').map(t=>t.id);
const ancestry=d=>[d,geo.get(d)?.parentId,geo.get(geo.get(d)?.parentId)?.parentId,'YD'];
const areaKeys=['areaScenarioUnits','completeAreaScenarioUnits','equipmentScenarioUnits','complianceScenarioUnits','fullyCheckedScenarioUnits'];
export function createFunctionalCapacityProjection({revision,kind,policyDigest}={}){
 if(!['base','specialized-additive','sector-tagged-additive'].includes(kind)||!hex(policyDigest))throw Error('wrong projection version');
 let rows=new Map(),activeManifestDigest=null,generation=0;
 const groups=new Map(),defs=new Map(),groupCache=new Map();
 for(const id of ['YD',...territories.filter(t=>['state','city','district'].includes(t.tier)).map(t=>t.id)])groups.set(id,{districtCount:0,refs:new Map(),totals:new Map(),sourceBuildings:0,legacyInteractionOnly:0,unconfiguredBuildings:0});
 for(const id of districtIds)for(const g of ancestry(id))groups.get(g).districtCount++;
 function apply(row,sign,touched){
  for(const id of ancestry(row.districtId)){
   const g=groups.get(id);touched.add(id);groupCache.delete(id);
   if(sign===1)g.refs.set(row.districtId,row.digest);else g.refs.delete(row.districtId);
   for(const k of ['sourceBuildings','legacyInteractionOnly','unconfiguredBuildings'])g[k]+=sign*row[k];
   for(const [key,t] of Object.entries(row.totals)){
    defs.set(key,t.policy);const v=g.totals.get(key)??{matchedBuildings:0,matchedRooms:0,knownAreaBuildings:0,metrics:new Map()};
    for(const k of ['matchedBuildings','matchedRooms','knownAreaBuildings'])v[k]+=sign*t[k];
    for(const k of areaKeys){const c=v.metrics.get(k)??{known:0,sum:0};if(t[k]!==null){c.known+=sign;c.sum+=sign*t[k]}v.metrics.set(k,c);}
    g.totals.set(key,v);
   }
  }
 }
 const api=Object.freeze({
  async refresh({source,expectedManifestDigest}={}){
   if(source?.kind!==kind||source.revision!==revision||source.policyDigest!==policyDigest||source.manifestDigest!==expectedManifestDigest||!hex(expectedManifestDigest))throw Error('wrong source pin');
   const refs=source.references();if(!Array.isArray(refs)||refs.length!==296||new Set(refs.map(r=>r.districtId)).size!==296||refs.some(r=>!districtIds.includes(r.districtId)||!hex(r.sourceDigest)))throw Error('incomplete district refs');
   const changed=[],unchanged=[],blocked=[],run=++generation,nextRows=new Map(rows);
   for(const r of refs){
    const prior=rows.get(r.districtId);
    if(prior?.sourceDigest===r.sourceDigest){unchanged.push(r.districtId);continue}
    const row=await source.readDistrict({...r,revision,policyDigest});
    if(!row||row.sourceDigest!==r.sourceDigest||row.districtId!==r.districtId||row.revision!==revision||row.archiveKind!==kind||row.policyDigest!==policyDigest||row.formalCapacity!==null||row.formalWriteAuthorized!==false){blocked.push(r.districtId);nextRows.delete(r.districtId);continue}
    const {digest,...body}=row;if(h(body)!==digest||run!==generation){blocked.push(r.districtId);nextRows.delete(r.districtId);continue}
    nextRows.set(r.districtId,structuredClone(row));changed.push(r.districtId);
   }
   const touched=new Set();
   if(run===generation){
    for(const id of [...changed,...blocked]){
     const previous=rows.get(id),next=nextRows.get(id);
     if(previous)apply(previous,-1,touched);if(next)apply(next,1,touched);
    }
    rows=nextRows;activeManifestDigest=expectedManifestDigest;
   }
   return {changed,unchanged,blocked,changedGroups:[...touched].sort(),sourceReads:changed.length+blocked.length};
  },
  readDistrict(id,expectedManifestDigest=activeManifestDigest){const row=rows.get(id);return row&&expectedManifestDigest===activeManifestDigest?structuredClone(row):null},
  readScope(id,expectedManifestDigest=activeManifestDigest){
   const g=groups.get(id);if(!g||expectedManifestDigest!==activeManifestDigest||!activeManifestDigest)return null;
   if(groupCache.has(id))return structuredClone(groupCache.get(id));
   const policies=Object.fromEntries([...defs].sort(([a],[b])=>a.localeCompare(b)).map(([key,policy])=>{
    const t=g.totals.get(key),metric=k=>{const m=t?.metrics.get(k)??{known:0,sum:0};return {knownDistricts:m.known,unknownDistricts:g.districtCount-m.known,knownSubtotal:m.known?m.sum:null,completeDistrictTotal:m.known===g.districtCount?m.sum:null}};
    return [key,{policy,matchedBuildings:t?.matchedBuildings??0,matchedRooms:t?.matchedRooms??0,knownAreaBuildings:t?.knownAreaBuildings??0,metrics:Object.fromEntries(areaKeys.map(k=>[k,metric(k)])),formalCapacity:null}];
   }));
   const core={scope:'functional-room-capacity-cohort-rollup-v1',id,revision,archiveKind:kind,policyDigest,districtCount:g.districtCount,readDistrictCount:g.refs.size,unknownSourceDistrictCount:g.districtCount-g.refs.size,sourceBuildings:g.sourceBuildings,legacyInteractionOnly:g.legacyInteractionOnly,unconfiguredBuildings:g.unconfiguredBuildings,sourceDigest:h([...g.refs].sort(([a],[b])=>a.localeCompare(b))),policies,formalCapacity:null,formalWriteAuthorized:false};
   const result={...core,digest:h(core)};groupCache.set(id,result);return structuredClone(result);
  },
  readBoundDistrict(id,expectedManifestDigest){
   const row=api.readDistrict(id,expectedManifestDigest);return row&&hex(expectedManifestDigest)?boundFunctionalDistrict(row,expectedManifestDigest):null;
  },
  verifyBoundDistrict(value,{districtId,expectedManifestDigest}={}){
   const actual=api.readBoundDistrict(districtId,expectedManifestDigest);return actual!==null&&h(actual)===h(value);
  },
  readBoundScope(id,expectedManifestDigest){
   const group=api.readScope(id,expectedManifestDigest);if(!group||!hex(expectedManifestDigest))return null;
   const body={scope:'functional-cohort-source-binding-v1',id,revision,archiveKind:kind,policyDigest,manifestDigest:activeManifestDigest,groupDigest:group.digest,groupSourceDigest:group.sourceDigest};
   return {group,sourceBinding:{...body,bindingDigest:h(body)}};
  },
  verifyBoundScope(value,{id,expectedManifestDigest}={}){
   const actual=api.readBoundScope(id,expectedManifestDigest);return actual!==null&&h(actual)===h(value);
  }
 });return api;
}

const route='/candidate-functional-capacity',pins=['revision','baseProofDigest','specializedManifestDigest','baseManifestDigest','policyDigest'];
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const headers={'Cache-Control':'private, no-store','Vary':'Authorization, Cookie','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'",'X-Content-Type-Options':'nosniff'};
const deny=status=>new Response(null,{status,headers});
const equal=(a,b)=>pins.every(k=>a?.[k]===b?.[k]);
function visible(bound,id,pin,kind){
 const row=bound?.row,binding=bound?.sourceBinding,expected=kind==='base'?pin.baseManifestDigest:pin.specializedManifestDigest;
 if(!row||row.scope!=='functional-room-capacity-district-v1'||row.districtId!==id||row.revision!==pin.revision||row.policyDigest!==pin.policyDigest||row.archiveKind!==kind||row.formalCapacity!==null||row.formalWriteAuthorized!==false||binding?.scope!=='functional-district-source-binding-v1'||binding.districtId!==id||binding.revision!==pin.revision||binding.archiveKind!==kind||binding.policyDigest!==pin.policyDigest||binding.manifestDigest!==expected||binding.rowDigest!==row.digest||binding.archiveDistrictDigest!==row.archiveDistrictDigest||binding.sourceDigest!==row.sourceDigest)return null;
 const {digest,...core}=row,{bindingDigest,...bc}=binding;if(h(core)!==digest||h(bc)!==bindingDigest)return null;
 const policies=Object.values(row.totals).map(t=>({policyId:t.policy.policyId,programme:t.policy.programme,roomUse:t.policy.roomUse,unit:t.policy.unit,source:t.policy.source,minimumAreaM2PerUnit:t.policy.minimumAreaM2PerUnit,maxUnitsPerRoom:t.policy.maxUnitsPerRoom,requiredEquipmentKinds:t.policy.requiredEquipmentKinds,matchedBuildings:t.matchedBuildings,matchedRooms:t.matchedRooms,knownAreaBuildings:t.knownAreaBuildings,evidencePinPresentBuildings:t.evidencePinPresentBuildings,evidenceRecordMatchedBuildings:t.evidenceRecordMatchedBuildings,areaScenarioUnits:t.areaScenarioUnits,completeAreaScenarioUnits:t.completeAreaScenarioUnits,equipmentScenarioUnits:t.equipmentScenarioUnits,complianceScenarioUnits:t.complianceScenarioUnits,fullyCheckedScenarioUnits:t.fullyCheckedScenarioUnits,formalCapacity:null}));
 return {kind,archiveDistrictDigest:row.archiveDistrictDigest,sourceDigest:row.sourceDigest,digest,sourceBuildings:row.sourceBuildings,legacyInteractionOnly:row.legacyInteractionOnly,unconfiguredBuildings:row.unconfiguredBuildings,policies,formalCapacity:null};
}
function page(v){
 const fmt=x=>x===null?'未知':typeof x==='number'?x.toLocaleString('zh-CN',{maximumFractionDigits:3}):x;
 const table=rows=>'<table>'+Object.entries(rows).map(([k,x])=>'<tr><th>'+esc(k)+'</th><td>'+esc(fmt(x))+'</td></tr>').join('')+'</table>';
 const policies=(g,title)=>'<section><h2>'+title+'</h2>'+table({原档案样本:g.sourceBuildings,未配置政策建筑:g.unconfiguredBuildings,原交互标记非物理楼面:g.legacyInteractionOnly,正式容量:null})+g.policies.map(p=>'<article><h3>'+esc(p.programme+' · '+p.roomUse)+ '</h3><p>'+esc(p.source)+'</p><p>已核面积建筑覆盖（非运营）：'+p.knownAreaBuildings+'/'+p.matchedBuildings+'</p><div class="track"><span style="width:'+(p.matchedBuildings?100*p.knownAreaBuildings/p.matchedBuildings:0).toFixed(3)+'%"></span></div>'+table({单位:p.unit,每单位面积:p.minimumAreaM2PerUnit,单房最多情景单位:p.maxUnitsPerRoom,已匹配建筑:p.matchedBuildings,已匹配功能房间:p.matchedRooms,面积情景已知建筑:p.knownAreaBuildings,面积情景数:p.areaScenarioUnits,完整该政策样本情景:p.completeAreaScenarioUnits,设备已核情景:p.equipmentScenarioUnits,合规已核情景:p.complianceScenarioUnits,全部已核情景:p.fullyCheckedScenarioUnits,正式运营容量:null})+'</article>').join('')+'</section>';
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>功能房间容量情景</title><style>body{font:16px system-ui;background:#f5f7fb;color:#16283a;max-width:840px;margin:auto;padding:16px}section,article{background:white;padding:12px;margin:12px 0}article{border:1px solid #ddd}table{width:100%;table-layout:fixed;border-collapse:collapse}td,th{text-align:left;overflow-wrap:anywhere;padding:6px;border-bottom:1px solid #ddd}p,h1,h3{overflow-wrap:anywhere}.track{height:12px;background:#e5e7eb}.track span{display:block;height:12px;background:#2a6a9b}</style><h1>功能房间容量情景 · '+esc(v.districtId)+'</h1><p>逐房间面积设计假设，仅候选。不同政策单位不得相加；基础与专项样本可能重叠，不得累计为实际设施。任何未配置、设备、人员、权利或运营均未知。</p><section><h2>原模型供需</h2>'+table(v.model)+'</section><section><h2>原地图已核站点/床位下界</h2>'+table(v.mappedLowerBounds)+'</section>'+policies(v.specialized,'专项功能模板政策')+policies(v.base,'基础兼容和交通情景')+'<section><h2>正式运营容量</h2><p>未知，不据此开放、入学、挂号、雇用、交易或生产。</p></section></html>';
}
export function createFunctionalCapacityPreviewHandler({authorize,readCurrentPin,readFunctionalDistrict,readBaseProjection,readBoundFunctionalDistrict=null,readBoundBaseProjection=null,verifyFunctionalDistrict=null,verifyBaseProjection=null}={}){
 if([authorize,readCurrentPin,readFunctionalDistrict,readBaseProjection].some(f=>typeof f!=='function'))throw Error('owner readers required');
 return async req=>{
  const u=new URL(req.url),preview=u.pathname===route+'/preview';if(!preview&&u.pathname!==route)return deny(404);if(req.method!=='GET')return deny(405);
  const keys=['districtId',...pins],id=u.searchParams.get('districtId'),pin=Object.fromEntries(pins.map(k=>[k,u.searchParams.get(k)]));
  if([...u.searchParams.keys()].length!==keys.length||keys.some(k=>u.searchParams.getAll(k).length!==1)||!/^YD-[A-Z0-9-]+$/.test(id??'')||!/^[0-9a-f]{40}$/.test(pin.revision)||pins.slice(1).some(k=>!hex(pin[k])))return deny(400);
  try{
   if(await authorize(req,{districtId:id,pin})!==true)return deny(403);if(!equal(pin,await readCurrentPin()))return deny(409);
   if([readBoundFunctionalDistrict,readBoundBaseProjection,verifyFunctionalDistrict,verifyBaseProjection].some(x=>typeof x!=='function'))return deny(503);
   const [f,view]=await Promise.all([readBoundFunctionalDistrict(id,pin),readBoundBaseProjection(id,pin)]);
   if(!equal(pin,await readCurrentPin()))return deny(409);if(await authorize(req,{districtId:id,pin})!==true)return deny(403);if(!equal(pin,await readCurrentPin()))return deny(409);
   const s=visible(f?.specialized,id,pin,'specialized-additive'),b=visible(f?.base,id,pin,'base'),row=view?.base,bp=view?.sourceBinding;
   if(!s||!b||row?.districtId!==id||row.revision!==pin.revision||row.formalWriteAuthorized!==false||bp?.scope!=='base-model-proof-source-binding-v1'||bp.id!==id||bp.revision!==pin.revision||bp.baseProofDigest!==pin.baseProofDigest||bp.baseDigest!==row.digest||bp.baseContentDigest!==h(row))return deny(503);
   const {digest,...core}=row,{bindingDigest,...binding}=bp;
   if(h(core)!==digest||h(binding)!==bindingDigest||await verifyFunctionalDistrict(f,{districtId:id,pin})!==true||await verifyBaseProjection(view,{districtId:id,pin})!==true)return deny(503);
   if(!equal(pin,await readCurrentPin()))return deny(409);if(await authorize(req,{districtId:id,pin})!==true)return deny(403);if(!equal(pin,await readCurrentPin()))return deny(409);
   const pick=keys=>Object.fromEntries(keys.map(k=>[k,row.metrics[k]??null]));
   const payload={scope:'functional-capacity-preview-v1',districtId:id,pin,model:pick(['modelPupilDemand','modelSchoolSeats','modelEmployed','modelJobs','modelClinicDailyDemand','modelClinicDailyCapacity']),mappedLowerBounds:pick(['namedSchoolMappedClassroomsLowerBound','namedSchoolMappedSeatsLowerBound','mappedRoleStationsLowerBound','mappedClinicWaitingStationsLowerBound','mappedClinicProviderStationsLowerBound','mappedSleepingPlacesLowerBound']),specialized:s,base:b,sourceBindings:{specialized:f.specialized.sourceBinding,base:f.base.sourceBinding,model:view.sourceBinding},formalCapacity:null,formalWriteAuthorized:false};
   return new Response(preview?page(payload):JSON.stringify(payload),{headers:{...headers,'Content-Type':preview?'text/html; charset=utf-8':'application/json; charset=utf-8'}});
  }catch{return deny(503)}
 };
}
