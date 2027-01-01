// Run: CITY_NATIONAL=1 node --test tools/city2d-signed-parked-contact-identity.test.mjs
// Existing signed map, existing street fleet and time samples, isolated subject.
// No formal character, movement or injury writes.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {openMapSnapshot} from '../site/city2d-map-reader.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {streetRow} from '../site/city2d-grid.js';
import {roadVehicleFootprint,replayRoadLevel,roadVehicleContact,createRoadContactEpisodes,stationaryRoadOverlap} from '../site/city2d-traffic.js';

const dir=process.env.XILE_REAL_WINDOW_MAP??fileURLToPath(new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url));
const read=p=>fs.readFileSync(path.join(dir,p)),hash=b=>createHash('sha256').update(b).digest('hex');
const pin=JSON.parse(read('pin.json')),manifest=JSON.parse(read('manifest.json')),bytes=read('districts/YD-XL-XLC-YX.json');
assert.equal(hash(bytes),manifest.districts.find(x=>x.id==='YD-XL-XLC-YX').digest);
const snapshot=await openMapSnapshot({pin,read,acceptCandidate:true});
const area=combineRebuildDistricts([openDistrict(JSON.parse(bytes))]),base=nativeProjection(snapshot).streets(expand(region(simulate(0)),0,()=>{})),ground=streetGround(area,base);
const world=Object.assign(Object.create(base),{at(x,y){const i=Math.floor(x/840),j=streetRow(y),q=ground.lookup(i,j);return q.changed?measuredTile(ground,area,i,j):q.tile;}});
import {sampleNpcStreetMobility,isSpecialStreetShape} from '../site/city2d-npc-street-mobility.js';
import {parkingBays} from '../site/city2d-streets.js';
import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {rail,express} from '../site/city2d-corridors.js';
import {arterialHalf} from '../site/city2d-network.js';
const host=fs.readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8'),start=host.indexOf('function portalRoadPeers('),end=host.indexOf('function stopOnVehicleContact(',start);
assert.ok(start>=0&&end>start);
const source=host.slice(start,end);
const body=v=>({...roadVehicleFootprint(v),kind:'car',level:replayRoadLevel(world,v),route:v.route,parked:!!(v.parked||v.selfParked),selfParked:!!v.selfParked,depotKey:v.depotKey});
const driver=(x,y,angle)=>body({x,y,angle,style:'sedan'});
const examples=[];
for(const [i,j,key] of [[9399,11573,241073416],[9399,11577,241156732],[9399,11581,241240048],[9402,11568,240969274],[9402,11569,240990103],[9402,11575,241115077]]){
 const tile=world.at(streetX(i),streetY(j));
 if(!tile||tile.rebuild||tile.key!==key||!parkingBays(tile).length)continue;
 for(const ms of [0,2500,5000,7500,10000]){
  const scope={},cars=sampleNpcStreetMobility({tiles:[tile],crowd:[],ms,carClock:ms,continuityScope:scope}).cars;
  const v=cars.find(q=>q.selfParked&&q.npcOwned&&q.route==='npc-car-'+key);if(!v)continue;
  if(!parkingBays(tile).some(p=>tile.x+p.x===v.x&&tile.y+p.y===v.y))continue;
  const obstacle=body({...v,style:v.shape,angle:v.heading});
  for(const h of [0,Math.PI/2,Math.PI,-Math.PI/2]){
   const c=Math.cos(h),n=Math.sin(h),probe=driver(v.x,v.y,h),extent=Math.abs(obstacle.c*c+obstacle.s*n)*obstacle.halfLength+Math.abs(-obstacle.s*c+obstacle.c*n)*obstacle.halfWidth;
   const d=probe.halfLength+extent+1,from=driver(v.x-c*d,v.y-n*d,h),to=driver(v.x-c*(d-4),v.y-n*(d-4),h),back=driver(v.x-c*(d+12),v.y-n*(d+12),h);
   const model=[from.halfLength,from.halfWidth],clear=(x,y,a)=>clearDriveHull(world,model,x,y,a);
   if(from.level!=='surface'||to.level!=='surface'||obstacle.level!=='surface'||!clear(from.x,from.y,h)||!clear(to.x,to.y,h)||!clear(back.x,back.y,h)||!sweptDriveGround({x:from.x,y:from.y,heading:h},{x:to.x,y:to.y,heading:h},clear))continue;
   if(stationaryRoadOverlap(from,obstacle)||!stationaryRoadOverlap(to,obstacle)||roadVehicleContact([obstacle],from,to)!==obstacle)continue;
   examples.push({i,j,key,ms,v,from,to,back,obstacle});break;
  }
  if(examples.at(-1)?.key===key)break;
 }
}
assert.ok(examples.length>=2,'at least two retained real signed native parking actors with geometry-clear legal approach');
function contact(from,to,roads,{registration=null,street=null,walkers=[],episode=createRoadContactEpisodes()}={}){
 const f=Function('rail','express','arterialHalf','world','world63OwnerPlay','roadBodies','roadWalkers','driverBody','x','y','bodyYaw','drivingRegistered','hijackedCar','isSpecialStreetShape','drivenStreetStyle','roadContactEpisodes','roadVehicleContact',source+';return carContactAt')(
 rail,express,arterialHalf,world,true,roads,walkers,driver,from.x,from.y,Math.atan2(from.s,from.c),registration,street,isSpecialStreetShape,()=> 'sedan',episode,roadVehicleContact);
 return f(to.x,to.y,Math.atan2(to.s,to.c));
}
for(const {v,from,to,back,obstacle,key} of examples)test('actual signed parked civilian '+v.route+' remains solid and permits legal backing separation',()=>{
 const snapshot=JSON.stringify(obstacle);
 assert.equal(contact(from,to,[obstacle]),obstacle,'other NPC parked car is not the currently driven car');
 assert.equal(contact(from,back,[obstacle]),null);assert.equal(JSON.stringify(obstacle),snapshot);
 const unrelatedRescue={...obstacle,route:undefined,depotKey:undefined};
 assert.equal(contact(from,to,[unrelatedRescue]),unrelatedRescue,'keyless other visible stationary civilian body stays solid');
});
test('only exact already-driven identity is excluded, not another registered car, parked car or route',()=>{
 const {from,to,obstacle}=examples[0],owned={...obstacle,depotKey:'test-current-title'},other={...obstacle,depotKey:'test-other-title'};
 assert.equal(contact(from,to,[owned],{registration:'test-current-title'}),null);
 assert.equal(contact(from,to,[other],{registration:'test-current-title'}),other);
 assert.equal(contact(from,to,[obstacle],{street:{route:obstacle.route,parked:false}}),null);
 assert.equal(contact(from,to,[obstacle],{street:{route:obstacle.route+'-different',parked:false}}),obstacle);
 assert.equal(contact(from,to,[obstacle],{street:{route:obstacle.route,parked:true}}),obstacle);
 assert.equal(contact(from,to,[obstacle],{registration:'test-current-title',street:{route:obstacle.route,parked:false}}),obstacle);
});
test('a current same-title stale paint is removed from contact tracking and unrelated physical vehicle/foot stays authoritative',()=>{
 const {from,to,obstacle}=examples[0],seen=[],episode={observe(_f,b){seen.push(b)}},owned={...obstacle,depotKey:'test-current-title'},other={...obstacle,depotKey:'test-other-title'};
 assert.equal(contact(from,to,[owned,other],{registration:'test-current-title',episode}),other);
 assert.equal(seen[0].includes(owned),false);assert.equal(seen[0].includes(other),true);
 const foot={...obstacle,halfLength:8,halfWidth:8,x:to.x,y:to.y,kind:'pedestrian'};assert.equal(contact(from,to,[owned],{registration:'test-current-title',walkers:[foot]}),foot);
});
console.log(JSON.stringify({signedPin:pin.revision,district:'YD-XL-XLC-YX',actualParkedActors:examples.map(q=>({tile:[q.i,q.j],route:q.v.route,shape:q.v.shape,at:q.ms,park:[q.v.x,q.v.y]}))}));
