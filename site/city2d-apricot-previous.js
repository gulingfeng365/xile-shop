// Frozen R327 survey, only for recovering riders who were already aboard.
import {wards} from './city2d-atlas.js';
import {originY,width} from './city2d-region.js';
import {metre} from './city2d-grid.js';

// Explicit transfer stops on different streets of the same city.
// Distance checks use the original map scale. Never enlarge a trip by a timer.
const paths=[
 [24,25,13,6,1],
 [24,25,13,12,0],
 [24,26,14,2],
 [24,25,20,15,16,4],
 [24,25,26,27,28,23],
 [24,25,20,8,3],
 [24,26,21,9,10,5],
 [24,26,28,16,11]
];
const pads=[null,null,null,null,null,112,108,136,110,133,113,null,112,134,109,136,107,137,128,118,122,124,118,129,137,107,136,109,133,113];
function station(n){
 const s=wards[n];
 if(s.city!==0||s.n!==n)throw Error('invalid city index');
 return pads[n]?{...s,surveyedFoot:[pads[n],n>=12&&n<=17?206:366]}:{...s}
}
// Junction columns and rows relative to the main terminus, separately
// surveyed for each direction. No repeated approach to add mileage.
const streets={"24-25":[[[-1,0],[-1,-1],[13,-1],[13,0]],[]],
 "25-13":[[[10,0],[10,-25],[13,-25],[13,-24]],[[11,-24],[11,-25],[13,-25],[13,0]]],
 "13-6":[[[7,-24],[7,-36]],[[-1,-36],[-1,-37],[16,-37],[16,-24]]],
 "6-1":[[[-2,-36],[-2,-49],[13,-49],[13,-48]],[[11,-48],[11,-36]]],
 "13-12":[[],[[-1,-24],[-1,-26],[14,-26],[14,-24]]],
 "12-0":[[[-2,-24],[-2,-49],[1,-49],[1,-48]],[[-2,-48],[-2,-49],[1,-49],[1,-24]]],
 "24-26":[[[-1,0],[-1,-1],[25,-1],[25,0]],[]],
 "26-14":[[[23,0],[23,-25],[25,-25],[25,-24]],[[23,-24],[23,-25],[26,-25],[26,0]]],
 "14-2":[[[22,-24],[22,-49],[25,-49],[25,-48]],[[23,-48],[23,-49],[25,-49],[25,-24]]],
 "25-20":[[[11,0],[11,-13],[25,-13],[25,-12]],[[23,-12],[23,0]]],
 "20-15":[[[23,-12],[23,-25],[37,-25],[37,-24]],[[26,-24],[26,-12]]],
 "15-16":[[[35,-24],[35,-26],[49,-26],[49,-24]],[]],
 "16-4":[[[47,-24],[47,-49],[49,-49],[49,-48]],[[47,-48],[47,-49],[50,-49],[50,-24]]],
 "25-26":[[[11,0],[11,1],[25,1],[25,0]],[]],
 "26-27":[[[23,0],[23,-1],[37,-1],[37,0]],[]],
 "27-28":[[[35,0],[35,1],[49,1],[49,0]],[]],
 "28-23":[[[47,0],[47,-13],[61,-13],[61,-12]],[[58,-12],[58,0]]],
 "20-8":[[[23,-12],[23,-37],[25,-37],[25,-36]],[[23,-36],[23,-37],[25,-37],[25,-12]]],
 "8-3":[[[23,-36],[23,-35],[38,-35],[38,-48]],[[35,-48],[35,-36]]],
 "26-21":[[[23,0],[23,-13],[37,-13],[37,-12]],[[35,-12],[35,-13],[25,-13],[25,0]]],
 "21-9":[[[35,-12],[35,-11],[37,-11],[37,-36]],[[35,-36],[35,-11],[37,-11],[37,-12]]],
 "9-10":[[[35,-36],[35,-37],[49,-37],[49,-36]],[]],
 "10-5":[[[47,-36],[47,-49],[61,-49],[61,-48]],[[58,-48],[58,-36]]],
 "26-28":[[[23,0],[23,1],[49,1],[49,0]],[]],
 "28-16":[[[47,0],[47,-25],[49,-25],[49,-24]],[[47,-24],[47,-25],[50,-25],[50,0]]],
 "16-11":[[[46,-24],[46,-37],[61,-37],[61,-36]],[[58,-36],[58,-24]]]};
