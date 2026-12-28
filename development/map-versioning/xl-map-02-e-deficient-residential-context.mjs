// C severe-deficient original-floor cohort only. Unlike the 1716 compact
// retrofit references or new-building reviewed proposals, this source is
// another mutually-exclusive planning tier, never additional housing supply.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const geo=new Map(territories.map(t=>[t.id,t])),districts=territories.filter(t=>t.tier==='district'),anc=d=>[d,geo.get(d)?.parentId,geo.get(geo.get(d)?.parentId)?.parentId,'YD'];
const counts=['sourceBuildings','deficientBuildings','sourceDeficientFloors','examinedFloors','unverifiedFloors','oldAddressCount','observedConflictFloors','zeroObservedConflictFloors','strictBoundaryFloors','roadEdgeFloors','coreAlignedBuildings','wholeBuildingCandidateCoverage','elevatorReserveFloors'];
const areas=['selectedReferenceGrossM2','minimumSupportedReferenceGrossM2','additionalSameFloorM2','addedGroundM2ByBuilding','family2ExclusiveReferenceGrossM2'];
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const validArea=x=>x===null||Number.isFinite(x)&&x>=0;
export function createDeficientResidentialProjection({verifyDeficientAreaExport,mapManifestDigest,expectedSourcePins}={}){
 if(typeof verifyDeficientAreaExport!=='function'||!hex(mapManifestDigest)||typeof expectedSourcePins?.mapRevision!=='string')throw Error('C and original map owner pins required');
 let rows=new Map(),exportDigest=null,sourcePins=null,minima=null;
 const groups=new Map(),cache=new Map();for(const d of districts)for(const id of anc(d.id)){
  const g=groups.get(id)??{districtCount:0,refs:new Map(),counts:Object.fromEntries(counts.map(k=>[k,0])),areas:Object.fromEntries(areas.map(k=>[k,{known:0,sum:0}]))};g.districtCount++;groups.set(id,g);
 }
 function apply(row,sign,touched){for(const id of anc(row.districtId)){
  const g=groups.get(id);cache.delete(id);touched.add(id);if(sign===1)g.refs.set(row.districtId,row.summaryDigest);else g.refs.delete(row.districtId);
  for(const k of counts)g.counts[k]+=sign*row.summary[k];
  for(const k of areas){const x=row.summary[k];if(x!==null){g.areas[k].known+=sign;g.areas[k].sum+=sign*x}}
 }}
 const api=Object.freeze({
  refresh(exported,expectedDigest){
   if(!hex(expectedDigest)||exported?.exportDigest!==expectedDigest||verifyDeficientAreaExport(exported)!==true||Object.entries(expectedSourcePins).some(([k,v])=>exported.sourcePins?.[k]!==v))throw Error('C deficit owner proof mismatch');
   if(exported.actualAvailable!==null||exported.actualLandRights!==null||exported.mayActivate!==false||exported.formalWriteAuthorized!==false)throw Error('wrong formal scope');
   const next=new Map(),changed=[],unchanged=[];
   for(const r of exported.rows){
    const s=r.summary;if(geo.get(r.districtId)?.tier!=='district'||next.has(r.districtId)||s.district!==r.districtId||s.city!==geo.get(r.districtId).parentId||s.state!==geo.get(s.city)?.parentId||s.minimumIsGlobalOptimum!==false||s.familyReferenceMutuallyExclusive!==true||s.addedGroundM2IsPerBuildingSumNotParcelUnion!==true||s.actualAvailable!==null||s.actualLandRights!==null||s.actualOccupants!==null||counts.some(k=>!nat(s[k]))||areas.some(k=>!validArea(s[k])))throw Error('invalid C deficit district');
    const old=rows.get(r.districtId);if(old?.summaryDigest===r.summaryDigest){next.set(r.districtId,old);unchanged.push(r.districtId)}else{next.set(r.districtId,structuredClone(r));changed.push(r.districtId)}
   }
   if(next.size!==296)throw Error('incomplete C deficit scope');
   const touched=new Set();for(const id of changed){if(rows.has(id))apply(rows.get(id),-1,touched);apply(next.get(id),1,touched)}
   rows=next;exportDigest=expectedDigest;sourcePins=structuredClone(exported.sourcePins);minima=structuredClone(exported.supportedMinima);
   return {changed,unchanged,changedGroups:[...touched].sort(),exportDigest};
  },
  readScope({id,pin}={}){
   const g=groups.get(id);if(!g||!sourcePins||pin?.revision!==sourcePins.mapRevision||pin.mapManifestDigest!==mapManifestDigest||pin.deficientExportDigest!==exportDigest)return null;
   if(!cache.has(id)){
    const core={scope:'deficient-original-address-area-rollup-v1',id,districtCount:g.districtCount,readDistrictCount:g.refs.size,sourceDigest:h([...g.refs].sort(([a],[b])=>a.localeCompare(b))),counts:{...g.counts},
     scenarioAreas:Object.fromEntries(areas.map(k=>{const m=g.areas[k];return [k,{knownDistricts:m.known,unknownDistricts:g.districtCount-m.known,knownSubtotal:m.known?m.sum:null,completeDistrictTotal:m.known===g.districtCount?m.sum:null}]})),
     minimumIsGlobalOptimum:false,familyReferenceMutuallyExclusive:true,addedGroundM2IsPerBuildingSumNotParcelUnion:true,actualAvailable:null,actualLandRights:null,actualOccupants:null,formalWriteAuthorized:false,activationEligible:false};cache.set(id,{...core,digest:h(core)});
   }
   const group=structuredClone(cache.get(id)),body={scope:'C-deficient-cohort-source-binding-v1',id,revision:sourcePins.mapRevision,mapManifestDigest,exportDigest,sourcePinsDigest:h(sourcePins),groupDigest:group.digest,groupSourceDigest:group.sourceDigest,minimaDigest:minima?.minimaDigest??null};
   return {group,sourceBinding:{...body,bindingDigest:h(body)}};
  },
  verifyBoundScope(v,{id,pin}={}){const now=api.readScope({id,pin});return now!==null&&h(now)===h(v)}
 });return api;
}
const path='/candidate-residential-deficit-summary',pins=['revision','mapManifestDigest','deficientExportDigest'];
const eq=(a,b)=>pins.every(k=>a?.[k]===b?.[k]);
const headers={'Cache-Control':'private, no-store','Vary':'Authorization, Cookie','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'",'X-Content-Type-Options':'nosniff'};
const deny=status=>new Response(null,{status,headers});
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const fmt=x=>x===null?'未知':typeof x==='number'?x.toLocaleString('zh-CN',{maximumFractionDigits:2}):x;
function html(v,pin){
 const table=o=>'<table>'+Object.entries(o).map(([k,x])=>'<tr><th>'+esc(k)+'</th><td>'+esc(fmt(x))+'</td></tr>').join('')+'</table>';
 const option=(id,label)=>'<option value="'+esc(id)+'"'+(v.id===id?' selected':'')+'>'+esc(label)+'</option>';
 const url=path+'/export?'+new URLSearchParams({scopeId:v.id,...pin});
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>严重面积不足旧地址候选</title><style>body{font:16px system-ui;max-width:850px;padding:16px;margin:auto;background:#f5f7fb;color:#182a3b}section{background:white;margin:12px 0;padding:12px}table{width:100%;table-layout:fixed;border-collapse:collapse}td,th{padding:7px;text-align:left;overflow-wrap:anywhere;border-bottom:1px solid #ddd}p,h1{overflow-wrap:anywhere}select{max-width:100%}.track{height:14px;background:#eee}.track span{display:block;height:14px;background:#bc5638}</style><h1>严重面积不足旧地址候选 · '+esc(v.id)+'</h1><p>独立C原严重不足层分档。既存旧号不等于独立住宅；所有设计面积不是建成面积。与原1716 compact候选、新建住宅或实际供应不相加。</p><form action="'+path+'/preview" method="get">'+Object.entries(pin).map(([k,x])=>'<input type="hidden" name="'+k+'" value="'+esc(x)+'">').join('')+'<label>层级 <select name="scopeId">'+option('YD','全国')+territories.filter(t=>['state','city','district'].includes(t.tier)).map(t=>option(t.id,(t.name??t.id)+' · '+t.id)).join('')+'</select></label><button>读取所选摘要</button></form><a href="'+esc(url)+'">导出公开分档JSON</a><section><h2>原严重不足样本及候选观察冲突</h2>'+table({源区已读:v.readDistrictCount,原不足栋:v.counts.deficientBuildings,原不足层:v.counts.sourceDeficientFloors,已审阅层:v.counts.examinedFloors,未知层:v.counts.unverifiedFloors,既存旧号:v.counts.oldAddressCount,候选观察冲突:v.counts.observedConflictFloors,未观察到冲突:v.counts.zeroObservedConflictFloors})+'<p>候选观察冲突占已审阅层</p><div class="track"><span style="width:'+(v.counts.examinedFloors?100*v.counts.observedConflictFloors/v.counts.examinedFloors:0).toFixed(3)+'%"></span></div></section><section><h2>候选面积口径（㎡）</h2>'+table(Object.fromEntries(Object.entries(v.scenarioAreas).map(([k,x])=>[k,x.knownSubtotal])))+'<p>支持模板最小值不是全局最优；地面新增为逐栋合计、不是地块并集；四独立家庭参考与所选方案互斥。</p></section><section><h2>实际权利与供应</h2><p>实际用地权、实际可用、实际入住均未知；无需把0批准解释为没有住宅。</p></section></html>';
}
export function createDeficientResidentialSummaryHandler({authorize,readCurrentPin,readScope,verifyScope}={}){
 if([authorize,readCurrentPin,readScope,verifyScope].some(f=>typeof f!=='function'))throw Error('owner scope readers required');
 return async req=>{
  const u=new URL(req.url),preview=u.pathname===path+'/preview',exp=u.pathname===path+'/export';if(!preview&&!exp&&u.pathname!==path)return deny(404);if(req.method!=='GET')return deny(405);
  const keys=['scopeId',...pins],id=u.searchParams.get('scopeId'),pin=Object.fromEntries(pins.map(k=>[k,u.searchParams.get(k)]));if([...u.searchParams.keys()].length!==keys.length||keys.some(k=>u.searchParams.getAll(k).length!==1)||id!=='YD'&&!['state','city','district'].includes(geo.get(id)?.tier)||!/^[0-9a-f]{40}$/.test(pin.revision)||pins.slice(1).some(k=>!hex(pin[k])))return deny(400);
  try{
   if(await authorize(req,{scopeId:id,pin})!==true)return deny(403);if(!eq(pin,await readCurrentPin()))return deny(409);
   const bound=await readScope({id,pin});if(!eq(pin,await readCurrentPin()))return deny(409);if(await authorize(req,{scopeId:id,pin})!==true)return deny(403);
   const g=bound?.group,b=bound?.sourceBinding;if(!g||g.scope!=='deficient-original-address-area-rollup-v1'||g.id!==id||g.actualAvailable!==null||g.actualLandRights!==null||g.actualOccupants!==null||g.activationEligible!==false||g.formalWriteAuthorized!==false||b?.scope!=='C-deficient-cohort-source-binding-v1'||b.id!==id||b.revision!==pin.revision||b.mapManifestDigest!==pin.mapManifestDigest||b.exportDigest!==pin.deficientExportDigest||b.groupDigest!==g.digest||b.groupSourceDigest!==g.sourceDigest)return deny(503);
   const {digest,...body}=g,{bindingDigest,...core}=b;if(h(body)!==digest||h(core)!==bindingDigest||await verifyScope(bound,{id,pin})!==true)return deny(503);if(!eq(pin,await readCurrentPin()))return deny(409);
   return new Response(preview?html(g,pin):JSON.stringify(bound),{headers:{...headers,...(exp?{'Content-Disposition':'attachment; filename="deficient-residential-'+id+'.json"'}:{}),'Content-Type':preview?'text/html; charset=utf-8':'application/json; charset=utf-8'}});
  }catch{return deny(503)}
 };
}
