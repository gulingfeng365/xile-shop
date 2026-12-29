// Per-view anonymous summary cache; no actor generation or extra network loop.
const N=x=>Number.isSafeInteger(x)&&x>=0;
const S=x=>typeof x==='string'&&x.length>0&&x.length<=128;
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
   if(valid&&r.modelRequested===true&&r.model?.source==='anonymous-current-activity-scene-summary-v1'&&r.model.modelOnly===true&&r.model.formalPresence===false&&r.model.actualMotionAuthority===false){
    model={district:r.district,epochId:r.epochId,epochAt:r.epochAt,value:r.model,until:stamp+45000};
   }
   if(!valid&&!model)return null;
   let summary=valid&&r.modelRequested?r.model:model?.value??null;
   if(summary?.available===true){if(!N(summary.asOfWorldMs)||packet.scope.worldMs<summary.asOfWorldMs)summary=null;else summary={...summary,lagWorldMs:packet.scope.worldMs-summary.asOfWorldMs}}
   return {source:'current-activity-scene-readout-v1',district:packet.viewport.district,epochId:packet.scope.epochId,epochAt:packet.scope.epochAt,worldVersion:packet.scope.worldVersion,modelRequested:valid&&r.modelRequested===true,model:summary,modelPlanCount:valid?r.modelPlanCount:packet.modelPlans?.length??0,registeredOnline:valid?r.registeredOnline:null,verifiedNearbyPositions:valid?r.verifiedNearbyPositions:null,actualRendering:null,actualAttendance:null,formalWrites:0};
  }
 });
}
