// node --experimental-vm-modules --test tools/r134-g102-same-train-window-yaw.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

process.env.CITY_NATIONAL='1';
const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8'),mods=new Map();
function module(n){if(!mods.has(n))mods.set(n,new vm.SourceTextModule(read(n),{identifier:n}));return mods.get(n)}
async function load(n){const m=module(n);if(m.status==='unlinked')await m.link(p=>module(p.replace(/^\.\//,'').split('?')[0]));
 if(m.status==='linked')await m.evaluate();return m.namespace}
const {railAxes,connections}=await load('city2d-hubs.js');
const {trainPosition}=await load('city2d-alignment.js');
const {railCameraControls,transitCabinLocation}=await load('city2d-rail-resume.js');
const {blocker}=await load('city2d-geometry.js');
const {g102WindowApproaches,g102WindowCamera,g102NearbyWindow,isG102CabinLeg,nextG102CabinYaw}=await load('city2d-g102-cabin.js');
const {wrap}=await load('city2d-orbit.js');
const {consist}=await load('city2d-terminal.js');
const city=read('city2d.js'),transit=read('city2d-transit.js');
const part=(s,start,end)=>{const a=s.indexOf(start),b=s.indexOf(end,a);assert.ok(a>=0&&b>a);return s.slice(a,b)};
const lift=new Function('env',`
 const {g102NearbyWindow,isG102CabinLeg,nextG102CabinYaw,transitCabinLocation,blocker,wrap}=env;
 const car=false,world63OwnerPlay=true,canvas={dataset:{},focus(){}},worldViewport={classList:{add(){},remove(){},toggle(){}},append(){}};
 const locNames={},guideLines={},stop=()=>{},clearInput=()=>{},closePerspective=()=>{},destinations=()=>{},refresh=()=>{},pad=()=>{},tell=()=>{},labelOrbit=()=>{},resize=()=>{};
 const paused=()=>false,button=(textContent,onclick)=>({textContent,onclick,remove(){}});
 let x=0,y=0,locationId='street',floor,room,passage,trainRide,path,nav,lastPaint,lastTrainFrame,yaw=0,railYawOffset=0;
 const exterior=()=>trainRide&&!canvas.dataset.cabin;
 const walkable=(x,y)=>!blocker(locationId+':1',x,y,null,true);
 `+part(city,'function boardPassenger(leg){','// A station name or')+
 '\nreturn {boardPassenger,track(route){'+part(city,' track(route){',' railLife:async a=>{').slice(' track(route){'.length).trimEnd()+
 ` exterior,canvas,point:(u,v)=>{x=u;y=v},setMapOffset:k=>{railYawOffset=k},
 snapshot:()=>({x,y,locationId,passage,trainRide,yaw,railYawOffset})}`);
const paint=new Function('leg','restore','track','trainPosition','consist',
 `let route,railRatio; `+part(transit,' const paintRailPosition=','  reset(line.mode+')+
 ` return (r,f)=>{route=r;railRatio=f;paintRailPosition()}`);
test('same G102 cabin/window/exterior toggles keep requested angles and original passenger location',()=>{
 const line=connections.find(l=>l.name==='G102'),alignment=railAxes.find(r=>r.name==='G102');
 assert.ok(line&&alignment);
 for(const [from,to] of [line.path,line.path.slice().reverse()]){
  const leg={line,from,to},car=lift({g102NearbyWindow,isG102CabinLeg,nextG102CabinYaw,transitCabinLocation,blocker,wrap});
  const restore=car.boardPassenger(leg);
  const place=g102WindowApproaches.find(p=>!blocker(car.snapshot().locationId+':1',p.x,p.y,null,true));
  assert.ok(place);
  const route={alignment,line:'G102',ordinary:false,bearing:3,focus:0};
  const track=car.track,render=paint(leg,restore,track,trainPosition,consist);
  let fraction=.29;
  const camera=railCameraControls({inside:()=>!!car.canvas.dataset.cabin,setInside:restore.view,repaint:()=>render(route,fraction)});
  render(route,fraction);car.setMapOffset(2);render(route,fraction);
  assert.equal(car.snapshot().yaw,5);
  camera.toggle();car.point(place.x,place.y);
  assert.equal(restore.turnCabin(1),true);
  assert.equal(restore.cabinYaw(),90);
  assert.equal(restore.window(place.side),true);
  assert.equal(restore.turnCabin(1),false,'window locks the room-only rotation');
  fraction=.33;render(route,fraction);
  const onWindow=car.snapshot();
  assert.ok(onWindow.trainRide.windowPose);
  assert.ok(g102WindowCamera(onWindow.trainRide.windowPose,place.side));
  assert.equal(onWindow.trainRide.direction,from===alignment.from?1:-1);
  assert.equal(onWindow.yaw,5);
  assert.equal(restore.window(0),true);
  assert.equal(restore.cabinYaw(),90);
  camera.follow(()=>{route.focus=consist.cars-1});
  const outside=car.snapshot();
  assert.equal(outside.yaw,5);assert.equal(outside.railYawOffset,2);assert.equal(outside.trainRide.windowPose,null);
  assert.ok(outside.trainRide.at!==onWindow.trainRide.at,'the exterior now focuses the tail, not the window');
  assert.equal(outside.locationId,onWindow.locationId);assert.equal(outside.passage,restore);assert.deepEqual([outside.x,outside.y],[place.x,place.y]);
  camera.toggle();assert.equal(restore.cabinYaw(),90);
  assert.equal(car.snapshot().trainRide.direction,onWindow.trainRide.direction);
 }
});
