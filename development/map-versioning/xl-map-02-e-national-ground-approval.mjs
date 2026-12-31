// Separate B nationwide bounded-ground observation layer; B24 detailed
// receipt and C historical queue do not become additional cleared proposals.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
const sha=x=>createHash('sha256').update(x).digest('hex'),h=x=>sha(JSON.stringify(x)),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const geo=new Map(territories.map(t=>[t.id,t])),districts=territories.filter(t=>t.tier==='district'),parents=id=>[id,geo.get(id)?.parentId,geo.get(geo.get(id)?.parentId)?.parentId,'YD'];
const counters=['allHistoricalCandidates','chosenUnions','otherCandidates','sourceUnknown','invalidComponents','groundUnknown','observed','noObserved','crossTile','road','water','footway','selectedHistoricClear'];
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const auth={actualLandRights:null,actualAvailable:null,actualOccupants:null,formalWriteAuthorized:false,activationEligible:false,fullRoadClearanceVerified:false,vehicleClearanceVerified:false,completeWalkVerified:false};
export function createNationalGroundApprovalContext({revision,cManifestDigest,verifyOwnerSummary,readHistoricalQueueRef}={}){
 if(!revision||!hex(cManifestDigest)||typeof verifyOwnerSummary!=='function'||typeof readHistoricalQueueRef!=='function')throw Error('C/B owner source readers required');
 let rows=new Map(),sourcePin=null,nationalSamples=null;const groups=new Map(),cache=new Map();
 for(const d of districts)for(const id of parents(d.id)){if(!groups.has(id))groups.set(id,[]);groups.get(id).push(d.id)}
 const api=Object.freeze({
  async refresh({json,expectedDigest}){
   if(!hex(expectedDigest)||typeof json!=='string'||sha(json)!==expectedDigest)throw Error('B summary pin mismatch');
   const m=JSON.parse(json);
   if(m.scope!=='national-original-component-ground-screen-durable-summary-v1'||m.revision?.sourceRevision!==revision||m.revision?.cManifestDigest!==cManifestDigest||!hex(m.sourceSummaryDigest)||m.districtCount!==296||m.completedDistricts!==296||m.unknownDistricts!==0||m.districts?.length!==296||m.candidateOnly!==true||m.formalWriteAuthorized!==false||m.activationEligible!==false||m.actualRights!==null||m.fullRoadClearanceVerified!==false||m.vehicleClearanceVerified!==false||m.completeWalkVerified!==false||await verifyOwnerSummary(m,expectedDigest)!==true)throw Error('B original summary scope mismatch');
   const histKeys=Object.keys(m.historyTotals).sort(),columns=['districtId','shardDigest','queueDigest','districtReviewDigest',...counters,...histKeys.map(k=>'historical:'+k)];
   if(JSON.stringify(m.districtColumns)!==JSON.stringify(columns))throw Error('B district columns mismatch');
   const next=new Map(),changed=[],touched=new Set();
   for(const arr of m.districts){
    if(arr.length!==columns.length)throw Error('B district row mismatch');
    const r=Object.fromEntries(columns.map((k,i)=>[k,arr[i]])),id=r.districtId;
    if(geo.get(id)?.tier!=='district'||next.has(id)||![r.queueDigest,r.shardDigest,r.districtReviewDigest].every(hex)||counters.some(k=>!nat(r[k]))||histKeys.some(k=>!nat(r['historical:'+k]))||r.chosenUnions+r.otherCandidates!==r.allHistoricalCandidates||r.sourceUnknown+r.invalidComponents+r.observed+r.noObserved!==r.chosenUnions)throw Error('B district totals mismatch');
    const hist=readHistoricalQueueRef(id);
    if(hist?.queueDigest!==r.queueDigest||hist.counts?.publicCandidates!==r.allHistoricalCandidates||r.selectedHistoricClear!==hist.counts.noObservedConflict||histKeys.some(k=>hist.counts[k]!==r['historical:'+k]))throw Error('C original queue ref mismatch');
    const core={districtId:id,queueDigest:r.queueDigest,shardDigest:r.shardDigest,districtReviewDigest:r.districtReviewDigest,counters:Object.fromEntries(counters.map(k=>[k,r[k]])),history:Object.fromEntries(histKeys.map(k=>[k,r['historical:'+k]])),...auth};
    const row={...core,digest:h(core)},old=rows.get(id);
    if(old?.digest===row.digest)next.set(id,old);else{next.set(id,row);changed.push(id);for(const a of parents(id))touched.add(a)}
   }
   if(next.size!==296||counters.some(k=>[...next.values()].reduce((n,r)=>n+r.counters[k],0)!==m.totals[k])||histKeys.some(k=>[...next.values()].reduce((n,r)=>n+r.history[k],0)!==m.historyTotals[k])||m.totals.allHistoricalCandidates!==m.allHistoricalCandidates)throw Error('B nationwide totals mismatch');
   if(!['tested','unknown','road','water','footway','limitedCandidates'].every(k=>nat(m.sampleTotals?.[k])))throw Error('B sample count mismatch');
   if(h(nationalSamples)!==h(m.sampleTotals))touched.add('YD');
   rows=next;nationalSamples=structuredClone(m.sampleTotals);sourcePin={revision,cManifestDigest,bSummaryDigest:expectedDigest};for(const id of touched)cache.delete(id);
   return {changedDistricts:changed,touchedScopes:[...touched],unchangedDistrictCount:296-changed.length};
  },
  readScope(id,pin){
   if(!sourcePin||Object.keys(sourcePin).some(k=>sourcePin[k]!==pin?.[k])||rows.size!==296||!groups.has(id))return null;
   let group=cache.get(id);
   if(!group){
    const ds=groups.get(id).map(d=>rows.get(d)),totals=Object.fromEntries(counters.map(k=>[k,ds.reduce((n,d)=>n+d.counters[k],0)])),historical=Object.fromEntries(Object.keys(ds[0].history).map(k=>[k,ds.reduce((n,d)=>n+d.history[k],0)]));
    const core={scope:'national-b-ground-approval-context-v1',id,districtCount:ds.length,totals,historical,sourceRefs:ds.map(d=>({districtId:d.districtId,queueDigest:d.queueDigest,districtReviewDigest:d.districtReviewDigest})),nationalSampleTotals:id==='YD'?nationalSamples:null,observedReasonsMayOverlap:true,finiteNoObservedIsNotClearance:true,otherNonUnionNotReviewed:true,invalidComponentsDoesNotProveDoorCovered:true,includesHistoricalB24CandidateInSameCSource:true,notAdditionalHousingSupply:true,...auth};
    group={...core,digest:h(core)};cache.set(id,group);
   }
   const core={id,...sourcePin,groupDigest:group.digest};return {group:structuredClone(group),binding:{...core,bindingDigest:h(core)}};
  },
  verifyScope(bound,{id,pin}){const current=api.readScope(id,pin);return !!current&&h(current)===h(bound)}
 });return api;
}
const PATH='/candidate-national-ground-approval',pins=['revision','cManifestDigest','bSummaryDigest'],headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'"},deny=status=>new Response(null,{status,headers});
function html(g,pin){
 const esc=x=>String(x??'未知').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 return '<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>全国候选地面审查</title><style>body{font:16px system-ui;max-width:960px;margin:1rem auto;box-sizing:border-box;padding:0 1rem}section{margin:1rem 0;padding:1rem;border:1px solid #ccc;overflow-wrap:anywhere}article{padding:.5rem;border-bottom:1px solid #ddd}select,button{max-width:100%}</style><h1>全国候选地面审查 · '+esc(g.id)+'</h1><p>原C候选的独立B地面观察，不是新增住房供给或完整通行审批。</p><form method="get"><label>行政范围 <select name="scopeId">'+[{id:'YD',name:'全国'},...territories.filter(t=>['state','city','district'].includes(t.tier))].map(t=>'<option value="'+esc(t.id)+'"'+(t.id===g.id?' selected':'')+'>'+esc(t.name??t.id)+'</option>').join('')+'</select></label>'+pins.map(k=>'<input type="hidden" name="'+k+'" value="'+esc(pin[k])+'">').join('')+'<button>读取候选</button></form><a href="'+PATH+'/export?'+esc(new URLSearchParams({scopeId:g.id,...pin}))+'">导出公开地面审查</a><section><h2>当前 B 有限地面观察</h2><article>原候选 '+g.totals.allHistoricalCandidates+'，独立选中正交组合 '+g.totals.chosenUnions+'，非正交本轮未复验 '+g.totals.otherCandidates+'</article><article>组件或原门声明无效 '+g.totals.invalidComponents+'（不全是原门覆盖）</article><article>观察冲突 '+g.totals.observed+'；有限采样未观察冲突 '+g.totals.noObserved+'（不代表已通过）</article><article>道路 '+g.totals.road+'，人行道 '+g.totals.footway+'，水面 '+g.totals.water+'（原因可能重叠）</article><article>跨原地图块 '+g.totals.crossTile+'</article></section><section><h2>历史 C 原候选原因</h2>'+Object.entries(g.historical).map(([k,v])=>'<article>'+esc(k)+'：'+v+'</article>').join('')+'<p>历史B24唯一详细复验属于同一原设施集合，不能重复加数。</p></section><section><h2>全国原样点总计</h2>'+(g.nationalSampleTotals?Object.entries(g.nationalSampleTotals).map(([k,v])=>'<article>'+esc(k)+'：'+v+'</article>').join(''):'本区没有独立公开样点总数，未知')+'</section><p>实际地权、可用、入住、完整步行及车辆验收未核，0正式安放。</p></html>';
}
export function createNationalGroundApprovalHandler({authorize,readCurrentPin,readScope,verifyScope}={}){
 if([authorize,readCurrentPin,readScope,verifyScope].some(f=>typeof f!=='function'))throw Error('B source-bound readers required');
 return async req=>{
  const u=new URL(req.url),preview=u.pathname===PATH+'/preview',exp=u.pathname===PATH+'/export';
  if(!preview&&!exp&&u.pathname!==PATH)return deny(404);if(req.method!=='GET')return deny(405);
  const id=u.searchParams.get('scopeId'),pin=Object.fromEntries(pins.map(k=>[k,u.searchParams.get(k)])),same=p=>p&&pins.every(k=>p[k]===pin[k]);
  if([...u.searchParams.keys()].length!==pins.length+1||['scopeId',...pins].some(k=>u.searchParams.getAll(k).length!==1)||id!=='YD'&&!['state','city','district'].includes(geo.get(id)?.tier)||!/^[a-f0-9]{40}$/.test(pin.revision)||pins.slice(1).some(k=>!hex(pin[k])))return deny(400);
  try{
   if(await authorize(req,{id,pin})!==true)return deny(403);if(!same(await readCurrentPin()))return deny(409);
   const bound=await readScope(id,pin);if(!same(await readCurrentPin()))return deny(409);if(await authorize(req,{id,pin})!==true)return deny(403);
   const g=bound?.group,b=bound?.binding;
   if(!g||g.id!==id||g.scope!=='national-b-ground-approval-context-v1'||Object.entries(auth).some(([k,v])=>g[k]!==v)||!b||!same(b)||b.id!==id||b.groupDigest!==g.digest)return deny(503);
   const {digest,...core}=g,{bindingDigest,...bc}=b;
   if(h(core)!==digest||h(bc)!==bindingDigest||await verifyScope(bound,{id,pin})!==true)return deny(503);if(!same(await readCurrentPin()))return deny(409);
   return new Response(preview?html(g,pin):JSON.stringify(bound),{headers:{...headers,'Content-Type':preview?'text/html; charset=utf-8':'application/json; charset=utf-8',...(exp?{'Content-Disposition':'attachment; filename="national-ground-approval-'+id+'.json"'}:{})}});
  }catch{return deny(503)}
 };
}
