import {streetTop} from '../../../../site/city2d-grid.js';
import {railSites,railSite,railOptions,railLeg} from '../../../../site/city2d-rebuild-link-rail.js';
import {tramSites,tramSite,tramOptions,tramLeg} from '../../../../site/city2d-rebuild-link-tram.js';
import {busOptions,busLeg} from '../../../../site/city2d-rebuild-link-bus.js';
import {metresBetween,samePoint} from '../../../../site/city2d-rebuild-link-motion.js';
import {silverGroup,verifyBusStop} from './bus.mjs';
import {silverRightBus} from '../../../../site/city2d-physical-bus.js';
import {linkGround} from './net.mjs';
import {busDirectory} from './bus-reader.mjs';

const range=800;
const busId=id=>id.startsWith('silver-right:')||id.startsWith('regional:');
const byRail=new Set(railSites.map(s=>s.siteId));

function stationView(s,kind,point=s.point){
  return {kind,siteId:s.siteId,name:s.name,city:s.city,point,service:s.service};
}
function busStation(group,s){
  return stationView({...s,city:group.city},'bus',s.street);
}
function nearSilver(point){
  const {west,east,north,south}=silverRightBus.bounds;
  return Math.hypot(Math.max(0,west-point[0],point[0]-east),
    Math.max(0,north-point[1],point[1]-south))<=range*24;
}

export function linkCatalog(options){
  const {original,view,pin,ground}=options;
  const groundAt=linkGround(options),buses=busDirectory(options);
  async function busGroup(id){
    if(buses)return buses.group(id);
    if(id.startsWith('silver-right:'))return silverGroup(original,groundAt);
    return null;
  }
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
    if(byRail.has(id)){
      const s=railSite(original,id);
      if(!await validRail(s))return null;
      return {...stationView(s,'rail'),options:railOptions(id),canStart:await canStart(s.point)};
    }
    if(id.startsWith('tram-')){
      const s=tramSite(original,id);
      if(!s||!(await groundAt(s.point))?.clear(s.point))return null;
      return {...stationView(s,'tram'),options:tramOptions(id),canStart:await canStart(s.point)};
    }
    if(busId(id)){
      const group=await busGroup(id),s=group?.stations.find(t=>t.siteId===id);
      if(!s||!await verifyBusStop(original,s,groundAt))return null;
      return {...busStation(group,s),options:busOptions(group,id),canStart:await canStart(s.street)};
    }
    return null;
  }
  async function resolve(request){
    const id=request.siteId;
    if(byRail.has(id)){
      const l=railLeg(original,request);
      if(!l||!await validRail(railSite(original,id))||!await validRail(railSite(original,l.destination.siteId)))return null;
      return l;
    }
    if(id.startsWith('tram-'))return tramLeg(original,request,groundAt);
    if(busId(id)){
      const l=busLeg(await busGroup(id),request);
      if(l&&await verifyBusStop(original,l.origin,groundAt)&&await verifyBusStop(original,l.destination,groundAt))return l;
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
    stations.sort((a,b)=>a.lowerM-b.lowerM||a.siteId.localeCompare(b.siteId));
    for(const s of stations)if(s.lowerM<2)s.canStart=await canStart(s.point);
    return {stations,railway,rangeM:range,...(busNotice?{busNotice}:{})};
  }
  return {groundAt,station,resolve,canStart,nearby};
}
