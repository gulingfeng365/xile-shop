// CITY_NATIONAL=1 node --test tools/city2d-legacy-parked-contact-identity.test.mjs
// Real existing old-world public map, original deployed legacy NPC mobility,
// actual bay positions and actual legacy contact handler. No formal actor data.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {coreI,coreJ} from '../site/city2d-grid.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {parkingBays,onRoad} from '../site/city2d-streets.js';

const manifest=JSON.parse(fs.readFileSync(new URL('../development/world63-legacy-civilian-parked-contact-packed-patch.json',import.meta.url),'utf8'));
const oldModule=manifest.legacyNpcMobility.source;
assert.equal(createHash('sha256').update(oldModule).digest('hex'),manifest.legacyNpcMobility.hash,'actual public original legacy mobility bytes');
const linked=oldModule.replace(/from '\.\/([^']+)'/g,(_m,name)=>"from '"+new URL('../site/'+name,import.meta.url).href+"'");
const {sampleNpcStreetMobility,isSpecialStreetShape}=await import('data:text/javascript;base64,'+Buffer.from(linked).toString('base64'));
const roadVehicleContact=Function(manifest.helpers+'\n'+manifest.existingLegacyCoachFunction.replace('export ','')+';return roadVehicleContact')();
const [before,after]=manifest.legacyHost[0],world=expand(region(simulate(0)),0,()=>{});
const body=v=>({...roadVehicleFootprint(v),kind:'car',level:'surface',route:v.route,parked:!!(v.parked||v.selfParked),selfParked:!!v.selfParked,depotKey:v.depotKey});
const driver=(x,y,angle)=>body({x,y,angle,style:'sedan'});
const examples=[];
for(let j=coreJ-8;j<=coreJ+8;j++)for(let i=coreI-8;i<=coreI+8;i++){
 const tile=world.at(streetX(i),streetY(j));
 if(!tile||tile.lake||tile.avenue||tile.network?.tunnel||!parkingBays(tile).length)continue;
 for(const ms of [0,2500,5000,7500,10000,12500,15000]){
  const cars=sampleNpcStreetMobility({tiles:[tile],crowd:[],ms}).cars;
  const v=cars.find(q=>q.selfParked&&q.npcOwned&&q.route==='npc-car-'+tile.key);if(!v)continue;
  if(!parkingBays(tile).some(p=>tile.x+p.x===v.x&&tile.y+p.y===v.y))continue;
  const obstacle=body({...v,style:v.shape,angle:v.heading});
  for(const h of [0,Math.PI/2,Math.PI,-Math.PI/2]){
   const c=Math.cos(h),s=Math.sin(h),probe=driver(v.x,v.y,h),extent=Math.abs(obstacle.c*c+obstacle.s*s)*obstacle.halfLength+Math.abs(-obstacle.s*c+obstacle.c*s)*obstacle.halfWidth;
   const d=probe.halfLength+extent+1,from=driver(v.x-c*d,v.y-s*d,h),to=driver(v.x-c*(d-4),v.y-s*(d-4),h),back=driver(v.x-c*(d+12),v.y-s*(d+12),h);
   const model=[from.halfLength,from.halfWidth],clear=(x,y,a)=>clearDriveHull(world,model,x,y,a);
   if(!clear(from.x,from.y,h)||!clear(to.x,to.y,h)||!clear(back.x,back.y,h)||!sweptDriveGround({x:from.x,y:from.y,heading:h},{x:to.x,y:to.y,heading:h},clear))continue;
   if(stationaryRoadOverlap(from,obstacle)||!stationaryRoadOverlap(to,obstacle)||roadVehicleContact([obstacle],from,to)!==obstacle)continue;
   examples.push({i,j,key:tile.key,ms,v,from,to,back,obstacle});break;
  }
  if(examples.at(-1)?.key===tile.key)break;
 }
 if(examples.length===4)break;
}
assert.ok(examples.length>=2,'original actual old NPC parking module produced at least two real legally reachable parked cars, not fallback vehicle samples');

function contact(source,from,to,roads,{registration=null,street=null,style='sedan',walkers=[],episode={observe(){}}}={}){
 const fn=Function('world63OwnerPlay','roadBodies','roadWalkers','driverBody','x','y','bodyYaw','drivingRegistered','hijackedCar','isSpecialStreetShape','drivenStreetStyle','roadContactEpisodes','roadVehicleContact',source+';return carContactAt')(
 true,roads,walkers,driver,from.x,from.y,Math.atan2(from.s,from.c),registration,street,isSpecialStreetShape,()=>style,episode,roadVehicleContact);
 return fn(to.x,to.y,Math.atan2(to.s,to.c));
}
for(const {v,from,to,back,obstacle,i,j,ms} of examples.slice(0,4))test('actual old-map parked '+v.route+' is not the ordinary driver’s own car',()=>{
 const state=JSON.stringify(obstacle);
 assert.equal(contact(before,from,to,[obstacle]),null,'actual old global selfParked ignore wrongly passes a true parked NPC');
 assert.equal(contact(after,from,to,[obstacle]),obstacle,'new exact identity only ignores this driver’s own previously rendered car');
 assert.equal(contact(after,from,back,[obstacle]),null);assert.equal(JSON.stringify(obstacle),state);
 const unkeyed={...obstacle,route:undefined,depotKey:undefined};
 assert.equal(contact(after,from,to,[unkeyed]),unkeyed,'other keyless parked physical body solid');
 console.log(JSON.stringify({tile:[i,j],phase:ms,route:v.route,shape:v.shape,position:[v.x,v.y],oldPassedOtherParked:true,newStopped:true}));
});
test('same genuine current title or selected active route alone is ignored, all other parked and pedestrian bodies stay protected',()=>{
 const {from,to,obstacle}=examples[0],owned={...obstacle,depotKey:'isolated-current-title'},other={...obstacle,depotKey:'isolated-other-title'};
 assert.equal(contact(after,from,to,[owned],{registration:'isolated-current-title'}),null);
 // Preserve the original noncivil branch exactly; this patch grants no
 // new behavior there, and changes only ordinary civilian identity filtering.
 assert.equal(contact(after,from,to,[obstacle],{registration:'combat:scope-only'}),contact(before,from,to,[obstacle],{registration:'combat:scope-only'}));
 assert.equal(contact(after,from,to,[other],{registration:'isolated-current-title'}),other);
 assert.equal(contact(after,from,to,[obstacle],{street:{route:obstacle.route,parked:false}}),null);
 assert.equal(contact(after,from,to,[obstacle],{street:{route:obstacle.route+'-other',parked:false}}),obstacle);
 assert.equal(contact(after,from,to,[obstacle],{street:{route:obstacle.route,parked:true}}),obstacle);
 assert.equal(contact(after,from,to,[obstacle],{registration:'isolated-current-title',street:{route:obstacle.route,parked:false}}),obstacle);
 const seen=[],episode={observe(_a,b){seen.push(b)}};
 assert.equal(contact(after,from,to,[owned,other],{registration:'isolated-current-title',episode}),other);
 assert.equal(seen[0].includes(owned),false);assert.equal(seen[0].includes(other),true);
 const foot={...obstacle,halfLength:8,halfWidth:8,x:to.x,y:to.y,kind:'pedestrian'};
 assert.equal(contact(after,from,to,[owned],{registration:'isolated-current-title',walkers:[foot]}),foot);
});
