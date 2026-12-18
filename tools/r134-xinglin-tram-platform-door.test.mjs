import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {railY,railClock,railways} from '../site/city2d-corridors.js';
const source=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
const vehicles=source('city2d-vehicles.js'),boulevard=source('city2d-boulevard.js'),
 transit=source('city2d-transit.js'),city=source('city2d.js');
function slice(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j)}
const doorPose=slice(boulevard,'    const doors=road.station','    if(actors){');
const invoke=slice(vehicles,'export function tramSet(','function longDistance') .replace('export ','');
const door=slice(vehicles,'  if(door){\n   const mid=(a+b)/2,','   continue');
const checkBoard=slice(transit,'export function canBoardTransitLeg(','export function transfersAtArrival').replace('export ','');
const arrival=slice(city,'function arrivedAtTransitPlatform(station,','const journeyHud');
const renderPass=new Function('tile','d','v','open','road','u',doorPose+
 'return {doors,tramDoorSide};');
const actualFrames=(leg,bodySide,outside)=>{
 const calls=[];
 const ctx=new Proxy({orbit:outside ? .6 : 0},{get(o,k){return o[k]??(()=>{})}});
 const segment=new Function('a','b','v','h','ink','ivory','detail','color','tram','dark','side','rail','panel','stroke',
    'const door=true;for(let i=0;i<1;i++){'+door+'\ncontinue;}}');
 const transitVehicle=(_ctx,x,y,angle,kind,color,_t,detail)=>{
  const openings=[];
  const panel=(u,z,_v,lo,hi)=>{
   if(lo===9&&hi===55)openings.push([u,z]);
  };
  segment(-12,12,bodySide*22.6,61,'#142','#ffd',detail,color,true,'#333',bodySide,true,panel,()=>{});
  assert.equal(openings.length,2);
  const gap=openings[1][0]-openings[0][1];
  calls.push({x,angle,kind,gap});
 };
 new Function('ctx','d','doors','tramDoorSide','stand','ink','tramSpacing','tramLength','transitVehicle',invoke+
  '\ntramSet(ctx,0,0,d,"#aaa",0,doors,tramDoorSide);')(ctx,leg.d,leg.doors,leg.tramDoorSide,()=>{},'#111',138,408,transitVehicle);
 return calls;
};

test('Xinglin T1 westbound at the confirmed north platform exposes only the platform-facing passenger door',()=>{
 const point=[7899922,8349061],tile={key:241552488,y:8348960,stops:{'tram-241552488':point}};
 const road={station:{name:'杏林书院'}};
 for(const orbit of [false,true]){
  const west={d:-1,...renderPass(tile,-1,railY(-1),1,road,631)};
  assert.equal(west.tramDoorSide,1);
  assert.ok(point[1]<tile.y+railY(-1));
  assert.ok(actualFrames({...west,tramDoorSide:undefined},-1,orbit).every(s=>s.gap>0),'old ungated rendering exposed the far-side openings');
  for(const [side,gaps] of [[1,true],[-1,false]]){
   const sections=actualFrames(west,side,orbit);
   assert.equal(sections.length,3);
   for(const s of sections){
    assert.equal(s.angle,Math.PI);
    assert.equal(Math.sign(side*Math.cos(s.angle)),side===1?-1:1);
    assert.equal(s.gap>0,gaps);
   }
  }
  const east={d:1,...renderPass(tile,1,railY(1),1,road,631)};
  assert.equal(east.tramDoorSide,undefined,'no south platform invented');
  assert.ok(actualFrames(east,-1,orbit).every(s=>s.gap>0),'legacy east visuals unchanged');
 }
 assert.equal(renderPass(tile,-1,railY(-1),1,road,630).doors,0);
 assert.equal(railClock(10000,-1).waiting,true);
 // The existing physical admission predicate itself receives station/mode,
 // not the direction. Both decisions still return true at this north anchor.
 const station={name:'杏林书院'},line=railways.find(r=>r.name==='杏林 T1'&&r.mode==='有轨电车');
 assert.deepEqual(line.path.slice(0,3),['杏林广场','杏林书院','梧桐园']);
 const view=new Function('origin','point','legs',arrival+checkBoard+
  'const cycleRide=false,silverRide=false,car=null,cab=null,passage=null,bridgeRide=null,x=point[0],y=point[1];\n'+
  'const inDetention=()=>false,indoor=()=>false,column=x=>Math.floor(x/840),row=y=>Math.floor((y+160)/720);\n'+
  'const transitPlatformPoint=()=>({x,y,id:"tram-241552488",checkpoint:null});const transitPlatformKind=()=>"tram";\n'+
  'return legs.map(l=>canBoardTransitLeg(l,origin,arrivedAtTransitPlatform,true))');
 assert.deepEqual(view(station,point,[{line,from:station.name,to:line.path[0]},{line,from:station.name,to:line.path[2]}]),[true,true]);
 assert.match(boulevard,/tramSet\(c,x,y,d,color,clock.waiting\?0:t,doors,tramDoorSide\)/);
});
