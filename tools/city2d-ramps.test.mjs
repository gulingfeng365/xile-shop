import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {rail,express,avenues} from '../site/city2d-corridors.js';
import {spines,arterialHalf,rampPlan,rampPoint} from '../site/city2d-network.js';
import {vehiclePose} from '../site/city2d-vehicles.js';
import {onRoad} from '../site/city2d-streets.js';

test('All interchange approaches reach the right lane, without entering the tunnel wall or a building',()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 let count=0;
 for(const {i,city} of spines){
  const row=avenues.find(a=>!a.tram&&a.city===city).j;
  const tile=world.at(i*width,originY(row));
  for(const vertical of [true,false])for(const d of [-1,1]){
   const u=vertical?-24*d:-400*d,v=vertical?-450*d:express.lanes[1]*d;
   const plan=rampPlan(tile,tile.x+420+u,tile.y+rail.mid+v,vertical?d*Math.PI/2:d===1?0:Math.PI);
   assert.ok(plan);
   for(let j=0;j<=150;j++){
    const [x,y]=rampPoint(plan,j/150*plan.length);
    const dx=x-tile.x,dy=y-tile.y;
    assert.ok(onRoad(tile,x,y),[i,dx,dy]);
    assert.ok(Math.abs(dx-420)>arterialHalf||Math.abs(dy-rail.mid)>=express.half,[i,dx,dy]);
    assert.ok(!tile.boxes.some(([l,t,w,h])=>dx>l-24&&dx<l+w+24&&dy>t-24&&dy<t+h+24),[i,dx,dy])
   }
   count++
  }
 }
 console.log(count,'right-turn ramps')
});
test('Vehicle pose is continuous at all sixteen slot boundaries and camera wrap',()=>{
 for(let i=-16;i<=16;i++)for(let j=-48;j<=48;j++){
  const a=i*Math.PI/8,b=j*Math.PI/32;
  const {ca,sa}=vehiclePose(a,b);
  assert.ok(Math.hypot(ca-Math.cos(a+b),sa-Math.sin(a+b))<1e-12)
 }
});
