import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
const main=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const titles=readFileSync(new URL('../site/city2d-depot-title.js',import.meta.url),'utf8');

function readStableParking(){
 const match=(a,b)=>{
  const i=main.indexOf(a),j=main.indexOf(b,i+a.length);
  assert.ok(i>=0&&j>i,'missing official source boundary '+a);
  return main.slice(i,j);
 };
 const parkStart=main.includes('function visibleRegisteredParking()')?'function visibleRegisteredParking()':'function projectRegisteredParking(';
 const paintStart=main.includes('const visibleParking=world63OwnerPlay?')?'  const visibleParking=world63OwnerPlay?':'  const parkMocks=world63OwnerPlay?';
 const reconcileStart=main.includes('const confirmedParkingScope=')?'  const confirmedParkingScope=':'  if(registeredParked&&registeredTitle(';
 const setup=`
 let scope='a'.repeat(64),rejected=false,car=false,drivingRegistered=null,registeredParked=null,waypoint=null,calls=0;
 let lastParkingReadIdentity=null,parkingIdentityRevision=0,freightPickupIdentity=null,registeredPickupNotice=null;
 const world={tile:1},society={visualReturnScope:()=>scope,sessionRejected:()=>rejected,canDrive:()=>true,tradeSnapshot:()=>snapshot};
 let snapshot={now:10,me:{caravan:{city:0,model:0,purchased:0,insuredUntil:100,plate:'杏·00001'}}};
 const world63OwnerPlay=true,garage={},chooseRegisteredDepotBay=()=>{calls++;return {ok:true,pickup:{x:10,y:20,heading:0}}};
 const setCar=()=>{},setWaypoint=()=>{};
 `;
 const actions=`
 const parkedLocations=registeredParkedLocations(),registeredTitle=model=>activeDepotTitle(snapshot,society.canDrive,model);
 const current=registeredTitle(),firstScope=scope;
 const road={x:840001,y:560001,heading:0};
 parkedLocations.put(scope,current.key,road);
 projectRegisteredParking(current);
 const atRoad=show();
 world.tile=2;const acrossTile=show();
 scope=null;const transient=show();
 rejected=true;const rejectedRead=show();
 rejected=false;scope=firstScope;reconcile();const recoveredSame=show();
 const saved=snapshot;snapshot=null;const noCharacter=show();snapshot=saved;
 scope='b'.repeat(64);const changedBeforeRead=show();reconcile();const changedAfterRead=show();
 snapshot.me.caravan=null;reconcile();const removedTitle=show();
 return {atRoad,acrossTile,transient,rejectedRead,noCharacter,recoveredSame,changedBeforeRead,changedAfterRead,removedTitle,calls};
 `;
 const titleSrc=titles.replace(/\bexport /g,'');
 const core=match(parkStart,'function markRegisteredPickup(');
 const draw=match(paintStart,'\n  if(!indoor())for(const {spot,model,key} of parkMocks)');
 const settlement=match(reconcileStart,'\n  if(car&&!society.canDrive');
 return new Function(setup+titleSrc+core+
  '\nfunction reconcile(){'+settlement+'\n if(!registeredParked&&!drivingRegistered)projectRegisteredParking(registeredTitle());}'+
  '\nfunction show(){'+draw+'\n return parkMocks.map(r=>({...r.spot}));}'+actions)();
}
const road=[{x:840001,y:560001,heading:0}],officialDepot=[{x:10,y:20,heading:0}];
test('tile changes and a temporary lost read do not move the same scoped parked copy',()=>{
 const r=readStableParking();
 for(const k of ['atRoad','acrossTile','transient','recoveredSame'])assert.deepEqual(r[k],road,k);
});
test('rejected or positively different scope never displays an old curb car',()=>{
 const r=readStableParking();
 for(const k of ['rejectedRead','noCharacter','changedBeforeRead','removedTitle'])assert.deepEqual(r[k],[],k);
 assert.deepEqual(r.changedAfterRead,officialDepot);
 assert.equal(r.calls,1);
});
