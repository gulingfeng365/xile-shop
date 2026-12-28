// External fire area persons reference is independent of E retail customer
// places, manufacturing workstation or storage-position scenario units.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const geo=new Map(territories.map(t=>[t.id,t])),districts=territories.filter(t=>t.tier==='district'),anc=id=>[id,geo.get(id)?.parentId,geo.get(geo.get(id)?.parentId)?.parentId,'YD'];
const mappings=[
 {key:'mall-tenant-sales-A',programme:'multi-tenant-shopping-centre',use:'tenant-sales-A',unit:'scenario-customer-places',fireClass:'ordinary-shop-sales'},
 {key:'mall-tenant-sales-B',programme:'multi-tenant-shopping-centre',use:'tenant-sales-B',unit:'scenario-customer-places',fireClass:'ordinary-shop-sales'},
 {key:'factory-production',programme:'manufacturing-workshop',use:'production',unit:'scenario-production-stations',fireClass:'factory-production'},
 {key:'factory-warehouse',programme:'manufacturing-workshop',use:'warehouse',unit:'scenario-storage-positions',fireClass:'storage-warehousing'},
 {key:'freight-stock',programme:'freight-logistics-terminal',use:'stock',unit:'scenario-storage-positions',fireClass:'storage-warehousing'}
];
const auth={actualLegalFireCompliance:null,actualOccupancy:null,actualExitCapacity:null,actualEmployment:null,actualCustomerCapacity:null,actualStorageCapacity:null,actualOperatingCapacity:null,formalWriteAuthorized:false,activationEligible:false};
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
export function createFireAreaReferenceContext({revision,sourceArchiveManifestDigest,policyDigest,readFireDistrict,verifyFireDistrict,readOriginalPolicyDistrict,verifyOriginalPolicyDistrict}={}){
 if(!revision||![sourceArchiveManifestDigest,policyDigest].every(hex)||[readFireDistrict,verifyFireDistrict,readOriginalPolicyDistrict,verifyOriginalPolicyDistrict].some(f=>typeof f!=='function'))throw Error('original D/E source interfaces required');
 let rows=new Map(),refs=new Map(),pin=null,reference=null;const groups=new Map(),cache=new Map();
 for(const d of districts)for(const id of anc(d.id)){if(!groups.has(id))groups.set(id,[]);groups.get(id).push(d.id)}
 const api=Object.freeze({
  async refresh(manifest,expectedDigest){
   const {digest,...m}=manifest??{};
   if(!hex(digest)||digest!==expectedDigest||h(m)!==digest||m.scope!=='candidate-fire-area-reference-national-index-v1'||m.revision!==revision||m.sourceArchiveManifestDigest!==sourceArchiveManifestDigest||m.districts?.length!==296||m.actualOccupancy!==null||m.actualLegalFireCompliance!==null||m.formalWriteAuthorized!==false)throw Error('fire reference manifest mismatch');
   const {referenceDigest,...ref}=m.reference??{};if(!hex(referenceDigest)||h(ref)!==referenceDigest||ref.referenceOnly!==true||ref.notLocalFireCodeOrOccupancyApproval!==true)throw Error('invalid external reference');
   const next=new Map(),nextRefs=new Map(),changed=[],touched=new Set();
   for(const r of m.districts){
    const id=r.districtId; if(geo.get(id)?.tier!=='district'||next.has(id)||!hex(r.digest)||!hex(r.sourceDistrictDigest))throw Error('fire district ref invalid');
    const key=h([r.digest,r.sourceDistrictDigest,referenceDigest,policyDigest]);nextRefs.set(id,key);
    let row=rows.get(id);
    if(refs.get(id)!==key){
     const d=await verifyFireDistrict({manifest,expectedManifestDigest:digest,districtId:id,json:await readFireDistrict({districtId:id,digest:r.digest})}),bound=await readOriginalPolicyDistrict(id,sourceArchiveManifestDigest),old=bound?.row;
     if(!d||d.digest!==r.digest||d.sourceDistrictDigest!==r.sourceDistrictDigest||old?.archiveDistrictDigest!==r.sourceDistrictDigest||old.policyDigest!==policyDigest||old.districtId!==id||old.formalCapacity!==null||await verifyOriginalPolicyDistrict(bound,{districtId:id,expectedManifestDigest:sourceArchiveManifestDigest})!==true)throw Error('fire reference and original policy source mismatch');
     const metrics=mappings.map(p=>{
      const rooms=d.rows.filter(x=>x.sourceProgramme===p.programme).flatMap(x=>x.rooms.filter(r=>r.sourceUse===p.use)),oldPolicyId='specialized-additive:'+p.programme+':'+p.use+':'+p.unit,prior=old.totals[oldPolicyId];
      if(!prior||rooms.length!==prior.matchedRooms||rooms.some(r=>r.referenceClassification!==p.fireClass||r.actualOccupancy!==null||r.actualEgressPathCapacity!==null))throw Error('original fire and function room source mismatch');
      return {...p,oldPolicyId,matchingRooms:rooms.length,sourceFunctionalAreaM2:rooms.length?sum(rooms,r=>r.candidateFunctionalAreaM2):null,externalFireAreaOnlyPersons:rooms.length?sum(rooms,r=>r.referenceAreaOnlyPersons):null,originalGameAreaScenarioUnits:rooms.length?prior.completeAreaScenarioUnits:null,actualOccupancy:null,actualOperatingCapacity:null};
     });
     const core={districtId:id,dSourceDigest:d.digest,originalPolicyDigest:old.digest,sourceFacilities:d.rows.length,metrics,...auth};row={...core,digest:h(core)};changed.push(id);for(const a of anc(id))touched.add(a);
    }
    next.set(id,row);
   }
   if(next.size!==296)throw Error('incomplete national fire source');
   rows=next;refs=nextRefs;reference=structuredClone(m.reference);pin={revision,sourceArchiveManifestDigest,fireReferenceManifestDigest:digest,policyDigest};for(const id of touched)cache.delete(id);
   return {changedDistricts:changed,touchedScopes:[...touched],unchangedDistricts:296-changed.length};
  },
  readScope(id,q){
   if(!pin||Object.keys(pin).some(k=>pin[k]!==q?.[k])||rows.size!==296||!groups.has(id))return null;
   let g=cache.get(id);
   if(!g){
    const ds=groups.get(id).map(d=>rows.get(d)),metric=(values,k)=>{const a=values.filter(x=>x[k]!==null);return {knownSubtotal:a.length?sum(a,x=>x[k]):null,knownDistricts:a.length,unknownDistricts:values.length-a.length,completeTotal:a.length===values.length?sum(a,x=>x[k]):null}};
    const metrics=mappings.map(m=>{const values=ds.map(d=>d.metrics.find(p=>p.key===m.key));return {...m,matchingRooms:sum(values,p=>p.matchingRooms),sourceFunctionalAreaM2:metric(values,'sourceFunctionalAreaM2'),externalFireAreaOnlyPersons:metric(values,'externalFireAreaOnlyPersons'),originalGameAreaScenarioUnits:metric(values,'originalGameAreaScenarioUnits'),differentMetricsNotConvertible:true,actualOccupancy:null,actualOperatingCapacity:null}});
    const core={scope:'fire-area-reference-context-v1',id,districtCount:ds.length,reference,sourceFacilities:sum(ds,d=>d.sourceFacilities),metrics,sourceRefs:ds.map(d=>({districtId:d.districtId,digest:d.digest,dSourceDigest:d.dSourceDigest,originalPolicyDigest:d.originalPolicyDigest})),areaCalculationNotMaximumOccupancy:true,actualD2ExclusionsVerified:false,actualExitRoutesVerified:false,mixedFunctionalRoomTypesNotSummed:true,...auth};g={...core,digest:h(core)};cache.set(id,g);
   }
   const core={id,...pin,groupDigest:g.digest};return {group:structuredClone(g),binding:{...core,bindingDigest:h(core)}};
  },
  verifyScope(bound,{id,pin}){const current=api.readScope(id,pin);return !!current&&h(current)===h(bound)}
 });return api;
}
const PATH='/candidate-fire-area-reference',pins=['revision','sourceArchiveManifestDigest','fireReferenceManifestDigest','policyDigest'],headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'"},deny=status=>new Response(null,{status,headers});
function html(g,pin){
 const esc=x=>String(x??'未知').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),v=x=>x===null?'未知':Math.round(x*100)/100,k=x=>v(x.knownSubtotal)+'（'+x.knownDistricts+'区有源，'+x.unknownDistricts+'区未知）';
 return '<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>消防面积参考</title><style>body{font:16px system-ui;max-width:960px;margin:1rem auto;padding:0 1rem;box-sizing:border-box;overflow-wrap:anywhere}section{padding:1rem;border:1px solid #ccc;margin:1rem 0;overflow-wrap:anywhere}article{padding:.5rem;border-bottom:1px solid #ddd}select,button{max-width:100%}</style><h1>消防面积参考 · '+esc(g.id)+'</h1><p>英格兰公开设计参考，不是原耽国本地法律、实际最大人数、消防验收或营业容量。不同单位不相加。</p><p><a href="'+esc(g.reference.documentUrl)+'">Approved Document B, Volume 2</a> · '+esc(g.reference.location)+' · PDF SHA256 '+esc(g.reference.pdfSha256)+'</p><form method="get"><label>行政范围 <select name="scopeId">'+[{id:'YD',name:'全国'},...territories.filter(t=>['state','city','district'].includes(t.tier))].map(t=>'<option value="'+esc(t.id)+'"'+(t.id===g.id?' selected':'')+'>'+esc(t.name??t.id)+'</option>').join('')+'</select></label>'+pins.map(k=>'<input type="hidden" name="'+k+'" value="'+esc(pin[k])+'">').join('')+'<button>读取参考</button></form><a href="'+PATH+'/export?'+esc(new URLSearchParams({scopeId:g.id,...pin}))+'">导出参考比较</a>'+g.metrics.map(m=>'<section><h2>'+esc(m.key)+'</h2><article>候选房 '+m.matchingRooms+'，功能矩形 '+k(m.sourceFunctionalAreaM2)+'㎡</article><article>消防面积参考人数：'+k(m.externalFireAreaOnlyPersons)+'</article><article>原游戏功能单位：'+k(m.originalGameAreaScenarioUnits)+' '+esc(m.unit)+'</article><p>面积计算未核固定结构扣除、实际疏散门、出口宽、消防分区、设备或人员。实际容量未知。</p></section>').join('')+'</html>';
}
export function createFireAreaReferenceContextHandler({authorize,readCurrentPin,readScope,verifyScope}={}){
 if([authorize,readCurrentPin,readScope,verifyScope].some(f=>typeof f!=='function'))throw Error('D/E source-bound readers required');
 return async req=>{
  const u=new URL(req.url),preview=u.pathname===PATH+'/preview',exp=u.pathname===PATH+'/export';
  if(!preview&&!exp&&u.pathname!==PATH)return deny(404);if(req.method!=='GET')return deny(405);
  const id=u.searchParams.get('scopeId'),pin=Object.fromEntries(pins.map(k=>[k,u.searchParams.get(k)])),same=p=>p&&pins.every(k=>p[k]===pin[k]);
  if([...u.searchParams.keys()].length!==pins.length+1||['scopeId',...pins].some(k=>u.searchParams.getAll(k).length!==1)||id!=='YD'&&!['state','city','district'].includes(geo.get(id)?.tier)||!/^[a-f0-9]{40}$/.test(pin.revision)||pins.slice(1).some(k=>!hex(pin[k])))return deny(400);
  try{
   if(await authorize(req,{id,pin})!==true)return deny(403);if(!same(await readCurrentPin()))return deny(409);
   const bound=await readScope(id,pin);if(!same(await readCurrentPin()))return deny(409);if(await authorize(req,{id,pin})!==true)return deny(403);
   const g=bound?.group,b=bound?.binding;if(!g||g.id!==id||g.scope!=='fire-area-reference-context-v1'||Object.entries(auth).some(([k,v])=>g[k]!==v)||!b||!same(b)||b.id!==id||b.groupDigest!==g.digest)return deny(503);
   const {digest,...core}=g,{bindingDigest,...bc}=b;
   if(h(core)!==digest||h(bc)!==bindingDigest||await verifyScope(bound,{id,pin})!==true)return deny(503);if(!same(await readCurrentPin()))return deny(409);
   return new Response(preview?html(g,pin):JSON.stringify(bound),{headers:{...headers,'Content-Type':preview?'text/html; charset=utf-8':'application/json; charset=utf-8',...(exp?{'Content-Disposition':'attachment; filename="fire-area-reference-'+id+'.json"'}:{})}});
  }catch{return deny(503)}
 };
}
