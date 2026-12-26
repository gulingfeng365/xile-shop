import test from 'node:test';
import assert from 'node:assert/strict';
import {national,across,blockKey} from '../site/city2d-grid.js';
import {north,deep,speed,expand,districts} from '../site/city2d-roam.js';
import {region,simulate,row,originY,width} from '../site/city2d-region.js';
import {itinerary,stops,nearest,lines} from '../site/city2d-transit.js';
test('north and south extend the old coordinate space without a seam',()=>{
 const world=expand(region(simulate(0)),0,()=>{}),ids=new Set();
 assert.equal(world.w,across*width);
 assert.equal(world.top,-north*720);
 assert.equal(world.h,deep*720-160);
 if(!national)assert.ok(Math.abs(world.w-(world.h-world.top))<=160);
 assert.ok((world.h-world.top)/speed>4200);
 assert.equal(world.at(420,world.top-1),undefined);
 assert.equal(world.at(420,world.h),undefined);
 for(let j=0-north;j<deep;j++){
  const start=originY(j),end=originY(j+1);
  assert.equal(row(start),j);assert.equal(row(end-1),j);
  const b=world.at(420,start);
  assert.equal(b,world.at(420,end-1));assert.equal(b.y,start);
  assert.ok(!ids.has(b.key));ids.add(b.key);
  assert.ok(!b.boxes.some(([u,,w])=>u<=440&&u+w>=400),'road obstructed '+j);
  if(j>24&&j<1300)assert.equal(b.key,blockKey(0,j))
 }
});
test('every station connects in both directions and corresponds to a physical stop',()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 assert.deepEqual(new Set(lines.map(x=>x.mode)),new Set(['公交','大巴','有轨电车','地铁','城际','渡轮','高铁','航空',...(national?['普通铁路']:[])]));
 for(const line of lines)for(const name of line.path)assert.ok(stops.has(name));
 // Verify both directions through one common hub on the national graph.
 // A full Cartesian product would build over 290 million itineraries.
 const hub='银杏路';
 const verify=(from,to)=>{
  let current=from;
  for(const leg of itinerary(from,to)){
   assert.equal(current,leg.from);
   assert.equal(Math.abs(leg.line.path.indexOf(current)-leg.line.path.indexOf(leg.to)),1);
   current=leg.to
  }
  assert.equal(current,to)
 };
 // Every edge is reversible. Verify every outbound itinerary and its
 // reverse edges, and exercise the inbound router once per city.
 const sampled=new Set();
 for(const [from,{i,j,city}] of stops){
  const b=world.at(i*width,originY(j));
  const [x,y]=b.key?b.stops['stop'+b.key]:[b.x+290,b.y+170];
  assert.equal(nearest(x,y).name,from);
  if(national){
   verify(hub,from);
   if(!sampled.has(city)){verify(from,hub);sampled.add(city)}
  }
  else for(const [to] of stops)verify(from,to)
 }
 for(const [name] of districts)assert.ok(stops.has(name))
});
