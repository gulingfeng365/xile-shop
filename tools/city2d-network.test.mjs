import test from 'node:test';
import assert from 'node:assert/strict';
import {spines} from '../site/city2d-network.js';
import {transitSize} from '../site/city2d-vehicles.js';
import {avenues,railY,rail} from '../site/city2d-corridors.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {onRoad,throughLane,followLane} from '../site/city2d-streets.js';
import {expand} from '../site/city2d-roam.js';
import {wards} from '../site/city2d-atlas.js';
const world=expand(region(simulate(0)),0,()=>{});
const block=(i,j)=>world.at(i*width,originY(j));
test('Every north/south route has two continuous through lanes and one underpass',()=>{
 const faults=new Set();
 for(const {top,i,name} of spines){
  let under=0;
  for(let j=top;j<top+60;j++){
   const tile=block(i,j);
   if(tile.network?.tunnel)under++;
   for(const x of [396,444])for(let v=0;v<560+tile.dy;v+=4){
    if(!onRoad(tile,tile.x+x,tile.y+v)||tile.boxes.some(([a,b,w,h])=>x>=a-21&&x<=a+w+21&&v>=b-8&&v<=b+h+8))faults.add([name,i,j,x].join(' '))
   }
  }
  assert.equal(under,1,name)
 }
 assert.deepEqual([...faults],[])
})
test('All twenty east/west roads join the country roads and pass through the interchange',()=>{
 for(const road of avenues){
  for(let i=road.left;i<road.left+72;i++){
   const tile=block(i,road.j);
   for(let u=0;u<840;u+=4){
    for(const d of [-1,1]){
     const lane=throughLane(tile,u,d);
     assert.ok(onRoad(tile,tile.x+u,tile.y+lane),[road.road,i,u,d]);
     if(u&&u<840)assert.ok(Math.abs(lane-throughLane(tile,u-4,d))<3)
    }
   }
  }
 }
})
test('Pedestrian closures are signed at both ends, while the other direction stays open',()=>{
 let count=0;
 const skyline=Array(10).fill(0),towers=new Set();
 for(const ward of wards){
  for(let i=ward.i-6;i<ward.i+6;i++)for(let j=ward.j-6;j<ward.j+6;j++){
   const tile=block(i,j),dir=tile.network?.closed;
   for(const lot of tile.towers||[]){
    assert.ok(lot.tower.floors>=12&&lot.tower.floors<=36);
    assert.ok(!towers.has(lot.plotId));towers.add(lot.plotId);
    skyline[ward.city]++
   }
   if(!dir)continue;
   assert.equal(block(i,j+dir).network?.closed,-dir,[i,j].join(','));
   assert.ok(!onRoad(tile,tile.x+420,tile.y+tile.dy+280+dir*104));
   assert.ok(onRoad(tile,tile.x+420,tile.y+tile.dy+280-dir*104));
   count++
  }
 }
 console.log({tJunctions:count,skyline});
 assert.ok(count>=80&&skyline.every(n=>n>900))
})

import {laneMotion} from '../site/city2d-boulevard.js';
import {streetMotionMs,streetTrafficPace} from '../site/city2d-grid.js';
import {signalPhase} from '../site/city2d-streets.js';
test('Traffic brakes before the crossing and is released by the green light',()=>{
 for(let k=0;k<3;k++)for(const d of [-1,1]){
  let prev=-421,wait=0;
  const span=5000/streetTrafficPace;
  for(let ms=-span;ms<span;ms+=10){
   const car=laneMotion(streetMotionMs(ms)/1000,k,d);
   assert.ok(car.x>=prev-1e-6);
   if(car.stopped){wait+=10;assert.ok(car.braking&&car.x<-148)}
   if(car.x>0&&prev<=0)assert.equal(signalPhase(ms)[0],2);
   prev=car.x
  }
  assert.ok(wait>=500/streetTrafficPace);
  assert.ok(prev>417)
 }
})

