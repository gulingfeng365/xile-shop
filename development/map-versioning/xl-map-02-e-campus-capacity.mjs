// Separate alternative comparison; the same source object is never counted
// as both a single-building programme and a multi-building campus.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
import {createFunctionalPolicyCatalog} from './xl-map-02-e-functional-capacity-policy.mjs';
import {evaluateCandidateCapacity} from './xl-map-02-e-candidate-capacity.mjs';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const geo=new Map(territories.map(t=>[t.id,t])),districts=territories.filter(t=>t.tier==='district'),parents=id=>[id,geo.get(id)?.parentId,geo.get(geo.get(id)?.parentId)?.parentId,'YD'];
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),close=(a,b)=>Math.abs(a-b)<1e-6;
function compare(c,catalog){
 if(c.placement!==null||c.actualLandRights!==null||c.actualOperatingCapacity!==null||c.constructionEligible!==false||c.formalWriteAuthorized!==false||!c.conservation?.functionalAreaPreserved||!c.conservation?.equipmentReserveAreaPreserved)return null;
 const source=c.sourceReference,target=c.campusCandidate,rooms=c.buildings.flatMap(b=>b.levelPlans.flatMap(f=>f.rooms.filter(r=>r.use!=='equipment')));
 const mapping=new Map(c.roomMappings.map(r=>[r.campusCandidateRoomId,r]));
 if(mapping.size!==rooms.length||new Set(c.roomMappings.map(r=>r.sourceCandidateRoomId)).size!==rooms.length||rooms.some(r=>!mapping.has(r.candidateRoomId)||mapping.get(r.candidateRoomId).use!==r.use||!close(mapping.get(r.candidateRoomId).areaM2,r.areaM2)))return null;
 if(!close(sum(rooms,r=>r.areaM2),source.functionalM2)||!close(target.functionalM2,source.functionalM2)||!close(target.equipmentReserveM2,source.equipmentReserveM2)||!close(target.buildingGrossM2,target.functionalM2+target.equipmentReserveM2+target.buildingCommonM2)||!close(target.campusEnvelopeM2,target.buildingGroundM2+target.internalAccessM2+target.unallocatedLocalReserveM2))return null;
 const kind=['terminal','airport'].includes(c.sourceProgramme)?'base':'specialized-additive',policies=[];
 for(const p of catalog.forProgramme(kind,c.sourceProgramme)){
  const results=c.buildings.map(b=>evaluateCandidateCapacity({scope:'isolated-architectural-candidate-only',id:b.candidateBuildingId,programme:c.sourceProgramme,originalDoorId:null,actualOperatingCapacity:null,actualFunctionalFit:null,constructionEligible:false,unplacedAlternative:{placement:null,rightsVerified:false,levelPlans:b.levelPlans}},'unplaced-alternative',p,[]));
  if(results.some(r=>!r))return null;
  const rows=results.flatMap(x=>x.rows);
  if(!rows.length)continue;
  const before=sum(rows,r=>Math.min(p.maxUnitsPerRoom,Math.floor((mapping.get(r.roomId).areaM2+1e-7)/p.minimumAreaM2PerUnit))),after=sum(rows,r=>r.areaScenarioUnits);
  if(before!==after)return null;
  policies.push({policyId:p.policyId,unit:p.unit,referenceSingleBuildingAreaScenarioUnits:before,campusAreaScenarioUnits:after,change:0,matchingRooms:rows.length,actualEquipment:null,actualStaff:null,actualCompliance:null,formalCapacity:null});
 }
 return {sourceBuildingId:c.sourceBuildingId,candidateDigest:c.digest,programme:c.sourceProgramme,campusType:c.campusType,candidateBuildings:c.buildings.length,functionalRooms:rooms.length,originalMappedFootprintM2:c.sourceContext.originalFootprintRectWorld[2]*c.sourceContext.originalFootprintRectWorld[3]/576,referenceSingleBuildingCandidateGrossM2:source.grossM2,campusCandidateGrossM2:target.buildingGrossM2,additionalGrossM2:target.buildingGrossM2-source.grossM2,campusEnvelopeM2:target.campusEnvelopeM2,internalAccessM2:target.internalAccessM2,buildingGroundM2:target.buildingGroundM2,policies,...(c.alternativeMode?{alternativeMode:c.alternativeMode,lowRiseComparison:c.lowRiseComparison,stackedMultiLevelBuildings:c.buildings.filter(b=>b.levelPlans.length>1).length,candidateStoreys:sum(c.buildings,b=>b.levelPlans.length),candidateRoofPlateM2:sum(c.buildings,b=>b.stackReference.roofReference.roofPlateM2),candidateVerticalCoreReserveM2:sum(c.buildings,b=>sum(b.stackReference.verticalCoreReference.reserveByLevel,v=>v.coreReserveM2??0)),roofNotAdditionalFloor:true,actualVerticalRouteVerified:null}:{}),formallyPlaced:false,actualLandRights:null,actualCapacity:null};
}
export function createCampusCapacityProjection({revision,boundaryManifestDigest,baseManifestDigest,specializedManifestDigest,readDistrictArchive,verifyDistrict,catalog=createFunctionalPolicyCatalog()}={}){
 if(![boundaryManifestDigest,baseManifestDigest,specializedManifestDigest,catalog.digest].every(hex)||typeof revision!=='string'||typeof readDistrictArchive!=='function'||typeof verifyDistrict!=='function')throw Error('D/A owner pins required');
 let refs=new Map(),rows=new Map(),manifestDigest=null;const groups=new Map(),scopeCache=new Map();
 for(const d of districts)for(const id of parents(d.id)){if(!groups.has(id))groups.set(id,new Set());groups.get(id).add(d.id)}
 const api=Object.freeze({
  async refresh(manifest,expectedDigest){
   const {digest,...m}=manifest??{};
   if(!hex(digest)||digest!==expectedDigest||h(m)!==digest||m.scope!=='campus-candidate-national-index-v1'||m.revision!==revision||m.boundaryManifestDigest!==boundaryManifestDigest||m.baseManifestDigest!==baseManifestDigest||m.specializedManifestDigest!==specializedManifestDigest||m.formalWriteAuthorized!==false||m.actualCapacity!==null||m.actualAvailableLand!==null||m.districts?.length!==296)throw Error('campus source pin mismatch');
   const next=new Map(),newRows=new Map(),changed=[],touched=new Set(),ids=new Set();
   for(const ref of m.districts){
    if(geo.get(ref.districtId)?.tier!=='district'||ref.cityId!==geo.get(ref.districtId).parentId||next.has(ref.districtId)||!hex(ref.digest))throw Error('bad district ref');
    next.set(ref.districtId,ref.digest);
    let row=rows.get(ref.districtId);
    if(refs.get(ref.districtId)!==ref.digest){
     const json=await readDistrictArchive({districtId:ref.districtId,digest:ref.digest});
     const d=await verifyDistrict({manifest,expectedManifestDigest:digest,districtId:ref.districtId,json});
     if(!d||d.digest!==ref.digest||d.districtId!==ref.districtId||d.candidates.length!==ref.candidateCount)throw Error('bad owner district read');
     const comparisons=d.candidates.map(c=>compare(c,catalog));
     if(comparisons.some(r=>!r))throw Error('invalid campus comparison');
     const core={districtId:d.districtId,sourceDigest:d.digest,sourceFacilities:ref.sourceFacilities,unresolvedFacilities:ref.unresolvedCount,comparisons,actualLandRights:null,actualCapacity:null};
     row={...core,digest:h(core)};changed.push(ref.districtId);for(const id of parents(ref.districtId))touched.add(id);
    }
    for(const r of row.comparisons){if(ids.has(r.sourceBuildingId))throw Error('duplicate source campus object');ids.add(r.sourceBuildingId)}
    newRows.set(ref.districtId,row);
   }
   if(next.size!==296)throw Error('incomplete campus district scope');
   refs=next;rows=newRows;manifestDigest=digest;for(const id of touched)scopeCache.delete(id);
   return {changedDistricts:changed,touchedScopes:[...touched],unchangedDistrictCount:296-changed.length};
  },
  readScope(id,pin){
   if(pin?.revision!==revision||pin?.campusManifestDigest!==manifestDigest||pin?.boundaryManifestDigest!==boundaryManifestDigest||pin?.policyDigest!==catalog.digest||!groups.has(id)||rows.size!==296)return null;
   let group=scopeCache.get(id);
   if(!group){
    const ds=[...groups.get(id)].map(d=>rows.get(d)),comparisons=ds.flatMap(r=>r.comparisons),policies=new Map();
    for(const r of comparisons)for(const p of r.policies){
     const v=policies.get(p.policyId)??{policyId:p.policyId,unit:p.unit,referenceSingleBuildingAreaScenarioUnits:0,campusAreaScenarioUnits:0,matchingRooms:0,sourceFacilities:0,actualCapacity:null};
     v.referenceSingleBuildingAreaScenarioUnits+=p.referenceSingleBuildingAreaScenarioUnits;v.campusAreaScenarioUnits+=p.campusAreaScenarioUnits;v.matchingRooms+=p.matchingRooms;v.sourceFacilities++;policies.set(p.policyId,v);
    }
    const fields=['originalMappedFootprintM2','referenceSingleBuildingCandidateGrossM2','campusCandidateGrossM2','additionalGrossM2','campusEnvelopeM2','internalAccessM2','buildingGroundM2'];
    const core={scope:'campus-alternative-capacity-comparison-v1',id,districtCount:ds.length,sourcePresentDistricts:ds.filter(d=>d.sourceFacilities).length,candidatePresentDistricts:ds.filter(d=>d.comparisons.length).length,sourceFacilities:sum(ds,d=>d.sourceFacilities),unresolvedFacilities:sum(ds,d=>d.unresolvedFacilities),candidateFacilities:comparisons.length,candidateBuildings:sum(comparisons,r=>r.candidateBuildings),candidateFunctionalRooms:sum(comparisons,r=>r.functionalRooms),areas:Object.fromEntries(fields.map(k=>[k,comparisons.length?sum(comparisons,r=>r[k]):null])),policies:[...policies.values()].sort((a,b)=>a.policyId.localeCompare(b.policyId)),sourceRefs:ds.map(d=>({districtId:d.districtId,digest:d.digest})),districtComparisons:geo.get(id)?.tier==='district'?comparisons:undefined,mutuallyExclusiveWithSingleBuildingAlternatives:true,geometricSumsAreNotParcelUnion:true,actualLandRights:null,actualCapacity:null,actualStaff:null,actualEquipment:null,activationEligible:false,formalWriteAuthorized:false};
    group={...core,digest:h(core)};scopeCache.set(id,group);
   }
   const core={id,revision,campusManifestDigest:manifestDigest,boundaryManifestDigest,policyDigest:catalog.digest,groupDigest:group.digest};
   return {group:structuredClone(group),binding:{...core,bindingDigest:h(core)}};
  },
  verifyScope(bound,{id,pin}){const current=api.readScope(id,pin);return !!current&&same(bound,current);}
 });
 return api;
}

