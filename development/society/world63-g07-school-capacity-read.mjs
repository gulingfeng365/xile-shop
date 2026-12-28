// Read-only #1095 source adapter for the exact named school; not a new enrollment engine.
import {schools} from '../../site/city2d-schools.js';
import {workplaceSpace,workplaceRoute} from './world63-workplace-space.mjs';
export const primarySchoolPlot='road-964043736';
export const primarySchoolIndex=0;
const unknown=()=>({totalSeats:null,staffedSeats:null,freeStaffedSeats:null,enrolled:null,waitlisted:null,onDutyTeachers:null,onDutyRegistrars:null});
const denied=()=>Object.freeze({ok:false,scope:'formal-map-read-only',reason:'named-school-map-unverified',capacity:unknown()});
export function readNamedPrimarySchoolMappedCapacity(map){
 const school=schools[primarySchoolIndex];if(!map||!school||school.id!==primarySchoolPlot||school.stage!==0||school.city!==0)return denied();
 const space=workplaceSpace(map,school.id,1);
 if(!space||space.plotId!==school.id||space.city!==school.city||space.floor!==1||space.name!==school.name)return denied();
 const from={room:space.room,position:space.landing};
 const reachable=space.stations.filter(station=>['service','teacher','student','registration-staff','registration-guardian','lesson-guardian'].includes(station.key)&&!!workplaceRoute(map,{plotId:school.id,floor:1,from,target:station.id,others:[]}));
 if(!['service','teacher','student','registration-staff','registration-guardian','lesson-guardian'].every(key=>reachable.some(s=>s.key===key)))return denied();
 const seats=reachable.filter(s=>s.key==='student').length;
 const copy=a=>Array.isArray(a)?[...a]:null;
 return {ok:true,scope:'formal-map-read-only',formalEnrollment:false,school:{index:school.index,plotId:school.id,name:school.name,city:school.city,floor:space.floor,room:space.room,entrance:copy(space.entrance.position),approach:copy(space.entrance.approach)},
  mapped:{verifiedClassroomsLowerBound:1,verifiedSeatsLowerBound:seats,coverage:'one-verified-floor',reachableStations:reachable.map(s=>({key:s.key,position:copy(s.position)}))},
  capacity:unknown(),availability:'unknown-until-authoritative-school-roster-and-enrollment',notice:'地图至少存在所列座位；非学校总学位、在岗或已录取人数。只读，不接受入学、授课或退学操作。'};
}
export const primarySchoolCapacityPath='/api/world/world63/school-capacity';
export function createPrimarySchoolCapacityRead({authorize,readMap}={}){
 const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store',Vary:'Cookie','X-Content-Type-Options':'nosniff'}});
 return async request=>{
  const url=new URL(request.url);if(url.pathname!==primarySchoolCapacityPath||url.search||typeof authorize!=='function'||typeof readMap!=='function')return json({error:'学校容量只读入口未开放'},404);
  if(request.method!=='GET')return json({error:'学校容量仅供读取'},405);
  if(request.headers.get('X-Xile-Map-Mode')!=='national-63')return json({error:'地图模式不匹配'},403);
  try{const uid=await authorize(request);if(typeof uid!=='string'||!uid.trim())return json({error:'学校容量只读入口未开放'},404);const value=readNamedPrimarySchoolMappedCapacity(await readMap());return json(value,value.ok?200:503)}
  catch{return json({error:'学校地图容量待核验'},503)}
 };
}
