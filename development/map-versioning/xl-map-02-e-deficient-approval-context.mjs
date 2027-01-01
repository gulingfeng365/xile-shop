// C historical local alternative evidence and independent B cross-frame
// observations are deliberately separate. Neither is housing/land supply.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const geo=new Map(territories.map(t=>[t.id,t])),districts=territories.filter(t=>t.tier==='district'),anc=id=>[id,geo.get(id)?.parentId,geo.get(geo.get(id)?.parentId)?.parentId,'YD'];
const keys=['sourceDeficientBuildings','sourceDeficientFloors','publicCandidates','unknownMappingFloors','observedNeighborConflict','observedCollisionBox','originalDoorCovered','observedRoadConflict','observedSidewalkConflict','observedWaterOrTunnel','unknownGround','boundaryNotStrict','originalRoadEdgeUnknown','rectilinearTopologyOwnerNeeded','ownLandRightsUnknown','noObservedConflict'];
const nat=n=>Number.isSafeInteger(n)&&n>=0;
export function createDeficientApprovalContext({revision,expectedHistoricalPins,readCurrentPage,verifyCurrentLayer}={}){
 if(!revision||!expectedHistoricalPins||typeof readCurrentPage!=='function'||typeof verifyCurrentLayer!=='function')throw Error('C/B owner readers required');
 let rows=new Map(),refs=new Map(),currentPin=null;const groupIds=new Map(),cache=new Map();
 for(const d of districts)for(const id of anc(d.id)){if(!groupIds.has(id))groupIds.set(id,[]);groupIds.get(id).push(d.id)}
 const api=Object.freeze({
  async refresh({manifest,layer,expectedManifestDigest,expectedLayerDigest}){
   const {manifestDigest,...m}=manifest??{},{layerDigest,...l}=layer??{};
   if(!hex(manifestDigest)||manifestDigest!==expectedManifestDigest||h(m)!==manifestDigest||m.scope!=='public-deficient-candidate-approval-queue-v1'||m.sourcePins?.mapRevision!==revision||Object.entries(expectedHistoricalPins).some(([k,v])=>m.sourcePins[k]!==v)||m.districts?.length!==296||m.actualAvailable!==null||m.actualLandRights!==null||m.formalWriteAuthorized!==false)throw Error('historical queue pin mismatch');
   if(!hex(layerDigest)||layerDigest!==expectedLayerDigest||h(l)!==layerDigest||l.scope!=='current-deficient-queue-owner-evidence-v1'||l.historicalQueueManifestDigest!==manifestDigest||l.sourceMapRevision!==revision||l.actualLandRights!==null||l.actualAvailable!==null||l.formalWriteAuthorized!==false||!(await verifyCurrentLayer(layer,{manifestDigest,layerDigest})))throw Error('current independent road layer mismatch');
   const newRefs=new Map(),newRows=new Map(),changed=[],touched=new Set();
   let checked=0,blocked=0,unreviewed=0;
   for(const r of m.districts){
    const id=r.district,c=r.counts;
    if(geo.get(id)?.tier!=='district'||newRefs.has(id)||!hex(r.queueDigest)||c.district!==id||keys.some(k=>!nat(c[k])))throw Error('historical district mismatch');
    const entries=l.entries.filter(e=>e.districtId===id),ref=h({queueDigest:r.queueDigest,entries});
    newRefs.set(id,ref);
    let row=rows.get(id);
    if(refs.get(id)!==ref){
     let offset=0,publicCount=0,clear=0,currentEvidence=[];
     const unique=new Set();
     do{
      const page=await readCurrentPage(id,{manifestDigest,queueDigest:r.queueDigest,layerDigest,offset,limit:200});
      if(!page||page.district!==id||page.queueDigest!==r.queueDigest||page.currentRoadLayerDigest!==layerDigest||page.total!==c.publicCandidates||page.rows.length>200||page.actualLandRights!==null||page.actualAvailable!==null||page.formalWriteAuthorized!==false)throw Error('C owner district page mismatch '+id);
      for(const q of page.rows){
       if(unique.has(q.id)||q.district!==id||q.actualLandRights!==null||q.actualAvailable!==null||q.formalWriteAuthorized!==false)throw Error('C queue object mismatch');
       unique.add(q.id);publicCount++;if(!q.historicalObservedConflict)clear++;
       const e=q.currentIndependentRoadObservation;
       if(e){
        if(e.buildingId!==q.id||e.historicalQueueDigest!==r.queueDigest||e.currentReviewStatus!=='blocked-current-independent-road-conflict'||e.historicalObservedConflict!==q.historicalObservedConflict||!entries.some(x=>h(x)===h(e)))throw Error('current road observation mismatch');
        currentEvidence.push({buildingId:q.id,ownerCommit:e.ownerCommit,componentDigest:e.componentDigest,reviewDigest:e.reviewDigest,historicalObservedConflict:e.historicalObservedConflict,footwayHits:e.footwayHits,groundTests:e.groundTests,sampledTiles:e.sampledTileKeys.length,currentReviewStatus:e.currentReviewStatus,vehicleEmergencyReviewed:e.vehicleEmergencyReviewed,actualLandRights:null,actualAvailable:null});
       }
      }
      if(page.nextOffset!==null&&page.nextOffset<=offset)throw Error('invalid queue paging');
      offset=page.nextOffset;
     }while(offset!==null);
     if(publicCount!==c.publicCandidates||clear!==c.noObservedConflict||currentEvidence.length!==entries.length)throw Error('queue district counts mismatch');
     const core={districtId:id,sourceDigest:ref,historicalCounts:structuredClone(c),currentIndependentReviewed:currentEvidence.length,currentIndependentBlocked:currentEvidence.length,currentNotReviewed:publicCount-currentEvidence.length,currentEvidence,actualLandRights:null,actualAvailable:null};
     row={...core,digest:h(core)};changed.push(id);for(const a of anc(id))touched.add(a);
    }
    checked+=row.currentIndependentReviewed;blocked+=row.currentIndependentBlocked;unreviewed+=row.currentNotReviewed;
    newRows.set(id,row);
   }
   if(newRows.size!==296||checked!==l.currentIndependentlyReviewedCount||blocked!==l.currentIndependentlyBlockedCount||unreviewed!==l.unreviewedByCurrentOwnerCount)throw Error('current review count mismatch');
   rows=newRows;refs=newRefs;currentPin={revision,manifestDigest,layerDigest};for(const id of touched)cache.delete(id);
   return {changedDistricts:changed,touchedScopes:[...touched],unchangedDistricts:296-changed.length};
  },
  readScope(id,pin){
   if(!currentPin||Object.keys(currentPin).some(k=>currentPin[k]!==pin?.[k])||rows.size!==296||!groupIds.has(id))return null;
   let group=cache.get(id);
   if(!group){
    const ds=groupIds.get(id).map(k=>rows.get(k)),total=k=>ds.reduce((n,r)=>n+r[k],0),historicalCounts=Object.fromEntries(keys.map(k=>[k,ds.reduce((n,r)=>n+r.historicalCounts[k],0)]));
    const core={scope:'deficient-candidate-approval-context-v1',id,districtCount:ds.length,historicalCounts,currentIndependentReviewed:total('currentIndependentReviewed'),currentIndependentBlocked:total('currentIndependentBlocked'),currentNotReviewed:total('currentNotReviewed'),currentEvidence:ds.flatMap(r=>r.currentEvidence),sourceRefs:ds.map(d=>({districtId:d.districtId,digest:d.digest})),historicalReasonsMayOverlap:true,notAnAdditionalHousingSupplyScenario:true,actualLandRights:null,actualAvailable:null,actualOccupants:null,activationEligible:false,formalWriteAuthorized:false};
    group={...core,digest:h(core)};cache.set(id,group)
   }
   const core={id,...currentPin,groupDigest:group.digest};return {group:structuredClone(group),binding:{...core,bindingDigest:h(core)}};
  },
  verifyScope(bound,{id,pin}){return h(bound)===h(api.readScope(id,pin))}
 });
 return api;
}
const PATH='/candidate-deficient-approval-context',pins=['revision','manifestDigest','layerDigest'],headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'"},deny=status=>new Response(null,{status,headers});
const names={sourceDeficientBuildings:'原不足栋',sourceDeficientFloors:'原不足层',publicCandidates:'公开候选栋',unknownMappingFloors:'未核映射层',observedNeighborConflict:'邻栋冲突',observedCollisionBox:'碰撞盒',originalDoorCovered:'原门覆盖',observedRoadConflict:'道路',observedSidewalkConflict:'人行道',observedWaterOrTunnel:'水面或隧道',unknownGround:'地面未知',boundaryNotStrict:'区界未核',originalRoadEdgeUnknown:'原道路边未知',rectilinearTopologyOwnerNeeded:'拓扑原owner未核',ownLandRightsUnknown:'地权未知',noObservedConflict:'历史局部未观察冲突'};
function html(g,pin){
 const esc=x=>String(x??'未知').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 return '<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>住宅改造审批缺项</title><style>body{font:16px system-ui;margin:1rem auto;max-width:960px;padding:0 1rem;box-sizing:border-box}section{border:1px solid #ccc;padding:1rem;margin:1rem 0;overflow-wrap:anywhere}article{padding:.5rem;border-bottom:1px solid #ddd}select,button{max-width:100%}</style><h1>住宅改造审批缺项 · '+esc(g.id)+'</h1><p>这不是新增住房供给。实际用地权、可用住宅与入住均未知。</p><form method="get"><label>行政范围 <select name="scopeId">'+[{id:'YD',name:'全国'},...territories.filter(t=>['state','city','district'].includes(t.tier))].map(t=>'<option value="'+esc(t.id)+'"'+(t.id===g.id?' selected':'')+'>'+esc(t.name??t.id)+'</option>').join('')+'</select></label>'+pins.map(k=>'<input type="hidden" name="'+k+'" value="'+esc(pin[k])+'">').join('')+'<button>读取候选</button></form><a href="'+PATH+'/export?'+esc(new URLSearchParams({scopeId:g.id,...pin}))+'">导出公开审批缺项</a><section><h2>历史 C 局部观察（不可当作当前道路验收）</h2>'+Object.entries(g.historicalCounts).map(([k,v])=>'<article>'+esc(names[k]??k)+'：'+v+'</article>').join('')+'<p>原因可重叠，不应相加。</p></section><section><h2>最新独立 B 跨块观察</h2><p>独立复验 '+g.currentIndependentReviewed+'；当前阻塞 '+g.currentIndependentBlocked+'；本层未独立复验 '+g.currentNotReviewed+'（仍需原owner）。</p>'+g.currentEvidence.map(e=>'<article>'+esc(e.buildingId)+'：历史局部 '+(e.historicalObservedConflict?'观察冲突':'未观察冲突')+'，当前 '+e.sampledTiles+' 原块 '+e.groundTests+' 样点中 '+e.footwayHits+' 人行道冲突。车辆与应急通达未核，正式权利未知。</article>').join('')+'</section></html>';
}
export function createDeficientApprovalContextHandler({authorize,readCurrentPin,readScope,verifyScope}={}){
 if([authorize,readCurrentPin,readScope,verifyScope].some(f=>typeof f!=='function'))throw Error('current owner readers required');
 return async req=>{
  const u=new URL(req.url),preview=u.pathname===PATH+'/preview',exp=u.pathname===PATH+'/export';
  if(!preview&&!exp&&u.pathname!==PATH)return deny(404);if(req.method!=='GET')return deny(405);
  const id=u.searchParams.get('scopeId'),pin=Object.fromEntries(pins.map(k=>[k,u.searchParams.get(k)])),same=p=>p&&pins.every(k=>p[k]===pin[k]);
  if([...u.searchParams.keys()].length!==pins.length+1||['scopeId',...pins].some(k=>u.searchParams.getAll(k).length!==1)||id!=='YD'&&!['state','city','district'].includes(geo.get(id)?.tier)||!/^[a-f0-9]{40}$/.test(pin.revision)||pins.slice(1).some(k=>!hex(pin[k])))return deny(400);
  try{
   if(await authorize(req,{id,pin})!==true)return deny(403);if(!same(await readCurrentPin()))return deny(409);
   const bound=await readScope(id,pin);if(!same(await readCurrentPin()))return deny(409);if(await authorize(req,{id,pin})!==true)return deny(403);
   const g=bound?.group,b=bound?.binding;
   if(!g||g.scope!=='deficient-candidate-approval-context-v1'||g.id!==id||g.actualLandRights!==null||g.actualAvailable!==null||g.actualOccupants!==null||g.activationEligible!==false||g.formalWriteAuthorized!==false||!b||!same(b)||b.id!==id||b.groupDigest!==g.digest)return deny(503);
   const {digest,...core}=g,{bindingDigest,...bc}=b;
   if(h(core)!==digest||h(bc)!==bindingDigest||await verifyScope(bound,{id,pin})!==true)return deny(503);if(!same(await readCurrentPin()))return deny(409);
   return new Response(preview?html(g,pin):JSON.stringify(bound),{headers:{...headers,'Content-Type':preview?'text/html; charset=utf-8':'application/json; charset=utf-8',...(exp?{'Content-Disposition':'attachment; filename="deficient-approval-context-'+id+'.json"'}:{})}});
  }catch{return deny(503)}
 };
}
