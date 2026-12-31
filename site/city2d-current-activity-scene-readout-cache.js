// Per-view anonymous summary cache; no actor generation or extra network loop.
const N=x=>Number.isSafeInteger(x)&&x>=0;
const S=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const phases=['home','plannedOutbound','plannedWork','plannedReturn','rest','plannedStudy','seeking','retired','inactive','unreachable','plannedShopping','plannedLeisure'];
const region=r=>r&&N(r.population)&&r.population>0&&r.counts&&phases.every(k=>N(r.counts[k]))&&phases.reduce((n,k)=>n+r.counts[k],0)===r.population&&r.commutePlanResidents===r.counts.plannedOutbound+r.counts.plannedReturn&&r.commutePlanPer1000===Math.round(1000*r.commutePlanResidents/r.population);
const match=(a,b)=>a&&b&&a.district===b.viewport?.district&&a.epochId===b.scope?.epochId&&a.epochAt===b.scope?.epochAt;
export function createCurrentActivityReadoutCache(){
 let model=null,nextModelAt=0;
 return Object.freeze({
  clear(){model=null;nextModelAt=0},
  mode(stamp){if(stamp>=nextModelAt){nextModelAt=stamp+30000;return 'model-v1'}return 'identity-v1'},
  accept(packet,stamp){
   if(!packet?.scope||!S(packet.viewport?.district))return null;
   if(model&&(!match(model,packet)||stamp>=model.until)){model=null;nextModelAt=Math.min(nextModelAt,stamp+8000)}
   const r=packet.currentActivityReadout;
   const valid=r?.source==='current-activity-scene-readout-v1'&&r.formalWrites===0&&r.actualRendering===null&&r.actualAttendance===null&&typeof r.modelRequested==='boolean'&&match(r,packet)&&r.worldVersion===packet.scope.worldVersion&&N(r.modelPlanCount);
   const requested=valid&&r.modelRequested===true;
   const m=requested?r.model:null;
   const shape=m?.source==='anonymous-current-activity-scene-summary-v1'&&m.modelOnly===true&&m.formalPresence===false&&m.actualMotionAuthority===false;
   const verified=shape&&m.available===true&&m.district===r.district&&N(m.asOfWorldMs)&&m.asOfWorldMs<=packet.scope.worldMs&&['narrow-v3','wide-v1'].includes(m.sealLayout)&&N(m.sequence)&&m.sequence>0&&N(m.elapsedWorldMs)&&N(m.lagWorldMs)&&region(m.national)&&m.national.population===25000000&&region(m.districtActivity);
   const transient=requested&&(!shape||m.available===false&&['current-activity-read-timed-out','current-activity-seal-unavailable'].includes(m.reason));
   if(verified)model={district:r.district,epochId:r.epochId,epochAt:r.epochAt,value:m,until:stamp+45000};
   else if(requested&&!transient)model=null;
   if(transient)nextModelAt=Math.min(nextModelAt,stamp+8000);
   if(!valid&&!model)return null;
   let summary=requested&&!transient?m:model?.value??m;
   if(summary?.available===true){if(!N(summary.asOfWorldMs)||packet.scope.worldMs<summary.asOfWorldMs)summary=null;else summary={...summary,lagWorldMs:packet.scope.worldMs-summary.asOfWorldMs}}
   return {source:'current-activity-scene-readout-v1',district:packet.viewport.district,epochId:packet.scope.epochId,epochAt:packet.scope.epochAt,worldVersion:packet.scope.worldVersion,modelRequested:valid&&r.modelRequested===true,model:summary,modelPlanCount:valid?r.modelPlanCount:packet.modelPlans?.length??0,registeredOnline:valid?r.registeredOnline:null,verifiedNearbyPositions:valid?r.verifiedNearbyPositions:null,actualRendering:null,actualAttendance:null,formalWrites:0};
  }
 });
}
