// New map visits use scheduled services over the existing station registry,
// double track and acceleration profiles. No legacy passenger, entitlement
// or receipt is created here. Clock values are transport motion milliseconds.
import {blockKey,metre,pixelsPerKm} from './city2d-grid.js';
import {railAxes,connections,terminals} from './city2d-hubs.js';
import {runningPoint} from './city2d-alignment.js';
import {railPosition,railRunProfile} from './city2d-rail-time.js';
import {originalTerminal,originalTerminalGate} from './city2d-rebuild-transit-station.js';
import {linkWalk,motionTime,clamp01,metresBetween} from './city2d-rebuild-link-motion.js';

const services=connections.filter(l=>l.mode==='高铁'||l.mode==='普通铁路');
const axes=new Map(railAxes.map(r=>[r.name,r]));
const railHubs=terminals.filter(t=>t.mode==='高铁');
const key=t=>'station/metro-'+blockKey(t.i,t.j);
const byName=new Map(railHubs.map(t=>[t.name,t]));
const bySite=new Map(railHubs.map(t=>[key(t),t]));
const index=new Map(services.map(l=>[l.name,l]));
const ms=1000;
const sideDoorM=3.35/2,standM=2.2;
const dwell=30000,opening=2000,closing=2000;
const crossingMs=Math.ceil((standM-sideDoorM)*ms/1.4);
const pad=ms+crossingMs;
export const railSites=Object.freeze(railHubs.map(t=>Object.freeze({siteId:key(t),name:t.name,city:t.city})));
export function railSite(original,siteId){
  const t=bySite.get(siteId);
  if(!t)return null;
  const station=originalTerminal(original,siteId.slice(8));
  if(!station||station.name!==t.name||station.mode!=='高铁')return null;
  return {...station,siteId};
}
export function railOptions(siteId){
  const from=bySite.get(siteId)?.name;
  if(!from)return [];
  return services.filter(l=>l.path.includes(from)).map(l=>({
    siteId,from,to:l.path.find(s=>s!==from),mode:l.mode==='高铁'?'hsr':'rail',service:l.name,
    km:l.km,travelMs:l.seconds*ms
  }));
}

// A protected concourse rises from the original ticket gate to the crossing
// level, then descends on the outer side of the assigned directional track.
// This indoor leg cannot be traversed as an outdoor shortcut.
function platform(original,t,line,axis,direction,at){
  const station=railSite(original,key(t)),gate=originalTerminalGate(station,line.mode);
  if(!gate)return null;
  const rail=runningPoint(axis,at,direction);
  const side=d=>[rail.x-direction*d*metre*rail.dy,rail.y+direction*d*metre*rail.dx];
  const edge=side(standM),door=side(sideDoorM),height=6;
  const access=linkWalk([...gate.access,[...gate.point,height],[...edge,height],edge]);
  return {siteId:station.siteId,name:station.name,city:t.city,street:gate.street,district:station.district,
    room:gate.room,checkpoint:gate.checkpoint,gate:gate.point,local:gate.local,
    access,platform:edge,door,axisPoint:[rail.x,rail.y],direction};
}

export function railLeg(original,{siteId,service,to}={}){
  const from=bySite.get(siteId),end=byName.get(to),line=index.get(service);
  if(!line||!from||!end||from===end||!line.path.includes(from.name)||!line.path.includes(to))return null;
  const axis=axes.get(line.alignment??line.name),dir=axis?.from===from.name?1:-1;
  if(!axis||Math.abs(axis.length/pixelsPerKm-line.km)>1e-8||
     railRunProfile(line.km,line.mode==='普通铁路').seconds!==line.seconds)return null;
  const origin=platform(original,from,line,axis,dir,dir>0?0:axis.length);
  const destination=platform(original,end,line,axis,dir,dir>0?axis.length:0);
  if(!origin||!destination)return null;
  return {mode:line.mode==='高铁'?'hsr':'rail',label:line.mode,service,siteId,from:from.name,to,
    direction:dir,km:line.km,travelMs:line.seconds*ms,origin,destination,axis:axis.name};
}

