import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {region,simulate,width,originY,column,row} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker,streetStops} from '../../site/city2d-geometry.js';
import {pedestrianVehicleBlocked} from '../../site/city2d-traffic.js';
import {avenues,railways} from '../../site/city2d-corridors.js';
import {trackScene} from '../../site/city2d-boulevard.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const map=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const transit=readFileSync(new URL('../../site/city2d-transit.js',import.meta.url),'utf8');
const sample=map.match(/const tramFootPaintNoop=\(\)=>\{\};[\s\S]*?\nfunction steer/);
const steering=map.slice(map.indexOf('function steer('),map.indexOf('let walkingMarch='));
const platform=transit.slice(transit.indexOf('export function tramPlatformAnchor'),transit.indexOf('export function tramLegsHavePlatforms')).replace('export ','');
const permission=transit.slice(transit.indexOf('export function canBoardTransitLeg'),transit.indexOf('export function transfersAtArrival')).replace('export ','');
const arrival=map.slice(map.indexOf('function arrivedAtTransitPlatform('),map.indexOf('const journeyHud'));
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const q=avenues.find(x=>x.city===0&&x.tram),i=q.left+4,j=q.j,tile=world.at(i*width,originY(j));
assert.equal(tile.key,241552485);assert.ok(!tile.network?.tunnel);
const drawPhase=t=>{
 const ctx=new Proxy({}, {get:(o,p)=>p==='orbit'?0:(()=>{})});
 const actors=[];trackScene(ctx,tile,t,undefined,actors);
 return actors.map(a=>a.tramBody).filter(Boolean);
};
test('on-foot microstep and actual ground tram use the same visible sample instead of the preceding physics pose',()=>{
 const before=drawPhase(26000),after=drawPhase(26025);
 const a=before.find(v=>v.c===1),b=after.find(v=>v.c===1);
 assert.equal(a.level,'surface');assert.equal(b.level,'surface');
 assert.ok(b.x-a.x>3.9&&b.x-a.x<4);
 const x=(a.x+b.x)/2+a.halfLength+7,y=b.y-b.halfWidth-8,step=4;
 assert.ok(!blocker('street',x,y+step,world,true,true));
 assert.equal(pedestrianVehicleBlocked(before,x,y,x,y+step),false,'when the render advances, prior bodies miss this foot edge');
 assert.equal(pedestrianVehicleBlocked(after,x,y,x,y+step),true);
 const peerBelow={...a,y:a.y+220,level:'underpass'};
 const run=new Function('world','trackScene','pedestrianVehicleBlocked','blocker','tile','before','peerBelow','x','y','step',`
 const roadBodies=before.filter(q=>Math.abs(q.x-x)<=q.halfLength+200&&Math.abs(q.y-y)<=200).concat(peerBelow),world63OwnerPlay=true,world63ScopedPlay=true,indoor=()=>false;
 const rotate=(a,b)=>[a,b],angle=()=>0,coastService=false,walkable=(u,v)=>!blocker('street',u,v,world,true,true);
 let dir=0;const canvas={dataset:{}};
 ${sample?sample[0].slice(0,-'function steer'.length):'let footTramFrame=null;'}
 ${steering}
 if(typeof samplePaintedFootTrams==='function')
  footTramFrame=samplePaintedFootTrams(26025,26025,[{tile,direction:undefined,previous:before}],roadBodies,x,y);
 steer(0,step,true);
 return {x,y,blocked:canvas.dataset.blockedByVehicle,frame:footTramFrame};
 `);
 const result=run(world,trackScene,pedestrianVehicleBlocked,blocker,tile,before,peerBelow,x,y,step);
 assert.equal(result.blocked,'true');
 assert.equal(result.x,x);assert.equal(result.y,y);
 assert.ok(result.frame.bodies.includes(peerBelow),'bodies outside sampled surface tram lane remain untouched');
 assert.deepEqual(result.frame.bodies.filter(p=>p!==peerBelow),
  after.filter(q=>Math.abs(q.x-x)<=q.halfLength+200&&Math.abs(q.y-y)<=200));
 assert.match(map,/footTramFrame\?\.t===t&&footTramFrame.sampled.has\(tile\)\?footTramFrame.phase:streetTime/);
});
test('original valid signed tram platform remains a boarding entry, not a pedestrian hull bypass',()=>{
 const station=q.stops.find(s=>s.name==='杏林书院');
 assert.ok(station);
 const real=world.at(station.i*width,originY(station.j)),line=railways.find(r=>r.name==='杏林 T1'&&r.mode==='有轨电车');
 const check=new Function('world','column','row','real','station','line','blocker',`
 ${platform}
 ${permission}
 ${arrival}
 const point=tramPlatformAnchor(station,real);
 const transitPlatformKind=name=>name==='有轨电车'?'tram':null;
 const transitPlatformPoint=(name,mode)=>transitPlatformKind(mode)?tramPlatformAnchor(name,real):null;
 const cycleRide=false,silverRide=false,car=false,cab=false,passage=false,bridgeRide=false,inDetention=()=>false,indoor=()=>false;
 let x=point.x,y=point.y;
 const leg={line,from:station.name,to:line.path[0]};
 const at=()=>canBoardTransitLeg(leg,station,arrivedAtTransitPlatform,true);
 const platformValid=at(),walkable=!blocker('street',x,y,world,true);
 y+=60;
 return [platformValid,walkable,at()];
 `);
 assert.deepEqual(check(world,column,row,real,station,line,blocker),[true,true,false]);
});
