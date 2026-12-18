import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {g102CabinFloor,g102CabinFixtures,g102CabinVisual,g102NearbyWindow,g102WindowApproaches,isG102CabinLeg,nextG102CabinYaw} from '../site/city2d-g102-cabin.js';
import {railwayPassage,transitCabinLocation} from '../site/city2d-rail-resume.js';
import test from 'node:test';

const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const geometry=read('city2d-geometry.js');
const cut=(source,from,to)=>{
 const a=source.indexOf(from),b=source.indexOf(to,a+1);
 assert.ok(a>=0&&b>a);return source.slice(a,b)
};
const inside=cut(geometry,'export function inside(', '\n}').replace('export ','')+'\n}';
const collision=cut(geometry,' if(isG102CabinRoom(room)){','\n }')+'\n }';
const walkable=new Function('g102CabinFloor','g102CabinFixtures',
 inside+"\nreturn (x,y)=>!function(){const room='g102',walking=true,isG102CabinRoom=()=>true;"+collision+"}()"
)(g102CabinFloor,g102CabinFixtures);
const app=read('city2d.js'),transit=read('city2d-transit.js');
const boarding=cut(app,'function boardPassenger(', '\n// A station name');
const rail={mode:'高铁',name:'G102',path:['喜乐西站','松泽湖站'],seconds:40};
const receipt={id:'test-g102-board',line:'G102',from:rail.path[0],to:rail.path[1],generation:2,
 motionProtocol:'world63-dual-phase-v1',departMotion:10000,arriveMotion:50000};
const scope='a'.repeat(64),cars=8;
function storage(){
 const rows=new Map();let writes=0;
 return {getItem:key=>rows.get(key)??null,setItem:(key,value)=>{writes++;rows.set(key,value)},
  removeItem:key=>rows.delete(key),writes:()=>writes};
}
function page(store,{motion=28000,identity=scope,auth=receipt,resumed=true,proof=receipt}={}){
 const handlers={};
 const init=new Function('deps',`
  const {sessionStorage,society,walkable,g102CabinVisual,g102NearbyWindow,isG102CabinLeg,nextG102CabinYaw,railwayPassage,transitCabinLocation,handlers}=deps;
  let x=0,y=0,locationId='street',floor=0,room,passage,car=false,trainRide={},path=[],nav='',lastPaint='',lastTrainFrame=0;
  const stop=()=>{},clearInput=()=>{},closePerspective=()=>{},paused=()=>false,resize=()=>{},destinations=()=>{},refresh=()=>{},pad=()=>{},tell=()=>{};
  const canvas={dataset:{},focus(){}},locNames={},guideLines={},world63OwnerPlay=true,button=()=>({remove(){}});
  const worldViewport={classList:{add(){},remove(){},toggle(){}},append(){}};
  const addEventListener=(name,fn)=>handlers[name]=fn,removeEventListener=name=>delete handlers[name];
  const document={hidden:false,addEventListener,removeEventListener};
  ${boarding}
  return {boardPassenger,canvas,pose:()=>[x,y],move:(u,v)=>{x=u;y=v},room:()=>locationId};
 `);
 const page=init({sessionStorage:store,society:{visualReturnScope:()=>identity,sessionRejected:()=>false,
  tradeSnapshot:()=>({me:{generation:auth?.generation,railJourney:auth}}),trafficTime:()=>motion},
  walkable,g102CabinVisual,g102NearbyWindow,isG102CabinLeg,nextG102CabinYaw,railwayPassage,transitCabinLocation,handlers});
 const ride=page.boardPassenger({line:rail,from:proof?.from??receipt.from,to:proof?.to??receipt.to},
  proof?{receipt:proof,resumed,cars}:null);
 return {ride,page,save:()=>handlers.pagehide?.()};
}

