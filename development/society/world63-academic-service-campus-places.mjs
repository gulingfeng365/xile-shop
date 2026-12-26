// Map-side school adapter. The owner supplies the canonical workplace
// resolver, a server map, and a single approved course. Never make a new
// building, station, enrollment or employee from a school name.
import {schools,tracks} from '../../site/city2d-schools.js';
import {byDoor} from '../../site/city2d-development.js';
import {originY,width} from '../../site/city2d-region.js';
import {address} from '../../site/city2d-jobs.js';
import {roleCatalogForSector} from '../../site/city2d-occupation-catalog.js';
import {occupationRole} from './world63-occupation-roster.mjs';

const catalog=roleCatalogForSector(5);
const profiles={
 kindergarten:{title:'学前班',floor:1,staff:'class',role:'extra:kindergarten-teacher',minutes:30},
 primary:{title:'小学',floor:1,staff:'teacher',role:'extra:primary-teacher',minutes:40,stages:[0]},
 secondary:{title:'中学',floor:1,staff:'teacher',role:'extra:secondary-teacher',minutes:45,stages:[1,2]},
 university:{title:'大学授课',floor:2,staff:'service',role:'base:0',minutes:60},
 vocational:{title:'职业实训',floor:2,staff:'teacher',role:'extra:vocational-teacher',minutes:45,stages:[2,3]},
 research:{title:'科研实习',floor:2,staff:'service',role:'base:2',minutes:60,stages:[4,5]}
};
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===2&&b.length===2&&
 a.every((n,i)=>Number.isFinite(n)&&n===b[i]);
const at=(station,room)=>station?.room===room&&station.capacity===1&&
 station.id===room+'/'+station.key&&same(station.position,station.position);
export function campusVenue(map,workplaces,course){
 if(!map?.at||typeof workplaces?.workplaceSpace!=='function'||!Object.hasOwn(profiles,course?.kind))return null;
 const {kind,city,plotId,schoolIndex,major}=course;
 if(!Number.isInteger(city)||city<0||city>=63||typeof plotId!=='string')return null;
 const spec=profiles[kind],{floor,role}=spec,rule=occupationRole({sector:5},role,catalog);
 if(!rule)return null;
 let ref,school;
 if(spec.stages){
  school=Number.isInteger(schoolIndex)&&schools[schoolIndex];
  if(!school||school.id!==plotId||!spec.stages.includes(school.stage))return null;
  if(floor===2&&(!Number.isInteger(major)||!tracks[school.track]?.subjects.includes(major)))return null;
  ref=school;
 }else if(kind==='kindergarten'){
  // A community school is eligible only after completed construction and
  // separate preschool authorization. Vacant parcels have no class seats.
  if(course.preschoolApproved!==true||schoolIndex!=null)return null;
  ref=byDoor.get(plotId);
 }else{
  if(schoolIndex!=null)return null;
  ref=address(city,5);
 }
 if(!ref||ref.id!==plotId||ref.city!=null&&ref.city!==city)return null;
 const tile=map.at(ref.i*width,originY(ref.j)),lot=tile?.lots?.find(x=>x.plotId===plotId);
 if(lot?.use!=='education'||lot.closed||lot.site||lot.rebuilt||!tile.stops?.[plotId]||
  school&&lot.schoolIndex!==schoolIndex||kind==='kindergarten'&&lot.name!=='社区学堂')return null;
 const space=workplaces.workplaceSpace(map,plotId,floor),room=plotId+':'+floor;
 if(space?.scope!=='world63-workplace-v1'||space.sector!==5||space.city!==city||space.plotId!==plotId||
    space.room!==room||space.floor!==floor||space.entrance?.room!=='street'||space.formalPresence!==false||
    !Array.isArray(space.stations))return null;
 const staff=space.stations.find(s=>s.key===spec.staff),student=space.stations.find(s=>s.key==='student');
 if(!at(staff,room)||!at(student,room)||!staff.roles?.includes(role)||student.kind!=='visitor'||
    Math.hypot(...staff.position.map((n,i)=>n-student.position[i]))<18)return null;
 return {kind,city,plotId,room,floor,title:spec.title,venue:space.name,schoolIndex:school?.index??null,
  stage:school?.stage??null,major:floor===2&&school?major:null,minutes:spec.minutes,roleKey:role,teacherTitle:rule.title,
  entrance:space.entrance.position.slice(),staff:structuredClone(staff),student:structuredClone(student),
  simultaneousSeats:1,formalPresence:false};
}

// Return only the legal interior segments from the real 1F landing. The
// scene owner must first verify the street journey and the entrance. It is
// also solely responsible for advancing, collision checks and actual arrival.
export function campusIndoorRoute(map,workplaces,course,arrival,kind,others){
 if(!['staff','student'].includes(kind)||typeof workplaces?.workplaceRoute!=='function'||!Array.isArray(others))return null;
 const place=campusVenue(map,workplaces,course);
 if(!place)return null;
 const {plotId,floor}=place,paths=[];
 let pose=arrival;
 for(let level=1;level<=floor;level++){
  const space=workplaces.workplaceSpace(map,plotId,level);
  if(!space||pose?.room!==space.room||!same(pose.position,space.landing))return null;
  const target=level<floor?'stairs':place[kind].id;
  const walk=workplaces.workplaceRoute(map,{plotId,floor:level,from:pose,target,others});
  if(!walk||walk.room!==pose.room||!same(walk.pts?.[0],pose.position)||
     !same(walk.pts.at(-1),level<floor?space.stairs:place[kind].position)||!(walk.distance>0))return null;
  paths.push(walk);
  if(level<floor){
   const next=workplaces.workplaceSpace(map,plotId,level+1);
   if(!next)return null;
   pose={room:next.room,position:next.landing};
  }
 }
 return paths;
}