function turns(a,b,corners){
 const origin=wards[24];
 const points=[[a.i,a.j],...corners.map(([i,j])=>[origin.i+i,origin.j+j]),[b.i,b.j]];
 const bearing=k=>{
  const [x,y]=points[k],[u,v]=points[k+1];
  if((x===u)===(y===v))throw Error('invalid street');
  return [Math.sign(u-x),Math.sign(v-y)]
 };
 return corners.map((_,k)=>[...points[k+1],bearing(k),bearing(k+1)])
}
export const apricotLines=paths.map((path,k)=>{
 const number=k+1,stops=path.map(station),name='杏花北苑 '+number+' 路';
 const bounds={west:(Math.min(...stops.map(s=>s.i))-3)*width,east:(Math.max(...stops.map(s=>s.i))+4)*width,
  north:originY(Math.min(...stops.map(s=>s.j))-3),south:originY(Math.max(...stops.map(s=>s.j))+4)};
 const key='apricot-city-v1/'+number;
 const runs=stops.slice(1).map((b,i)=>{
  const a=stops[i];
  if(Math.hypot((a.i-b.i)*width,originY(a.j)-originY(b.j))<400*metre)throw Error('stops too close');
  return {key:key+'/'+i,name,mode:'公交',color:'#25836c',corridor:true,bounds,stops:[a,b],turns:streets[a.n+'-'+b.n].map((t,d)=>d?turns(b,a,t):turns(a,b,t))}
 });
 return {number,key,bounds,name,runs,stops}
});

