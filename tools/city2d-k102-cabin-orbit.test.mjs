import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {isK102CabinLeg,isG102CabinLeg,rotatableRailCabin,nextG102CabinYaw,g102NearbyWindow} from '../site/city2d-g102-cabin.js';
import {railCameraControls,transitCabinLocation} from '../site/city2d-rail-resume.js';
import {connections,railAxes} from '../site/city2d-hubs.js';
import {trainPosition} from '../site/city2d-alignment.js';
import {camera,rotate} from '../site/city2d-orbit.js';
import {blocker} from '../site/city2d-geometry.js';
import {cabinScene} from '../site/city2d-terminal.js';

const line=connections.find(r=>r.name==='K102'),[a,b]=line.path;
const actual=[{line,from:a,to:b},{line,from:b,to:a}];
const within=(p,q)=>p.every((v,i)=>Math.abs(v-q[i])<1e-7);

test('K102 rotates the existing ordinary cabin in either direction, with unchanged walking and camera direction',()=>{
 const align=railAxes.find(r=>r.name===line.alignment);
 const aPose=trainPosition(align,a,.40,0,4),bPose=trainPosition(align,b,.60,0,4);
 const axisAngle=Math.atan2(Math.sin(aPose.axis-bPose.axis),Math.cos(aPose.axis-bPose.axis));
 assert.ok(Math.abs(Math.abs(axisAngle)-Math.PI)<1e-8,'switching the real travel direction reverses the train tangent');
 for(const leg of actual){
  assert.equal(isK102CabinLeg(leg),true);
  assert.equal(rotatableRailCabin(leg),true);
  assert.equal(g102NearbyWindow(leg,260,89),null,'ordinary cabin never inherits the G102 window');
  const room=transitCabinLocation(line.mode,line.name,leg.from,leg.to)+':1';
  for(const [w,h] of [[320,610],[667,320]])for(const degrees of [0,90,180,270]){
   const angle=degrees*Math.PI/180,pivot=[420,402],scale=1.35;
   const c=camera(angle,...pivot,w,h,scale,0,0,false,0,true);
   const pixel=(x,y)=>{
    const [u,v]=rotate(x-pivot[0],y-pivot[1],angle);
    return [c.sx+u*scale,c.sy+v*scale];
   };
   assert.equal(c.pitch,1);
   const points=[[420,402],[437,425],[16,430]];
   for(const point of points){
    const real=c.point(...pixel(...point));assert.ok(within(real,point));
    assert.equal(blocker(room,...real,{},true),point[0]===16?'stone':undefined)
   }
   const [dx,dy]=rotate(1,0,-angle);
   assert.ok(within(pixel(pivot[0]+dx,pivot[1]+dy),[c.sx+scale,c.sy]));
  }
 }
 assert.equal(rotatableRailCabin({...actual[0],to:'银杏路'}),false);
 assert.equal(isG102CabinLeg(actual[0]),false);
 assert.equal(rotatableRailCabin({line:{name:'喜乐 2 号线',mode:'地铁'},from:a,to:b}),false);
});

test('the K102 cabin destination caption stays upright at the same physical place',()=>{
 const noop=()=>{};
 for(const leg of actual)for(const angle of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
  let current=angle;const stack=[],samples=[];
  const c=new Proxy({
   orbit:angle,flatOrbit:true,save(){stack.push(current)},restore(){current=stack.pop()},rotate(v){current+=v},translate:noop,
   scale(){throw Error('cabin orbit must not use exterior pitch')},fillText(t,x,y){samples.push({t,at:current})}
  },{get:(o,k)=>o[k]??noop,set:(o,k,v)=>{o[k]=v;return true}});
  cabinScene(c,leg,1);
  assert.ok(samples.some(p=>p.t.includes('K102')&&p.t.includes(leg.to)&&p.at===0));
  assert.equal(current,angle)
 }
});

test('the real manual rail arrows rotate inside K102, and only explicit view toggle enters exterior follow',async()=>{
 const transit=await readFile(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
 const city=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(city,/if\(world63OwnerPlay&&rotatableRailCabin\(leg\)\)\{\s*leave\.cabinYaw/);
 const i=transit.indexOf("   const left=btn(panel,'↶'");
 const j=transit.indexOf('  }else if(!flightHud',i);
 const code=transit.slice(i,j);
 const buttons=[],route={axis:.7,at:16270,focus:0},game={dataset:{}};
 let inside=false,yaw=0,paints=0;
 const setInside=v=>{inside=v;if(v)game.dataset.cabin=line.mode;else delete game.dataset.cabin};
 const context=vm.createContext({route,game,panel:{prepend(){}},formalVehicles:true,leg:actual[0],rotatableRailCabin,consist:{cars:8},
  bearing:0,turnRail:null,restore:{cabinYaw:()=>yaw,turnCabin:d=>{yaw=nextG102CabinYaw(yaw,d);return true}},
  btn:(_panel,textContent,onclick)=>{const b={dataset:{},textContent,onclick,setAttribute(){}};buttons.push(b);return b},
  cameraControl:railCameraControls({inside:()=>inside,setInside,repaint:()=>{paints++}})
 });
 vm.runInContext(code,context);
 const [left,center,right,,,toggle]=buttons;
 toggle.onclick();assert.equal(inside,true);
 left.onclick();assert.equal(yaw,270);assert.equal(inside,true);assert.equal(paints,2);
 right.onclick();assert.equal(yaw,0);assert.equal(inside,true);
 right.onclick();center.onclick();assert.equal(yaw,0);assert.equal(paints,2);
 toggle.onclick();assert.equal(inside,false);assert.equal(paints,3);
 right.onclick();assert.equal(route.bearing,1);assert.equal(route.at,16270);assert.equal(route.axis,.7);
});
