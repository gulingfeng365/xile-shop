import{test}from'node:test';import assert from'node:assert/strict';import{edits,composeParkingOwnerView,undoParkingOwnerView}from'./compose-r1260-parking-owner-projection-order.mjs';
const body=edits.find(e=>e.start===559457).after;
const helpers=body.slice(0,body.indexOf('function projectRegisteredParking'));
const H=new Function(helpers+';return {parkingOwnerIdentity,originalParkingOwnerObservation,reconcileParkingOwnerView,sameParkingActor,deferParkingTitleRelease}')();
const scope='a'.repeat(64),me={cid:'c',generation:1},record={key:'["city",1,2,"p",null]'},title={city:'city',model:1,purchased:2,plate:'p'};
const snap=(v,q,t=title)=>({preview:false,...(v===null?{}:{worldVersion:v,visualReturnScope:scope}),me:{...me,caravan:{...t,vehicleParking:q}}});
const q=(r,x=11,status='parked')=>({revision:r,status,pose:{x,y:22,angle:1}});
const id=s=>H.parkingOwnerIdentity(s,scope,record),obs=s=>H.originalParkingOwnerObservation(s),rec=(old,s,d=false)=>H.reconcileParkingOwnerView(old,id(s),obs(s),d);
test('actual persisted projection order and original direct receipt floor',()=>{
let a=rec(null,snap(10,q(4)));assert.equal(a.spot.x,11);assert.equal(a.version,10);
assert.equal(rec(a,snap(9,q(9,44))),a);
assert.equal(rec(a,snap(10,q(4,44))),a);
let b=rec(a,snap(11,q(4,44)));assert.equal(b.spot.x,44);assert.equal(b.version,11);
assert.equal(rec(b,snap(null,q(5,55))),b);
let c=rec(b,snap(null,q(5,55)),true);assert.equal(c.pendingFloor,true);assert.equal(c.revision,5);
assert.equal(rec(c,snap(12,q(4))),c);
let d=rec(c,snap(13,q(5,55)));assert.equal(d.pendingFloor,false);assert.equal(d.version,13);
assert.equal(rec(d,snap(null,q(5,55)),true).pendingFloor,false);
assert.equal(rec(d,snap(null,null)),d);assert.equal(rec(d,snap(12,null)),d);assert.equal(rec(d,snap(13,null)),d);assert.equal(rec(c,snap(12,null)).tombstone,true);assert.equal(rec(c,snap(12,null)).pendingFloor,false);
let absent=rec(d,snap(14,null));assert.equal(absent.kind,'absent');assert.equal(absent.tombstone,true);assert.equal(rec(absent,snap(null,q(2))),absent);assert.equal(rec(absent,snap(15,q(2))).revision,2);
let unknown=rec(d,snap(14,{revision:5,status:'parked'}));assert.equal(unknown.kind,'unverified');assert.equal(unknown.spot,null);assert.equal(rec(unknown,snap(14,q(5,55))).kind,'formal');
assert.equal(id(snap(10,q(4),{...title,plate:'other'})),null);
assert.equal(H.sameParkingActor(d,{...snap(15,q(4)),me:{...me,generation:2}},scope),false);
assert.equal(H.deferParkingTitleRelease(d,snap(null,null),scope),true);assert.equal(H.deferParkingTitleRelease(d,snap(13,null),scope),true);assert.equal(H.deferParkingTitleRelease(d,snap(14,null),scope),false);assert.equal(H.deferParkingTitleRelease(d,snap(13,null),'b'.repeat(64)),false);
const moving=(v,x)=>{const s=snap(v,q(5,0,'driving'));s.me.verifiedVehicleResume={x,y:22,angle:1};return s};
let move=rec(null,moving(10,1));assert.equal(rec(move,moving(10,2)).spot.x,2);assert.equal(rec(move,moving(null,2)),move);
});
test('scope and exact original native transition only',()=>{
assert.equal(edits.length,7);for(let i=1;i<edits.length;i++)assert.ok(edits[i].start>=edits[i-1].end);
assert.match(edits[0].after,/projectRegisteredParking\(registeredTitle\(\),true,true\)/);
assert.match(edits[1].after,/projectRegisteredParking\(registeredTitle\(\),true,true\)/);
assert.match(body,/if\(!record\|\|!world\|\|drivingRegistered\|\|!scope\)return null/);
assert.match(edits.find(e=>e.start===899779).after,/drivingRegistered\|\|!staleParkingRead&&!deferParkingRelease/);
assert.doesNotMatch(body,/parkedLocations\.drop|clearInput\(|setCar\(/);
assert.throws(()=>composeParkingOwnerView('wrong'));assert.throws(()=>undoParkingOwnerView('wrong'));
});

test('actual projection function: formal-absence tombstone suppresses the old hint and depot',()=>{
 const owner=new Function(`
 let snapshot,registeredParked=null,drivingRegistered=null,world={},wet=null,lookup=0,depot=0;
 const society={visualReturnScope:()=> 'a'.repeat(64),tradeSnapshot:()=>snapshot};
 const currentWetVehicle=()=>wet;
 const parkedLocations={get:()=>{lookup++;return {x:900,y:901,heading:0}}};
 const chooseRegisteredDepotBay=()=>{depot++;return {ok:true,pickup:{x:800,y:801,heading:0}}};
 `+body+`
 return {set:s=>{snapshot=s},show:(r,only=false,direct=false)=>projectRegisteredParking(r,only,direct),
 state:()=>({view:registeredParkingOwnerView,marker:registeredParked,lookup,depot}),hint:r=>{registeredParked={...r,scope:'a'.repeat(64),spot:{x:900,y:901,heading:0}}}};
 `)();
 owner.set(snap(1,null));const initial=owner.show(record);assert.equal(initial.spot.x,900);assert.equal(owner.state().lookup,1);
 owner.set(snap(2,q(1,20)));assert.equal(owner.show(record).spot.x,20);
 owner.set(snap(3,null));assert.equal(owner.show(record),null);assert.equal(owner.state().marker,null);assert.equal(owner.state().view.tombstone,true);
 assert.equal(owner.state().lookup,1);assert.equal(owner.state().depot,0);
 // Same key re-entering the UI, older actual GET, unversioned old body,
 // and repeated confirmed absence may not resurrect the private hint.
 owner.hint(record);owner.set(snap(2,q(1,20)));assert.equal(owner.show(record),null);assert.equal(owner.state().marker,null);
 owner.set(snap(null,q(2,40)));assert.equal(owner.show(record),null);
 owner.set(snap(4,null));assert.equal(owner.show(record),null);assert.equal(owner.state().lookup,1);
 owner.set(snap(5,q(2,50)));assert.equal(owner.show(record).spot.x,50);
 // Original accepted direct receipt must not hold a marker indefinitely
 // when the genuine authenticated newer owner confirms it absent.
 owner.set(snap(null,q(3,60)));assert.equal(owner.show(record,true,true).spot.x,60);assert.equal(owner.state().view.pendingFloor,true);
 owner.set(snap(6,null));assert.equal(owner.show(record),null);assert.equal(owner.state().view.tombstone,true);assert.equal(owner.state().view.pendingFloor,false);
 // A distinct original title/life may use its independent legacy hint;
 // no old title marker or tombstone is attached to that new owner.
 const otherTitle={...title,plate:'other'},otherRecord={key:'["city",1,2,"other",null]'};
 owner.set(snap(7,null,otherTitle));assert.equal(owner.show(otherRecord).spot.x,900);assert.equal(owner.state().view.tombstone,false);assert.equal(owner.state().lookup,2);
 assert.equal(owner.state().depot,0);
});
