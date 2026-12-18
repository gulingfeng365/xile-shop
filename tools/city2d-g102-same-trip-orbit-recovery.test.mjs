import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const app=read('city2d.js'),transit=read('city2d-transit.js'),geo=read('city2d-geometry.js');
const strip=s=>s.replace(/^import .*$/gm,'').replace(/\bexport /g,'');
function grab(s,first,last){
 const i=s.indexOf(first),j=s.indexOf(last,i+first.length);
 assert(i>=0&&j>i,first);return s.slice(i,j);
}
const turn=grab(app,'function turn(n){',"$('turnLeft').onclick").replace('function turn(','function mapTurn(');
const board=grab(app,'function boardPassenger(leg','\n// A station name');
const track=grab(app,' track(route){','\n railLife:').trim().replace(/},$/,'}').replace(/^track/,'function track');
const orbit=grab(transit,'   const cameraControl=railCameraControls','  }else if(!flightHud&&transitSize[line.mode])');
const paint=grab(transit,'  const paintRailPosition=()=>{','  reset(line.mode+');
const inside=strip(geo.match(/export function inside\([\s\S]*?\n}/)[0]);
const wrap=strip(read('city2d-orbit.js').split('\n').find(l=>l.includes('export const wrap=')));
const line={mode:'高铁',name:'G102',path:['喜乐西站','松泽湖站'],seconds:40};
const proof={id:'fixture-reset-view',line:line.name,from:line.path[1],to:line.path[0],generation:2,
 motionProtocol:'world63-dual-phase-v1',departMotion:10000,arriveMotion:50000};
const scope='f'.repeat(64),state=new Map();
const storage={getItem:key=>state.get(key)??null,setItem:(key,value)=>state.set(key,value),removeItem:key=>state.delete(key)};
const setup=`
const steps=16,{auth,scope:identity,resumed,storage:sessionStorage,line}=fixture;
const proof=auth,leg={line,from:proof.from,to:proof.to},society={sessionRejected:()=>false,
 visualReturnScope:()=>identity,trafficTime:()=>28000,tradeSnapshot:()=>({me:{generation:proof.generation,railJourney:proof}})};
let x=0,y=0,yaw=0,railYawOffset=0,trainRide,locationId='street',floor=0,room,passage,car=false,path=[],nav='',lastPaint='',lastTrainFrame=0;
const stop=()=>{},clearInput=()=>{},closePerspective=()=>{},paused=()=>false,destinations=()=>{},refresh=()=>{},pad=()=>{},tell=()=>{},resize=()=>{};
const canvas={dataset:{},focus(){}},game=canvas,locNames={},guideLines={},world63OwnerPlay=true,formalVehicles=true;
const worldViewport={classList:{add(){},remove(){},toggle(){}},append(){}};
const performance={now:()=>1000},handlers={};
const addEventListener=(name,fn)=>handlers[name]=fn,removeEventListener=name=>delete handlers[name];
const document={hidden:false,addEventListener,removeEventListener};
const exterior=()=>trainRide&&!canvas.dataset.cabin,canOrbit=()=>!!exterior(),labelOrbit=()=>{},$=()=>({}),waypoint=null;
const walkable=(x,y)=>inside(x,y,g102CabinFloor,-9)&&!g102CabinFixtures.some(rect=>inside(x,y,rect,7));
const button=()=>({remove(){}}),btn=(_,textContent,act)=>({textContent,act,dataset:{},setAttribute(){}});
const panel={prepend(){}},route={line:line.name,focus:0,alignment:{}},consist={cars:8,pitch:600};
let turnRail,bearing=0;const railRatio=.45;
const trainPosition=(_,__,frac,focus)=>({x:frac*100,y:focus,at:frac*1000,playerX:5,playerY:6});
`;
const exercise=`
paintRailPosition();
return {
 turnUsingBoth(){right.act();tail.act();mapTurn(yaw+1);mapTurn(yaw+1);handlers.pagehide();return this.read()},
 read:()=>({degrees:yaw*22.5,car:route.focus,dir:game.dataset.follow,inside:!!game.dataset.cabin,
  label:turn.textContent,position:[x,y],from:leg.from,to:leg.to})
};
`;
const page=new Function('fixture',[
 strip(read('city2d-rail-resume.js')),strip(read('city2d-g102-cabin.js')),inside,wrap,setup,
 board,track,turn,paint,'const restore=boardPassenger(leg,{receipt:proof,resumed,cars:consist.cars});','{',orbit,exercise,'}'
].join('\n'));
const initial=page({auth:proof,scope,resumed:false,storage,line}).turnUsingBoth();
assert.equal(initial.degrees,67.5);assert.equal(initial.car,7);
const recovered=page({auth:proof,scope,resumed:true,storage,line}).read();
assert.equal(recovered.degrees,67.5,'the effective map angle must survive a same-journey refresh');
assert.equal(recovered.label,'跟车 4/16 · 复位');assert.equal(recovered.car,7);
assert.equal(recovered.inside,false);assert.deepEqual(recovered.position,[420,402]);
assert.equal(recovered.from,'松泽湖站');assert.equal(recovered.to,'喜乐西站');
const different=page({auth:{...proof,id:'unrelated-fixture'},scope,resumed:true,storage,line}).read();
assert.equal(different.degrees,0);assert.equal(different.car,0);
