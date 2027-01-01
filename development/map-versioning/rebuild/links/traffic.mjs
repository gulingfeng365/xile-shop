// This is a read, not a passenger action. The caller has already verified
// the account, scene and owner record. Never begin, migrate, settle or
// advance a journey while painting the street.
import {expectRevision} from '../../../../site/city2d-map-contract.js';
import {streetTop} from '../../../../site/city2d-grid.js';
import {railMotionProtocol} from '../../../../site/city2d-rail-resume.js';
import {isLinkPoint,motionTime} from '../../../../site/city2d-rebuild-link-motion.js';
import {tramSites,tramSite} from '../../../../site/city2d-rebuild-link-tram.js';
import {ruralDirectory} from '../corridors/rural/reader.mjs';
import {ruralWindow} from '../corridors/rural/window.mjs';
import {tableContext} from './tables.mjs';
import {windowReader} from './windows.mjs';
import {busDirectory} from './bus-reader.mjs';
import {busWindow} from './bus-window.mjs';
import {streetScope,trafficSlice,streetRadius,streetHorizon} from './traffic-slice.mjs';

const check=v=>{if(!v)throw Error('street clock unavailable')};
const family=[['bus',busDirectory,busWindow],['rural',ruralDirectory,ruralWindow]];
function publicStop(s,source){
  const {siteId,name,service,routeName,point,city,fleet,headwayMs,originalTrial}=s;
  return {siteId,name,service,routeName,point,city,fleet,headwayMs,source,originalTrial:!!originalTrial};
}
function tramSigns({original,clock,rights},scope){
  const [x,y]=scope.point,signs=[];
  if(!original)return signs;
  for(const s of tramSites){
    if(Math.abs(x-s.i*840-562)>scope.rangeM*24+42||Math.abs(y-streetTop(s.j)-101)>scope.rangeM*24)continue;
    const stop=tramSite(original,s.siteId);
    if(!stop||!scope.within(...stop.point))continue;
    const until=rights?.tramDelayUntil?.[s.city];
    const delayed=until!=null&&(!motionTime(until)||until>clock.worldMs);
    signs.push({...publicStop(stop,'tram'),delayed});
  }
  return signs;
}
export async function streetVehicles(options,scope,kind,directory,index){
  const reader=windowReader(options,kind);
  if(!reader)return null;
  // Read only this active family. The other table and the retained
  // passenger archives must not be used to revive a withdrawn working.
  const window=index(reader),tablePin=kind+'TablePin';
  const current=tableContext({...options,linkTables:{[tablePin]:reader[tablePin]}});
  const book=directory(current.options);
  const {point,district,rangeM}=scope,{nowMs}=options;
  const nearby=await book.nearby(point,rangeM);
  const stops=nearby.filter(s=>scope.within(...s.point)).map(s=>publicStop(s,kind==='rural'?'rural':s.source));
  const keys=await window.nearby(point,rangeM,nowMs,district,streetHorizon);
  const active=[],groups=new Map(),seen=new Set();
  for(const k of keys){
    check(!seen.has(k.vehicleId));seen.add(k.vehicleId);
    // Keep a group only while reading this response. Two village vehicles
    // sharing a timetable need one authenticated motion asset between them.
    let g=groups.get(k.key);
    if(!g){
      check(groups.size<16);
      g=await book.group(k.siteId);
      check(g?.key===k.key&&g.stations.some(s=>s.siteId===k.siteId));
      if(kind==='rural')check(g.district===district);
      groups.set(g.key,g);
    }
    const vehicle=trafficSlice(g,k,scope,nowMs);
    if(vehicle)active.push(vehicle);
  }
  return {stops,active,source:reader[tablePin].digest};
}

export async function readTraffic(options){
  const {pin,view,body,record,nowMs,clock,ground,journeyBusy}=options;
  const seq=record?.seq??0;
  try{
    expectRevision(view.pin,pin);expectRevision(ground.pin,pin);
    if(record)expectRevision(record.pin,pin);
    check(!record?.trip&&!journeyBusy&&body&&Object.keys(body).length===2&&
      Object.hasOwn(body,'id')&&body.id==='traffic'&&Object.hasOwn(body,'seq')&&
      motionTime(seq)&&body.seq===seq);
    check(motionTime(nowMs)&&clock?.motionMs===nowMs&&clock.protocol===railMotionProtocol&&
      motionTime(clock.worldMs)&&motionTime(clock.revision)&&typeof clock.paused==='boolean');
    check(ground.scene==='street'&&motionTime(ground.seq)&&motionTime(ground.motionMs)&&
      ground.motionMs<=nowMs&&isLinkPoint(ground.point));
    const scope=streetScope(view,ground.district,ground.point.slice(),streetRadius);
    const stamps={},stops=tramSigns(options,scope),vehicles=[];
    const partial=[];
    for(const [kind,directory,index] of family){
      try{
        const r=await streetVehicles(options,scope,kind,directory,index);
        if(!r)continue;
        stamps[kind]=r.source;stops.push(...r.stops);vehicles.push(...r.active);
      }catch{partial.push(kind)}
    }
    expectRevision(view.pin,pin);
    const traffic={point:scope.point,district:scope.district,rangeM:streetRadius,horizonMs:streetHorizon,
      groundSeq:ground.seq,paused:clock.paused,revision:clock.revision,stamps,stops,vehicles,partial};
    return {ok:true,pin,seq,nowMs,traffic};
  }catch{
    return {ok:false,pin,seq,nowMs,traffic:null,reason:'unavailable'};
  }
}
