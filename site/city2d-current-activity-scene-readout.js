// This label is deliberately separate from renderer actor creation. The
// caller supplies actual per-frame drawn model count, never an R2 population.
const N=x=>Number.isSafeInteger(x)&&x>=0,S=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const nice=x=>x.toLocaleString('zh-CN');
const known=x=>N(x)?nice(x):'未核验';
const modelPhases=['home','plannedOutbound','plannedWork','plannedReturn','rest','plannedStudy','seeking','retired','inactive','unreachable','plannedShopping','plannedLeisure'];
function validRegion(r){return r&&N(r.population)&&r.population>0&&r.counts&&modelPhases.every(k=>N(r.counts[k]))&&modelPhases.reduce((n,k)=>n+r.counts[k],0)===r.population&&r.commutePlanResidents===r.counts.plannedOutbound+r.counts.plannedReturn&&r.commutePlanPer1000===Math.round(1000*r.commutePlanResidents/r.population);}
const validModel=(m,v)=>m?.source==='anonymous-current-activity-scene-summary-v1'&&m.modelOnly===true&&m.formalPresence===false&&m.actualMotionAuthority===false&&m.available===true&&['narrow-v3','wide-v1'].includes(m.sealLayout)&&m.district===v.district&&N(m.asOfWorldMs)&&N(m.elapsedWorldMs)&&N(m.lagWorldMs)&&N(m.sequence)&&m.sequence>0&&validRegion(m.national)&&m.national.population===25000000&&validRegion(m.districtActivity);
export function formatCurrentActivitySceneReadout(v,{renderedModelCount=null,verifiedPlanCount=null,details=false}={}){
 if(v?.source!=='current-activity-scene-readout-v1'||v.formalWrites!==0||v.actualRendering!==null||v.actualAttendance!==null||!S(v.district)||!S(v.epochId)||!N(v.epochAt)||!N(v.worldVersion))return '';
 const m=v.model,sections=[];
 if(validModel(m,v)){
  const d=m.districtActivity,c=d.counts;
  const lag=m.lagWorldMs<60000?'不足1分钟':nice(Math.floor(m.lagWorldMs/60000))+'分钟';
  sections.push(details?'匿名模型：全国 '+nice(m.national.population)+' 人，本区 '+nice(d.population)+' 人；通勤计划 '+nice(d.commutePlanResidents)+' 人（每千人 '+nice(d.commutePlanPer1000)+'），工作计划 '+nice(c.plannedWork)+'，采购计划 '+nice(c.plannedShopping)+'；封存距当前游戏时间 '+lag:'2500万匿名封存 · 本区通勤计划 '+nice(d.commutePlanResidents)+'（滞后游戏时间 '+lag+'）');
 }else if(m?.source==='anonymous-current-activity-scene-summary-v1'&&m.available===false&&m.reason==='national-current-model-not-yet-sealed')sections.push('2500万人匿名当前模型：全国新一轮尚未封存（不是无人）');
 else sections.push('2500万人匿名当前模型：当前封存证据未核验');
 const plans=N(verifiedPlanCount)?verifiedPlanCount:v.modelPlanCount;
 sections.push('地图模型实际绘制 '+known(N(renderedModelCount)&&N(plans)&&renderedModelCount<=plans?renderedModelCount:null)+' / 已核验计划 '+known(plans)+'（非正式在场）');
 const o=v.registeredOnline,online=o?.source==='recent-authenticated-registered-identity-heartbeat-v1'&&o.positionVerified===false&&o.windowRealMs===18000&&N(o.count)?o.count:null;
 sections.push('全国正式登记在线身份 '+known(online)+'（18秒内心跳，不是位置）');
 const p=v.verifiedNearbyPositions,position=p?.source==='verified-formal-nearby-position-receipt-v1'&&p.provesTravel===false&&p.provesActualRendering===false&&p.cap===12&&N(p.count)&&p.count<=12&&typeof p.limitReached==='boolean';
 sections.push('附近正式位置核验 '+(position?nice(p.count)+(p.limitReached?'（扫描上限12）':''):'未核验')+'（不代表已绘制、到岗或出行）');
 return sections.join(' · ');
}
