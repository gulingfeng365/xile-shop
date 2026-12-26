// CITY_NATIONAL=1 node tools/city2d-team3-crossings.mjs [--check] [--cycles] [--survey]
// --survey 分期检查所有桥位，--check 额外要求输入地图的桥位也无冲突。
// 只读调查，不重写桥梁、覆盖区、时刻表，也不替代 #507 的旧线排队测试。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inland} from '../site/city2d-nation.js';
import {assignedLandscape} from '../site/city2d-landscape.js';
import {national,pixelsPerKm as km,metre} from '../site/city2d-grid.js';
import {railAxes,railProfile} from '../site/city2d-hubs.js';
import {region,simulate,column,row,width,originY} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {installation,instruction} from '../site/city2d-junction.js';
import {stationaryRoadOverlap,roadVehicleFootprint,visibleStreetBusBoarding,responseTraffic,
 createRoadClearance,ordinaryApproachGuard,junctionTraffic,flows} from '../site/city2d-traffic.js';
import {createTransitPriority,createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {crosstown} from '../site/city2d-crosstown.js';
import {survey} from '../site/city2d-crosstown-survey.js';
import {campusFederalBus as spec} from '../site/city2d-campus-federal-bus.js';

assert.ok(national,'CITY_NATIONAL=1');
// 全国角色走 crosstown。与 crosstown-audit 相同的全量勘测行，保留 2 路原站名。
const list=Object.keys(survey).map(id=>{
 const [city,number]=id.split('|').map(Number);
 return {city,number,hub:id==='0|2'?spec.stops[0].name:id,name:number+' 路'}
});
const stops=new Map(),net=crosstown({list},stops);
function buildWorld(year){
 const w=region(simulate(0));
 w.at(...streetStops.home.slice(0,2)).stops=streetStops;
 return expand(w,year,()=>{},false,net.fringe)
}
const world=buildWorld(0);
function body(v){
 const hull=roadVehicleFootprint(v);
 assert.ok(hull,v?.route);
 return {...hull,kind:v.bus?'bus':'car',level:'surface',route:v.route}
}
const pose=v=>({x:v.x,y:v.y,heading:v.angle});
function clearStep(from,to,hull){
 const model=[hull.halfLength,hull.halfWidth];
 return sweptDriveGround(pose(from),pose(to),(x,y,a)=>{
  const tile=world.at(x,y);
  return !tile.place?.bend&&!tile.avenue&&!tile.network?.tunnel&&!tile.lake&&clearDriveHull(world,model,x,y,a)
 })
}

// 跟踪同一辆车进站、停站和驶离，包括进站时尚属上一段的车辆。
function checkCampus(direction,cycle){
 const line=net.book.numbers.get('0|2'),leg=line.legs.find(l=>l.from==='大学路东·中心'+direction+'行');
 assert.ok(leg&&net.owns(leg.key)&&!net.owns(spec.key));
 const {x,y}=net.point(stops.get(leg.from)),walkable=(x,y)=>!blocker('street',x,y,world,true);
 const t=net.next(1800000000000+cycle*720000,leg.key,leg.from),target=net.at(world,t,leg.key);
 assert.ok(target?.vehicleId);
 const base=t-target.legElapsed,tiles=[];
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)tiles.push(world.at(x+i*840,y+j*720));
 const wide=new Set(tiles.filter(tile=>tile.fourLane).map(tile=>tile.key));
 const feet={x,y,c:1,s:0,halfLength:8.25,halfWidth:8.25,kind:'pedestrian',level:'surface',
  roadPlace:pedestrianRoadPlace(world.at(x,y),x,y)};
 assert.ok(walkable(x,y)&&feet.roadPlace===null);
 const visible=v=>Math.abs(v.x-x)<=720&&Math.abs(v.y-y)<=660;
 const queue=junctionTraffic(),clear=createRoadClearance(),priority=createTransitPriority(),move=createAmbientMotion();
 const others=new Set(),sample=(key,time)=>net.at(world,time,key);
 let entering=0,leaving=0,doors=0,last;
 for(let elapsed=-10000;elapsed<=26000;elapsed+=80){
  const time=base+elapsed,rules=new Map();
  for(const tile of tiles){
   const node=installation(tile);
   if(node?.signal)rules.set(tile,{node,...instruction(node,time*50,[],[],time)});
  }
  const raw=tiles.flatMap(tile=>flows(tile,time,undefined,wide));
  const actors=responseTraffic(queue(raw,rules,time,world,visible),[],[]);
  const buses=net.nearby(world,time,x,y),solid=[feet,...buses.map(body)];
  const busPriority=priority(buses,time,{world,sample,footprint:body});
  const traffic=move(clear(actors,solid,time,body,null,world,[]),time,{
   world,footprint:body,solid,busPriority,berths:[],canAdvance:ordinaryApproachGuard(rules),
   isVisible:visible,resumeGround:clearStep
  }).concat(buses);
  const bus=buses.find(v=>v.vehicleId===target.vehicleId),where=leg.key+' cycle '+cycle+' '+elapsed+'ms';
  if(elapsed>=-4000&&elapsed<=22000)assert.ok(bus&&visible(bus),where);
  if(elapsed>=0&&elapsed<18000)assert.equal(bus?.atStop,leg.from,where);
  if(!bus||!visible(bus))continue;
  const hull=body(bus);
  assert.ok(clearStep(last??bus,bus,hull),where+' ground');
  assert.ok(!stationaryRoadOverlap(feet,hull),where+' feet');
  last=bus;
  for(const v of traffic){
   if(v===bus)continue;
   others.add(v.route);
   assert.ok(!stationaryRoadOverlap(body(v),hull),where+' '+v.route)
  }
  if(elapsed<0)entering++;
  else if(elapsed>=18000)leaving++;
  else{
   const bodies=traffic.filter(v=>Math.abs(v.x-x)<=410&&Math.abs(v.y-y)<=410).map(body);
   assert.ok(visibleStreetBusBoarding(net.at(world,time,leg.key),bus,x,y,{walkable,bodies}),where);
   doors++
  }
 }
 assert.equal(doors,225);
 assert.ok(entering>0&&leaving>0&&others.size>0);
 console.log({cycle,service:leg.from,entering,doors,leaving,otherRoutes:others.size})
}
const cycles=process.argv.includes('--cycles')?[0,1,2,10]:[0];
for(const cycle of cycles)for(const direction of ['东','西'])checkCampus(direction,cycle);

