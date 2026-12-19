import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Supply official decoded R137 assets. This is a state-machine replay;
// role, title, curb and mouth geometry are isolated synthetic dependencies.
if(process.argv.length!==4)throw Error('Usage: node tools/test-r137-crosscity-vehicle-gates.mjs MAP DEPOT_TITLE');
const s=readFileSync(process.argv[2],'utf8'),title=readFileSync(process.argv[3],'utf8')
 .replaceAll('export function','function').replaceAll('export const','const');
const seg=(a,b)=>{
 const i=s.indexOf(a),end=s.indexOf(b,i+1);
 assert.ok(i>=0&&end>i,a);return s.slice(i,end)
};
const env={title,reg:seg('function registeredTitle(model){','function localRegisteredPlate'),
 road:seg('let nextRegisteredRoad=null;','function leaveRoad'),project:seg('function projectRegisteredParking(record){','function setCar(on'),
 car:seg('function setCar(on','function jumpHeight'),control:seg('function readyOfficialVehicleDoor(){',"$('vehicle').onclick"),
 identityCheck:seg('  if(registeredParked&&registeredTitle(registeredParked.model)?.key!==registeredParked.key){','  if(car&&!society.canDrive')};
const replay=new Function('scenario',"\n let x=0,y=0,heading=0,car=false,roadTrip=null,roadPosting=false,drivingRegistered=null,registeredParked=null,waypoint=null,\n  bodyYaw=0,reverse=false,wheelTurn=0,throttle=0,air=0,trail=[],race=null,running=false,lastPaint='';\n const silverRide=null,coastRide=null,cycleRide=null,bridgeRide=null,cab=null,passage=null,\n  world63OwnerPlay=true,national=true,document={hidden:false},garage={selected:0},roadBodies=[],roadWalkers=[];\n let scope='test:ordinary',titleReads=0,scopeReads=0,doorChecks=0,authorizations=0;const seen=[],steps=[];\n const owned={model:0,city:0,purchased:50,plate:'喜·62001',insuredUntil:200};\n let fleetTitle=scenario==='no-title'?null:scenario==='expired'?{...owned,insuredUntil:99}:owned;\n let canEnterDoor=false,allowBay=scenario!=='no-bay',mouthReady=scenario!=='no-road-mouth';\n const society={tradeSnapshot:()=>{titleReads++;return {now:100,me:{caravan:fleetTitle}}},canDrive:()=>{authorizations++;return scenario!=='wrong-license'},visualReturnScope:()=>{scopeReads++;return scope}};\n const indoor=()=>false,paused=()=>false,motorway=(a,b,d)=>d===1?{destination:d}:null,nearestSeat=()=>0,verifiedRoadMouth=()=>({state:mouthReady?'ready':'blocked-entry',at:12});\n const world={at:()=>({key:0,area:'喜乐城'})},cityNames=['喜乐城','云埠市'],worldViewport={classList:{add(){steps.push('highway')}}};\n const tell=m=>seen.push(m),openDestinationFinder=()=>steps.push('finder'),clearInput=()=>{},stop=()=>{},stopParking=()=>{},resetRamp=()=>{};\n const canvas={dataset:{},focus(){}},$=()=>({setAttribute(){},replaceChildren(){}}),drivingDashboard=null,\n  drivingLook={reset(){}},roadContactEpisodes={reset(){}},workingKits=[],catalog={},operate=()=>{},\n  paintFor=()=>0,saveBook=()=>steps.push('local-book-only'),destinations=()=>{},syncVehiclePlate=()=>{},closePerspective=()=>{},\n  roadLabel=()=> '已进入核验公路',freeway=()=>false,setWaypoint=w=>{waypoint=w},pickupGuard=()=>({}),\n  pickupDoorPoint=p=>p&&{x:p.x,y:p.y,side:1},localRegisteredPlate=()=>null,cars=[['普通私家车型',0,0,0,'fixture-car']],\n  models={'fixture-car':[40,20]},vehicleDoor=p=>{doorChecks++;return canEnterDoor&&p?{x:p.x,y:p.y,heading:0}:null},\n  localRoadBody=()=>({}),stationaryRoadOverlap=()=>false,inTunnel=()=>false,walkable=()=>true,\n  parkedLocations={get:()=>null,drop:()=>{},put:()=>{}},chooseRegisteredDepotBay=()=>allowBay?\n   {ok:true,pickup:{x:140,y:150,heading:0}}:{ok:false};\n ${title}\n ${reg}\n ${road}\n ${project}\n ${car}\n ${control}\n function reconcile(){\n  ${identityCheck}\n }\n beginRoad(1,()=>null);\n const selected={car,highway:!!roadTrip,pickup:!!waypoint?.pickup,request:!!nextRegisteredRoad,doorChecks,report:seen.at(-1)};\n if(['no-title','expired','wrong-license','no-bay'].includes(scenario)){useOfficialMapVehicleAction();return {selected,car,highway:!!roadTrip,steps,seen}}\n if(scenario==='reject-revoked'){fleetTitle=null;reconcile();canEnterDoor=true;useOfficialMapVehicleAction();return {selected,car,highway:!!roadTrip,steps,seen}}\n if(scenario==='replace'){\n  fleetTitle={...owned,purchased:60,plate:'喜·62002'};reconcile();\n  markRegisteredPickup();\n }\n useOfficialMapVehicleAction();const farAway={car,highway:!!roadTrip};\n canEnterDoor=true;x=140;y=150;\n useOfficialMapVehicleAction();\n return {selected,farAway,car,highway:!!roadTrip,queue:!!nextRegisteredRoad,steps,seen};\n".replace(/\$\{(\w+)\}/g,(_,k)=>env[k]));
for(const scenario of ['no-title','expired','wrong-license','no-bay']){
 const trace=replay(scenario);
 assert.equal(trace.selected.doorChecks,0,scenario);
 assert.equal(trace.selected.pickup,false,scenario);
 assert.equal(trace.selected.request,false,scenario);
 assert.equal(trace.car,false,scenario);assert.equal(trace.highway,false,scenario);
}
const revoked=replay('reject-revoked');
assert.equal(revoked.selected.request,true);assert.equal(revoked.car,false);assert.equal(revoked.highway,false);
const valid=replay('valid');
assert.equal(valid.selected.pickup,true);
assert.equal(valid.selected.car,false);assert.equal(valid.selected.highway,false);
assert.deepEqual(valid.farAway,{car:false,highway:false});assert.equal(valid.car,true);assert.equal(valid.highway,true);
const mouth=replay('no-road-mouth');
assert.equal(mouth.car,true);assert.equal(mouth.highway,false);
const known=replay('replace');
assert.equal(known.car,true);assert.equal(known.highway,true,'Known R137 baseline defect: a newer legitimate car inherits the old cross-city intent');
console.log('8 R137 traces, including the known stale cross-city intent defect');
