import {streetTop} from '../../../../site/city2d-grid.js';
import {railSites,railSite,railOptions,railLeg} from '../../../../site/city2d-rebuild-link-rail.js';
import {tramSites,tramSite,tramOptions,tramLeg} from '../../../../site/city2d-rebuild-link-tram.js';
import {busOptions,busLeg,busStationService} from '../../../../site/city2d-rebuild-link-bus.js';
import {metresBetween,samePoint} from '../../../../site/city2d-rebuild-link-motion.js';
import {silverGroup,verifyBusStop} from './bus.mjs';
import {silverRightBus} from '../../../../site/city2d-physical-bus.js';
import {linkGround} from './net.mjs';
import {busDirectory} from './bus-reader.mjs';
import {ruralDirectory,verifyRuralStop} from '../corridors/rural/reader.mjs';
import {ferryCatalog,isFerrySite} from './ferry-owner.mjs';

const range=800;
const ruralId=id=>id.startsWith('rural:');
const busId=id=>id.startsWith('silver-right:')||id.startsWith('regional:')||ruralId(id);
const byRail=new Set(railSites.map(s=>s.siteId));

function stationView(s,kind,point=s.point){
  const data={kind,siteId:s.siteId,name:s.name,city:s.city,point};
  if(kind==='rail'){
    const options=railOptions(s.siteId);
    const services=options.map(({mode,service})=>({mode,service,originalTrial:service==='K102'}));
    return {...data,source:'rail',services,service:services[0]?.service,routeName:services.map(o=>o.service).join('、'),
      originalTrial:!!services.length&&services.every(o=>o.originalTrial)};
  }
  return {...data,source:kind,service:s.service,routeName:s.service,originalTrial:false};
}
function busStation(group,s){
  const meta=busStationService(group,group.stations.findIndex(q=>q.siteId===s.siteId));
  return {...stationView({...s,city:group.city},'bus',s.street),...meta,
    ...(ruralId(s.siteId)?{anchorId:s.anchorId,anchor:s.anchor,approach:s.approach}:{})};
}
function nearSilver(point){
  const {west,east,north,south}=silverRightBus.bounds;
  return Math.hypot(Math.max(0,west-point[0],point[0]-east),
    Math.max(0,north-point[1],point[1]-south))<=range*24;
}

export function linkCatalog(options){
  const {original,view,pin,ground}=options;
  const groundAt=linkGround(options),buses=busDirectory(options),ferries=ferryCatalog(options,groundAt);
  async function busGroup(id){
    if(ruralId(id))return ruralDirectory(options)?.group(id)??null;
    if(buses)return buses.group(id);
    if(id.startsWith('silver-right:'))return silverGroup(original,groundAt);
    return null;
  }
  const validStop=(s,group)=>ruralId(s.siteId)?verifyRuralStop(original,s,groundAt,group):
    verifyBusStop(original,s,groundAt);
  async function validRail(s){
    if(!s)return false;
    const d=view.districtAt(...s.point);
    if(s.district!==d)return false;
    const t=(await view.district(d,pin)).metro?.terminals?.find(t=>t.id===s.id);
    return !!t&&t.name===s.name&&samePoint(s.point,t.point)&&(await groundAt(t.point)).clear(t.point);
  }
  async function canStart(p){
    return ground.scene==='street'&&metresBetween(ground.point,p)<=1.5&&
      view.districtAt(...p)===ground.district&&(await groundAt(p))?.clear(ground.point,p)===true;
  }
  async function station(id){
    if(isFerrySite(id))return ferries.station(id);
    if(byRail.has(id)){
      const s=railSite(original,id);
      if(!await validRail(s))return null;
      return {...stationView(s,'rail'),options:railOptions(id).map(o=>({...o,originalTrial:o.service==='K102'})),
        canStart:await canStart(s.point)};
    }
    if(id.startsWith('tram-')){
      const s=tramSite(original,id);
      if(!s||!(await groundAt(s.point))?.clear(s.point))return null;
      return {...stationView(s,'tram'),options:tramOptions(id),canStart:await canStart(s.point)};
    }
    if(busId(id)){
      const group=await busGroup(id),s=group?.stations.find(t=>t.siteId===id);
      if(!s||!await validStop(s,group))return null;
      return {...busStation(group,s),options:busOptions(group,id),canStart:await canStart(s.street)};
    }
    return null;
  }
  async function resolve(request){
    const id=request.siteId;
    if(isFerrySite(id))return ferries.resolve(request);
    if(byRail.has(id)){
      const l=railLeg(original,request);
      if(!l||!await validRail(railSite(original,id))||!await validRail(railSite(original,l.destination.siteId)))return null;
      return l;
    }
    if(id.startsWith('tram-'))return tramLeg(original,request,groundAt);
    if(busId(id)){
      const group=await busGroup(id),l=busLeg(group,request);
      if(l&&await validStop(l.origin,group)&&await validStop(l.destination,group))return l;
    }
    return null;
  }
  async function nearby(){
    const point=ground.point,stations=[];
    const include=s=>{
      const lowerM=metresBetween(point,s.point);
      if(lowerM<=range)stations.push({...s,lowerM:Math.floor(lowerM)});
    };
    const railway=[];
    for(const s of railSites){
      const t=railSite(original,s.siteId);
      if(t){
        const q=stationView(t,'rail');
        railway.push(q);include(q);
      }
    }
    for(const s of tramSites){
      if(Math.abs(point[1]-streetTop(s.j)-101)>range*24||Math.abs(point[0]-s.i*840-562)>range*24+42)continue;
      const actual=tramSite(original,s.siteId);
      if(actual)include(stationView(actual,'tram'));
    }
    let busNotice;
    if(buses){
      try{
        for(const s of await buses.nearby(point,range))include(s);
      }catch{
        busNotice='公交站点暂未核实，请稍后重试。';
      }
    }else if(nearSilver(point)){
      const group=await silverGroup(original,groundAt);
      if(group)for(const s of group.stations)include(busStation(group,s));
    }
    // The feeder has its own pin. An unavailable rural table must not
    // conceal the verified railway, tram or municipal bus timetable.
    try{
      const rural=ruralDirectory(options);
      if(rural)for(const s of await rural.nearby(point,range))include({...s,source:'rural',originalTrial:false});
    }catch{
      busNotice=(busNotice??'')+'乡村接驳站点暂未核实。';
    }
    for(const s of await ferries.nearby(point,range))include(s);
    stations.sort((a,b)=>a.lowerM-b.lowerM||a.siteId.localeCompare(b.siteId));
    for(const s of stations)if(s.lowerM<2)s.canStart=await canStart(s.point);
    return {stations,railway,rangeM:range,...(busNotice?{busNotice}:{})};
  }
  return {groundAt,station,resolve,canStart,nearby};
}
