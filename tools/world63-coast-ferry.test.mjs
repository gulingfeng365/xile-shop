import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {land} from '../site/city2d-nation-data.js';
import {inland,project} from '../site/city2d-nation.js';
import {coastFerryStops,createCoastFerry,coastDeck,coastFerryWater,paintCoastFerry} from '../site/city2d-coast-ferry.js';
import {coastPortDeckRects} from '../site/city2d-coast-port-access.js';
assert.equal(process.env.CITY_NATIONAL,'1');
test('real northern coastline: dry road, continuous short pier, water travel and opposite pier',()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 const ferry=createCoastFerry(world);
 assert.ok(ferry);
 const [a,b]=coastFerryStops;
 assert.ok(ferry.result.legs[0][0].length/24000>.15&&ferry.result.legs[0][0].length/24000<.17);
 assert.ok(inland(...project(a.x,a.landY))&&inland(...project(b.x,b.landY)));
 for(const s of [a,b]){
  const path=ferry.portAccess(s.name);assert.deepEqual(path[0],[s.x,s.landY]);assert.deepEqual(path.at(-1),[s.x,s.endY]);
  for(let i=1;i<path.length;i++){
   const [u,v]=path[i-1],[x,y]=path[i],n=Math.ceil(Math.hypot(x-u,y-v)/2);
   for(let j=0;j<=n;j++)assert.ok(ferry.walkable(u+(x-u)*j/n,v+(y-v)*j/n));
  }
 }
 for(const s of [a,b]){
  assert.ok(coastDeck(s.x,s.endY)&&coastFerryWater(s.x,s.berthY));
  assert.ok(!ferry.walkable(s.x,s.berthY));
 }
 const left=ferry.at(0),travelling=ferry.at(14000),right=ferry.at(10001+ferry.result.duration[0]);
 assert.equal(left.atPort,a.name);assert.equal(travelling.atPort,null);assert.equal(right.atPort,b.name);
 assert.equal(ferry.canBoard(left,[a.x,a.landY],true,true),false);
 assert.equal(ferry.canBoard(left,[a.x,a.endY],true,true),true);
 assert.equal(ferry.canBoard(left,[a.x,a.endY],false,true),false);
 assert.equal(ferry.canBoard(left,[a.x,a.endY],true,false),false);
 assert.equal(ferry.canBoard(travelling,[a.x,a.endY],true,true),false);
 const drawn=[];
 const ctx=new Proxy({fillRect:(...args)=>drawn.push(args)},{get:(o,k)=>o[k]??(()=>{})});
 paintCoastFerry(ctx,{left:a.x-400,right:b.x+400,top:a.y-500,bottom:a.y+500});
 for(const s of [a,b])for(const [x,y,w,h] of coastPortDeckRects(s))
  assert.ok(drawn.some(q=>q[0]===x&&q[1]===y&&q[2]===w&&q[3]===h));
});
