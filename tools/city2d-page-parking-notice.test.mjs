import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const titleSource=readFileSync(new URL('../site/city2d-depot-title.js',import.meta.url),'utf8');
function simulate(source,titleSource,runOptions){
 const between=(start,end)=>{
  const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
  if(a<0||b<0) throw Error('Missing source boundary: '+start+' / '+end);
  return source.slice(a,b);
 };
 const setup=`
const options = runOptions, scope='a'.repeat(64), otherScope='b'.repeat(64), key='title';
const parkedLocations=registeredParkedLocations({limit:options.full?0:32}),registeredParked={scope,key,model:1,spot:{x:85,y:200,heading:0}};
const notices=[],noop=()=>{}, tell=text=>notices.push(text), nodes=new Map();
const $=id=>nodes.get(id)??(nodes.set(id,{textContent:'',setAttribute:noop}),nodes.get(id));
const carNames=[['base',,,,'sedan'],['title',,,,'sedan']], cars=carNames,garage={selected:1,distance:0};
const world63OwnerPlay=!options.legacy,society={visualReturnScope:()=>options.wrongScope?otherScope:scope,canDrive:()=>true};
const canvas={dataset:{},focus:noop},document={hidden:false},indoor=()=>false,paused=()=>false,national=true;
let car=!options.walking&&!options.boardBlocked, cab=null,passage=null,cycleRide=null,bridgeRide=null,silverRide=null,coastRide=null,roadPosting=false,roadTrip=options.highway?{}:null,drivingRegistered=car&&world63OwnerPlay?key:null;
let x=options.assisted?99.5:100,y=200,heading=0,bodyYaw=0,waypoint={depotKey:key},wheelTurn=0,wheelRoll=0,throttle=0,reverse=false,air=0,trail=[],race=null,running=false,lastPaint='';
const parking={x:100,y:200,d:1,start:200,distance:50},world={at:()=>({})},catalog={},workingKits=[],driveDashboard=null,drivingDashboard=null;
const registryKey=options.expired?'expired':key,registeredTitle=()=>({key:registryKey}),walkable=()=>true,clearRoad=()=>true,sweptDriveGround=()=>true,carContactAt=()=>null,freeway=()=>false,inTunnel=()=>false;
const setWaypoint=q=>waypoint=q, guideParkedCar=()=>tell('请先到车门'),vehicleDoor=()=>null,pickupGuard=noop;
const stopParking=noop,resetRamp=noop,destinations=noop,saveBook=noop,paintFor=()=>0,metresFor=u=>u,leaveRoad=()=>{roadTrip=null};
const drivingLook={reset:noop},roadContactEpisodes={reset:noop},operate=noop,clearInput=noop,stop=noop,syncVehiclePlate=noop;
`;
 const sequence=`
if(options.assisted) rollIntoBay(.04);
else setCar(!!options.boardBlocked,0,!!options.revoked);
return {notices,car,lastPark:parkedLocations.get(scope,key)};
`;
 const implementation=[titleSource.replace(/export /g,''),between('function setCar(on','function jumpHeight('),between('function rollIntoBay(','$(\'parkAssist\').onclick=parkAssist')].join('\n');
 return new Function('runOptions',setup+implementation+sequence)(runOptions);
}

const temporary='已停车。此停车位置仅本页有效，刷新后按车辆登记的车场定位。';
test('confirmed registered street parking acknowledges its actual page-only position',()=>{
 for(const options of [{},{assisted:true}]){
  const result=simulate(source,titleSource,options);
  assert.deepEqual(result.lastPark,{x:100,y:200,heading:0});
  assert.equal(result.car,false);
  assert.equal(result.notices.at(-1),temporary);
 }
});
test('non-street, invalid, or unrecorded situations do not show the page parking notice',()=>{
 for(const options of [{full:true},{revoked:true},{expired:true},{wrongScope:true},{boardBlocked:true},{highway:true},{walking:true}]){
  assert.ok(!simulate(source,titleSource,options).notices.includes(temporary),JSON.stringify(options));
 }
 const legacy=simulate(source,titleSource,{legacy:true,assisted:true});
 assert.equal(legacy.notices.at(-1),'已靠边停车，车库可导航返回。');
});