const PATH='/candidate-campus-comparison',keys=['revision','campusManifestDigest','boundaryManifestDigest','policyDigest'];
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'"};
const deny=status=>new Response(null,{status,headers});
function html(g,pin){
 const escape=x=>String(x??'未知').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const f=x=>x===null?'未知':Math.round(x*100)/100;
 return '<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>多栋设施候选比较</title><style>body{font:16px system-ui;margin:1rem auto;max-width:1050px;padding:0 1rem;box-sizing:border-box}section{border:1px solid #ccc;padding:1rem;margin:1rem 0;overflow-wrap:anywhere}article{padding:.5rem;border-bottom:1px solid #ddd}label,select,button{max-width:100%}h1{overflow-wrap:anywhere}</style><h1>多栋设施候选 · '+escape(g.id)+'</h1><p>独立互斥方案；不与单栋候选相加。未放置，实际用地权、设备、人员、可用容量未知。</p><form method="get"><label>行政范围 <select name="scopeId">'+[{id:'YD',name:'全国'},...territories.filter(t=>['state','city','district'].includes(t.tier))].map(t=>'<option value="'+escape(t.id)+'"'+(t.id===g.id?' selected':'')+'>'+escape(t.name??t.id)+'</option>').join('')+'</select></label>'+keys.map(k=>'<input type="hidden" name="'+k+'" value="'+escape(pin[k])+'">').join('')+'<button>读取候选</button></form><a href="'+PATH+'/export?'+escape(new URLSearchParams({scopeId:g.id,...pin}))+'">下载公开候选比较</a><section><h2>原设施样本</h2><p>候选设施 '+g.candidateFacilities+'，候选楼栋 '+g.candidateBuildings+'；'+g.candidatePresentDistricts+'/'+g.districtCount+'区有此候选来源。无来源不意味着没有设施。</p></section><section><h2>候选面积 m²（逐方案合计，不是用地并集）</h2>'+Object.entries(g.areas).map(([k,v])=>'<article>'+escape(k)+'：'+escape(f(v))+'</article>').join('')+'</section><section><h2>面积政策（原单栋候选 → 多栋候选）</h2>'+g.policies.map(p=>'<article>'+escape(p.policyId)+'<br>'+p.referenceSingleBuildingAreaScenarioUnits+' → '+p.campusAreaScenarioUnits+' '+escape(p.unit)+'；正式容量未知</article>').join('')+'</section></html>';
}
export function createCampusCapacityHandler({authorize,readCurrentPin,readScope,verifyScope}={}){
 if([authorize,readCurrentPin,readScope,verifyScope].some(f=>typeof f!=='function'))throw Error('owner-bound scope readers required');
 return async req=>{
  const u=new URL(req.url),preview=u.pathname===PATH+'/preview',exp=u.pathname===PATH+'/export';
  if(!preview&&!exp&&u.pathname!==PATH)return deny(404);if(req.method!=='GET')return deny(405);
  const id=u.searchParams.get('scopeId'),pin=Object.fromEntries(keys.map(k=>[k,u.searchParams.get(k)]));
  if([...u.searchParams.keys()].length!==keys.length+1||['scopeId',...keys].some(k=>u.searchParams.getAll(k).length!==1)||id!=='YD'&&!['state','city','district'].includes(geo.get(id)?.tier)||!/^[a-f0-9]{40}$/.test(pin.revision)||keys.slice(1).some(k=>!hex(pin[k])))return deny(400);
  try{
   if(await authorize(req,{id,pin})!==true)return deny(403);
   if(!same(pin,await readCurrentPin()))return deny(409);
   const bound=await readScope(id,pin);
   if(!same(pin,await readCurrentPin()))return deny(409);
   if(await authorize(req,{id,pin})!==true)return deny(403);
   const group=bound?.group,b=bound?.binding;
   if(!group||group.id!==id||group.scope!=='campus-alternative-capacity-comparison-v1'||group.actualCapacity!==null||group.actualLandRights!==null||group.activationEligible!==false||group.formalWriteAuthorized!==false||!group.mutuallyExclusiveWithSingleBuildingAlternatives||!b||b.id!==id||b.groupDigest!==group.digest||keys.some(k=>b[k]!==pin[k]))return deny(503);
   const {digest,...g}=group,{bindingDigest,...core}=b;
   if(h(g)!==digest||h(core)!==bindingDigest||await verifyScope(bound,{id,pin})!==true)return deny(503);
   if(!same(pin,await readCurrentPin()))return deny(409);
   return new Response(preview?html(group,pin):JSON.stringify(bound),{headers:{...headers,'Content-Type':preview?'text/html; charset=utf-8':'application/json; charset=utf-8',...(exp?{'Content-Disposition':'attachment; filename="campus-comparison-'+id+'.json"'}:{})}});
  }catch{return deny(503)}
 };
}