// G102 and K102 share one pair of running tracks. Reserve a gap behind
// K102 large enough for its extra 549 s of running time. A complete cycle
// leaves 81 s between K102’s arrival and the next high-speed arrival.
// First departures in motion seconds, ordered by the measured alignment's
// forward then reverse direction. Other lines retain five-minute spacing.
// The 1,200-second repetition is checked over all crossing approaches,
// including the 200 m occupied by each eight-car set (links/rail-slots).
const origins={
  G101:[182,178],G121:[32,323],G113:[120,91],G134:[208,98],G145:[245,175],
  G156:[82,125],G167:[183,239],G178:[156,76],G189:[193,97]
};
function timetable(leg,former){
  const reverse=leg.direction<0?(former?120:150):0;
  if(leg.axis==='G102')return {period:1200000,
    slots:(leg.mode==='rail'?[630]:[60,300,540]).map(t=>(t+reverse)*ms)};
  const start=former?60+((services.findIndex(l=>l.name===leg.service)*37+reverse)%200):
    origins[leg.service]?.[leg.direction<0?1:0];
  return {period:300000,slots:[start*ms]};
}
function departure(leg,nowMs,former){
  const {period,slots}=timetable(leg,former);
  const earliest=nowMs+closing+pad;
  const departMs=Math.min(...slots.map(s=>s+Math.max(0,Math.ceil((earliest-s)/period))*period));
  const arriveMs=departMs+leg.travelMs;
  if(!motionTime(arriveMs+dwell))return null;
  const runId=leg.service+'/'+(leg.direction>0?'A':'B')+'/'+departMs;
  return {runId,vehicleId:runId,dockMs:departMs-dwell,openMs:departMs-dwell+opening,
    boardUntilMs:departMs-closing-pad,departMs,arriveMs,alightMs:arriveMs+opening,
    alightUntilMs:arriveMs+dwell-closing-pad,clearMs:arriveMs+dwell};
}
// Previous slots only restore an already admitted passenger. Never pass
// the run requested by a caller to this fallback for a new admission.
export function railCall(leg,nowMs,admitted=null){
  if(!motionTime(nowMs)||!leg||!index.has(leg.service))return null;
  const current=departure(leg,nowMs,false);
  if(admitted===null||current?.runId===admitted)return current;
  const prior=departure(leg,nowMs,true);
  return prior?.runId===admitted?prior:null;
}
export function railVehicle(leg,run,nowMs){
  if(!run||!motionTime(nowMs)||nowMs<run.dockMs||nowMs>=run.clearMs)return null;
  const axis=axes.get(leg.axis),line=index.get(leg.service),d=leg.direction;
  const out=nowMs<run.departMs,arrived=nowMs>=run.arriveMs;
  const ratio=clamp01((nowMs-run.departMs)/leg.travelMs);
  const fraction=railPosition(line,ratio),at=(d>0?fraction:1-fraction)*axis.length;
  const rail=runningPoint(axis,at,d);
  const door=[rail.x-d*sideDoorM*metre*rail.dy,rail.y+d*sideDoorM*metre*rail.dx];
  const call=out?leg.origin:arrived?leg.destination:null;
  const t=out?nowMs-run.dockMs:nowMs-run.arriveMs;
  const doors=call?clamp01(Math.min(t/opening,(dwell-t)/closing)):0;
  const check=call&&metresBetween(call.door,door)<1e-6&&doors===1;
  return {vehicleId:run.vehicleId,runId:run.runId,point:[rail.x,rail.y],door,
    heading:rail.axis+(d<0?Math.PI:0),grade:axis.grade(at).type,progress:fraction,doors,
    stopped:!!call,atStop:call?.name??null,canBoard:!!(check&&out&&nowMs<=run.boardUntilMs),
    canAlight:!!(check&&arrived&&nowMs<=run.alightUntilMs)};
}
