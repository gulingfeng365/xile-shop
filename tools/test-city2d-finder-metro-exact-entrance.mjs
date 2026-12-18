// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-finder-metro-exact-entrance.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,originY,width,column,row} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {placeBlock} from '../site/city2d-grid.js';
import {metro2Stops,installSilverMetro2Entrance} from '../site/city2d-corridors.js';
import {compilePhysicalBus,silverRightBus,silverRightRunAt} from '../site/city2d-physical-bus.js';
import {streetBusStandingPoint} from '../site/city2d-traffic.js';
import {walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {destinationAccess} from '../site/city2d-destination-search.js';

const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const solid=(x,y)=>!blocker('street',x,y,world,true);
const [silver,civic]=metro2Stops,p=installSilverMetro2Entrance(world,{name:silver},solid);
const [i,j]=placeBlock(0,60,4),center=world.at(i*width,originY(j)),silverTile=world.at(p[0],p[1]);
assert.equal(center.subway.name,civic);
const rawBus=compilePhysicalBus(world,silverRightBus);
const bus=silverRightRunAt(1,rawBus),foot=streetBusStandingPoint(bus);
assert.equal(bus.atStop,silver);assert.ok(Number.isFinite(walkingConnectionDistance(foot,{x:p[0],y:p[1]},{width:world.w,walkable:solid})));
const s=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const cut=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const tiles=Function('world','originY','width','column','row','nearestSeat','cityNames','metro2Stops',
 cut('const destinationTile=','function destinationEntries(')+'return tileDestinationEntries')(world,originY,width,column,row,()=>0,['喜乐城'],metro2Stops);
const stops=new Map([[silver,{name:silver,i:column(p[0]),j:row(p[1])}],[civic,{name:civic,i,j}]]);
const structured=Function('metro2Stops','transportStops','width','originY','transitPlatformPoint',
 'const rows=[];'+cut(' const existingRailStops=',' if(coastScope()')+'return rows')(metro2Stops,stops,width,originY,(q)=>{
  const tile=world.at(q.i*width,originY(q.j)),a=tile.stops['metro-'+tile.key];return {x:a[0],y:a[1]};
 });
const rows=[...structured,...tiles(silverTile).filter(q=>q.key==='door:metro-'+silverTile.key),
 ...tiles(center).filter(q=>q.key==='door:metro-'+center.key)];
assert.equal(rows.length,4);
const count={textContent:''},selected=[];let denied=null;
const select=Function('blockIndoorFinderRoute','resolveMapAccess','$','count','selectFormalDestination',
 cut(' const select=entry=>',' let shownMatches=')+'return select')(()=>false,(name,entry,{approximate})=>{
 const p=destinationAccess(entry,(x,y)=>!(denied?.[0]===x&&denied?.[1]===y)&&solid(x,y),{approximate});
 return p?{...p,name:name+(p.approximate?'（附近）':'')}:null
},()=>null,count,(name,point)=>selected.push({name,point}));
const confirmed=[];
for(const row of rows){
 denied=null;select(row);const door=row.point().slice(0,2);assert.deepEqual(selected.at(-1)?.point,door);
 assert.ok(row.exactMetroEntrance);assert.ok(destinationAccess(door,(x,y)=>!(x===door[0]&&y===door[1])&&solid(x,y),{approximate:true}));
 denied=door;const before=selected.length;select(row);assert.equal(selected.length,before);
 assert.match(count.textContent,/没有核对到可步行入口/);confirmed.push([row.key,door]);
}
const ord={key:'ordinary-target',name:'普通地图点',point:()=>denied};
select(ord);assert.ok(selected.at(-1).name.endsWith('（附近）'));
console.log(JSON.stringify({actualBus:bus.atStop,exactGates:confirmed,boarding:false}));