export {apricotLines as previousLines};
const apricotTiming=[{"offset":0,"period":1200000,"turn":80000,"tail":1463.3997153704986,"runs":[["a005bf32",[14810,2250,19410,1400,28330,3080,33300,3030,42590,2710,52040,2550,65670,2370,74990,2680,83560,1430,88560,1000]],["e49ebc81",[10400,2760,19330,1070,98930,400,114170,760,118850,1320,128180,2670,131660,2520,136440,1220]],["04e7f07b",[10890,2270,20310,2580,29560,2750,95680,1880,105010,2670,110100,2910]],["90a0e6e9",[10410,2750,18980,1430,76220,760,85560,2660,99550,2010,108890,2660,118220,2670,127550,2670,136890,2660,140790,2100,145710,1080]],["90a0e6e9",[11174,1230,15964,1210,64534,1430,74294,2240,83204,3090,97204,2000,106534,2670,111624,2910]],["04e7f07b",[10403,2760,14313,2090,18883,1430,28233,2650,37553,2680,46883,2670,56223,2660,65553,2670,74883,2670,88883,2000,97793,1090,101463,330,104623,840,109463,3160,145033,430,149693,1340,158933,2760]],["e49ebc81",[10887,1590,18137,750,26267,1870,37337,930,42267,3070,127267,1000]],["a005bf32",[10398,2760,19738,2660,24658,3080,34068,2590,48138,1930,57358,2780]]]},{"offset":176000,"period":1200000,"turn":200000,"tail":1464.2143293005647,"runs":[["a005bf32",[14810,2250,19410,1400,28330,3080,33300,3030,42590,2710,52040,2550,65670,2370,74990,2680,83560,1430,88560,1000]],["e49ebc81",[10400,2760,19330,1070,98930,400,114170,760,118850,1320,128180,2670,131660,2520,136440,1220]],["bf9dc043",[10890,2270,20310,2580,29560,2750,38810,2750,48230,2580,57640,2590]],["3d3f8e84",[10770,1750,18160,2610,123540,620,132120,1420,137050,1070]],["3d3f8e84",[15932,490,19832,2100,29072,760,37652,1420,92812,840,97652,3160,133242,410,138002,1240]],["bf9dc043",[10767,2390,22017,750,31357,2660,40677,2680,50017,2660,59347,2670,68677,2670,78017,2660,87347,2670,91257,2090,99197,2060]],["e49ebc81",[10887,1590,18137,750,26267,1870,37337,930,42267,3070,127267,1000]],["a005bf32",[10398,2760,19738,2660,24658,3080,34068,2590,48138,1930,57358,2780]]]},{"offset":416000,"period":1200000,"turn":272000,"tail":1457.8640052062692,"runs":[["95f64ac0",[14810,2250,19410,1400,28330,3080,33300,3030,42590,2710,52040,2550,65670,2370,74990,2680,84320,2670,93660,2660,102990,2670,112320,2670,121660,2660,130990,2670,139560,1430,144400,1160]],["f9fe9811",[10570,2590,14820,1750,94420,400,109710,710,118950,760,122430,2520,127160,1270]],["4dfc2fb4",[10780,2390,18080,2700,118820,1260,128150,2670,132060,2090,136960,1100]],["4dfc2fb4",[11169,1220,15159,2010,19739,1420,28309,1430,83589,720,88439,3150,124029,410,128779,1250]],["f9fe9811",[10773,2380,22693,80,30733,1960,41353,1380,46733,2620,130953,1780,135883,3070]],["95f64ac0",[10569,2600,19899,2670,24979,2920,33899,3080,43499,2400,52559,2940,62319,2240,71239,3080,80819,2420,90229,2590,104299,1930,113519,2780]]]},{"offset":496000,"period":1440000,"turn":160000,"tail":1459.4600531992037,"runs":[["a005bf32",[14810,2250,19410,1400,28330,3080,33300,3030,42590,2710,52040,2550,65670,2370,74990,2680,83560,1430,88560,1000]],["a0b6ab24",[10400,2760,14310,2090,66880,1430,76210,2670,85550,2660,94880,2670,104210,2670,113550,2660,122880,2670,131450,1430]],["dd0df209",[14750,1490,46350,400,61630,720,70870,760,80210,2660,89540,2670,98870,2670,108210,2660,117540,2670,126870,2670,130340,2530,135050,1290]],["3aba0eef",[10870,2300,22120,750,31450,2670,40790,2660,50120,2670,59450,2670,68790,2660,78120,2670,86690,1430,94810,1880]],["f71155be",[10790,2370,49640,3150,53590,50,114170,1420,122740,1430,127620,1120]],["f71155be",[11165,1200,15165,2000,19735,1430,29075,2660,32975,2100,88135,840,93105,3030,128555,550,137875,680]],["3aba0eef",[10795,2370,20005,2790,29365,2640,38815,2550,48115,2700,57335,2780]],["dd0df209",[10872,1620,20312,2560,29602,2710,38832,2770,48212,2620,57622,590,64242,1380,69622,2620,105842,1780]],["a0b6ab24",[10490,1660,15550,940,63760,1790,73520,2240,82430,3090,92030,2400,101100,2930,110860,2240]],["a005bf32",[10398,2770,19738,2660,24658,3080,34068,2590,48138,1930,57358,2780]]]},{"offset":628000,"period":1200000,"turn":108000,"tail":1458.8049469906837,"runs":[["a005bf32",[14810,2250,19410,1400,28330,3080,33300,3030,42590,2710,52040,2550,65670,2370,74990,2680,83560,1430,88560,1000]],["e7953a50",[10400,2760,15110,1290,20480,630,29810,2670,39150,2660,48480,2670,57810,2670,67150,2660,76480,2670,85850,630,91490,360]],["c7ced8b8",[10570,2590,14820,1750,19040,1780,28390,2650,37710,2680,47050,2660,56370,2680,65710,2660,75040,2670,83610,1430,88600,1010]],["37025ec6",[10410,2750,15120,1290,20490,630,29820,2670,39160,2660,48490,2670,57820,2670,67160,2660,76490,2670,85870,620,91520,350]],["e42c5b5b",[10540,2620,14450,2090,67030,1420,76360,2670,85690,2670,95030,2660,104360,2670,113690,2670,123030,2660,131600,1430,136480,1120]],["e42c5b5b",[15194,1970,19894,1300,68474,1420,73424,3050,82474,2950,92204,2270,101134,3070,110754,2380]],["37025ec6",[10540,2620,19880,2660,24960,2920,33880,3080,43490,2390,52540,2950,62290,2250]],["c7ced8b8",[10407,2750,19747,2660,24687,3060,33757,2930,43497,2260,52427,3070,62007,2420]],["e7953a50",[10567,2590,19897,2670,24987,2910,33897,3090,43497,2400,52557,2940,62317,2240]],["a005bf32",[10398,2760,19738,2660,24658,3080,34068,2590,48138,1930,57358,2780]]]},{"offset":896000,"period":1200000,"turn":116000,"tail":1456.6100813208614,"runs":[["a005bf32",[14810,2250,19410,1400,28330,3080,33300,3030,42590,2710,52040,2550,65670,2370,74990,2680,83560,1430,88560,1000]],["a0b6ab24",[10400,2760,14310,2090,66880,1430,76210,2670,85550,2660,94880,2670,104210,2670,113550,2660,122880,2670,131450,1430]],["ffda832b",[14750,1490,46350,400,61630,720,114210,1420,122780,1430,127770,1010]],["a692f7a2",[10420,2750,15120,1300,20500,620,25530,2970,34500,3030,43830,2670,53160,2670,62500,2660,71830,2670,81470,2360,90540,930,143910,630,148950,2960]],["a692f7a2",[11172,1260,15962,1210,64542,1420,74272,2270,83202,3070,92812,2390,101882,2930,111612,2270]],["ffda832b",[10414,2740,14324,2090,18894,1430,27474,1420,34624,850,39474,3150,75044,430,82994,50,86064,930,90994,3070]],["a0b6ab24",[15550,690,63760,1790,73520,2240,82430,3090,92030,2400,101100,2930,110860,2240]],["a005bf32",[10398,2770,19738,2660,24658,3080,34068,2590,48138,1930,57358,2780]]]},{"offset":1048000,"period":1440000,"turn":20000,"tail":1459.5955546847545,"runs":[["95f64ac0",[14810,2250,19410,1400,28330,3080,33300,3030,42590,2710,52040,2550,65670,2370,74990,2680,84320,2670,93660,2660,102990,2670,112320,2670,121660,2660,130990,2670,139560,1430,144400,1160]],["fd916d4c",[10570,2590,14820,1750,67040,1780,76390,2650,85710,2680,95050,2660,104370,2680,118370,2000,127710,2660,131620,2090,136520,1100]],["e8efb034",[10490,2670,15200,1290,20570,630,29950,620,65900,50,81230,670,131010,220]],["c8719d1b",[10540,2630,14450,2090,19020,1430,28360,2660,37690,2670,47020,2670,61020,2000,70360,2660,83600,760,88570,1030]],["e747152f",[10430,2730,14340,2090,66910,1430,76250,2660,85580,2670,94910,2670,104250,2660,113580,2670,122910,2670,131490,1420,136460,1030]],["e747152f",[10431,2730,19801,630,68371,1430,73421,2950,82371,3050,92011,2360,101041,2970,110771,2270]],["c8719d1b",[10435,2730,19765,2670,29095,2670,38435,2660,43495,2940,52435,3060,62045,2390]],["e8efb034",[10542,2610,15252,1290,18402,850,23252,3150,58702,550,62362,340,69432,930,74492,2940,115872,620,125242,630,130952,290]],["fd916d4c",[10490,2680,14400,2090,33770,2630,47770,2000,57120,2650,66480,640,119320,1160]],["95f64ac0",[10569,2590,19899,2670,24979,2920,33899,3080,43499,2400,52559,2940,62319,2240,71239,3080,80819,2420,90229,2590,104299,1930,113519,2780]]]},{"offset":1220000,"period":1440000,"turn":156000,"tail":1455.1299087954685,"runs":[["95f64ac0",[14810,2250,19410,1400,28330,3080,33300,3030,42590,2710,52040,2550,65670,2370,74990,2680,84320,2670,93660,2660,102990,2670,112320,2670,121660,2660,130990,2670,139560,1430,144400,1160]],["0daeedfd",[10570,2590,15620,950,20640,980,29990,2650,39310,2680,48650,2660,57970,2680,71970,2000,81310,2660,90640,2670,99970,2670,109310,2660,118640,2670,127970,2670,137310,2660,142010,1300,147670,340]],["893b37ba",[10540,2620,14450,2090,94410,40,109690,720,114330,1360]],["d03784eb",[10790,1690,18070,2720,70770,1300,84770,2000,94110,2660,103440,2670,112770,2670,122110,2660,131440,2670,140010,1430,144900,1110]],["d03784eb",[11206,1170,20636,570,23796,840,28706,3090,64156,550,68796,1360,78126,2670,87066,3060,91986,3080,101406,2580,110816,2590]],["893b37ba",[10796,2370,18166,630,27496,2670,30856,2640,34516,340,41586,930,46586,3000,131156,1430,136106,3050]],["0daeedfd",[10540,2620,19880,2660,24960,2920,33880,3080,43490,2390,52540,2950,62290,2250,75880,2410,80820,3060,89890,2930,99630,2260,108560,3070,118140,2420]],["95f64ac0",[10569,2590,19899,2670,24979,2920,33899,3080,43499,2400,52559,2940,62319,2240,71239,3080,80819,2420,90229,2590,104299,1930,113519,2780]]]}];
import {physicalBusWork,compiledPhysicalBusAt} from './city2d-physical-bus.js';
import {streetBusStandingPoint,visibleStreetBusBoarding,roadVehicleFootprint} from './city2d-traffic.js?v=w63owner2-r350-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-r849-transport-qa-v1';
import {busGeometryStamp} from './city2d-bus-schedule.js';
import {blocker} from './city2d-geometry.js';
import {pedestrianRoadPlace} from './city2d-streets.js';

