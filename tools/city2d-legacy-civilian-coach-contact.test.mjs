// Test the separately packed old-map owner's actual contact function,
// with unchanged identical SAT helpers and real original native street fleet.
// CITY_NATIONAL=1 node --test this. No formal player actions or data writes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {coreI,coreJ} from '../site/city2d-grid.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {roadVehicleFootprint,roadVehicleContact,flows,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {clearDriveHull} from '../site/city2d-drive-ground.js';
import {onRoad} from '../site/city2d-streets.js';

const fixture=JSON.parse(fs.readFileSync(new URL('../development/world63-legacy-civilian-coach-contact-packed-patch.json',import.meta.url),'utf8'));
const [old,next]=fixture.legacyTraffic[0];
const make=s=>Function(fixture.helpers+'\n'+s.replace('export ','')+'\nreturn roadVehicleContact;')();
const original=make(old),candidate=make(next);
const world=expand(region(simulate(0)),0,()=>{});
function roadExamples(){
 const rows=[];
 for(let j=coreJ-7;j<=coreJ+7;j++)for(let i=coreI-7;i<=coreI+7;i++){
  const tile=world.at(streetX(i),streetY(j));
  if(!tile?.fourLane||tile.lake||tile.network?.tunnel||tile.avenue||tile.rural)continue;
  for(let t=0;t<15000;t+=200){
   const raw=flows(tile,t,undefined,new Set([tile.key]));
   for(const q of raw){
    if(!q.bus||!q.route||Math.abs(Math.sin(q.angle))>.05)continue;
    const bus={...roadVehicleFootprint(q),kind:'bus',route:q.route,level:'surface'};
    const npcRoute=raw.find(v=>!v.bus&&v.axis===q.axis&&v.route)?.route;
    if(bus.halfLength<90||!npcRoute)continue;
    const c=bus.c,s=bus.s;
    for(const side of [rows.length===0?-1:1]){
     const car=(u,v,route)=>({...roadVehicleFootprint({x:bus.x+u*c-v*side*s,y:bus.y+u*s+v*side*c,angle:q.angle,shape:'compact'}),kind:'car',route,level:'surface'});
     const from=car(120,46),far=car(160,-55),overlap=car(160,-46.5),out=car(118,50),all=[bus,from,far,overlap,out];
     const valid=b=>onRoad(world.at(b.x,b.y),b.x,b.y)&&clearDriveHull(world,[b.halfLength,b.halfWidth],b.x,b.y,Math.atan2(b.s,b.c));
     if(!all.every(valid)||!stationaryRoadOverlap(from,bus)||stationaryRoadOverlap(far,bus))continue;
     rows.push({tile:[i,j],phase:t,side,q,bus,car,from,far,overlap,out,npcRoute});
     break;
    }
    if(rows.at(-1)?.tile[0]===i&&rows.at(-1)?.tile[1]===j)break;
   }
   if(rows.at(-1)?.tile[0]===i&&rows.at(-1)?.tile[1]===j)break;
  }
  if(rows.length===2)return rows;
 }
 throw Error('two real old-map four-lane coach/legal compact poses unavailable');
}
const selected=roadExamples();assert.deepEqual(selected.map(r=>r.side),[-1,1]);
for(const f of selected)test('actual existing old-map coach '+f.q.route+' blocks opposite-face crossing, permits true contacted-side separation',()=>{
 assert.equal(candidate([f.bus],f.from,f.far,{ordinaryCoachSeparation:true}),f.bus);
 assert.equal(candidate([f.bus],f.from,f.overlap,{ordinaryCoachSeparation:true}),f.bus);
 assert.equal(candidate([f.bus],f.from,f.out,{ordinaryCoachSeparation:true}),null);
 assert.equal(roadVehicleContact([f.bus],f.from,f.far),f.bus);
 assert.equal(roadVehicleContact([f.bus],f.from,f.out),null);
 assert.equal(original([f.bus],f.from,f.far),null,'actual previous old algorithm crossed far face');
 assert.equal(original([f.bus],f.from,f.out),f.bus,'actual previous old algorithm blocked valid near-side separation');
 console.log(JSON.stringify({tile:f.tile,route:f.q.route,phase:f.phase,coachHalfLength:f.bus.halfLength,coachHalfWidth:f.bus.halfWidth,side:f.side,oldFarSideAllowed:true,oldNearSideBlocked:true}));
});
for(const f of selected)test('already existing ordinary NPC car route, manual civil option, other classes and different levels retain their scope',()=>{
 const from={...f.from,route:f.npcRoute},far={...f.far,route:from.route},out={...f.out,route:from.route};
 assert.equal(candidate([f.bus],from,far),f.bus);
 assert.equal(candidate([f.bus],from,out),null);
 // An unlabelled/noncivil caller is intentionally not changed. Actual old
 // host passes the option only for an ordinary civilian driver.
 for(const to of [f.far,f.overlap,f.out])assert.equal(candidate([f.bus],f.from,to),original([f.bus],f.from,to));
 const other={...f.bus,kind:'car'};
 for(const to of [f.far,f.overlap,f.out])assert.equal(candidate([other],f.from,to,{ordinaryCoachSeparation:true}),original([other],f.from,to));
 assert.equal(candidate([{...f.bus,level:'underpass'}],f.from,f.far,{ordinaryCoachSeparation:true}),null);
});
