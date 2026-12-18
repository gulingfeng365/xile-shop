import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const lights=readFileSync(new URL('../site/city2d-vehicle-lights.js',import.meta.url),'utf8');
function simulate(source,lights){
 const between=(start,end)=>{
  const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
  if(a<0||b<0) throw Error('Missing source boundary: '+start+' / '+end);
  return source.slice(a,b);
 };
 const setup=`
const ui=new Map, $=id=>ui.get(id)??(ui.set(id,{textContent:'',dataset:{},setAttribute(k,v){this[k]=v}}),ui.get(id));
const noop=()=>{}, tell=noop;
let car=false,cab=null,passage=null,cycleRide=null,bridgeRide=null,silverRide=null,coastRide=null,roadPosting=false,roadTrip=null,waypoint=null,registeredParked=null,drivingRegistered=null,x=0,y=0,heading=0,throttle=0,bodyYaw=0,wheelTurn=0,air=0,trail=[],race=null,running=false,lastPaint='',perspective=null;
const garage={selected:0},cars=[['base',,,,'sedan'],['same model',,,,'sedan']],catalog={},workingKits=[],document={hidden:false,activeElement:null},world={at:()=>({place:{}})},stick=[0,0],down=new Set,weather={},world63OwnerPlay=true,canvas={dataset:{},focus:noop};
let title,scope='one';
const society={visualReturnScope:()=>scope,canDrive:()=>true},inTunnel=()=>false,hour=()=>12,indoor=()=>false,paused=()=>false,freeway=()=>false,walkable=()=>true;
const registeredTitle=()=>title,setWaypoint=w=>waypoint=w,vehicleDoor=p=>p,pickupGuard=noop,localRoadBody=p=>p,roadBodies=[],roadWalkers=[],parkedLocations={put:noop};
const resetRamp=noop,saveBook=noop,destinations=noop,drivingDashboard=null,operate=noop,stopParking=noop,paintFor=()=>0,drivingLook={reset:noop},roadContactEpisodes={reset:noop},clearInput=noop,stop=noop,syncVehiclePlate=noop;
let pickingDestination=false;const canOrbit=()=>false;
const press=code=>kbd({code,repeat:false,target:{tagName:'CANVAS'},preventDefault:noop});let kbd;const addEventListener=(n,cb)=>kbd=cb;
const select=(key,allowed=true)=>{registeredParked={key,model:1,scope,spot:{x:100,y:200,heading:0}};title=allowed?{key}:null;setWaypoint({pickup:true,depotKey:key})};
const snapshot=()=>[car,drivingRegistered,lamp,currentVehicleLights(1000).beam,$('headlamp').textContent,$('headlamp')['aria-label']];
`;
 const sequence=`
const result={};
select('A');setCar(true);press('KeyL');press('KeyL');result.A1=snapshot();
setCar(false);press('KeyL');result.walk=snapshot();
select('other',false);setCar(true);press('KeyL');result.denied=snapshot();
cab={key:()=>{throw Error('L must not reach tram')}};press('KeyL');result.tram=snapshot();cab=null;
select('B');setCar(true);result.B1=snapshot();
press('KeyL');setCar(false);
select('A');setCar(true);result.A2=snapshot();setCar(false);
select('B');setCar(true);result.B2=snapshot();setCar(false);
scope='two';select('A');setCar(true);result.otherScope=snapshot();
return result;
`;
 const core=[
  lights.replace(/export /g,''),
  between('let operating=false,reverse=false,lamp=0','function operate('),
  between('function currentVehicleLights(','function honk('),
  between('function setCar(on','function jumpHeight('),
  between("\naddEventListener('keydown',e=>{\n","\naddEventListener('keyup'")
 ].join('\n');
 return new Function(setup+core+sequence)();
}

test('formal registered vehicles remember only their own light setting',()=>{
 const r=simulate(source,lights);
 assert.deepEqual(r.A1,[true,'A',2,'high','远光灯','车灯：远光灯，按下切换']);
 assert.deepEqual(r.B1,[true,'B',0,'off','自动灯','车灯：自动灯，按下切换']);
 assert.deepEqual(r.A2,r.A1);
 assert.deepEqual(r.B2,[true,'B',1,'low','近光灯','车灯：近光灯，按下切换']);
 assert.deepEqual(r.otherScope,[true,'A',0,'off','自动灯','车灯：自动灯，按下切换']);
});
test('walking, a rejected title and a tram do not acquire the car lamp shortcut',()=>{
 const r=simulate(source,lights);
 assert.deepEqual(r.walk,[false,null,2,'off','远光灯','车灯：远光灯，按下切换']);
 assert.deepEqual(r.denied,r.walk);
 assert.deepEqual(r.tram,r.walk);
});