const dwell=9000;
const valid=t=>Number.isFinite(t)&&t>=0;
const close=(s,x,y,r)=>x>=s.bounds.west-r&&x<=s.bounds.east+r&&y>=s.bounds.north-r&&y<=s.bounds.south+r;
function platform(w,b){
 const p=streetBusStandingPoint(b);
 if(!p||pedestrianRoadPlace(w.at(p.x,p.y),p.x,p.y))return null;
 const body={...roadVehicleFootprint(b),kind:'bus',route:b.route};
 return visibleStreetBusBoarding(b,b,p.x,p.y,{walkable:(x,y)=>!blocker('street',x,y,w,true),bodies:[body]})?p:null
}
// Every edge is surveyed in both directions before any part of the line opens.
export function* surveyLine(w,line,cache=new Map(),policy=apricotTiming[line.number-1]){
 const sections=[],points=new Map();
 for(const spec of line.runs){
  const id=spec.stops.map(p=>p.n).join('/');
  if(!cache.has(id)){
   const route=yield* physicalBusWork(w,{...spec,corridor:false});
   if(!route||route.legs.some(l=>l.viaOriginal||l.length<400*metre))return null;
   cache.set(id,{route,stamp:busGeometryStamp(route)})
  }
  const {route,stamp}=cache.get(id);
  const r={...route,key:spec.key,name:spec.name};
  for(const t of [1,dwell+r.legs[0].travel+1]){
   const b=compiledPhysicalBusAt(t,r),p=platform(w,b);
   if(!p)return null;
   const previous=points.get(b.atStop);
   if(previous&&Math.hypot(p.x-previous.x,p.y-previous.y)>.001)return null;
   points.set(b.atStop,p)
  }
  sections.push({r,stamp});yield
 }
 const runs=[],index=new Map();
 let end=0;
 for(const dir of [0,1])for(const {r,stamp} of dir?sections.slice().reverse():sections){
  const [expected,holds]=policy.runs[runs.length];
  if(stamp!==expected||holds.length%2)return null;
  const leg=r.legs[dir],prior=runs.at(-1)?.leg.poses.at(-1),first=leg.poses[0];
  if(prior&&Math.hypot(prior.x-first.x,prior.y-first.y)>.001)return null;
  const start=end,board=start+(runs.length===sections.length?policy.turn:0);
  let delay=0;
  for(let k=0;k<holds.length;k+=2){
   if(holds[k]<dwell||holds[k]>=leg.travel+dwell||!(holds[k+1]>0)||k&&holds[k]<=holds[k-2])return null;
   delay+=holds[k+1]
  }
  end=board+dwell+leg.travel+delay;
  const from=r.stations[dir].name,to=r.stations[1-dir].name;
  const run={r,dir,leg,from,to,start,board,end,holds};
  if(!index.has(r.key))index.set(r.key,new Map());
  index.get(r.key).set(from,run);
  runs.push(run)
 }
 if(Math.abs(end+policy.tail-policy.period)>.001||policy.tail<0||policy.turn<0)return null;
 return {line,runs,index,points,policy}
}
export function cityRunAt(table,t,revision=0){
 if(!table||!valid(t))return null;
 const {line,policy,runs}=table,{offset,period}=policy;
 const cycle=Math.floor((t-offset)/period),base=cycle*period+offset,u=t-base;
 const run=runs.find(s=>t<base+s.end);
 // The final sub-cycle residue is at the origin, never carried through a light.
 const {r,dir,board,start,end,holds}=run??runs[0];
 const elapsed=run?t-(base+board):u-period;
 let nominal=Math.max(0,elapsed),brake=false;
 for(let k=0;k<holds.length;k+=2){
  if(nominal<holds[k])break;
  if(nominal<holds[k]+holds[k+1]){nominal=holds[k];brake=true;break}
  nominal-=holds[k+1]
 }
 const begin=dir?dwell+r.legs[0].travel:0;
 const bus=compiledPhysicalBusAt(begin+Math.min(nominal,dwell+r.legs[dir].travel-1e-5),r);
 if(!bus)return null;
 const rest=elapsed<0;
 return {...bus,cycle:run?cycle:cycle+1,vehicleId:line.key,groundRevision:revision,
  arrivalPhase:base+(run?0:period)+end,brake:rest||brake||bus.brake,
  ...(rest?{layover:true,alightOnly:true,stopped:false,atStop:null}:{}),
  segmentMetres:r.legs[dir].length/metre}
}
export function previousService({now=()=>performance.now()}={}){
 const byKey=new Map(apricotLines.flatMap(line=>line.runs.map(r=>[r.key,line])));
 const tables=new Map(),checked=new Set(),cache=new Map(),jobs=new Map();
 let scope,revision,request;
 function reset(w){
  const v=w?.busGroundRevision?.()??0;
  if(w!==scope||revision!==v){
   scope=w;revision=v;request=null;
   tables.clear();checked.clear();cache.clear();jobs.clear()
  }
 }
 const forStop=name=>byKey.has(name)?[byKey.get(name)]:apricotLines.filter(l=>l.stops.some(s=>s.name===name));
 function pump(w,{x,y,radius=1400,priority,finder=false,budgetMs=2,maxSteps=256}={}){
  reset(w);
  const forced=byKey.get(priority);
  const line=forced&&!checked.has(forced)?forced:
   (finder&&request?forStop(request).find(l=>!checked.has(l)):null)??
   apricotLines.find(l=>!checked.has(l)&&close(l,x,y,radius));
  if(!w||!line)return false;
  if(!jobs.has(line))jobs.set(line,surveyLine(w,line,cache));
  const task=jobs.get(line),until=now()+budgetMs;
  for(let i=0;i<maxSteps&&(i===0||now()<until);i++){
   const q=task.next();
   if(q.done){
    if(q.value)tables.set(line,q.value);
    checked.add(line);jobs.delete(line);return true
   }
  }
  return false
 }
 return {
  owns:key=>byKey.has(key),pump,
  pendingRoute(w,key){reset(w);return byKey.has(key)&&!checked.has(byKey.get(key))},
  pendingOrigin(w,i,j){reset(w);return apricotLines.find(l=>!checked.has(l)&&l.stops.some(s=>s.i===i&&s.j===j))?.runs[0].key??null},
  requestFinderStop(w,name){
   reset(w);const lines=forStop(name);request=lines.length?name:null;
   return !request?null:lines.some(l=>tables.has(l))?'ready':lines.some(l=>!checked.has(l))?'validating':'unavailable'
  },
  finderPlatform(w,name){
   reset(w);
   for(const table of tables.values())if(table.points.has(name))return table.points.get(name);
   return null
  },
  state(w,x,y){
   reset(w);const lines=apricotLines.filter(l=>close(l,x,y,1400));
   return !lines.length?'out-of-area':lines.some(l=>!checked.has(l))?'validating':lines.some(l=>tables.has(l))?'operating':'unavailable'
  },
  journey(w,key,from,destination){
   reset(w);
   const table=tables.get(byKey.get(key)),first=table?.index.get(key)?.get(from);
   if(!first)return null;
   let metres=0,count=0;
   for(const run of table.runs.slice(table.runs.indexOf(first))){
    if(run.dir!==first.dir)break;
    metres+=run.leg.length/metre;count++;
    if(run.to===destination)return {metres,count,seconds:Math.ceil((run.end-first.board-dwell)/1000)}
   }
   return null
  },
  services(w){
   reset(w);
   return [...tables.values()].flatMap(t=>t.runs.map(({r,from,to,leg})=>({from,to,
    line:{name:r.name,label:r.name,route:r.key,mode:'公交',path:[from,to],color:r.color,metres:leg.length/metre}})))
  },
  at(w,t,key){
   reset(w);const b=cityRunAt(tables.get(byKey.get(key)),t,revision);
   return b?.route===key?b:null
  },
  nearby(w,t,x,y,radius=1700){
   reset(w);const out=[];
   for(const table of tables.values()){
    if(!close(table.line,x,y,radius))continue;
    const b=cityRunAt(table,t,revision);
    if(b&&Math.abs(b.x-x)<=radius&&Math.abs(b.y-y)<=radius)out.push(b)
   }
   return out
  },
  nextArrival(w,t,key,name){
   reset(w);
   const table=tables.get(byKey.get(key)),run=table?.index.get(key)?.get(name);
   if(!run||!valid(t))return null;
   const {period,offset}=table.policy;
   const base=Math.floor((t-offset)/period)*period+offset;
   const board=base+run.board;
   return t<board?board:t<board+dwell?t:base+period+run.board
  },
  arrived(w,t,ride){
   reset(w);
   const table=tables.get(byKey.get(ride?.key)),run=table?.index.get(ride?.key)?.get(ride?.from);
   if(!run||run.to!==ride.to||ride.serviceRevision!==revision||!valid(t)||!valid(ride.arrivalPhase)||t<ride.arrivalPhase)return null;
   const {period,offset}=table.policy,delta=ride.arrivalPhase-offset-run.end;
   if(Math.abs(delta-Math.round(delta/period)*period)>.005)return null;
   return table.points.get(ride.to)??null
  }
 }
}
