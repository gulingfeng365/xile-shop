// CITY_NATIONAL=1 node tools/verify-tram-riders.mjs [--realtime]
// Observe each corridor through one full schedule plus the following arrivals.
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {avenues,corridor,rail} from '../site/city2d-corridors.js';
import {sampleNpcStreetMobility,tramPose} from '../site/city2d-npc-street-mobility.js';
import {trackScene} from '../site/city2d-boulevard.js';
import {streetTop} from '../site/city2d-grid.js';

const live=process.argv.includes('--realtime');
const ctx=new Proxy({orbit:0},{get:(target,k)=>target[k]??(()=>{})});
const summary={cities:0,frames:0,board:0,alight:0,legs:0};
for(const road of avenues.filter(r=>r.tram)){
 const tiles=road.stops.map(s=>({x:s.i*840,y:streetTop(road.j),avenue:corridor(s.i,road.j)}));
 assert.equal(sampleNpcStreetMobility({tiles,ms:200,tramPhase:null}).people.length,0);
 const rides=new Map(),finished=new Set();
 function check(ms){
  summary.frames++;
  const seen=new Set();
  for(const tile of tiles){
   const result=sampleNpcStreetMobility({tiles:[tile],ms});
   for(const rider of result.people){
    assert.equal(seen.has(rider.id),false);
    seen.add(rider.id);
    const {dir,id}=rider;
    const platform=tile.y+rail.mid+dir*rail.platform;
    const index=tile.avenue.station.index;
    if(rider.travel==='候车'||rider.travel==='出站'){
     assert.equal(rider.y,platform);
     assert.ok(Math.abs(rider.x-tile.x-631)<=48);
     continue;
    }
    const train=tramPose(tile,ms,dir),actors=[];
    assert.ok(train?.doors>=.6);
    assert.equal(rider.x,train.boardingX);
    assert.ok((rider.y-train.y)*dir>=0&&(platform-rider.y)*dir>=0);
    trackScene(ctx,tile,ms,null,actors);
    const body=actors.find(a=>a.tramBody?.c===dir)?.tramBody;
    assert.ok(body?.id);
    if(rider.travel==='上车'){
     assert.ok(road.stops[index+dir]);
     rides.set(id,{index,train:body.id});
     summary.board++;
    }else{
     assert.equal(rider.travel,'下车');
     assert.ok(road.stops[index-dir]);
     summary.alight++;
     const ride=rides.get(id);
     if(!ride){assert.ok(ms<14400);continue}
     assert.equal(ride.index+dir,index);
     assert.equal(ride.train,body.id);
     finished.add(dir+'/'+index);
    }
   }
  }
 }
 const start=performance.now();
 for(let ms=0;ms<44800;ms=live?performance.now()-start:ms+40){
  check(ms);
  if(live)await wait(40);
 }
 assert.equal(finished.size,2*(tiles.length-1));
 summary.legs+=finished.size;
 summary.cities++;
 if(live)console.log(JSON.stringify(summary));
}
assert.ok(summary.cities&&summary.legs);
console.log(JSON.stringify({...summary,done:true}));
