// Read-only place layer. Statistics describe fitted capacity and the
// directory of physical employers, never attendance, hiring or vacancies.
import {metre,pixelsPerKm} from './city2d-grid.js';
import {districtAtKm} from './city2d-district-infill-geography.js';
import {territories} from './city2d-territories.js';
import {rows,pin,radiusM} from './city2d-rebuild-place-centre-data.js';

const names=new Map(territories.map(t=>[t.id,t]));
const expected=Object.keys(pin);
const none=Object.freeze([]);
// Game planning thresholds. They inform the label, not legal zoning.
export const businessCriteria=Object.freeze({
  radiusM,
  central:Object.freeze({offices:10,workstations:1500,title:'中央商务区'}),
  urban:Object.freeze({offices:5,workstations:700,title:'城市商务中心'}),
  local:Object.freeze({title:'商办街区'})
});
export function businessTitle(stats){
  const {central,urban,local}=businessCriteria;
  for(const q of [central,urban])if(stats.offices>=q.offices&&stats.workstations>=q.workstations)return q.title;
  return local.title;
}
function describe([id,district,x,y,street,stats,nearby]){
  const city=names.get(district).parentId,cityName=names.get(city).name;
  const {workstations,offices,retail,banks,industry,research,logistics,malls,hotels,jobSectors}=stats;
  const title=businessTitle(stats);
  const uses=[banks&&'银行 '+banks+' 处',malls&&'商场 '+malls+' 处',retail&&'零售 '+retail+' 处',
    industry&&'制造厂 '+industry+' 处',research&&'高校及科研楼 '+research+' 处',
    logistics&&'货运 '+logistics+' 处',hotels&&'旅宿 '+hotels+' 处'].filter(Boolean);
  const label=cityName+' · '+street+title;
  const detail='半径 '+radiusM+' 米 · 办公楼 '+offices+' 栋 · 商务工位 '+workstations+' 个 · '+uses.slice(0,2).join(' · ');
  return Object.freeze({id,district,city,cityName,districtName:names.get(district).name,
    point:Object.freeze([x,y]),radiusM,street,stats,nearby,title,label,detail,kind:'business',
    status:'岗位涉及'+jobSectors+'。工位按建筑配置统计，招聘和在岗情况以用人单位为准。'});
}
const centres=Object.freeze(rows.map(describe));
const measuredRadius=radiusM*metre;

// Exact pin only. A different revision may have changed a frontage, moved
// a station, or changed the mix of offices around an otherwise familiar id.
export function businessCentres(current){
  return current&&expected.every(k=>current[k]===pin[k])?centres:none;
}
export function businessAt(current,point){
  if(!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite))return null;
  const [x,y]=point;
  for(const c of businessCentres(current)){
    const dx=c.point[0]-x,dy=c.point[1]-y;
    if(dx*dx+dy*dy<=measuredRadius*measuredRadius&&districtAtKm([x/pixelsPerKm,y/pixelsPerKm])===c.district)
      return c;
  }
  return null;
}
