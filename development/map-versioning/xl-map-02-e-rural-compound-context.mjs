// Separate rural source cohorts; current main-house map evidence and
// historical lazy-shard reference geometry are never combined as inventory.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const geo=new Map(territories.map(t=>[t.id,t])),districts=territories.filter(t=>t.tier==='district'),anc=id=>[id,geo.get(id)?.parentId,geo.get(geo.get(id)?.parentId)?.parentId,'YD'];
const mainCounts=['mainHouses','sourceIndependentWholeHouses','sourceMultiAddressBuildings','sourceAddressCount','mainFloors','mainLayoutFloors','unknownMainFloors','sourceTerrainFarmlandLabels','sourceHousesMissingGeometry','sourceYardEvidence','sourceAuxiliaryFarmBuildingEvidence','sourceCadastralAgricultureEvidence'];
const mainAreas=['mainFootprintM2','mainFloorRectangleSumM2','districtModelAgriculturalKm2'];
const shardCounts=['sourceCandidateHouses','sourceCandidateFloors','sourceOverlappingExistingPublicIds','sourceVerifiedEnvelopeCount','sourceYardEvidence','sourceAuxiliaryFarmBuildingEvidence','sourceAgriculturalParcelEvidence'];
const shardAreas=['sourceCandidateGroundM2','sourceCandidateFloorRectangleSumM2','sourceCollisionEnvelopeM2'];
const nat=x=>Number.isSafeInteger(x)&&x>=0,area=x=>Number.isFinite(x)&&x>=0;
const auth={actualYardM2:null,actualAgriculturalParcelM2:null,actualAuxiliaryFarmBuildingM2:null,actualAvailable:null,actualTenure:null,actualOccupants:null,formalWriteAuthorized:false,mayActivate:false};
export function createRuralCompoundContext({revision,expectedCCommit,verifyRuralExport}={}){
 if(!revision||!expectedCCommit||typeof verifyRuralExport!=='function')throw Error('original C rural owner verifier required');
 let rows=new Map(),pin=null;const groups=new Map(),cache=new Map();for(const d of districts)for(const id of anc(d.id)){if(!groups.has(id))groups.set(id,[]);groups.get(id).push(d.id)}
 const api=Object.freeze({
  refresh(exported,expectedDigest){
   const {exportDigest,...body}=exported??{};
   if(!hex(exportDigest)||exportDigest!==expectedDigest||h(body)!==exportDigest||body.scope!=='rural-compound-district-capacity-evidence-v1'||body.sourcePins?.mapRevision!==revision||body.sourcePins?.cCommit!==expectedCCommit||body.rows?.length!==296||body.candidateOnly!==true||Object.entries(auth).some(([k,v])=>body[k]!==v)||verifyRuralExport(exported,expectedDigest)!==true)throw Error('C rural public export pin mismatch');
   const next=new Map(),changed=[],touched=new Set();
   for(const r of body.rows){
    const d=r.district;
    if(geo.get(d)?.tier!=='district'||next.has(d)||r.city!==geo.get(d).parentId||r.state!==geo.get(r.city)?.parentId||!hex(r.originalDistrictDigest)||r.candidateOnly!==true||Object.entries(auth).some(([k,v])=>r[k]!==v)||mainCounts.some(k=>!nat(r[k]))||mainAreas.some(k=>!area(r[k]))||r.mainHouses!==r.sourceIndependentWholeHouses+r.sourceMultiAddressBuildings||r.mainFloors!==r.mainLayoutFloors+r.unknownMainFloors||r.sourceTerrainFarmlandLabels>r.mainHouses||r.sourceHousesMissingGeometry>r.mainHouses||r.districtModelAgricultureScope!=='district aggregate only, not household parcel')throw Error('original rural district mismatch');
    const s=r.historicalShard;
    if(s===null){if(r.lazyShardCandidateHomes!==null)throw Error('lazy-shard unknown mismatch')}
    else{
     const {districtDigest,...core}=s;
     if(!hex(districtDigest)||h(core)!==districtDigest||s.district!==d||!hex(s.sourceDigest)||s.currentMapVerified!==false||s.actualAvailable!==null||s.actualYardM2!==null||s.actualAgriculturalParcelM2!==null||s.actualAuxiliaryFarmBuildingM2!==null||shardCounts.some(k=>!nat(s[k]))||shardAreas.some(k=>!area(s[k]))||s.sourceVerifiedEnvelopeCount>s.sourceCandidateHouses||r.lazyShardCandidateHomes!==s.sourceCandidateHouses)throw Error('historical shard mismatch');
    }
    const digest=h(r),old=rows.get(d);
    if(old?.digest===digest)next.set(d,old);else{next.set(d,{digest,row:structuredClone(r)});changed.push(d);for(const a of anc(d))touched.add(a)}
   }
   if(next.size!==296)throw Error('incomplete rural district source');
   rows=next;pin={revision,ruralExportDigest:expectedDigest};for(const id of touched)cache.delete(id);
   return {changedDistricts:changed,touchedScopes:[...touched],unchangedDistricts:296-changed.length};
  },
  readScope(id,requestedPin){
   if(!pin||Object.keys(pin).some(k=>pin[k]!==requestedPin?.[k])||rows.size!==296||!groups.has(id))return null;
   let g=cache.get(id);
   if(!g){
    const ds=groups.get(id).map(d=>rows.get(d)),main=ds.map(r=>r.row),shards=main.map(r=>r.historicalShard).filter(Boolean),mainFields=[...mainCounts,...mainAreas],shardFields=[...shardCounts,...shardAreas];
    const core={scope:'rural-compound-evidence-context-v1',id,districtCount:ds.length,currentMainHouseSourceDistricts:main.filter(r=>r.mainHouses>0).length,currentSourceMapMainHouseObservations:Object.fromEntries(mainFields.map(k=>[k,main.reduce((n,r)=>n+r[k],0)])),historicalLazyShardSourceDistricts:shards.length,historicalLazyShardUnknownDistricts:ds.length-shards.length,historicalLazyShardObservedSubtotal:Object.fromEntries(shardFields.map(k=>[k,shards.length?shards.reduce((n,r)=>n+r[k],0):null])),historicalLazyShardCompleteTotal:shards.length===ds.length?shards.reduce((n,r)=>n+r.sourceCandidateHouses,0):null,sourceRefs:ds.map(r=>({districtId:r.row.district,digest:r.digest,originalDistrictDigest:r.row.originalDistrictDigest,historicalShardDigest:r.row.historicalShard?.districtDigest??null})),currentMapSourceMainFloorRectangleNotGross:true,historicalCandidateCollisionEnvelopeNotParcel:true,historicalShardCurrentMapVerified:false,modelAgriculturalAreaNotHouseholdParcel:true,mainAndShardNotCombined:true,notAdditionalHousingSupply:true,...auth};
    g={...core,digest:h(core)};cache.set(id,g);
   }
   const core={id,...pin,groupDigest:g.digest};return {group:structuredClone(g),binding:{...core,bindingDigest:h(core)}};
  },
  verifyScope(bound,{id,pin}){const current=api.readScope(id,pin);return !!current&&h(current)===h(bound)}
 });return api;
}
const PATH='/candidate-rural-compound-context',pins=['revision','ruralExportDigest'],headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'"},deny=status=>new Response(null,{status,headers});
function html(g,pin){
 const esc=x=>String(x??'未知').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),f=x=>x===null?'未知':Math.round(x*100)/100;
 const fields=o=>Object.entries(o).map(([k,v])=>'<article>'+esc(k)+'：'+esc(f(v))+'</article>').join('');
 return '<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>农村主屋与历史候选证据</title><style>body{font:16px system-ui;max-width:960px;margin:1rem auto;box-sizing:border-box;padding:0 1rem}section{margin:1rem 0;padding:1rem;border:1px solid #ccc;overflow-wrap:anywhere}article{padding:.5rem;border-bottom:1px solid #ddd}select,button{max-width:100%}</style><h1>农村主屋与历史候选证据 · '+esc(g.id)+'</h1><p>不同来源、不同口径，不累计为新增住房供给。真实地权、庭院、附属农业建筑、地籍农地、可用与入住未知。</p><form method="get"><label>行政范围 <select name="scopeId">'+[{id:'YD',name:'全国'},...territories.filter(t=>['state','city','district'].includes(t.tier))].map(t=>'<option value="'+esc(t.id)+'"'+(t.id===g.id?' selected':'')+'>'+esc(t.name??t.id)+'</option>').join('')+'</select></label>'+pins.map(k=>'<input type="hidden" name="'+k+'" value="'+esc(pin[k])+'">').join('')+'<button>读取证据</button></form><a href="'+PATH+'/export?'+esc(new URLSearchParams({scopeId:g.id,...pin}))+'">导出公开证据</a><section><h2>原地图主屋源几何</h2><p>'+g.currentMainHouseSourceDistricts+'/'+g.districtCount+' 区有当前主屋样本；无样本不是没有住宅。楼层矩形重复面积不是已证整栋建筑面积。</p>'+fields(g.currentSourceMapMainHouseObservations)+'</section><section><h2>历史懒分片候选（当前地图挂载未核）</h2><p>'+g.historicalLazyShardSourceDistricts+'/'+g.districtCount+' 区有历史源，'+g.historicalLazyShardUnknownDistricts+' 区未知。碰撞包络不是住宅足迹或私有地块。</p>'+fields(g.historicalLazyShardObservedSubtotal)+'</section><p>区级模型农业面积不是家庭持有农田；两组源不累计，不推住宅供应。</p></html>';
}
export function createRuralCompoundContextHandler({authorize,readCurrentPin,readScope,verifyScope}={}){
 if([authorize,readCurrentPin,readScope,verifyScope].some(f=>typeof f!=='function'))throw Error('C original owner readers required');
 return async req=>{
  const u=new URL(req.url),preview=u.pathname===PATH+'/preview',exp=u.pathname===PATH+'/export';
  if(!preview&&!exp&&u.pathname!==PATH)return deny(404);if(req.method!=='GET')return deny(405);
  const id=u.searchParams.get('scopeId'),pin=Object.fromEntries(pins.map(k=>[k,u.searchParams.get(k)])),same=p=>p&&pins.every(k=>p[k]===pin[k]);
  if([...u.searchParams.keys()].length!==pins.length+1||['scopeId',...pins].some(k=>u.searchParams.getAll(k).length!==1)||id!=='YD'&&!['state','city','district'].includes(geo.get(id)?.tier)||!/^[a-f0-9]{40}$/.test(pin.revision)||!hex(pin.ruralExportDigest))return deny(400);
  try{
   if(await authorize(req,{id,pin})!==true)return deny(403);if(!same(await readCurrentPin()))return deny(409);
   const bound=await readScope(id,pin);if(!same(await readCurrentPin()))return deny(409);if(await authorize(req,{id,pin})!==true)return deny(403);
   const g=bound?.group,b=bound?.binding;
   if(!g||g.id!==id||g.scope!=='rural-compound-evidence-context-v1'||Object.entries(auth).some(([k,v])=>g[k]!==v)||!b||!same(b)||b.id!==id||b.groupDigest!==g.digest)return deny(503);
   const {digest,...core}=g,{bindingDigest,...bc}=b;
   if(h(core)!==digest||h(bc)!==bindingDigest||await verifyScope(bound,{id,pin})!==true)return deny(503);if(!same(await readCurrentPin()))return deny(409);
   return new Response(preview?html(g,pin):JSON.stringify(bound),{headers:{...headers,'Content-Type':preview?'text/html; charset=utf-8':'application/json; charset=utf-8',...(exp?{'Content-Disposition':'attachment; filename="rural-compound-context-'+id+'.json"'}:{})}});
  }catch{return deny(503)}
 };
}
