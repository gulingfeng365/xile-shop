// Geometry/model review only. Authored postal source and lodging-labelled
// retail slots are independent reference cohorts, not active businesses.
// Unbound reference templates contribute no district facility/room totals.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
import {candidateRoomInventory} from './xl-map-02-e-candidate-capacity.mjs';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const geo=new Map(territories.map(t=>[t.id,t])),districts=territories.filter(t=>t.tier==='district'),anc=id=>[id,geo.get(id)?.parentId,geo.get(geo.get(id)?.parentId)?.parentId,'YD'];
const auth={actualFacilityCount:null,actualOperatingCapacity:null,actualPostalThroughput:null,actualGuestRooms:null,actualAccommodationAvailability:null,actualEmployment:null,actualVehicleAccess:null,actualLandRights:null,formalWriteAuthorized:false,activationEligible:false};
const types=['postal-public-and-parcel-reference','lodging-labelled-frontage-reference'];
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),close=(a,b)=>Math.abs(a-b)<1e-6;
function inspect(r){
 if(!types.includes(r.programme)||r.actualUse!==null||r.actualOperatingCapacity!==null||r.actualLandRights!==null||r.formalWriteAuthorized!==false||r.plan.originalDoorId!==r.id)return null;
 const placement=r.plan.existingEnvelopeGeometryFits?'existing-envelope':'unplaced-alternative',p=r.plan,inventory=candidateRoomInventory(p,placement);
 if(!inventory)return null;
 const floors=placement==='existing-envelope'?p.existingPlateFloorPlans:p.unplacedAlternative.levelPlans,rooms=inventory.rooms.filter(x=>x.use!=='equipment');
 const functional=sum(rooms,x=>x.areaM2),gross=sum(floors,x=>x.grossM2),common=sum(floors,x=>x.commonM2),equipment=sum(floors,x=>x.equipmentM2);
 if(!close(functional+common+equipment,gross))return null;
 const namedSpaces=Object.fromEntries([...new Set(rooms.map(x=>x.use))].sort().map(use=>{const a=rooms.filter(x=>x.use===use);return [use,{candidateRooms:a.length,referenceAreaM2:sum(a,x=>x.areaM2)}]}));
 return {sourceBuildingId:r.id,sourceProgramme:r.programme,sourceMappedUse:r.originalMappedUse,sourceAuthoredLabelOnly:r.sourceAuthoredSlot.sourceLabelOnly,sourceFootprintM2:r.sourceFootprintM2,alreadyInBase:r.priorBaseCohort!==null,candidateFunctionalRooms:rooms.length,candidateNamedSpaces:namedSpaces,candidateGrossM2:gross,candidateFunctionalM2:functional,candidateCommonM2:common,candidateEquipmentM2:equipment,actualFacilityUse:null,actualCapacity:null};
}
export function createOtherFacilityContext({revision,baseManifestDigest,readDistrict,verifyDistrict}={}){
 if(!revision||!hex(baseManifestDigest)||typeof readDistrict!=='function'||typeof verifyDistrict!=='function')throw Error('D original source readers required');
 let rows=new Map(),refs=new Map(),pin=null,unbound=null;const groups=new Map(),cache=new Map();
 for(const d of districts)for(const id of anc(d.id)){if(!groups.has(id))groups.set(id,[]);groups.get(id).push(d.id)}
 const api=Object.freeze({
  async refresh(manifest,expectedDigest){
   const {digest,...m}=manifest??{};
   if(!hex(digest)||digest!==expectedDigest||h(m)!==digest||m.scope!=='other-facility-reference-national-index-v1'||m.revision!==revision||m.baseManifestDigest!==baseManifestDigest||m.districts?.length!==296||m.actualFacilityCount!==null||m.actualOperatingCapacity!==null||m.formalWriteAuthorized!==false||m.templates?.length!==7)throw Error('D other facility manifest mismatch');
   const templates=m.templates.map(t=>{if(t.sourceBuildingId!==null||t.sourceDistrictId!==null||t.ownerBinding!==null||t.actualOperatingCapacity!==null||t.referenceOnly!==true||t.formalWriteAuthorized!==false)throw Error('unbound template masquerades as source');return {referenceTemplateId:t.referenceTemplateId,programme:t.programme,templateDigest:t.digest,sourceBuildingId:null,sourceDistrictId:null,actualOperatingCapacity:null}});
   const next=new Map(),nextRefs=new Map(),changed=[],touched=new Set(),sourceIds=new Set();
   for(const r of m.districts){
    const id=r.districtId;if(geo.get(id)?.tier!=='district'||next.has(id)||!hex(r.digest)||r.alreadyBaseCount+r.additionalOriginalSourceCount!==r.authoredSourceCount||r.actualFacilityCount!==null||r.actualOperatingCapacity!==null)throw Error('D other facility district mismatch');
    nextRefs.set(id,r.digest);let row=rows.get(id);
    if(refs.get(id)!==r.digest){
     const d=await verifyDistrict({manifest,expectedManifestDigest:digest,districtId:id,json:await readDistrict({districtId:id,digest:r.digest})});
     if(!d||d.digest!==r.digest||d.districtId!==id||d.sourceRows.length!==r.authoredSourceCount)throw Error('D original district verifier rejected');
     const comparisons=d.sourceRows.map(inspect);if(comparisons.some(x=>!x))throw Error('D original named room geometry missing');
     const core={districtId:id,sourceDigest:d.digest,comparisons,...auth};row={...core,digest:h(core)};changed.push(id);for(const a of anc(id))touched.add(a);
    }
    for(const p of row.comparisons){if(sourceIds.has(p.sourceBuildingId))throw Error('duplicate original source building');sourceIds.add(p.sourceBuildingId)}
    next.set(id,row);
   }
   if(next.size!==296)throw Error('incomplete other facility national source');
   if(unbound===null||h(unbound)!==h(templates))for(const id of groups.keys())touched.add(id);
   rows=next;refs=nextRefs;unbound=templates;pin={revision,baseManifestDigest,otherFacilityManifestDigest:digest};for(const id of touched)cache.delete(id);
   return {changedDistricts:changed,touchedScopes:[...touched],unchangedDistricts:296-changed.length};
  },
  readScope(id,q){
   if(!pin||Object.keys(pin).some(k=>pin[k]!==q?.[k])||!groups.has(id)||rows.size!==296)return null;
   let g=cache.get(id);
   if(!g){
    const ds=groups.get(id).map(d=>rows.get(d)),all=ds.flatMap(x=>x.comparisons),cohorts=types.map(sourceProgramme=>{
     const p=all.filter(r=>r.sourceProgramme===sourceProgramme),knownDistricts=ds.filter(d=>d.comparisons.some(r=>r.sourceProgramme===sourceProgramme)).length,named=new Map();
     for(const r of p)for(const [use,x] of Object.entries(r.candidateNamedSpaces)){const v=named.get(use)??{use,candidateRooms:0,referenceAreaM2:0};v.candidateRooms+=x.candidateRooms;v.referenceAreaM2+=x.referenceAreaM2;named.set(use,v)}
     return {sourceProgramme,observedSourceBuildings:p.length,knownSourceDistricts:knownDistricts,otherDistrictsNoThisSource:ds.length-knownDistricts,alreadyInBase:p.filter(r=>r.alreadyInBase).length,sourceAuthoredLabelOnly:p.filter(r=>r.sourceAuthoredLabelOnly).length,sourceFootprintM2:p.length?sum(p,r=>r.sourceFootprintM2):null,candidateGrossM2:p.length?sum(p,r=>r.candidateGrossM2):null,candidateFunctionalM2:p.length?sum(p,r=>r.candidateFunctionalM2):null,candidateCommonM2:p.length?sum(p,r=>r.candidateCommonM2):null,candidateEquipmentM2:p.length?sum(p,r=>r.candidateEquipmentM2):null,candidateNamedSpaces:[...named.values()],actualCapacity:null};
    });
    const core={scope:'other-facility-reference-context-v1',id,districtCount:ds.length,sourceBuildings:all.length,alreadyInBase:all.filter(r=>r.alreadyInBase).length,independentAdditionalOriginalSources:all.filter(r=>!r.alreadyInBase).length,cohorts,unboundTemplates:unbound,unboundTemplatesNotIncludedInDistrictTotals:true,notActualGuestOrPostalOperations:true,sourceRefs:ds.map(r=>({districtId:r.districtId,digest:r.digest})),districtSourceRows:geo.get(id)?.tier==='district'?all:undefined,...auth};
    g={...core,digest:h(core)};cache.set(id,g);
   }
   const core={id,...pin,groupDigest:g.digest};return {group:structuredClone(g),binding:{...core,bindingDigest:h(core)}};
  },
  verifyScope(bound,{id,pin}){const current=api.readScope(id,pin);return !!current&&h(current)===h(bound)}
 });return api;
}
const PATH='/candidate-other-facility-context',pins=['revision','baseManifestDigest','otherFacilityManifestDigest'],headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'"},deny=status=>new Response(null,{status,headers});
function html(g,pin){
 const esc=x=>String(x??'未知').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])),v=x=>x===null?'未知':Math.round(x*100)/100;
 return '<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>其他非住宅功能参考</title><style>body{font:16px system-ui;max-width:960px;margin:1rem auto;padding:0 1rem;box-sizing:border-box;overflow-wrap:anywhere}section{padding:1rem;border:1px solid #ccc;margin:1rem 0}article{padding:.5rem;border-bottom:1px solid #ddd}select,button{max-width:100%}</style><h1>其他非住宅功能参考 · '+esc(g.id)+'</h1><p>原地图实体源与未绑定类型模板独立；不把原标签、候选房间或原基地重计为真实企业、客房、服务或就业容量。</p><form method="get"><label>行政范围 <select name="scopeId">'+[{id:'YD',name:'全国'},...territories.filter(t=>['state','city','district'].includes(t.tier))].map(t=>'<option value="'+esc(t.id)+'"'+(t.id===g.id?' selected':'')+'>'+esc(t.name??t.id)+'</option>').join('')+'</select></label>'+pins.map(k=>'<input type="hidden" name="'+k+'" value="'+esc(pin[k])+'">').join('')+'<button>读取候选</button></form><a href="'+PATH+'/export?'+esc(new URLSearchParams({scopeId:g.id,...pin}))+'">公开参考导出</a><p>同源 '+g.sourceBuildings+'，既计基础 '+g.alreadyInBase+'，补充旧原源 '+g.independentAdditionalOriginalSources+'，不是新建设施。</p>'+g.cohorts.map(r=>'<section><h2>'+esc(r.sourceProgramme)+'</h2><p>已观察原源 '+r.observedSourceBuildings+' / '+r.knownSourceDistricts+'区，其他 '+r.otherDistrictsNoThisSource+' 区无该源（不是无设施）。原足迹 '+v(r.sourceFootprintM2)+'㎡，候选楼面 '+v(r.candidateGrossM2)+'㎡，候选功能面积 '+v(r.candidateFunctionalM2)+'㎡。</p>'+(r.sourceAuthoredLabelOnly?'<p>精确作者住宿标签，原地块类型retail；实际旅馆/客房登记未核。</p>':'')+r.candidateNamedSpaces.map(x=>'<article>'+esc(x.use)+'：'+x.candidateRooms+'候选房，'+v(x.referenceAreaM2)+'㎡</article>').join('')+'<p>实际可用或经营容量未知。</p></section>').join('')+'<section><h2>无源参考模板（不进入区级源统计）</h2>'+g.unboundTemplates.map(t=>'<article>'+esc(t.programme)+'：原设施/地块/实体来源未知</article>').join('')+'</section></html>';
}
export function createOtherFacilityContextHandler({authorize,readCurrentPin,readScope,verifyScope}={}){
 if([authorize,readCurrentPin,readScope,verifyScope].some(f=>typeof f!=='function'))throw Error('D original source-bound readers required');
 return async req=>{
  const u=new URL(req.url),preview=u.pathname===PATH+'/preview',exp=u.pathname===PATH+'/export';
  if(!preview&&!exp&&u.pathname!==PATH)return deny(404);if(req.method!=='GET')return deny(405);
  const id=u.searchParams.get('scopeId'),pin=Object.fromEntries(pins.map(k=>[k,u.searchParams.get(k)])),same=p=>p&&pins.every(k=>p[k]===pin[k]);
  if([...u.searchParams.keys()].length!==pins.length+1||['scopeId',...pins].some(k=>u.searchParams.getAll(k).length!==1)||id!=='YD'&&!['state','city','district'].includes(geo.get(id)?.tier)||!/^[a-f0-9]{40}$/.test(pin.revision)||pins.slice(1).some(k=>!hex(pin[k])))return deny(400);
  try{
   if(await authorize(req,{id,pin})!==true)return deny(403);if(!same(await readCurrentPin()))return deny(409);
   const bnd=await readScope(id,pin);if(!same(await readCurrentPin()))return deny(409);if(await authorize(req,{id,pin})!==true)return deny(403);
   const g=bnd?.group,b=bnd?.binding;if(!g||g.id!==id||g.scope!=='other-facility-reference-context-v1'||Object.entries(auth).some(([k,v])=>g[k]!==v)||!b||!same(b)||b.id!==id||b.groupDigest!==g.digest)return deny(503);
   const {digest,...core}=g,{bindingDigest,...bc}=b;
   if(h(core)!==digest||h(bc)!==bindingDigest||await verifyScope(bnd,{id,pin})!==true)return deny(503);if(!same(await readCurrentPin()))return deny(409);
   return new Response(preview?html(g,pin):JSON.stringify(bnd),{headers:{...headers,'Content-Type':preview?'text/html; charset=utf-8':'application/json; charset=utf-8',...(exp?{'Content-Disposition':'attachment; filename="other-facility-context-'+id+'.json"'}:{})}});
  }catch{return deny(503)}
 };
}
