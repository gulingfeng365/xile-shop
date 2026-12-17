import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {land} from '../site/city2d-nation-data.js';
import {inland,project} from '../site/city2d-nation.js';
import {coastFerryStops,createCoastFerry,coastDeck,coastFerryWater,paintCoastFerry} from '../site/city2d-coast-ferry.js';
assert.equal(process.env.CITY_NATIONAL,'1');
test('real northern coastline: dry road, continuous short pier, water travel and opposite pier',()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 const ferry=createCoastFerry(world);
 assert.ok(ferry);
 const [a,b]=coastFerryStops;
 assert.ok(ferry.result.legs[0][0].length/24000>.15&&ferry.result.legs[0][0].length/24000<.17);
 assert.ok(inland(...project(a.x,a.landY))&&inland(...project(b.x,b.landY)));
 for(const s of [a,b])for(let y=s.landY;y>=s.endY;y--)assert.ok(ferry.walkable(s.x,y));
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
 assert.ok(drawn.some(([x,y,w])=>x===a.x-16&&y===a.endY&&w===32));
 assert.ok(drawn.some(([x,y,w])=>x===b.x-16&&y===b.endY&&w===32));
});
