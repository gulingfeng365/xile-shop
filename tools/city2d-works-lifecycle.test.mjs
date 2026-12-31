import {test as run} from 'node:test';
import assert from 'node:assert/strict';
import {national,coreX,coreY,streetTop,blockKey} from '../site/city2d-grid.js';
import {frontage,towns} from '../site/city2d-jobs.js';
import {inspect,options} from '../site/city2d-works.js';
import {flows} from '../site/city2d-traffic.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {act,create,advance} from '../development/society/model.mjs';

const test=national?run:run.skip;
const model=()=>expand(region(simulate(0)),0,()=>{});

test('reserved frontage stays unavailable for demolition or building requests',()=>{
 const world=model();
 for(let city=0;city<towns.length;city++)for(let n=0;n<648;n+=2){
  const {i,j}=frontage(city,n),block=inspect(world,i,j);
  assert.equal(block?.lots.length||0,0,`reserved city ${city}, frontage ${n}`)
 }
});

test('a completed closure removes only its paired vertical link and a later road project restores the same traffic route',()=>{
 const world=model(),s=create(0),spot={room:'street',x:coreX+160,y:coreY+200};
 const {i,j,key}=options(world,spot.x,spot.y,0).find(b=>b.road==='walk');
 const work=(kind,revision)=>act(s,'requester',{
  type:'works',op:'apply',i,j,kind,slot:4,revision
 },null,spot);
 const vertical=()=>{
  world.syncWorks(s.works);
  return flows(world.at(i*840,streetTop(j)),2000)
   .filter(vehicle=>vehicle.route.startsWith('v'))
   .map(vehicle=>vehicle.route)
 }
 const horizontal=()=>{
  world.syncWorks(s.works);
  return flows(world.at(i*840,streetTop(j)),2000)
   .filter(vehicle=>vehicle.route.startsWith('h'))
   .map(vehicle=>vehicle.route)
 }
 const originalVertical=vertical(),originalHorizontal=horizontal();
 assert.ok(originalVertical.length);
 assert.ok(originalHorizontal.length);

 assert.equal(work('walk',0),-90);
 advance(s,300000); // The request is picked up by the server scheduler.
 advance(s,900000); // The pedestrian closure is complete.
 world.syncWorks(s.works);
 assert.equal(world.at(i*840,streetTop(j)).network.closed,1);
 assert.equal(world.at(i*840,streetTop(j+1)).network.closed,-1);
 assert.deepEqual(vertical(),[]);
 assert.deepEqual(horizontal(),originalHorizontal);

 assert.equal(work('road',1),-180);
 advance(s,1500000); // Scheduling does not clear the closure early.
 assert.deepEqual(vertical(),[]);
 advance(s,2700000); // The road restoration is complete.
 assert.deepEqual(vertical(),originalVertical);
 assert.deepEqual(horizontal(),originalHorizontal);
 assert.equal(s.works[blockKey(i,j)+'-4'].phase,'done');
});