test('hard reload restores the accepted G102 cabin pose and the same carriage view only',()=>{
 const local=storage(),live=page(local,{resumed:false});
 live.ride.view(true);
 live.page.move(466,402);
 assert.equal(live.ride.turnCabin(1),true);
 live.ride.captureRailVisual(9,7);
 live.save();
 const cold=page(local,{motion:34000});
 assert.deepEqual(cold.page.pose(),[466,402]);
 assert.equal(cold.page.canvas.dataset.cabin,'高铁');
 assert.equal(cold.ride.cabinYaw(),90);
 assert.deepEqual(cold.ride.savedRailVisual,{x:466,y:402,inside:true,yaw:90,bearing:9,focus:7});
 cold.ride.view(false);cold.save();
 const tail=page(local,{motion:35000});
 assert.equal(tail.ride.savedRailVisual.focus,7);
 assert.equal(tail.page.canvas.dataset.cabin,undefined);
 assert.deepEqual(tail.page.pose(),[466,402]);
 assert.equal(tail.page.room(),transitCabinLocation('高铁','G102',receipt.from,receipt.to));
 // An expired/other receipt, another character, or an uncertified path must
 // not use this presentation record even when bytes remain in the tab.
 for(const opts of [{motion:50000},{identity:'b'.repeat(64)},{proof:null},
  {auth:{...receipt,id:'different-board'}},{auth:{...receipt,generation:3}},{auth:null}]){
  assert.deepEqual(page(local,opts).page.pose(),[420,402]);
 }
 assert.match(transit,/verifiedRail\.set\(leg,\{me\}\);trip=\[leg\];ride\(\{resumed:true\}\)/);
 assert.match(transit,/railTrip&&formalVehicles&&isG102CabinLeg\(leg\)\?\{receipt:railTrip,resumed,cars:consist\.cars\}/);
 assert.match(transit,/focusCar\(restored\?\.focus\?\?0\)/);
 live.ride();assert.deepEqual(page(local).page.pose(),[420,402],'arriving removes only the matching tab record');
});

test('actual cabin collision rejects invalid/split cabin positions and foreign journey records',()=>{
 const local=storage(),built=g102CabinVisual({storage:()=>local,scope,receipt,cars,authorized:()=>true,walkable});
 const pose={x:466,y:402,yaw:90,inside:true,bearing:7,focus:4};
 assert.equal(built.remember(pose),true);
 for(const mutant of [{x:480,y:375},{x:626},{y:517.2},{bearing:16},{focus:8},{yaw:45}]){
  assert.equal(built.remember({...pose,...mutant}),false);
 }
 const blocked=g102CabinVisual({storage:()=>local,scope,receipt,cars,authorized:()=>true,
  walkable:(x,y)=>walkable(x,y)&&!(x>440&&x<446&&y===402)});
 assert.equal(blocked.read(),null,'an open endpoint behind a blocked approach is not restored');
 const newLeg=g102CabinVisual({storage:()=>local,scope,receipt:{...receipt,from:receipt.to,to:receipt.from},cars,
  authorized:()=>true,walkable});
 assert.equal(newLeg.read(),null);
 newLeg.forget();
 assert.deepEqual(built.read(),pose);
 assert.equal(local.writes(),1);
});

test('same in-motion reverse G102 restores only its actual side window',()=>{
 const local=storage(),reverse={...receipt,from:receipt.to,to:receipt.from};
 const leg={line:rail,from:reverse.from,to:reverse.to};
 const approach=g102WindowApproaches.find(q=>q.side===-1&&walkable(q.x,q.y));
 assert.equal(g102NearbyWindow(leg,approach.x,approach.y)?.side,-1);
 const route={auth:reverse,proof:reverse};
 const original=page(local,{...route,resumed:false,motion:48000});
 original.ride.view(true);original.page.move(approach.x,approach.y);
 assert.equal(original.ride.window(-1),true);
 original.save();
 const fresh=page(local,{...route,motion:49000});
 assert.equal(fresh.ride.windowSide(),0,'wait until the confirmed train pose is painted');
 assert.equal(fresh.ride.restoreSavedWindow(),true);
 assert.equal(fresh.ride.windowSide(),-1);
 assert.equal(fresh.page.canvas.dataset.g102Window,'left');
 assert.equal(fresh.ride.restoreSavedWindow(),false);
 for(const motion of [50000,52000])assert.equal(page(local,{...route,motion}).ride.restoreSavedWindow(),false);
 assert.equal(page(local,{...route,auth:{...reverse,id:'another'}}).ride.restoreSavedWindow(),false);
 assert.equal(page(local).ride.restoreSavedWindow(),false,'do not use a reverse view on a forward trip');
 const manual=page(local,route);manual.ride.view(false);
 assert.equal(manual.ride.restoreSavedWindow(),false,'manual camera change cancels restoration');
 const checked=g102CabinVisual({storage:()=>local,scope,receipt:reverse,cars,authorized:()=>true,walkable});
 const pose={x:approach.x,y:approach.y,yaw:0,inside:true,bearing:0,focus:0};
 for(const mutation of [{windowSide:1},{windowSide:2},{windowSide:-1,inside:false},{windowSide:-1,x:420,y:402}]){
  assert.equal(checked.remember({...pose,...mutation}),true);
  assert.equal(checked.read().windowSide,undefined);
 }
 assert.match(transit,/track\(\{\.\.\.route,\.\.\.pose,windowPose\}\);\s+\/\/[^\n]+\n\s+if\(restore\.restoreSavedWindow\?\.\(\)\)track/);
});
