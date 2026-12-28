// Read-only physical station evidence from original fixed worksite catalogue.
// Never equates mapped role stations with a job, employer, staffed care,
// attendance, clinical equipment, or formal capacity.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
import {address,industries} from '../../site/city2d-jobs.js';
import {mapCities} from '../../site/city2d-cities.js';
import {originY,width} from '../../site/city2d-region.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {project} from '../../site/city2d-nation.js';
import {workplaceSpace,workplaceRoute} from '../society/world63-workplace-space.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const districtList=territories.filter(t=>t.tier==='district');
export function collectMappedWorkplaceObservation(map,{revision}={}){
 if(typeof revision!=='string'||!revision||!map?.at||mapCities.length!==63||industries.length!==12||districtList.length!==296)throw Error('wrong worksite source');
 const rows=new Map(districtList.map(d=>[d.id,{districtId:d.id,cityId:d.parentId,attemptedWorksites:0,verifiedWorksites:0,
   mappedStaffStationsLowerBound:null,mappedClinicWaitingStationsLowerBound:null,mappedClinicProviderStationsLowerBound:null,records:[],unverified:[]}]));
 const unassigned=[],seen=new Set();
 for(let city=0;city<mapCities.length;city++)for(let sector=0;sector<industries.length;sector++){
  const q=address(city,sector);
  if(seen.has(q.id))throw Error('duplicate fixed worksite');seen.add(q.id);
  const tile=map.at(q.i*width+300,originY(q.j)+200),door=tile?.stops?.[q.id];
  const districtId=Array.isArray(door)?districtAtKm(project(...door.slice(0,2))):null;
  const r=rows.get(districtId);
  if(!r||r.cityId!==mapCities[city].id){unassigned.push({plotId:q.id,sector});continue}
  r.attemptedWorksites++;
  const s=workplaceSpace(map,q.id,1);
  if(!s||s.plotId!==q.id||s.city!==city||s.sector!==sector||s.floor!==1||s.actualAttendance!==null||s.formalPresence!==false||
    districtAtKm(project(...s.entrance.position))!==districtId){r.unverified.push({plotId:q.id,sector,reason:'original-workplace-space-unverified'});continue;}
  const from={room:s.room,position:s.landing};
  const stations=s.stations.filter(t=>workplaceRoute(map,{plotId:q.id,floor:1,from,target:t.id,others:[]}));
  if(!stations.length){r.unverified.push({plotId:q.id,sector,reason:'original-station-route-unverified'});continue;}
  const roles=stations.filter(t=>t.roles.length>0),waiting=sector===4?stations.filter(t=>t.kind==='visitor'&&['waiting','child','companion','dental-wait'].includes(t.key)):[],
    providers=sector===4?roles.filter(t=>t.kind==='staff'):[];
  r.verifiedWorksites++;
  r.mappedStaffStationsLowerBound=(r.mappedStaffStationsLowerBound??0)+roles.length;
  if(sector===4){
    r.mappedClinicWaitingStationsLowerBound=(r.mappedClinicWaitingStationsLowerBound??0)+waiting.length;
    r.mappedClinicProviderStationsLowerBound=(r.mappedClinicProviderStationsLowerBound??0)+providers.length;
  }
  r.records.push({plotId:q.id,sector,floor:1,reachableRoleStations:roles.map(t=>t.id),reachableClinicWaitingStations:waiting.map(t=>t.id),reachableClinicProviderStations:providers.map(t=>t.id),
    scope:'mapped-source-station-routes-only',formalPresence:false,actualAttendance:null,actualAvailableJobs:null,actualClinicCapacity:null});
 }
 const districts=[...rows.values()].map(r=>{
  const record={...r,scope:'fixed-worksite-map-observation-v1',revision,formalJobs:null,formalClinicCapacity:null};
  return {...record,sourceDigest:hash(record)};
 });
 return {scope:'fixed-worksite-map-observation-national-v1',revision,attempted:seen.size,unassigned,districts,formalJobs:null,formalClinicCapacity:null,formalWriteAuthorized:false};
}
