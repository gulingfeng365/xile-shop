// Read-only diagnostic; the old model route is not a new operated service.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {measuredTile,combineRebuildDistricts} from '../site/city2d-rebuild-world.js';
import {streetRow} from '../site/city2d-grid.js';
import {roadVehicleFootprint,replayRoadLevel} from '../site/city2d-traffic.js';
import {clearDriveHull} from '../site/city2d-drive-ground.js';
import {onRoad} from '../site/city2d-streets.js';
import {crosstown} from '../site/city2d-crosstown.js';
import {federalAvenueBus} from '../site/city2d-federal-bus.js';
const file=process.env.XILE_ACTUAL_YX_DISTRICT;assert.ok(file,'original complete signed source is required');
const bytes=await readFile(file),digest=createHash('sha256').update(bytes).digest('hex');
assert.equal(digest,'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
const host=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const begin=host.indexOf('function cityBusBook(groups)'),end=host.indexOf('\nfunction continueCityBus',begin);
assert.ok(begin>=0&&end>begin,'exact existing original host catalogue builder');
const cityBusBook=Function(host.slice(begin,end)+';return cityBusBook')();
const old=cityBusBook([federalAvenueBus]),book=crosstown(old,new Map());
const entry=book.book.numbers.get('0|1');assert.equal(entry.id,'ct329/0|1');
const area=combineRebuildDistricts([openDistrict(JSON.parse(bytes))]);
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{},false,book.fringe));
const ground=streetGround(area,native),cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){
 const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;
 if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}
 return cache.get(k)
}});
const result=[];
for(const l of entry.legs){
 const a=entry.stops.find(p=>p.name===l.from),b=entry.stops.find(p=>p.name===l.to);
 if(!a||!b||Math.min(a.i,b.i)>9406||Math.max(a.i,b.i)<9400)continue;
 const clock=book.next(0,l.key,l.from);let total=0,offroad=0,fullbad=0,visibleOffroad=0,first=null;
 for(let t=Math.max(0,clock);t<Math.max(0,clock)+180000;t+=100){
  const v=book.at(world,t,l.key);if(!v||Math.floor(v.x/840)<9399||Math.floor(v.x/840)>9408)continue;
  const body=roadVehicleFootprint(v),tile=world.at(v.x,v.y);total++;
  const road=onRoad(tile,v.x,v.y),hull=clearDriveHull(world,[body.halfLength,body.halfWidth],body.x,body.y,v.angle);
  if(!road)offroad++;if(!hull)fullbad++;
  if(!road&&book.nearby(world,t,v.x,v.y).some(q=>q.route===v.route))visibleOffroad++;
  if(!first&&(!road||!hull))first={t,x:v.x,y:v.y,angle:v.angle,level:replayRoadLevel(world,v),tile:{i:tile.x/840,j:streetRow(tile.y),rebuild:!!tile.rebuild},road,hull};
 }
 result.push({key:l.key,a:a.i,b:b.i,total,offroad,fullbad,visibleOffroad,first});
}
console.log(JSON.stringify({digest,scope:'isolated signed map and actual model route only, not formal boarding or vehicles',result},null,2));
