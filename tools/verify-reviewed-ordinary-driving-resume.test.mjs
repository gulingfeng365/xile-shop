import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fleet} from '../site/city2d-fleet.js';
import {ordinaryDrivePending,verifiedOrdinaryDrive,atOrdinaryDrive,sameOrdinaryDrive,recoverOrdinaryDrive} from '../site/city2d-rebuild-vehicle-resume.js';
const scope='a'.repeat(64),model=fleet.findIndex(q=>q[4]==='v-bean');
const data={visualReturnScope:scope,now:1000,life:{generation:2},me:{cid:'local-owner-cid',generation:2,
 caravan:{plate:'喜·123456',city:0,model,purchased:1,rentedUntil:99999,
  vehicleParking:{status:'driving',revision:3,pose:{x:100,y:200,angle:0}}},verifiedVehicleResume:{x:210,y:320,angle:.1}}};
const candidate=packet=>verifiedOrdinaryDrive(packet,scope,()=>true);
const actual=candidate(data);assert.ok(actual);
test('native recovery uses only original scoped driving projection and never falls back to stored car or foot origin',()=>{
 assert.deepEqual(actual.pose,data.me.verifiedVehicleResume);
 for(const edit of [q=>{q.visualReturnScope='b'.repeat(64)},q=>{q.me.verifiedVehicleResume=null},
  q=>{q.me.verifiedVehicleResume={x:1.5,y:4,angle:0}},q=>{q.me.caravan.vehicleParking.status='parked'},
  q=>{q.me.caravan.rentedUntil=q.now},q=>{q.me.caravan.plate='undefined·12'},q=>{q.life.generation=3},
  q=>{q.me.highwayJourney={id:'official'}},q=>{q.me.railJourney={id:'official'}},q=>{q.me.caravan.waterIncident={stage:'wading'}},
  q=>{q.me.caravan.waterIncident={stage:'cleared',recoveryDeparturePending:true}},q=>{q.me.deceased=true}]){
  const changed=structuredClone(data);edit(changed);assert.equal(candidate(changed),null);
 }
 assert.equal(verifiedOrdinaryDrive(data,scope,()=>false),null);
 for(const edit of [q=>{q.me.cid='another-owner'},q=>{q.me.caravan.vehicleParking.revision++},q=>{q.me.caravan.purchased++},
   q=>{q.me.verifiedVehicleResume.x++}]){const moved=structuredClone(data);edit(moved);assert.equal(sameOrdinaryDrive(actual,candidate(moved)),false)}
});
test('signed geometry and current role/title/pose must pass before mounting; bad anchor or changed owner does not enable drive',async()=>{
 for(const failure of ['geometry','changed','mount','anchor','owner-read','identity']){
  let current=actual,alive=true,calls=[];
  const ok=await recoverOrdinaryDrive(actual,{current:()=>current,live:()=>alive,geometry:async()=>{calls.push('geometry');
    if(failure==='changed')current={...actual,revision:4};return failure!=='geometry'},mount:()=>{calls.push('mount');return failure!=='mount'},
   anchor:async()=>{calls.push('anchor');return failure!=='anchor'},read:async()=>{calls.push('read');if(failure==='identity')alive=false;
    return failure==='owner-read'?{...actual,pose:{...actual.pose,x:actual.pose.x+1}}:actual}});
  assert.equal(ok,false,failure);assert.deepEqual(calls,({geometry:['geometry'],changed:['geometry'],mount:['geometry','mount'],anchor:['geometry','mount','anchor'],
    'owner-read':['geometry','mount','anchor','read'],identity:['geometry','mount','anchor','read']})[failure]);
 }
});
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
test('exact actual native boot source holds the first frame and enables only one same-anchor presence before current owner reconfirmation',async()=>{
 const start=source.indexOf('let reviewedDriveBoot=null'),end=source.indexOf('function resumeStreetView(){',start);
 assert.ok(start>=0&&end>start);const fragment=source.slice(start,end);
 const AsyncFn=Object.getPrototypeOf(async function(){}).constructor;
 const result=await new AsyncFn('inputs',`const {data,scope,model,ordinaryDrivePending,verifiedOrdinaryDrive,atOrdinaryDrive,sameOrdinaryDrive,recoverOrdinaryDrive,actual}=inputs;
 const pin={manifestDigest:'seal'},world={},calls=[],elements=new Map();function $(k){if(!elements.has(k))elements.set(k,{setAttribute(){}});return elements.get(k)}
 const document={hidden:false};let mapEntryPainted=false,car=false,drivingRegistered=null,registeredParked=null,throttle=5,wheelTurn=1,reverse=true,air=1,trail=[1],
 x=11,y=22,heading=0,bodyYaw=0,registeredPickupPermit=null,registeredParkAwaiting=null,registeredParkingReady=null,streetControlBrake=false,driveCameraContactUntil=1,lastPaint='',groundView='';
 const garage={},paintFor=()=>0,canvas={dataset:{}},drivingDashboard={driving(){}},streetTransmission={reset(){}},drivingLook={reset(){}},roadContactEpisodes={reset(){}};
 const resetRamp=()=>{},clearInput=()=>{},stop=()=>{},setWaypoint=()=>{},drivenStreetStyle=()=> 'v-bean',syncVehiclePlate=()=>{};
 const indoor=()=>false,inDetention=()=>false;const cab=null,cycleRide=null,passage=null,silverRide=null,streetTramRide=null,coastRide=null,bridgeRide=null,trainRide=null,roadTrip=null;
 const models={'v-bean':[14,7]},cars=Array.from({length:model+1},()=>[null,null,null,null,'v-bean']);let geometryDone,readDone;
 const geometryGate=new Promise(r=>{geometryDone=r}),readGate=new Promise(r=>{readDone=r});
 const oldFoot=[11,22];const rebuilt={session:{scope,pin,map:{pin:()=>pin},scene:()=> 'street',locked:()=>false,
   world:{ensure:async(u,v)=>{calls.push(['geometry',u,v]);return geometryGate},ready:()=>true},
   street:()=>oldFoot,mark:()=>{throw Error('vehicle location cannot become foot')},transition:()=>{throw Error('no new trip')}}};
 const society={tradeSnapshot:()=>data,canDrive:()=>true,live:()=>true,sessionRejected:()=>false,visualReturnScope:()=>scope,
   refreshResidents:()=>{calls.push('owner-read');return readGate}};
 const online={refresh:async()=>{calls.push(['anchor',x,y]);if(!car||!reviewedVehiclePresenceAllowed()||registeredParkingReady!==null)throw Error('early driving readiness');return true}};
 const clearDriveHull=()=>true,holdRebuildFrame=()=>{},tell=()=>{};${fragment}
 const step=async()=>{for(let k=0;k<12;k++)await Promise.resolve()};const check=(b,m)=>{if(!b)throw Error(m)};
 check(!reviewedNativeDriveBoot(scope)&&reviewedDriveResumeWaiting,'boot locks original foot');
 check(!car&&!reviewedVehiclePresenceAllowed(),'no old foot heartbeat or car before geometry');geometryDone(true);await step();
 check(car&&x===actual.pose.x&&y===actual.pose.y&&throttle===0,'actual body mounted stopped');
 check(registeredParkingReady===null&&!reviewedVehiclePresenceAllowed()&&!reviewedNativeDriveBoot(scope),'unconfirmed first frame stays locked');
 readDone(data);await step();check(reviewedNativeDriveBoot(scope),'confirmed original pose releases first frame');
 check(registeredParkingReady===actual.title.key&&reviewedVehiclePresenceAllowed()&&oldFoot[0]===11,'only vehicle presentation restored');return calls;` )({data,scope,model,ordinaryDrivePending,verifiedOrdinaryDrive,atOrdinaryDrive,sameOrdinaryDrive,recoverOrdinaryDrive,actual});
 assert.deepEqual(result,[['geometry',210,320],['anchor',210,320],'owner-read']);
 const dispatch=source.slice(source.indexOf('function resumeStreetView(){'),source.indexOf(' // Preflight only validated-scope stored coordinates.'))+'}';
 const originalBoot=new Function('scope',`let calls=0,ruralResumeWaiting=false,reviewedDriveResumeWaiting=false;
 const rebuilt={session:{scope}},world={},visualReturn=null,society={visualReturnScope:()=>scope};
 const reviewedNativeDriveBoot=()=>{calls++;return false};${dispatch} return {result:resumeStreetView(),calls};`)(scope);
 assert.deepEqual(originalBoot,{result:false,calls:1},'reviewed map deliberately has no legacy visualReturn storage');
 assert.match(source,/if\(ruralResumeWaiting\|\|reviewedDriveResumeWaiting\)/);
 assert.match(source,/society\?\.live\(\)&&reviewedVehiclePresenceAllowed\(\)/);
});