// 桥位只按陆上高架试排，保留原长度和两侧各 480m 引坡。旧水道名仅用来定位
// 旧记录。全国线路不能凭十城名称断定跨水，实际桥址及命名须由交通组审定。
// G113 在 43.97467km 交银杏江草案河轴，但现场建筑已要求该段转入地下。
const proposed=new Map([
 ['G102/松溪河谷',11.47],['G121/南湾入海口',4.41],
 ['G101/喜乐东环',13.32],['G101/南湾干渠',15.20],
 ['G113/港区水道',5.74],['G134/冰镜湾',3.95],['G134/明渠运河',68.67],
 ['G145/双湾运河',2.42],['G156/海棠河口',54.65],
 ['G167/海棠外港',9.73],['G167/锦湾口',44],['G189/港桥',7.51]
]);
const fullSurvey=process.argv.includes('--survey')||process.argv.includes('--check');
const focus=new Set(['G113/港区水道','G167/海棠外港','G167/锦湾口']);
const ramp=.48*km,later=buildWorld(12);
const hydro=JSON.parse(readFileSync(new URL('../design/world/hydrology.json',import.meta.url)));
assert.equal(hydro.frame,'XL-KM-SE-1');
const rivers=hydro.rivers.flatMap(({path})=>path.slice(1).map(([x,y],i)=>{
 const [a,b]=path[i],dx=x-a,dy=y-b;
 return {a,b,dx,dy,d:dx*dx+dy*dy}
}));
function checkTrial(axis,start,end,measure=false){
 // 与离线勘测一致，同时检查两期建筑和现场覆盖。另留出洞口翼墙的长度。
 const lo=start-ramp-10*metre,hi=end+ramp+10*metre;
 assert.ok(lo>0&&hi<axis.length);
 const tiles=new Map(),scenes=new Set();
 let nearest=Infinity;
 for(let step=0;step<=Math.ceil((hi-lo)/(10*metre));step++){
  const s=Math.min(hi,lo+step*10*metre);
  const p=axis.at(s),x=p.x/km,y=p.y/km,i=column(p.x),j=row(p.y);
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
   const key=a+','+b;
   if(!tiles.has(key))tiles.set(key,[world,later].map(w=>w.at(a*width,originY(b))));
  }
  if(s<start||s>end)continue;
  scenes.add(assignedLandscape(x,y)?.kind);
  assert.ok(inland(x,y)&&hydro.lakes.every(([,u,v,w,h])=>((x-u)/w)**2+((y-v)/h)**2>1));
  for(const {a,b,dx,dy,d} of rivers){
   const t=Math.min(1,Math.max(0,((x-a)*dx+(y-b)*dy)/d));
   nearest=Math.min(nearest,Math.hypot(x-a-dx*t,y-b-dy*t))
  }
 }
 const pairs=[...tiles.values()],blocks=pairs.flat();
 assert.ok(blocks.every(b=>!b.water&&!b.lake&&!b.portBasin&&!b.harbor&&!b.place?.canal&&!b.place?.pond));
 let overlapMetres=0,obstructed=false;
 for(const flat of [true,false])for(const phase of [0,1]){
  const {surface}=railProfile(axis,pairs.map(p=>p[phase]),lo,hi,flat);
  if(!measure)assert.deepEqual(surface,[[lo,hi]],axis.name);
  if(surface.length!==1||surface[0][0]!==lo||surface[0][1]!==hi)obstructed=true;
  // Input measurements include both 480 m ramps. The additional 10 m
  // at each end are checked for clearance but not counted as bridge.
  const length=surface.reduce((n,[a,b])=>n+Math.max(0,Math.min(b,end+ramp)-Math.max(a,start-ramp)),0);
  overlapMetres=Math.max(overlapMetres,(end-start+2*ramp-length)/metre);
 }
 // The same proposal must also stay open with the union of both phases.
 if(!measure)for(const flat of [true,false])assert.deepEqual(railProfile(axis,blocks,lo,hi,flat).surface,[[lo,hi]],axis.name);
 assert.ok(Number.isFinite(nearest)&&nearest>.01);
 return {trialKm:[start/km,end/km],scenes:[...scenes],nearestRiverKm:+nearest.toFixed(3),
  tiles:tiles.size,overlapMetres:+overlapMetres.toFixed(3),obstructed}
}
const conflicts=[],siteConflicts=[];
assert.ok(railAxes.some(a=>a.name==='G113'&&a.bridges.length>=2));
assert.ok(railAxes.some(a=>a.name==='G167'&&a.bridges.length>=3));
for(const axis of railAxes){
 const surface=railProfile(axis,[],0,axis.length).surface;
 const trials=[];
 for(const {start,end,label} of axis.bridges){
  const fits=surface.some(([a,b])=>a<=start-ramp&&end+ramp<=b);
  const key=axis.name+'/'+label;
  if(!fits){
   const exposed=surface.reduce((n,[a,b])=>n+Math.max(0,Math.min(b,end+ramp)-Math.max(a,start-ramp)),0);
   const inRange=Math.max(0,Math.min(end+ramp,axis.length)-Math.max(start-ramp,0));
   conflicts.push({key,startKm:start/km,endKm:end/km,axisKm:axis.length/km,
    overlapMetres:+((inRange-exposed)/metre).toFixed(3),offAxisMetres:+((end-start+2*ramp-inRange)/metre).toFixed(3)})
  }
  const surveyHere=fullSurvey||focus.has(key);
  const measured=surveyHere&&start>ramp+10*metre&&end+ramp+10*metre<axis.length?
   checkTrial(axis,start,end,true):null;
  if(measured?.obstructed)siteConflicts.push({key,overlapMetres:measured.overlapMetres});
  const move=surveyHere&&(!fits||!measured||measured.obstructed);
  if(move)assert.ok(proposed.has(key),'No surveyed alternative for '+key);
  const a=move?proposed.get(key)*km:start,b=a+(end-start);
  if(surveyHere){
   const candidate=checkTrial(axis,a,b);
   console.log(JSON.stringify({key,inputKm:[start/km,end/km],inputOverlapMetres:measured?.overlapMetres??null,
    move,...candidate}));
  }
  trials.push([a-ramp,b+ramp])
 }
 trials.sort(([a],[b])=>a-b);
 for(let i=1;i<trials.length;i++)assert.ok(trials[i-1][1]<=trials[i][0],axis.name+' bridge overlap')
}
console.log({axes:railAxes.length,bridges:railAxes.reduce((n,a)=>n+a.bridges.length,0),conflicts,siteConflicts});
if(process.argv.includes('--check'))assert.deepEqual([...conflicts,...siteConflicts],[],'Input bridge clearance');
