import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {g102CabinFixtures,nextG102CabinYaw} from '../site/city2d-g102-cabin.js';
import {transitCabinLocation,railCameraControls} from '../site/city2d-rail-resume.js';
import {blocker} from '../site/city2d-geometry.js';
import {camera,rotate} from '../site/city2d-orbit.js';
import {cabinScene} from '../site/city2d-terminal.js';
import {upright,groundPitch} from '../site/city2d-projection.js';

const a='喜乐西站',b='松泽湖站',line={name:'G102',mode:'高铁'};
const directions=[{line,from:a,to:b},{line,from:b,to:a}];
const city=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const transit=await readFile(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const within=(p,q)=>p.every((value,i)=>Math.abs(value-q[i])<1e-8);
const noop=()=>{};

test('a phone and a short landscape retain real click targets, fixture barriers and walking directions at every G102 cabin yaw',()=>{
 for(const leg of directions){
  const room=transitCabinLocation(line.mode,line.name,leg.from,leg.to)+':1';
  for(const [w,h] of [[320,610],[667,320]])for(const degrees of [0,90,180,270]){
   const angle=degrees*Math.PI/180,pivot=[415,220],scale=1.35;
   const c=camera(angle,...pivot,w,h,scale,0,0,false,0,true);
   assert.equal(c.pitch,1);
   const pixel=(x,y)=>{
    const [u,v]=rotate(x-pivot[0],y-pivot[1],angle);
    return [c.sx+u*scale,c.sy+v*scale]
   };
   for(const rect of g102CabinFixtures){
    const hit=[rect[0]+rect[2]/2,rect[1]+rect[3]/2],world=c.point(...pixel(...hit));
    assert.ok(within(world,hit),String(degrees));
    assert.equal(blocker(room,...world,{},true),'metal');
   }
   for(const point of [[420,195],[420,231],[313,267],[466,402]]){
    const world=c.point(...pixel(...point));
    assert.ok(within(world,point));
    assert.equal(blocker(room,...world,{},true),undefined);
   }
   for(const [h,v] of [[1,0],[0,1],[0,-1],[-1,0]]){
    const [dx,dy]=rotate(h,v,-angle);
    const [sx,sy]=pixel(pivot[0]+dx,pivot[1]+dy),[ox,oy]=pixel(...pivot);
    assert.ok(within([sx-ox,sy-oy],[h*scale,v*scale]));
   }
  }
 }
 assert.equal(camera(Math.PI,20,25,500,400,1,0,0).pitch,groundPitch,'exterior still uses the existing landscape projection');
 assert.match(city,/const pitch=angle\(\)&&!flatTrainCabin\(\)\?cam.pitch:1/);
 assert.match(city,/cam\.point\(i,j\)/);
});

test('rotated art leaves cabin labels and people upright and does not apply exterior foreshortening',()=>{
 let transform=Math.PI/2;
 const stack=[],drawn=[];
 const context=new Proxy({
  save(){stack.push(transform)},restore(){transform=stack.pop()},translate:noop,rotate(v){transform+=v},
  scale(){throw Error('flat orbit must not apply the exterior height correction')},
  fillText(text){drawn.push([text,transform])},
  flatOrbit:true,orbit:Math.PI/2
 },{get:(obj,key)=>obj[key]??noop,set:(obj,key,value)=>{obj[key]=value;return true}});
 cabinScene(context,{...directions[0],cabinRestAvailable:true,cabinJourneyNeighbor:'同车旅客'},0);
 assert.equal(transform,Math.PI/2);
 for(const label of ['1F','大件行李','小憩位','同车旅客'])assert.ok(drawn.some(q=>q[0]===label&&q[1]===0),label);
 upright(context);
 assert.equal(transform,0);
});

test('the actual railway control turns the active G102 view instead of ejecting the rider or altering train motion',()=>{
 const code=transit.slice(transit.indexOf("   const left=btn(panel,'↶'"),transit.indexOf('   function focusCar(',transit.indexOf("   const left=btn(panel,'↶'")));
 let inside=false,cabin=0,repaints=0;
 const buttons=[],route={alignment:{},fraction:.23,focus:0},game={dataset:{}};
 const scope=vm.createContext({route,game,panel:{},bearing:0,turnRail:null,
  restore:{cabinYaw:()=>cabin,turnCabin:step=>{cabin=nextG102CabinYaw(cabin,step);return true}},
  btn:(_panel,label,onclick)=>{const node={textContent:label,onclick,setAttribute(k,v){this[k]=v}};buttons.push(node);return node},
  cameraControl:railCameraControls({inside:()=>inside,setInside:v=>{inside=v},repaint:()=>{repaints++}})
 });
 vm.runInContext(code,scope);
 const [left,home,right]=buttons;
 right.onclick();assert.equal(route.bearing,1);assert.equal(repaints,2);
 inside=true;game.dataset.cabin='高铁';right.onclick();
 assert.equal(inside,true);assert.equal(cabin,90);assert.equal(route.bearing,1);assert.equal(repaints,2);
 assert.equal(left['aria-label'],'车厢左转');assert.equal(home.textContent,'车厢 90° · 回正');
 right.onclick();assert.equal(cabin,180);
 left.onclick();assert.equal(cabin,90);
 home.onclick();assert.equal(cabin,0);assert.equal(route.fraction,.23);assert.equal(route.focus,0);
 inside=false;delete game.dataset.cabin;
 scope.turnRail(7);assert.equal(route.bearing,7);assert.equal(repaints,3);
 assert.equal(route.fraction,.23);assert.equal(left['aria-label'],'跟车左转');
 assert.equal(nextG102CabinYaw(0,-1),270);assert.equal(nextG102CabinYaw(270,1),0);
});

test('G102 turning state is local to its current passenger scene and cannot alter people or any rail record',()=>{
 const source=city.slice(city.indexOf('  leave.turnCabin=step=>{'),city.indexOf(' if(hasWindow){',city.indexOf('  leave.turnCabin=step=>{')));
 assert.match(source,/passage!==leave\|\|!trainRide\|\|!canvas.dataset.cabin\|\|windowSide\|\|paused\(\)/);
 assert.doesNotMatch(source,/railLife|track\(|\.view\(|\bx\s*=|\by\s*=|trainRide\s*=/);
 const keyboard=transit.slice(transit.indexOf(" document.addEventListener('keydown',e=>",transit.indexOf(' let turnRail;')),transit.indexOf(' let frame,trip'));
 assert.match(keyboard,/!cabin&&key==='arrowleft'/);
 assert.match(keyboard,/!cabin&&key==='arrowright'/);
 assert.match(keyboard,/cabin&&!turnRail.cabin/);
});
