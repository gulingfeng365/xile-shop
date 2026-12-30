// Read-only threshold projection. Called only with a reply validated by the original
// authenticated street owner, and the viewer’s own CURRENT public ground-floor visit.
// A model shopping interval is not a customer, receipt, sale, or permission to enter.
import {sampleAnonymousCurrentStreetPlan} from './city2d-anonymous-current-street-overlay.js?v=retail-current-model-v1-shopReturn-v1';
import {sameRevision} from './city2d-map-contract.js?v=w63owner3-nation296';
import {floorClear} from './city2d-rebuild-physics.js';
import {isRetailStore} from './city2d-rebuild-services.js?v=w63owner3-nation296';
import {metre} from './city2d-grid.js';
const time=Number.isSafeInteger, point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const same=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1];
// Distances are in game coordinates, with a virtual (not measured) two-metre foyer walk.
// The path is verified against the actual first-floor entry, walls and all fixtures.
export function projectSealedShopThreshold({packet,plan,lot,floor,view}={}){
 try{
  if(packet?.ok!==true||packet.available!==true||packet.source!=='anonymous-current-street-scene-v1'||
     packet.modelOnly!==true||packet.formalPresence!==false||packet.formalWrites!==0||
     packet.modelPopulation!==25000000||packet.actualAttendance!==null||packet.actualPositions!==null||
     !time(packet.sealSequence)||packet.sealSequence<1||!time(packet.sealAsOfWorldMs)||
     !time(packet.scope?.epochAt)||packet.sealAsOfWorldMs<packet.scope.epochAt||
     packet.scope.topologyRevision!==parseInt(packet.pin?.manifestDigest?.slice(0,13),16)||
     packet.mode!=='live-v1'||view?.mode!=='live-v1'||view.scene!=='floor'||view.active!==true||
     typeof view.viewerScope!=='string'||!view.viewerScope||view.viewerScope!==packet.viewerScope||
     !sameRevision(view.pin,packet.pin)||view.district!==packet.district||view.city!==plan.city||
     view.epochId!==packet.scope.epochId||view.epochAt!==packet.scope.epochAt||
     view.sealSequence!==packet.sealSequence||view.sealAsOfWorldMs!==packet.sealAsOfWorldMs||
     !time(view.worldMs)||!time(packet.worldMs)||packet.worldMs<packet.sealAsOfWorldMs||
     view.worldMs<packet.worldMs||view.worldMs-packet.sealAsOfWorldMs>300000||
     !Array.isArray(packet.plans)||!Array.isArray(packet.retailStays??[])||
     packet.plans.length+(packet.retailStays?.length??0)>8)return null;
  const stay=packet.retailStays?.includes(plan)&&plan?.source==='anonymous-sealed-retail-stay-v1';
  if(stay){
   if(plan.modelOnly!==true||plan.formalPresence!==false||plan.formalPurchase!==false||
      plan.confirmedVisit!==false||plan.district!==packet.district||plan.city!==view.city||
      plan.epochId!==packet.scope.epochId||plan.epochAt!==packet.scope.epochAt||plan.topologyRevision!==packet.scope.topologyRevision||
      plan.sealSequence!==packet.sealSequence||plan.sealAsOfWorldMs!==packet.sealAsOfWorldMs||
      !/^anon-model-[0-9a-f]{64}$/.test(plan.modelId)||plan.ordinal!==undefined||plan.cid!==undefined||
      plan.registeredCid!==undefined)return null;
  }else if(!packet.plans.includes(plan)||plan?.intent!=='shopping'||
    !sampleAnonymousCurrentStreetPlan(plan,packet,packet.sealAsOfWorldMs))return null;
  const w=plan.retailWindow;
  if(!w||w.kind!=='sealed-model-shopping-window-v1'||w.modelOnly!==true||w.confirmedVisit!==false||
     w.formalPurchase!==false||!time(w.enteredWorldMs)||!time(w.leftWorldMs)||w.enteredWorldMs<view.epochAt||
     w.leftWorldMs<=w.enteredWorldMs||w.leftWorldMs-w.enteredWorldMs>14400000||
     (stay?(packet.sealAsOfWorldMs<w.enteredWorldMs||packet.sealAsOfWorldMs>=w.leftWorldMs):
      plan.direction==='outbound'?plan.endWorldMs!==w.enteredWorldMs:plan.startWorldMs!==w.leftWorldMs)||
     view.worldMs<w.enteredWorldMs||view.worldMs>=w.leftWorldMs)return null;
  if(!lot||view.venue!==lot.id||lot.district!==view.district||(stay?plan.venue:plan.destination.venue)!==lot.id||
     !isRetailStore(lot.spec)||!same(lot.point,(stay?plan.door:plan.pathPoints.at(-1)))||!same(lot.sidewalk,(stay?plan.sidewalk:plan.pathPoints.at(-2)))||
     view.level!==1||!floor||floor.level!==1||!isRetailStore(floor.spec)||
     floor.spec.type!==lot.spec.type||floor.spec.frontage!==lot.spec.frontage||floor.spec.depth!==lot.spec.depth||
     !point(floor.plan?.entry)||!Array.isArray(floor.plan.walls)||!Array.isArray(floor.plan.fixtures))return null;
  const a=floor.plan.entry,b=[a[0],a[1]-2*metre];
  if(!floorClear(floor.spec,floor.plan,a,b))return null;
  const interval=Math.min(100000,(w.leftWorldMs-w.enteredWorldMs)/2);
  const from=view.worldMs-w.enteredWorldMs,to=w.leftWorldMs-view.worldMs;
  const f=Math.min(1,from/interval,to/interval);
  const phase=from<interval?'entering':to<=interval?'leaving':'in-foyer';
  // Cosmetic stride derives only from this original bounded two-metre
  // walk, not wall time or a new route. Gracefully rest at both ends.
  const walkStep=phase==='in-foyer'?0:Math.sin(f*5*Math.PI)*Math.min(1,f*8,(1-f)*8)*(phase==='entering'?1:-1);
  return {id:plan.modelId,venue:lot.id,level:1,room:'public-retail-foyer',x:a[0],y:a[1]+(b[1]-a[1])*f,
   phase,walkStep,source:'sealed-model-retail-threshold-v1',
   modelOnly:true,formalPresence:false,confirmedVisit:false,formalPurchase:false,solid:false,interactable:false};
 }catch{return null}
}
