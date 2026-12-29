// Eligibility within this game mode only. The caller authenticates the
// enclosing private owner record and checks current service conflicts.
// A completed lesson never grants a real licence, a post or a wage.
import {sameRevision} from '../../../../site/city2d-map-contract.js';
import {airPin} from '../../../../site/city2d-rebuild-air-sites.js';

const titles=Object.freeze({
  captain:'机长','first-officer':'副驾驶',cabin:'空乘',ground:'地勤'
});
export const airRoles=Object.freeze(Object.keys(titles));
const count=x=>Number.isSafeInteger(x)&&x>=0;
export function crewProgress(){
  return Object.fromEntries(airRoles.map(role=>[role,{lessons:0,duties:0}]));
}
export function validCrewProgress(q){
  return !!q&&airRoles.every(role=>count(q[role]?.lessons)&&count(q[role]?.duties)&&
    (!q[role].duties||q[role].lessons))&&(!q.captain.lessons||q['first-officer'].lessons>0);
}
function signedProgress(record){
  try{
    if(record?.format==='xl-air-v1'&&count(record.seq)&&record.seq>0&&
      sameRevision(record.pin,airPin)&&validCrewProgress(record.log?.crew))return record.log.crew;
  }catch{}
  return crewProgress();
}
export function airQualifications(record){
  const rows=signedProgress(record);
  return Object.fromEntries(airRoles.map(role=>{
    const {lessons,duties}=rows[role];
    const qualified=lessons>0&&(role!=='captain'||rows['first-officer'].lessons>0);
    return [role,{role,label:titles[role],lessons,duties,qualified}];
  }));
}
export function mayServe(record,role){
  return airRoles.includes(role)&&airQualifications(record)[role].qualified;
}
