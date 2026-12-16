// Offline measurement from the game modules, optionally with the raw logs of
// the three parallel browser drives. This tool never writes to the map.
import {readFileSync} from 'node:fs';
import {across,deep,north,speed,cruiseKmh,kilometres} from '../site/city2d-grid.js';
import {width,height,originY} from '../site/city2d-region.js';
import {mapCities,capitals} from '../site/city2d-cities.js';
import {wards} from '../site/city2d-atlas.js';

const round=n=>Number(n.toFixed(4));
const east=kilometres(across*width),south=kilometres(originY(deep)-originY(-north));
const cities=capitals.map(({i,j,city})=>{
 const zone=wards.filter(q=>q.city===city);
 const footprint=zone.length*12*12*kilometres(width)*kilometres(height);
 return {id:mapCities[city].id,name:mapCities[city].name,i,j,
  plannedBlocks:zone.length*144,plannedGridKm2:round(footprint)}
});
const pairs=[];
for(const a of cities)for(const b of cities){
 if(a===b)break;
 const dx=kilometres((a.i-b.i)*width),dy=kilometres(originY(a.j)-originY(b.j));
 const km=Math.hypot(dx,dy);
 pairs.push({from:b.name,to:a.name,straightKm:round(km),minimumWallMinutesAtCruise:round(60*km/cruiseKmh)})
}
const bounds={eastWestKm:round(east),northSouthKm:round(south),rectangleKm2:round(east*south),
 cruiseKmh,idealEastWestMinutes:round(across*width/speed/60)};
function audit(folder){
 const legs=Array.from({length:3},(_,i)=>{
  const log=readFileSync(folder+'/drive'+i+'.log','utf8');
  const rows=log.split('\n').filter(r=>/^\d+\.?(\d+)? \d+ /.test(r)).map(r=>r.split(' ').map(Number));
  if(!rows.length)throw Error('Missing positions for leg '+i);
  const start=rows[0][1],[seconds,end]=rows.at(-1);
  if(rows.some((r,n)=>n&&r[1]<rows[n-1][1]))throw Error('Unexpected reversal');
  return {start,end,seconds,loggedKm:round(kilometres(end-start)),passed:log.includes('Passed endurance')}
 });
 const units=legs.reduce((sum,l)=>sum+l.end-l.start,0);
 const unique=legs.reduce((sum,l,i)=>sum+l.end-Math.max(l.start,legs[i-1]?.end||0),0);
 return {legs,loggedKm:round(kilometres(units)),nonOverlappingKm:round(kilometres(unique)),
  note:'仅用日志采样点，扣除分段衔接的重复里程。平行驾驶耗时不能视为一次连续实跑。'}
}
console.log(JSON.stringify({bounds,cities,pairs,drive:process.argv[2]?audit(process.argv[2]):undefined},null,2));
