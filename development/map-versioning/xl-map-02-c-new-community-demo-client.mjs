const BASE='/xl-map-02-c-new-community',STORAGE='xl_map_02_c_new_community_candidate_v1';
export function installNewCommunityUI(doc,{fetchImpl=globalThis.fetch,storage=globalThis.sessionStorage}={}){
 const e=Object.fromEntries(['district','site','p1','p2','load','plan','svg','review','withdraw','metrics','status'].map(k=>[k,doc.getElementById(k)])),revision=doc.body.dataset.revision;let ctx=null,n=0;
 const label=x=>{e.status.textContent=x;},svg=x=>{e.svg.src=x?'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(x):'';},select=(el,values)=>{el.replaceChildren(...values.map(v=>{const o=doc.createElement('option');o.value=v.value;o.textContent=v.label;return o;}));el.value=values[0]?.value??'';};
 function clear(){ctx=null;svg(null);e.metrics.textContent='';try{storage?.removeItem(STORAGE)}catch{}}
 async function request(path,b){const r=await fetchImpl(BASE+path,b?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({revision,...b})}:{credentials:'same-origin'}),x=await r.json();if(!r.ok||!x.ok)throw Object.assign(Error(x.reason??'candidate-read-failed'),{status:r.status});return x;}
 function showMetrics(m){
  if(!m){e.metrics.textContent='';return;}const fmt=x=>Number.isFinite(x)?x.toFixed(2):'未知';
  const lines=['规划参数（非现行规范）：步行预留 '+m.assumptions.walkReserveWidthM+'m，消防预留 '+m.assumptions.emergencyReserveWidthM+'m','设计毛面积 '+fmt(m.candidateGrossM2)+'㎡ / 设计建筑足迹 '+fmt(m.designFootprintSumM2)+'㎡','候选地块 '+fmt(m.candidateSiteM2)+'㎡ · 容积率 '+fmt(m.candidateFAR)+' · 密度 '+fmt(m.candidateBuildingDensity===null?null:m.candidateBuildingDensity*100)+'%','绿地 '+fmt(m.candidateGreenM2)+'㎡ · 绿地率 '+fmt(m.candidateGreenRatio===null?null:m.candidateGreenRatio*100)+'% · 院落 '+fmt(m.candidateYardM2)+'㎡','步行 '+fmt(m.candidatePublicWalkM2)+'㎡ · 消防 '+fmt(m.candidateEmergencyLaneM2)+'㎡ · 车位预留 '+(m.candidateParkingSpaces??'未知')+'个（实际供给未知）'];
  for(const p of m.parcels??[])lines.push(p.slot+' 地块 '+fmt(p.candidateParcelM2)+'㎡ / 占地 '+fmt(p.candidateFootprintM2)+'㎡ / 毛面积 '+fmt(p.candidateGrossM2)+'㎡ / 容积率 '+fmt(p.candidateFAR)+' / '+p.candidateHouseholds+'候选户'+p.candidateBeds+'候选床');
  e.metrics.textContent=lines.join('\n');
 }
 function show(r){ctx={ticket:r.ticket,reviewTicket:null};svg(r.svg);showMetrics(r.metrics);label('未放置社区方案 · '+r.candidateBuildings+'楼 · '+r.candidateHouseholds+'候选户 · '+r.candidateBeds+'候选床；未获得正式地块。');
  try{storage?.setItem(STORAGE,JSON.stringify({revision,district:e.district.value,site:e.site.value,profiles:[e.p1.value,e.p2.value],ticket:r.ticket}));}catch{}}
 async function load(){clear();const s=++n,r=await request('/district?revision='+encodeURIComponent(revision)+'&district='+encodeURIComponent(e.district.value));if(s!==n)return;select(e.site,r.rows.map(x=>({value:x.id,label:x.id+' 原建设点'})));const p=r.profiles.map(x=>({value:x,label:x}));select(e.p1,p);select(e.p2,p);label('原建设点 '+r.rows.length+'；实际地块未知。');}
 async function plan(){clear();const s=++n,r=await request('/plan',{district:e.district.value,site:e.site.value,profiles:[e.p1.value,e.p2.value],requestId:globalThis.crypto?.randomUUID?.()??'community-'+Date.now()});if(s===n)show(r);}
 async function review(){if(!ctx)throw Error('candidate-community-required');const owner=ctx,r=await request('/review',{ticket:owner.ticket});if(ctx!==owner)return;owner.reviewTicket=r.reviewTicket;svg(r.svg);showMetrics(r.metrics);label(r.reviewTicket?'仅候选社区位置审查 · 地块面积 '+r.placement.siteM2.toFixed(2)+'㎡ · 公区 '+r.placement.commonM2.toFixed(2)+'㎡ · 未正式批准施工。':'仍未放置社区：'+r.reason);}
 async function withdraw(){if(!ctx?.reviewTicket)throw Error('candidate-community-reviewed-placement-required');const owner=ctx,r=await request('/withdraw',{ticket:owner.ticket,reviewTicket:owner.reviewTicket});if(ctx!==owner)return;owner.reviewTicket=null;svg(r.svg);showMetrics(r.metrics);label('候选社区位置已撤回，原建设点及正式权属不变。');}
 async function resume(){let p;try{p=JSON.parse(storage?.getItem(STORAGE)??'null');}catch{}if(!p)return;try{if(p.revision!==revision)throw Error('source-changed');const r=await request('/resume',{ticket:p.ticket});e.district.value=p.district;select(e.site,[{value:p.site,label:p.site+' 原建设点'}]);select(e.p1,[{value:p.profiles[0],label:p.profiles[0]}]);select(e.p2,[{value:p.profiles[1],label:p.profiles[1]}]);show(r);}catch(x){clear();label('候选恢复拒绝：'+x.message);}}
 for(const k of ['district','site','p1','p2'])e[k].addEventListener('change',()=>{clear();n++;});
 const bind=(k,f)=>e[k].addEventListener('click',()=>Promise.resolve().then(f).catch(x=>{if(x.status===403||x.status===409)clear();label('候选拒绝：'+x.message);}));
 bind('load',load);bind('plan',plan);bind('review',review);bind('withdraw',withdraw);return {load,plan,review,withdraw,resume};
}
if(typeof document!=='undefined')installNewCommunityUI(document).resume();
