// A retained passenger is admitted by the original owner, never by this
// display. Only a matched arrival receipt can start a station exit.
import {linkWalker,clamp01} from './city2d-rebuild-link-motion.js';
import {railVehicle} from './city2d-rebuild-link-rail.js';

export function priorPose(leg,visit,now){
  const {kind,phase,departMs,arriveMs}=visit.legacy;
  const base={mode:leg.mode,label:leg.label,service:leg.service,from:leg.from,to:leg.to,legacy:true,
    point:null,heightM:0,heading:0,stage:'legacy',progress:0,stageEndsMs:null};
  if(phase==='resume')return {...base,status:'有一段已检票的原行程'};
  if(phase==='due')return {...base,status:'已到站，请确认原行程',progress:1};
  if(phase==='ride'){
    // Old calendar-only receipts have no physical position clock. The old
    // Metro 2 timetable has no surveyed between-station track coordinates.
    if(kind==='calendar')return {...base,status:'等待原行程的到站时间'};
    const progress=clamp01((now-departMs)/(arriveMs-departMs));
    if(now>=arriveMs)return {...base,status:'正在核对原班次到站记录',progress};
    const run={departMs,arriveMs,dockMs:departMs,clearMs:arriveMs};
    if(kind==='train'&&now>=departMs){
      const vehicle=railVehicle({...leg,travelMs:arriveMs-departMs},run,now);
      if(!vehicle)return null;
      return {...base,stage:'ride',status:'原班次行驶中',stageEndsMs:arriveMs,
        progress:vehicle.progress,point:vehicle.door,heading:vehicle.heading,
        vehicle:{...vehicle,canBoard:false,canAlight:false}};
    }
    return {...base,status:now<departMs?'已上车，等待发车':'原班次行驶中',stageEndsMs:arriveMs,progress};
  }
  if(phase!=='arrived')return null;
  const walk=leg.destination.access;
  if(visit.exitMs==null)return {...base,stage:'platform',status:'原行程已到站，请步行出站',
    point:walk.nodes.at(-1).slice(0,2),progress:1};
  if(now<visit.exitMs)return null;
  const stageEndsMs=visit.exitMs+walk.durationMs;
  const p=linkWalker(walk,Math.max(0,stageEndsMs-now));
  const outside=now>=stageEndsMs;
  return {...base,...p,stage:outside?'outside':'exit',status:outside?'已出站':'沿原站通道出站',
    heading:(p.heading??0)+Math.PI,stageEndsMs,progress:1-p.progress,done:outside};
}
