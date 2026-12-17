import assert from 'node:assert/strict';
import test from 'node:test';
import {trackScene} from '../site/city2d-boulevard.js';
import {rail,railY,stations,railways} from '../site/city2d-corridors.js';
import {width,originY,region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {tramGroundBody,tramLength,transitSize} from '../site/city2d-vehicles.js';
import {pedestrianVehicleBlocked} from '../site/city2d-traffic.js';
import {tramPlatformAnchor,canBoardTransitLeg,tramPassengerDock} from '../site/city2d-transit.js';
const noop=()=>{};
const context=new Proxy({orbit:0},{get:(self,key)=>Object.hasOwn(self,key)?self[key]:noop});
function painted(tile,time,direction){
 const actors=[];
 trackScene(context,tile,time,direction,actors);
 return actors.map(a=>a.tramBody).filter(Boolean);
}
function crosses(bodies,x,y){return pedestrianVehicleBlocked(bodies,x,y-45,x,y+45)}
const world=region(simulate(0));
expand(world,0,()=>{});
const station=stations.find(s=>s.city===0&&s.index%3===1&&world.at(s.i*width,originY(s.j))?.avenue?.station);
assert.ok(station);
const tile=world.at(station.i*width,originY(station.j));

test('stationary and moving trams block walking only at the actual presented pose, for both directions',()=>{
 for(const d of [1,-1]){
  const sample=(t)=>painted(tile,t,-d);
  const [stopped]=sample(d>0?1000:10000);
  assert.ok(stopped);
  assert.equal(stopped.c,d);
  assert.equal(stopped.y,tile.y+railY(d));
  assert.equal(stopped.halfLength,tramLength/2);
  assert.equal(stopped.halfWidth,transitSize['有轨电车'][1]/2);
  assert.ok(crosses([stopped],stopped.x,stopped.y));
  assert.ok(crosses([stopped],stopped.x+198,stopped.y));
  assert.ok(!crosses([stopped],stopped.x+214,stopped.y));
  const shifted=Array.from({length:12},(_,i)=>sample((d>0?5000:14000)+1000*i)[0])
   .find(v=>v&&Math.abs(v.x-stopped.x)>230);
  assert.ok(shifted);
  assert.ok(crosses([shifted],shifted.x,shifted.y));
  assert.ok(!crosses([shifted],stopped.x,stopped.y));
  assert.equal(painted(tile,d>0?1000:10000,d).some(v=>v.c===d),false);
 }
});
test('actual named station aisle stays walkable, and boarding permission unchanged with a visible tram',()=>{
 const p=tramPlatformAnchor(station,tile),geometry=painted(tile,1000);
 assert.ok(p);
 const dy=Math.abs(p.y-geometry[0].y);
 assert.ok(dy>=rail.platform-rail.offset);
 assert.ok(!pedestrianVehicleBlocked(geometry,p.x-35,p.y,p.x+35,p.y));
 const leg={from:station.name,line:{mode:'有轨电车'}};
 assert.equal(canBoardTransitLeg(leg,station,q=>!!tramPlatformAnchor(q,tile)),true);
 assert.equal(canBoardTransitLeg(leg,{...station,name:'不在本站'},()=>true),false);
});
test('a saved position under a newly seen tram can exit, never advance along the chassis',()=>{
 const [body]=painted(tile,1000,-1);
 const {x,y}=body;
 assert.equal(pedestrianVehicleBlocked([body],x,y+20,x,y+23),false);
 assert.equal(pedestrianVehicleBlocked([body],x,y+20,x,y+16),true);
 assert.equal(pedestrianVehicleBlocked([body],x,y+20,x+14,y+20),true);
 assert.equal(pedestrianVehicleBlocked([body],x,y+20,x,y-50),true);
});
test('end-of-line edge clipping leaves no collidable phantom outside the rendered lane',()=>{
 const [v]=painted({...tile,avenue:{...tile.avenue,edge:1}},1000,-1);
 assert.ok(v);
 assert.equal(v.x+v.halfLength,tile.x+480);
 assert.equal(crosses([v],tile.x+510,v.y),false);
 assert.equal(crosses([v],tile.x+470,v.y),true);
 assert.equal(tramGroundBody(2000,0,1,{left:0,right:480}),null);
});

test('the map actor and manual station permission share official motion, not calendar art time',()=>{
 const line=railways.find(q=>q.mode==='有轨电车'&&q.railCity===station.city);
 const i=line.path.indexOf(station.name),leg=d=>({line,from:station.name,to:line.path[i+d]});
 const platform={...tramPlatformAnchor(station,tile),tile};
 for(const [phase,d] of [[1000,1],[10000,-1]]){
  const actors=[];
  trackScene(context,tile,d>0?10000:1000,undefined,actors,undefined,phase);
  const draw=actors.find(q=>q.tramSample?.station===station.name&&q.tramSample?.dir===d);
  assert.ok(draw);
  const dock=tramPassengerDock(leg(d),phase,platform);
  assert.deepEqual(dock,draw.tramSample);
  assert.equal(draw.tramBody.y,tile.y+dock.v);
  assert.equal(tramPassengerDock(leg(-d),phase,platform),null);
  assert.equal(tramPassengerDock(leg(d),phase,{...platform,tile:{...tile,avenue:{...tile.avenue,station:null}}}),null);
 }
 const actors=[];
 trackScene(context,tile,1000,undefined,actors,undefined,null);
 assert.ok(!actors.some(q=>q.tramBody));
 assert.equal(tramPassengerDock(leg(1),null,platform),null);
 assert.equal(tramPassengerDock(leg(1),0,platform),null);
 assert.equal(tramPassengerDock(leg(1),3900,platform),null);
 assert.equal(tramPassengerDock({...leg(1),to:line.path[i+2]},1000,platform),null);
});
