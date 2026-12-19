import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {apricotBus,compileApricotBus,apricotBusAt} from '../../site/city2d-physical-bus.js';
import {clearDriveHull} from '../../site/city2d-drive-ground.js';
import {transitSize} from '../../site/city2d-vehicles.js';

const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const route=compileApricotBus(world);
assert.ok(route?.legs[0]?.poses.length);
const p=route.legs[0].poses;
const [i,j]=apricotBus.turns[0][0],bend=world.at(i*width,originY(j));
const shape=transitSize['公交'].slice(0,2).map(x=>x/2);
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const at=t=>apricotBusAt(9000+t,route);
function maxChord(nodes){
 const a=nodes[0],b=nodes.at(-1),dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
 assert.ok(len>0);
 return Math.max(...nodes.map(q=>Math.abs(dx*(q.y-a.y)-dy*(q.x-a.x))/len));
}
function collect(lo,hi,n){return Array.from({length:n+1},(_,i)=>at(lo+(hi-lo)*i/n))}
test('first surveyed Apricot 6 bend stays curved, forward-oriented and in original body clearance',t=>{
 const tagged=p.filter(q=>world.at(q.x,q.y)===bend&&delta(q.angle,Math.PI)>.045&&delta(q.angle,-Math.PI/2)<-.045);
 assert.ok(tagged.length>=8);
 const lo=tagged[0].travel,hi=tagged.at(-1).travel;
 const nodes=collect(lo,hi,24);
 let worst=0;
 for(let k=0;k<nodes.length;k++){
  const n=nodes[k];assert.ok(n&&!n.stopped&&n.cycle===0&&n.route===route.key);
  assert.equal(world.at(n.x,n.y),bend);
  assert.ok(clearDriveHull(world,shape,n.x,n.y,n.angle));
  if(k!==0){
   const old=nodes[k-1],actual=Math.atan2(n.y-old.y,n.x-old.x);
   worst=Math.max(worst,Math.abs(delta(actual,n.angle)));
  }
 }
 assert.ok(maxChord(nodes)>10);
 assert.ok(worst<.16);
 t.diagnostic(JSON.stringify({tile:bend.key,phase:[Math.round(lo+9000),Math.round(hi+9000)],maxChordU:maxChord(nodes),headingErrorDeg:worst*180/Math.PI,range:[nodes[0].angle,nodes.at(-1).angle]}));
});
test('early original level straight approach remains on the same heading and same bus',t=>{
 const nodes=collect(100,700,8);
 assert.ok(nodes.every(n=>n&&!n.stopped&&n.cycle===0&&n.route===route.key&&Math.abs(delta(n.angle,Math.PI))<1e-5));
 assert.ok(maxChord(nodes)<1e-6);
});
