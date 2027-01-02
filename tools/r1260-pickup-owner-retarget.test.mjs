import{test}from'node:test';import assert from'node:assert/strict';import{edits,composePickupRetarget,undoPickupRetarget}from'./compose-r1260-pickup-owner-retarget.mjs';
import{edits as parkingEdits,candidateSha as parkingSha}from'./compose-r1260-parking-owner-projection-order.mjs';
const parkingBody=parkingEdits.find(e=>e.start===559457).after;
assert.equal(parkingSha,'8eefbdacb0748242080be56bb649218080ae8c062d9b720d886458d0cd1834c7');
const body=edits[0].after,helpers=body.slice(0,body.indexOf('function refreshRegisteredPickupWaypoint'));
const H=new Function(parkingBody+helpers+';return {originalPickupOwnerObservation,pickupOwnerBaseline,laterPickupOwnerAction}')();
const scope='a'.repeat(64),key='["city",1,2,"p",null]',title={city:'city',model:1,purchased:2,plate:'p'},actor={cid:'c',generation:1};
const q=(revision,x,status='parked')=>({revision,status,pose:{x,y:2,angle:1}});
const snap=(v,parking,t=title,me=actor,sc=scope)=>({preview:false,...(v===null?{}:{worldVersion:v,visualReturnScope:sc}),me:{...me,caravan:{...t,vehicleParking:parking}}});
const obs=s=>H.originalPickupOwnerObservation(s,scope,key),base=(s,p)=>H.pickupOwnerBaseline(s,scope,key,p),choose=H.laterPickupOwnerAction;
const p={x:1,y:2,heading:1},old=base(snap(10,q(3,1)),p);
test('exact current original same-owner pickup routing decision',()=>{
assert.equal(old.version,10);assert.equal(old.kind,'parked');
assert.equal(choose(old,obs(snap(9,q(9,4)))),'ignore');
assert.equal(choose(old,obs(snap(10,q(3,4)))),'ignore');
assert.equal(choose(old,obs(snap(null,q(4,4)))),'ignore');
assert.equal(choose(old,obs(snap(11,q(4,4)))),'retarget');
assert.equal(choose(old,obs(snap(11,q(4,1)))),'retain');
assert.equal(choose(old,obs(snap(11,null))),'stop');
assert.equal(choose(old,obs(snap(11,{revision:4,status:'parked'}))),'stop');
assert.equal(choose(old,obs(snap(11,q(4,4,'driving')))),'stop');
assert.equal(choose(old,obs(snap(11,q(4,4,'stopped')))),'retarget');
assert.equal(choose(old,obs(snap(11,q(4,4),title,{cid:'other',generation:1}))),'ignore');
assert.equal(choose(old,obs(snap(11,q(4,4),title,{...actor,generation:2}))),'ignore');
assert.equal(obs(snap(11,q(4,4),{...title,plate:'foreign'})),null);
assert.equal(obs(snap(11,q(4,4),title,actor,'b'.repeat(64))),null);
assert.equal(H.originalPickupOwnerObservation(snap(11,q(4,4)),scope,'combat:fake'),null);
const legacy=base(snap(10,null),p);assert.equal(choose(legacy,obs(snap(11,null))),'retain');assert.equal(choose(legacy,obs(snap(11,q(4,4)))),'retarget');
const hint=base(snap(10,q(3,4)),p);assert.equal(hint.version,null);assert.equal(choose(hint,obs(snap(10,q(3,4)))),'retarget');
assert.equal(choose(old,obs(snap(11,q(0,4)))),'stop');assert.equal(choose(null,obs(snap(11,q(4,4)))),'ignore');
});
test('actual original guide and owner presentation only',()=>{
assert.equal(edits.length,2);assert.equal(edits[0].start,561393);assert.equal(edits[1].start,901180);
assert.match(body,/old\?\.pickup\|\|!old\.registeredPickupOwner/);
assert.match(body,/projectRegisteredParking\(record,true\)/);assert.match(body,/confirmedPickupOwnerView\(snapshot,scope,record,raw,registeredParkingOwnerView\)/);assert.match(body,/!exactPickupBody\(parked\.spot,view\.spot\)/);
assert.match(body,/guideParkedCar\(parked\.spot,record\.model,record\.key\)/);
assert.match(body,/pickupDoorPoint\(p,x,y,guard\)/);
assert.match(body,/if\(waypoint===old\)old\.registeredPickupOwner/);
assert.doesNotMatch(body,/setCar\(|clearInput\(|parkedLocations\.drop\(|fetch\(|savePosition\(/);
assert.match(edits[1].after,/refreshRegisteredPickupWaypoint\(\);\n  syncOwnedCombatVehicles\(\)/);
assert.throws(()=>composePickupRetarget('wrong'));assert.throws(()=>undoPickupRetarget('wrong'));
});
test('actual refresh + exact V2 original projection: direct ACK floor, stale read, later true absence',()=>{
 const refreshBody=body.slice(0,body.indexOf('function guideParkedCar'));
 const H=new Function(`
 let snapshot,registeredParked=null,drivingRegistered=null,world={},waypoint=null,roadTrip=null,trainRide=null,streetTramRide=null;
 let cab=null,bridgeRide=null,passage=null,cycleRide=null,silverRide=null,coastRide=null,car=false,world63OwnerPlay=true;
 const record={key:'["city",1,2,"p",null]',model:1};const scope='a'.repeat(64),society={visualReturnScope:()=>scope,tradeSnapshot:()=>snapshot};
 const currentWetVehicle=()=>null,indoor=()=>false,registeredTitle=()=>record;
 const parkedLocations={get:()=>null};const chooseRegisteredDepotBay=()=>{throw Error('no unrelated fallback')};
 let retargets=0,stops=0,notes=0;
 function setWaypoint(w){if(w===null)stops++;waypoint=w}
 function tell(){notes++}
 function guideParkedCar(spot,model,key){retargets++;waypoint={pickup:true,depotKey:key,registeredPickupOwner:pickupOwnerBaseline(snapshot,scope,key,spot)};return true}
 `+parkingBody+refreshBody+`
 return {set:s=>{snapshot=s},project:(direct=false)=>projectRegisteredParking(record,true,direct),
 choose:spot=>{waypoint={pickup:true,depotKey:record.key,registeredPickupOwner:pickupOwnerBaseline(snapshot,scope,record.key,spot)}},
 refresh:()=>refreshRegisteredPickupWaypoint(),state:()=>({waypoint,retargets,stops,notes,view:registeredParkingOwnerView}),
 ride:(name,value)=>{if(name==='roadTrip')roadTrip=value;if(name==='trainRide')trainRide=value;if(name==='streetTramRide')streetTramRide=value}};
 `)();
 H.set(snap(10,q(3,1)));H.project();H.choose(p);
 H.set(snap(null,q(4,4)));H.project(true);assert.equal(H.state().view.pendingFloor,true);
 // New world version alone is not proof that the lower parking revision
 // supersedes the actual accepted direct receipt.
 const staleDrive=snap(11,q(3,1,'driving'));staleDrive.me.verifiedVehicleResume={x:1,y:2,angle:1};
 H.set(staleDrive);H.refresh();assert.equal(H.state().retargets,0);assert.equal(H.state().stops,0);assert.equal(H.state().waypoint.registeredPickupOwner.version,10);
 H.set(snap(11,{revision:3,status:'parked'}));H.refresh();assert.equal(H.state().stops,0);assert.equal(H.state().view.pendingFloor,true);
 H.set(snap(10,null));H.refresh();assert.equal(H.state().stops,0);
 H.set(snap(null,null));H.refresh();assert.equal(H.state().stops,0);
 H.set(snap(12,q(4,4)));H.refresh();assert.equal(H.state().retargets,1);assert.equal(H.state().waypoint.registeredPickupOwner.spot.x,4);assert.equal(H.state().view.pendingFloor,false);
 H.set(snap(13,q(5,5)));for(const ride of ['roadTrip','trainRide','streetTramRide']){H.ride(ride,true);H.refresh();assert.equal(H.state().retargets,1);H.ride(ride,null)}
 H.refresh();assert.equal(H.state().retargets,2);
 H.set(snap(null,q(6,6)));H.project(true);assert.equal(H.state().view.pendingFloor,true);
 H.set(snap(13,null));H.refresh();assert.equal(H.state().stops,0);
 H.set(snap(14,null));H.refresh();assert.equal(H.state().stops,1);assert.equal(H.state().notes,1);assert.equal(H.state().waypoint,null);assert.equal(H.state().view.tombstone,true);
 H.refresh();assert.equal(H.state().stops,1);
});
