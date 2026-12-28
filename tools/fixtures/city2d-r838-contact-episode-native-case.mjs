import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {coreI,coreJ} from '../../site/city2d-grid.js';
import {flows,roadVehicleFootprint,roadVehicleContact,createRoadContactEpisodes} from '../../site/city2d-traffic.js';
import {createRoadContactEpisodes as oldEpisodes} from '../../site/city2d-traffic-original.js';
const world=expand(region(simulate(0)),0,()=>{});
function actualContacts(){
 const out=[],used=new Set();
 for(let j=coreJ-15;j<=coreJ+15;j+=3)for(let i=coreI-15;i<=coreI+15;i+=3){
  const tile=world.at(i*width,originY(j));if(!tile||tile.network?.tunnel||tile.lake||tile.rural||tile.avenue)continue;
  for(let t=2000;t<=3000;t+=250){
   const car=flows(tile,t,undefined,new Set()).find(v=>!v.bus&&!used.has(v.route)&&v.axis===0&&Math.abs(Math.sin(v.angle))<.05);
   if(!car)continue;
   const b={...roadVehicleFootprint(car),route:car.route,kind:'car',level:'surface'};
   if(out.length&&Math.hypot(b.x-out.at(-1).b.x,b.y-out.at(-1).b.y)<1500)continue;
   const d=2*b.halfLength+4,from={...b,x:b.x-b.c*d,y:b.y-b.s*d,route:'player'},to={...from,x:from.x+b.c*8,y:from.y+b.s*8};
   assert.equal(roadVehicleContact([b],from,to),b,'actual car body swept contact');
   used.add(car.route);out.push({b,from,to});break
  }
 }
 assert.ok(out.length>=65,'65 distinct actual street actor contacts');return out
}
test('recover bounded local cue episodes after actual traversal far from unseen previous contacts',()=>{
 const contacts=actualContacts(),old=oldEpisodes(),fixed=createRoadContactEpisodes();let prior=0,current=0;
 for(const {b,from}of contacts){
  old.observe(from,[b]);fixed.observe(from,[b]);
  prior+=Number(old.enter(b)===true);current+=Number(fixed.enter(b)===true);
  assert.equal(fixed.enter(b),false,'continuous same contact never repeats');
 }
 assert.equal(prior,64,'old feedback exhausts at 64');assert.equal(current,contacts.length);
 console.log(JSON.stringify({actualUnique:contacts.length,oldCueCount:prior,newCueCount:current,unchangedSweptContact:true}));
});
test('nearby dropped sample does not arm same body; genuine visible separation still does',()=>{
 const {b,from}=actualContacts()[0],M=createRoadContactEpisodes();
 assert.equal(M.enter(b),true);M.observe(from,[]);assert.equal(M.enter(b),false,'single hidden frame');
 const away={...from,x:from.x-b.c*200,y:from.y-b.s*200};
 M.observe(away,[b]);assert.equal(M.enter(b),true,'actual same body physically separated');
 M.reset();assert.equal(M.enter(b),true,'existing vehicle-mode reset');
 console.log(JSON.stringify({singleMissingRetained:true,visibleSeparationRearms:true,vehicleReset:true}));
});
