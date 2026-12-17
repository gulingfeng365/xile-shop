import {region,simulate,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {onRoad} from '../site/city2d-streets.js';
import {stops} from '../site/city2d-transit.js';
import {northeastCivicBusSpecs} from '../site/city2d-northeast-civic-bus-specs.js';
import {southwestCityBusSpecs} from '../site/city2d-city-bus-southwest.js';
import {southCityBusSpecs} from '../site/city2d-city-bus-south.js';
import {westCityBusSpecs} from '../site/city2d-city-bus-west.js';
import {regionalGapCityBusSpecs} from '../site/city2d-city-bus-regional-gap.js';
import {regionalFirstRelease,regionalSeparatedRelease} from '../site/city2d-regional-bus.js';
import {apricotBus,compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {civicFeeder} from '../site/city2d-apricot-civic-bus.js';
import {apricotShortSpecs} from '../site/city2d-apricot-short-bus.js';
import {qingheSpecs} from '../site/city2d-interlined-bus.js';
import {clearDriveHull} from '../site/city2d-drive-ground.js';
import {transitSize} from '../site/city2d-vehicles.js';
import {flows} from '../site/city2d-traffic.js';
import {kmh} from '../site/city2d-grid.js';
import {silverBusAt,silverBusStops,createTrafficClock} from '../site/city2d-traffic-clock.js';

const init=regionalFirstRelease([...northeastCivicBusSpecs,...southwestCityBusSpecs,...southCityBusSpecs,...westCityBusSpecs,...regionalGapCityBusSpecs],stops);
const wave=regionalSeparatedRelease(init,stops);
const make=()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});return w;
};
const stats=a=>{
 const b=[...a].sort((x,y)=>x-y);const q=k=>Number((b.length?b[Math.floor(k*(b.length-1))]:0).toFixed(4));
 return {count:b.length,min:q(0),p10:q(.1),median:q(.5),p90:q(.9),max:q(1)}
};
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const hull=transitSize['公交'].slice(0,2).map(v=>v/2);
const test=(specs,group)=>{
 const speeds=[],means=[],fails=[];let count=0;
 for(let at=0;at<specs.length;at+=6){
  const w=make();
  for(const spec of specs.slice(at,at+6)){
   const r=compilePhysicalBus(w,spec);if(!r){fails.push({name:spec.name,compile:false});continue}
   means.push(kmh((r.legs[0].length+r.legs[1].length)*1000/(r.legs[0].travel+r.legs[1].travel)));
   let failed=0,first;
   for(const leg of r.legs)for(let k=1;k<leg.poses.length;k++){
    const a=leg.poses[k-1],b=leg.poses[k];
    speeds.push(kmh(Math.hypot(b.x-a.x,b.y-a.y)*1000/(b.travel-a.travel)));
    for(const f of [1/8,2/8,3/8,5/8,6/8,7/8]){
     const p={x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,angle:a.angle+angle(a.angle,b.angle)*f};
     count++;
     if(!clearDriveHull(w,hull,p.x,p.y,p.angle)){
      failed++;first??=p;
     }
    }
   }
   if(failed)fails.push({name:spec.name,failed,first})
  }
 }
 console.log(JSON.stringify({group,routes:specs.length,poses:count,hull,speeds:stats(speeds),routeMean:stats(means),fails}));
};
const w=make();
const plat=silverBusStops.map(n=>{
 const st=stops.get(n),t=w.at(st.i*width,originY(st.j)),stop=t.stops[t.key?'stop'+t.key:'bus'];
 const y=t.y+280+(t.dy||0);
 return {x:stop[0],y:y+(stop[1]<y?-24:24),doorY:stop[1]}
});
const silver={plat,clip:0,first:null,offRoad:0,terminalFlip:[]};const live=[];
for(let t=0;t<46000;t+=20){
 const p=silverBusAt(t,plat);
 if(!clearDriveHull(w,hull,p.x,p.y,p.angle)){silver.clip++;silver.first??={...p,t}}
 if(!onRoad(w.at(p.x,p.y),p.x,p.y))silver.offRoad++;
 if(t===23000){const before=silverBusAt(t-1,plat);silver.terminalFlip.push(angle(before.angle,p.angle))}
 if(t%23000>9000){const q=silverBusAt(t-20,plat);live.push(kmh(Math.hypot(p.x-q.x,p.y-q.y)*50))}
}
console.log(JSON.stringify({group:'silver-legacy',...silver,speeds:stats(live)}));
const sampleTraffic=(kind,tiles)=>{
 const speeds={horizontal:[],vertical:[],ambientBus:[]},groups={},clock=createTrafficClock();
 clock.observe({worldMs:0,paused:false},0);
 let old=new Map();
 for(let t=0;t<=30_000;t+=50){
  const map=new Map();
  for(const tile of tiles)for(const v of flows(tile,clock.phase(t)))map.set(v.route,v);
  for(const [id,v] of map){
   const p=old.get(id);if(!p||v.stopped||v.brake||p.stopped||p.brake)continue;
   const k=kmh(Math.hypot(p.x-v.x,p.y-v.y)*20);
   if(k>.01){const key=v.bus?'ambientBus':v.axis?'vertical':'horizontal';speeds[key].push(k)}
  }
  old=map;
 }
 for(const [key,x] of Object.entries(speeds))groups[key]=stats(x);
 console.log(JSON.stringify({group:kind,speeds:groups}));
};
sampleTraffic('ordinary-signal',Array.from({length:8},(_,k)=>({x:(1+k%4)*840,y:Math.floor(k/4)*720,dy:0})));
sampleTraffic('rural-free',Array.from({length:8},(_,k)=>({x:(1+k%4)*840,y:Math.floor(k/4)*720,dy:0,rural:true})));
sampleTraffic('avenue-signal',Array.from({length:9},(_,k)=>({x:(1+k)*840,y:720,dy:0,avenue:{j:1,n:k,city:0,edge:0,tram:false}})));
sampleTraffic('avenue-tunnel',Array.from({length:9},(_,k)=>({x:(1+k)*840,y:720,dy:0,avenue:{j:1,n:k,city:0,edge:0,tram:false},network:{tunnel:true}})));
test(wave.primary.slice(init.primary.length),'latest-8');
test(init.primary,'prior-regional-62');
test([apricotBus,civicFeeder,...apricotShortSpecs,...qingheSpecs],'prior-core-17');
