import assert from 'node:assert/strict';
import test from 'node:test';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {avenues,rail,express} from '../site/city2d-corridors.js';
import {roadSignalGround,pedestrianRoadPlace,pedestrianWalkingPenalty,onRoad} from '../site/city2d-streets.js';
import {boulevard} from '../site/city2d-boulevard.js';

const world=expand(region(simulate(0)),0,()=>{});
function paint(tile){
 const marks=[],c=new Proxy({roundRect(x,y,w,h){if(this.fillStyle==='#f4edd2'&&w===20&&h===5.5)marks.push([x,y,w,h])}},{get:(obj,k)=>obj[k]??(()=>{})});
 boulevard(c,tile,true);return marks;
}
const counts={shifted:0,plain:0,bridge:0,affectedCities:new Set(),checks:0};
test('actual national avenue geometry: pedestrian crosswalk classification matches unchanged painted stripes',()=>{
 for(const avenue of avenues)for(let n=0;n<72;n++){
  const tile=world.at((avenue.left+n)*width,originY(avenue.j));
  if(!tile?.avenue)continue;
  const road=tile.avenue,shift=road.tram&&tile.network?.spine?roadSignalGround(tile).bars[0]-109:0;
  const kind=road.bridge?'bridge':shift?'shifted':'plain';
  // Exhaustively count the actual map; sample paint from every shifted
  // unbridged tile plus a bounded ordinary/bridge control per city.
  counts[kind]++;
  if(kind==='shifted')counts.affectedCities.add(road.city);
  if(kind!=='shifted'&&n!==0&&n!==1&&n!==4)continue;
  const marks=paint(tile),half=road.tram?rail.half:express.half;
  for(const d of [-1,1]){
   const x=420+d*(86+shift),old=420+d*86,y=rail.mid-half+5;
   const point=[tile.x+x,tile.y+y];
   if(road.bridge){assert.equal(marks.length,0,'no main crossing paint on footbridge tile');assert.notEqual(pedestrianRoadPlace(tile,...point),'zebra');continue}
   // First painted stripe sits on the motor lane and is not obscured by
   // the existing median. Capture the actual painter call, not a second
   // invented map measurement.
   assert.ok(marks.some(([u,v,w,h])=>u===x-10&&y>=v&&y<=v+h&&w===20),JSON.stringify({city:road.city,tile:tile.key,x,y,shift}));
   assert.equal(pedestrianRoadPlace(tile,...point),'zebra',JSON.stringify({city:road.city,tile:tile.key,x,y,shift,old}));
   assert.equal(pedestrianWalkingPenalty(tile,...point),.035);
   if(shift&&!road.edge)assert.equal(onRoad(tile,...point),true,'classification does not remove motor lane');
   if(shift){const phantom=[tile.x+old,tile.y+y];assert.notEqual(pedestrianRoadPlace(tile,...phantom),'zebra',JSON.stringify({city:road.city,tile:tile.key,phantom,shift}));}
   for(const o of [-12,12])assert.notEqual(pedestrianRoadPlace(tile,point[0]+o,point[1]),'zebra','do not widen crossing');
   counts.checks++;
  }
 }
 assert.ok(counts.shifted>0&&counts.affectedCities.size>0,'real generated shifted crossing not a mock tile');
 assert.ok(counts.plain>0&&counts.bridge>0&&counts.checks>0);
 console.log(JSON.stringify({...counts,affectedCities:counts.affectedCities.size}));
});
