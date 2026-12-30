// Client-only projection for the sealed anonymous layer. It never inserts
// into interactive crowd, collisions, witnesses, positions, wallets or jobs.
const N=(x,m=0)=>Number.isSafeInteger(x)&&x>=m,S=x=>typeof x==='string'&&x.length>0&&x.length<=160,xy=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite);
import {readBoundedModelRoute as geometry} from './city2d-anonymous-route-segments.js?v=retail-current-model-v1';
const LIMIT=8,RADIUS=1500,LAG=300000,MAX_POINTS=64;
const modelId=x=>typeof x==='string'&&/^anon-model-[a-f0-9]{64}$/.test(x);
const modeAllowed=x=>['off','live-v1','historical-v1'].includes(x);
const same=(a,b)=>a&&b&&a.actorScope===b.actorScope&&a.cid===b.cid&&a.generation===b.generation&&a.district===b.district&&a.topology===b.topology&&b.worldVersion>=a.worldVersion;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
// Exactly one later-starting current route is supported: a known
// sealed shopping phase may leave its same verified shop at its original
// deterministic boundary. This never displays the model before departure,
// extends the seal freshness, or treats future plans as formal presence.
function validSealedWindow(p,scene){
 const seal=scene.sealAsOfWorldMs;
 if(p.transitionProof===undefined)return p.startWorldMs<=seal&&seal<p.endWorldMs;
 const w=p.retailWindow;
 return p.transitionProof==='sealed-shop-phase10-return-v1'&&scene.mode==='live-v1'&&p.direction==='return'&&p.intent==='shopping'&&
  w?.kind==='sealed-model-shopping-window-v1'&&w.modelOnly===true&&w.confirmedVisit===false&&w.formalPurchase===false&&
  N(w.enteredWorldMs,scene.scope.epochAt)&&N(w.leftWorldMs)&&w.enteredWorldMs<=seal&&seal<w.leftWorldMs&&
  w.leftWorldMs-w.enteredWorldMs<=14400000&&p.startWorldMs===w.leftWorldMs&&p.startWorldMs-seal<=LAG&&p.endWorldMs>p.startWorldMs;
}
const validate=(p,scene)=>p?.source==='anonymous-current-sealed-street-plan-v1'&&modelId(p.modelId)&&p.mode===scene.mode&&p.district===scene.district&&p.epochId===scene.scope.epochId&&p.epochAt===scene.scope.epochAt&&p.topologyRevision===scene.scope.topologyRevision&&p.sealSequence===scene.sealSequence&&p.sealAsOfWorldMs===scene.sealAsOfWorldMs&&p.formalPresence===false&&p.formalResidence===false&&p.formalAssignment===false&&p.formalPurchase===false&&p.interactable===false&&p.solid===false&&p.registeredCid===undefined&&p.cid===undefined&&p.ordinal===undefined&&p.routeProof==='verified-public-walk-no-car-lane-v1'&&(scene.samplingPolicy==='surveyed-parity-v2'?['surveyed-even-v2','public-odd-v2'].includes(p.samplingPartition):scene.samplingPolicy==='public-only-v1'&&p.samplingPartition==='public-only-v1')&&['outbound','return'].includes(p.direction)&&['education','job-search','shopping','leisure'].includes(p.intent)&&N(p.startWorldMs)&&N(p.endWorldMs)&&validSealedWindow(p,scene)&&p.endWorldMs-p.startWorldMs<=14400000&&p.destination?.confirmedVisit===false&&S(p.destination.venue)&&S(p.destination.name)&&p.origin?.confirmedHome===false&&Array.isArray(p.pathPoints)&&p.pathPoints.length>=2&&p.pathPoints.length<=MAX_POINTS&&p.pathPoints.every(xy)&&!!geometry(p.pathPoints,p.routeSegments);
const purposes={education:'教育设施', 'job-search':'求职',shopping:'购物',leisure:'休闲'};
export function sampleAnonymousCurrentStreetPlan(plan,scene,worldMs){
 if(!validate(plan,scene)||!N(worldMs,scene.scope.epochAt)||worldMs<scene.sealAsOfWorldMs)return null;
 const t=scene.mode==='historical-v1'?scene.sealAsOfWorldMs:worldMs;
 if(scene.mode!=='historical-v1'&&(scene.mode!=='live-v1'||worldMs-scene.sealAsOfWorldMs>LAG)||t<plan.startWorldMs||t>=plan.endWorldMs)return null;
 const {len,total}=geometry(plan.pathPoints,plan.routeSegments),f=(t-plan.startWorldMs)/(plan.endWorldMs-plan.startWorldMs),travel=f*total,back=plan.direction==='return',cursor=back?total-travel:travel;
 let lo=1,hi=len.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(len[mid]<cursor)lo=mid+1;else hi=mid}const i=lo,a=plan.pathPoints[i-1],b=plan.pathPoints[i],g=(cursor-len[i-1])/(len[i]-len[i-1]);
 const visualTravel=[(b[0]-a[0])*(back?-1:1),(b[1]-a[1])*(back?-1:1)];
 return {id:plan.modelId,source:'anonymous-sealed-model-visual-only',positionAuthority:'model-path-projection-only',formalPresence:false,interactable:false,solid:false,room:'street',city:plan.city,district:plan.district,x:a[0]+(b[0]-a[0])*g,y:a[1]+(b[1]-a[1])*g,dir:Math.sign(visualTravel[0])||1,visualTravel,step:scene.mode==='historical-v1'?0:2.2*Math.sin(travel/4),name:'匿名模型',activity:(back?'返回':'前往')+purposes[plan.intent]+'（模型投影）',color:plan.cosmetic?.color,hair:plan.cosmetic?.hair,hat:false,progress:f,sealAsOfWorldMs:scene.sealAsOfWorldMs};
}
function context(c){return c?.active&&S(c.actorScope)&&c.readScope===c.actorScope&&S(c.cid)&&N(c.generation,1)&&S(c.district)&&N(c.worldVersion,1)&&N(c.worldMs)&&Number.isFinite(c.x)&&Number.isFinite(c.y)&&N(c.topology)&&typeof c.isWalkable==='function'?c:null}
export function createAnonymousCurrentStreetOverlay({fetcher=(...a)=>fetch(...a),now=()=>performance.now(),schedule=setTimeout,cancel=clearTimeout}={}){
 let mode='live-v1',pending=null,snapshot=null,current=null,nextAt=0,reason='idle';
 const clear=()=>{const p=pending;pending=null;snapshot=null;current=null;p?.stop();};
 function setMode(value){if(!modeAllowed(value))throw Error('projection mode');if(value===mode)return;mode=value;clear();nextAt=0;reason='idle'}
 async function request(c,stamp){
  const controller=new AbortController(),job={c,mode},path='/api/world/world63/society?feed=formal-local-scene&anonymous-street='+mode;pending=job;nextAt=stamp+12000;
  let timer;const timeout=new Promise(r=>{job.stop=()=>{controller.abort();r(null)};timer=schedule(job.stop,6500)});
  try{
   const packet=await Promise.race([Promise.resolve().then(()=>fetcher(path,{credentials:'same-origin',method:'GET',cache:'no-store',signal:controller.signal,headers:{'X-Xile-Map-Mode':'national-63'}})).then(r=>r.ok?r.json():null).catch(()=>null),timeout]);
   if(pending!==job||mode!==job.mode||!same(c,current)||distance(c,current)>420)return;
   if(!packet||packet.ok!==true||packet.source!=='anonymous-current-street-scene-v1'||packet.mode!==mode||packet.modelOnly!==true||packet.formalPresence!==false||packet.formalWrites!==0||packet.available===true&&(packet.actualAttendance!==null||packet.actualPositions!==null)){snapshot=null;reason='unverified-response';return}
   if(packet.available!==true){snapshot=null;reason=packet.reason??'unverified';return}
   const v=packet.viewport,s=packet.scope;
   if(packet.viewerScope!==c.actorScope||packet.viewerCid!==c.cid||packet.viewerGeneration!==c.generation||packet.district!==c.district||v?.district!==c.district||!Number.isFinite(v.x)||!Number.isFinite(v.y)||distance(v,c)>420||distance(v,current)>420||s?.topologyRevision!==c.topology||!N(s.worldVersion,1)||s.worldVersion<c.worldVersion||!N(s.worldMs)||!S(s.epochId)||!N(s.epochAt)||!N(packet.sealAsOfWorldMs,s.epochAt)||packet.sealAsOfWorldMs>s.worldMs||!N(packet.sealSequence,1)||packet.modelPopulation!==25000000||!Array.isArray(packet.plans)||packet.plans.length>LIMIT||!packet.plans.every(p=>validate(p,packet))||new Set(packet.plans.map(p=>p.modelId)).size!==packet.plans.length){snapshot=null;reason='scope-mismatch';return}
   const plans=packet.plans.map(p=>Object.freeze({...p,pathPoints:Object.freeze(p.pathPoints.map(x=>Object.freeze(x.slice()))),...(p.routeSegments?{routeSegments:Object.freeze(p.routeSegments.slice())}:{})}));
   snapshot={...packet,plans,request:c,until:now()+15000};reason=packet.reason??'ready';
  }finally{cancel(timer);if(pending===job)pending=null}
 }
 function update(input){
  const c=context(input),stamp=now();
  if(!c||mode==='off'||mode==='live-v1'&&input.freshSeal!==true){clear();reason=mode==='off'?'off':c?'sealed-model-stale':'viewer-not-ready';return []}
  if(current&&(!same(current,c)||distance(current,c)>420)||pending&&(!same(pending.c,c)||distance(pending.c,c)>420)||snapshot&&(!same(snapshot.request,c)||distance(snapshot.viewport,c)>420)){clear();}
  current=c;if(snapshot&&stamp>=snapshot.until){snapshot=null;reason='snapshot-expired'}
  if(!pending&&stamp>=nextAt)void request(c,stamp);
  if(!snapshot)return [];
  const clock=Math.max(c.worldMs,snapshot.scope.worldMs),out=[];
  // The historical snapshot is explicitly frozen at the sealed model time.
  // A fresh model is sampled only against elapsed game time; never wall time.
  for(const p of snapshot.plans){const q=sampleAnonymousCurrentStreetPlan(p,snapshot,clock);if(q&&q.district===c.district&&distance(q,c)<=RADIUS&&c.isWalkable(q.x,q.y)===true&&!out.some(x=>distance(x,q)<20))out.push(q)}
  return out;
 }
 return Object.freeze({setMode,clear,update,status:()=>({mode,reason,pending:!!pending,samplingPolicy:snapshot?.samplingPolicy??null,plans:snapshot?.plans.length??0,sealAsOfWorldMs:snapshot?.sealAsOfWorldMs??null,lagWorldMs:snapshot&&current?Math.max(0,Math.max(current.worldMs,snapshot.scope.worldMs)-snapshot.sealAsOfWorldMs):null,modelOnly:true,actualFormalPositions:null})});
}
export function formatAnonymousCurrentStreetStatus(status,drawn){
 const mode=status?.mode;if(mode==='off')return '匿名模型街景关闭';
 const label=mode==='historical-v1'?'最近封存时刻的匿名模型街景（历史投影，非当前在场）':'当前匿名模型街景（有效活动窗）';
 const lag=N(status?.lagWorldMs)?' · 滞后 '+Math.floor(status.lagWorldMs/60000)+' 游戏分钟':'';
 const count=N(drawn)&&drawn<=(status?.plans??0)?drawn:'未核验';
 return label+lag+(status?.samplingPolicy==='surveyed-parity-v2'?' · 已建街区/公共区域互斥抽样':'')+' · 实际绘制 '+count+' / 已验模型计划 '+(status?.plans??0)+'（可视抽样，不是实际街道人口；未显示不代表无人）';
}
// Small explicit toggle; ordinary default real-time view never enables old seal.
export function mountAnonymousCurrentStreetToggle(host,overlay,{onChange=()=>{}}={}){
 if(!host||typeof overlay?.setMode!=='function')return null;
 const select=document.createElement('select');select.setAttribute('aria-label','匿名模型街景模式');
 for(const [value,label] of [['live-v1','实时模型（仅新封存）'],['historical-v1','历史封存模型投影'],['off','关闭匿名模型']]){const o=document.createElement('option');o.value=value;o.textContent=label;select.append(o)}
 select.value='live-v1';select.addEventListener('change',()=>{overlay.setMode(select.value);onChange(select.value)});host.append(select);return select
}
