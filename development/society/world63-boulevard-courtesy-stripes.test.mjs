import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {avenues,express,rail} from '../../site/city2d-corridors.js';
import {boulevard} from '../../site/city2d-boulevard.js';
import {onRoad,pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {flows,createRoadClearance,drawTraffic,roadVehicleFootprint,stationaryRoadOverlap} from '../../site/city2d-traffic.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const mapSource=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const helper=mapSource.match(/function driverCourtesyPlace\(tile,x,y\)\{[\s\S]*?\n\}/)?.[0];
const classify=helper?new Function('pedestrianRoadPlace','rail','express',helper+';return driverCourtesyPlace;')(pedestrianRoadPlace,rail,express):pedestrianRoadPlace;
if(helper)assert.match(mapSource,/roadPlace:driverCourtesyPlace\(world.at\(x,y\),x,y\)/);

const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const row=avenues.find(a=>a.tram&&a.city===0);
const candidates=Array.from({length:60},(_,i)=>world.at((row.left+i+3)*840,originY(row.j)));
const delayed=route=>{
 let n=2166136261;
 for(const c of route)n=Math.imul(n^c.charCodeAt(0),16777619);
 return (n>>>0)%5<2;
};
const tile=candidates.find(tile=>tile?.avenue&&tile.avenue.tram&&!tile.avenue.bridge&&!tile.avenue.edge&&
 !tile.network?.tunnel&&Array.from({length:30},(_,i)=>flows(tile,1000*i).some(v=>!v.bus&&v.d===1&&delayed(v.route))).some(Boolean));
assert.ok(tile);
const realCar=Array.from({length:30},(_,i)=>flows(tile,1000*i)).flat().find(v=>!v.bus&&v.d===1&&delayed(v.route));
const road=tile.avenue,half=road.tram?rail.half:express.half;
const pen=()=>{
 const noop=()=>{};
 return new Proxy({orbit:0,globalAlpha:1,stripes:[],say:[],path:null,
  beginPath(){this.path=null},
  roundRect(x,y,w,h){this.path={x,y,w,h}},
  fill(){if(this.fillStyle==='#f4edd2'&&this.path?.w===20&&this.path?.h===5.5)this.stripes.push(this.path)},
  fillText(s){this.say.push(s)},
  createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},
  {get:(o,k)=>k in o?o[k]:noop});
};
const ground=pen();boulevard(ground,tile);
const stripe=ground.stripes.filter(q=>q.x+10<420&&q.y>rail.mid+rail.clear+9&&q.y<rail.mid+half-7)
 .sort((a,b)=>Math.abs(rail.mid+rail.inner-a.y)-Math.abs(rail.mid+rail.inner-b.y))[0];
assert.ok(stripe,'goal is a real painted strip in the southern outer drive lanes');
const footAt=(u,v)=>({x:tile.x+u,y:tile.y+v,kind:'pedestrian',level:'surface',c:1,s:0,halfLength:7,halfWidth:7,
 roadPlace:classify(tile,tile.x+u,tile.y+v)});
const onLine=footAt(stripe.x+10,stripe.y+2);
const beside=footAt(stripe.x-20,stripe.y+2);
const nearer=footAt(stripe.x+10,stripe.y-10+2);
for(const q of [onLine,beside,nearer])assert.equal(onRoad(tile,q.x,q.y),true);
function simulateReaction(foot){
 const pick=createRoadClearance();
 const make=d=>({...realCar,angle:0,x:foot.x+d,y:foot.y,brake:false,stopped:false});
 const footprint=v=>({...roadVehicleFootprint(v),level:'surface'});
 const run=(d,t)=>pick([make(d)],[foot],t,footprint,null,world)[0];
 const from=run(-85,0),early=run(-20,100);
 const paint=v=>{const c=pen();drawTraffic(c,[v],200);return c.say};
 const after=[1800,3000,4400,5300,6200,7100,8000,8900].map(t=>run(-20,t));
 const afterWords=after.slice(1).flatMap(paint);
 const late=after.at(-1);
 for(const v of [from,early,late]){
  assert.equal(v.route,realCar.route);
  assert.equal(v.y,foot.y);
  assert.equal(stationaryRoadOverlap(foot,footprint(v)),false);
 }
 assert.equal(early.brake,true);assert.equal(late.brake,true);
 return {early:paint(early),late:[...new Set(afterWords)]};
}
test('actual southern main-road white stripe gets courtesy, same lane off the stripes may get a restrained request',t=>{
 t.diagnostic(`real map ${tile.key}, ${road.road}, y=${onLine.y}`);
 assert.ok(ground.stripes.some(q=>q.x<=onLine.x-tile.x&&q.x+q.w>=onLine.x-tile.x&&q.y<=onLine.y-tile.y&&q.y+q.h>=onLine.y-tile.y));
 assert.equal(pedestrianRoadPlace(tile,onLine.x,onLine.y),'road','navigation classification itself is unchanged');
 assert.equal(onLine.roadPlace,'zebra');
 assert.equal(nearer.roadPlace,'zebra');
 assert.equal(beside.roadPlace,'road');
 assert.deepEqual(simulateReaction(onLine),{early:['您先过'],late:[]});
 assert.deepEqual(simulateReaction(beside),{early:[],late:['请让一下']});
});