test('Tram envelopes, passenger platforms and car lanes stay disjoint',()=>{
 const half=transitSize['有轨电车'][1]/2;
 assert.ok(railY(1)-railY(-1)-2*half>=45);
 assert.ok(rail.platform-12>rail.offset+half);
 assert.ok(rail.inner-19>=rail.platform+11);
 assert.ok(rail.outer+19<=rail.half);
 for(const a of avenues.filter(x=>x.tram))for(const station of a.stops){
  const tile=block(station.i,station.j);
  for(const d of [-1,1]){
   for(const y of [railY(d),railY(d)+d*half,rail.mid+d*rail.platform])
    assert.equal(onRoad(tile,tile.x+611,tile.y+y),false);
   assert.equal(throughLane(tile,611,d),rail.mid+d*rail.inner)
  }
 }
});
test('ten distinct street plans survive translation to local coordinates',()=>{
 const seen=new Set();
 for(let city=0;city<10;city++){
  const axes=spines.filter(s=>s.city===city),[tram,express]=avenues.filter(a=>a.city===city);
  const columns=axes.map(s=>s.i-tram.left);
  const rows=[tram.j-axes[0].top,express.j-axes[0].top];
  assert.ok(columns.length>=2&&columns.length<=6);
  assert.ok(rows.every(r=>r>=0&&r<60));
  assert.ok(!seen.has(JSON.stringify([columns,rows])));
  seen.add(JSON.stringify([columns,rows]));
  for(const axis of axes){
   assert.ok(block(axis.i,express.j).network.tunnel);
   assert.ok(block(axis.i,tram.j).avenue.tram);
  }
 }
});

test('Off-centre vehicles can enter and leave both ends without touching tram tracks or median',()=>{
 for(const road of avenues)for(const end of [0,71]){
  const tile=world.at((road.left+end)*width,originY(road.j));
  for(const d of [-1,1])for(const offset of [-27,-12,0,12,27]){
   const start=end?840:0,dx=end?-4:4;
   let u=start,v=throughLane(tile,start,d)+offset;
   for(const step of [dx,-dx])for(let n=0;n<80;n++){
    const [,dy]=followLane(tile,u,v,step,0);
    v+=dy;u+=step;
    assert.ok(onRoad(tile,tile.x+u,tile.y+v),[road.road,end,d,offset,u,v])
   }
   assert.ok(Math.abs(v-throughLane(tile,start,d)-offset)<1e-6)
  }
 }
});

test('Country roads change surface without cutting the public through lanes',async()=>{
 const {countryClass}=await import('../site/city2d-streets.js');
 assert.deepEqual(new Set(Array.from({length:47},(_,i)=>countryClass(i-23))),new Set(['collector','gravel','access']));
 for(let j=-25;j<=25;j++){
  const tile=world.at(800*width,originY(j));
  if(!tile.rural)continue;
  for(const d of [-1,1]){
   for(const u of [1,419,839]){
    assert.equal(throughLane(tile,u,d),tile.dy+280+d*36);
    assert.ok(onRoad(tile,tile.x+u,tile.y+throughLane(tile,u,d)))
   }
  }
 }
});

test('Four-lane collectors reserve the full width without losing doors or stops',async()=>{
 const {arterialHalf,spineHalf}=await import('../site/city2d-network.js');
 const {localLane}=await import('../site/city2d-grid.js');
 assert.equal(arterialHalf,localLane*2);
 let count=0;
 for(const {top,i,name} of spines)for(let j=top;j<top+60;j++){
  const tile=block(i,j);
  assert.equal(spineHalf(tile,330),arterialHalf);
  for(const [u,,w] of tile.boxes)
   assert.ok(u+w<=420-arterialHalf||u>=420+arterialHalf,[name,i,j,u,w]);
  for(const [id,[x,y]] of Object.entries(tile.stops)){
   const u=x-tile.x,v=y-tile.y;
   assert.ok(Math.abs(u-420)>=arterialHalf,[name,i,j,id]);
   assert.ok(!tile.boxes.some(([a,b,w,h])=>u>=a-8&&u<=a+w+8&&v>=b-8&&v<=b+h+8),id)
  }
  count++
 }
 console.log('collector blocks',count)
});
