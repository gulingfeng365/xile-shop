// Pure presentation and timing over an already selected route. A preview
// cannot create a visit, accept a ticket, open a door or change a street pose.
import {linkWalk,linkWalker,motionTime,clamp01} from './city2d-rebuild-link-motion.js';
import {railCall,railVehicle} from './city2d-rebuild-link-rail.js';
import {tramCall,tramVehicle,renderTramVehicle} from './city2d-rebuild-link-tram.js';
import {busCall,busVehicle} from './city2d-rebuild-link-bus.js';
import {priorPose} from './city2d-rebuild-link-legacy.js';
import {ferryCall,ferryVehicle} from './city2d-rebuild-link-ferry.js';

export function linkCall(leg,t,admitted=null){
  switch(leg?.mode){
    case 'rail':case 'hsr':return railCall(leg,t,admitted);
    case 'tram':return tramCall(leg,t);
    case 'bus':return busCall(leg,t);
    case 'ferry':return ferryCall(leg,t,admitted);
    default:return null;
  }
}
export function linkVehicle(leg,run,t,original){
  switch(leg?.mode){
    case 'rail':case 'hsr':return railVehicle(leg,run,t);
    case 'tram':return original===undefined?renderTramVehicle(leg,run,t):tramVehicle(original,leg,run,t);
    case 'bus':return busVehicle(leg,run,t);
    case 'ferry':return ferryVehicle(leg,run,t);
    default:return null;
  }
}

export function stationEntry(leg,visit){
  return linkWalk([visit.start,...leg.origin.access.nodes]);
}
function turnAt(walk,started,cancelled){
  const elapsed=Math.min(walk.durationMs,cancelled-started);
  const part=walk.spans.find(s=>elapsed<s.end);
  // An elevator completes the current run before changing direction.
  return part?.vertical?part.end:elapsed;
}
function reverse(walk,t){
  const p=linkWalker(walk,t);
  return {...p,heading:(p.heading??0)+Math.PI,progress:1-p.progress,done:t<=0};
}
function carriagePoint(leg,vehicle){
  const {door,axisPoint}=leg.origin;
  const alpha=vehicle.heading-(leg.mode==='bus'?leg.origin.heading:vehicle.heading);
  if(vehicle.door)return vehicle.door;
  const x=door[0]-axisPoint[0],y=door[1]-axisPoint[1],c=Math.cos(alpha),s=Math.sin(alpha);
  return [vehicle.point[0]+x*c-y*s,vehicle.point[1]+x*s+y*c];
}

export function linkPose(leg,visit,nowMs,original){
  if(leg&&visit?.legacy&&motionTime(nowMs))return priorPose(leg,visit,nowMs);
  if(!leg||!visit||!motionTime(nowMs)||nowMs<visit.enteredMs)return null;
  const enter=stationEntry(leg,visit),entered=visit.enteredMs,ready=entered+enter.durationMs;
  const base={mode:leg.mode,label:leg.label,service:leg.service,siteId:leg.siteId,
    from:leg.from,to:leg.to,readyMs:ready,point:null,heading:0,heightM:0,progress:0};
  if(visit.cancelMs!=null){
    const turn=turnAt(enter,entered,visit.cancelMs),leave=Math.max(visit.cancelMs,entered+turn);
    const end=leave+turn;
    const p=nowMs<leave?linkWalker(enter,nowMs-entered):reverse(enter,turn-(nowMs-leave));
    return {...base,...p,stage:nowMs>=end?'outside':'exit',status:nowMs>=end?'已返回原地':
      nowMs<leave?'电梯到层后返回':'沿进站路线返回',stageEndsMs:end,cancelled:true,finishingLift:nowMs<leave};
  }
  const paid=visit.boardedMs!=null;
  if(leg.mode==='bus'&&!paid&&visit.retired){
    if(nowMs<ready)return {...base,...linkWalker(enter,nowMs-entered),stage:'enter',retired:true,
      status:'步行到候车位',stageEndsMs:ready};
    return {...base,point:leg.origin.platform,stage:'wait',vehicle:null,run:null,retired:true,
      status:'时刻表已更换',stageEndsMs:null};
  }
  if(leg.mode==='tram'&&!paid&&visit.disrupted){
    if(nowMs<ready)return {...base,...linkWalker(enter,nowMs-entered),stage:'enter',disrupted:true,
      status:'沿天桥与人行横道进站',stageEndsMs:ready};
    return {...base,point:leg.origin.platform,stage:'wait',vehicle:null,run:null,disrupted:true,
      status:'电车临时停运',stageEndsMs:null};
  }
  const run=linkCall(leg,paid?visit.boardedMs:Math.max(nowMs,ready),paid?visit.runId:null);
  if(!run||paid&&run.runId!==visit.runId)return null;
  base.run=run;
  if(nowMs<ready)return {...base,...linkWalker(enter,nowMs-entered),stage:'enter',
    status:leg.mode==='tram'?'沿天桥与人行横道进站':leg.mode==='bus'?'步行到候车位':leg.mode==='ferry'?'沿原码头栈桥进站':'检票口至站台',stageEndsMs:ready};
  const v=linkVehicle(leg,run,nowMs,original);
  if(!paid){
    if(nowMs>=run.dockMs&&!v)return null;
    return {...base,point:leg.origin.platform,stage:'wait',vehicle:v,
      status:v?.canBoard?'已开门，可上车':v?'进站开门中':'等候到站',stageEndsMs:run.openMs};
  }
  const board=linkWalk([leg.origin.platform,leg.origin.door]);
  if(nowMs<visit.boardedMs+board.durationMs){
    if(!v)return null;
    return {...base,...linkWalker(board,nowMs-visit.boardedMs),stage:'board',
      vehicle:v,status:'通过车门',stageEndsMs:visit.boardedMs+board.durationMs};
  }
  // A suspended client can miss the entire door window. The booked
  // destination, physical arrival and last safe crossing remain verifiable.
  const alight=visit.alightedMs??(nowMs>run.alightUntilMs?run.alightUntilMs:null);
  if(alight==null){
    if(!v)return null;
    return {...base,point:carriagePoint(leg,v),heading:v.heading,progress:v.progress,
      vehicle:v,stage:'ride',status:v.canAlight?'已到站，请下车':nowMs<run.departMs?'已上车，等待发车':
        nowMs>=run.arriveMs?'到站开门中':v.stopped?(v.atStop?'经停 '+v.atStop:'区间待行'):'行驶中',
      stageEndsMs:run.alightMs};
  }
  const check=linkVehicle(leg,run,alight,original);
  if(!check?.canAlight)return null;
  const cross=linkWalk([leg.destination.door,leg.destination.platform]);
  const onFoot=alight+cross.durationMs;
  base.alightedMs=alight;
  base.automatic=visit.alightedMs==null;
  if(nowMs<onFoot)return {...base,...linkWalker(cross,nowMs-alight),stage:'alight',
    vehicle:v,status:'下车至站台',stageEndsMs:onFoot};
  if(visit.exitMs==null){
    return {...base,point:leg.destination.platform,vehicle:v,stage:'platform',
      status:base.automatic?'已在预定站下车':'已下车',progress:1,stageEndsMs:null};
  }
  if(visit.exitMs<onFoot||visit.exitMs>nowMs)return null;
  const walk=leg.destination.access;
  const last=visit.exitMs+walk.durationMs,left=last-nowMs;
  const p=reverse(walk,Math.max(0,left));
  return {...base,...p,progress:walk.durationMs?clamp01(1-left/walk.durationMs):1,
    stage:left>0?'exit':'outside',status:left>0?'步行出站':'已出站',stageEndsMs:last};
}
