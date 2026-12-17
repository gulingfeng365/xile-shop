import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {activeDepotTitle,currentDepotProjection,parkingActorCid,registeredParkedLocations} from '../site/city2d-depot-title.js';
import {vehicleCounterTime} from '../site/city2d-world-calendar.js';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';

const clockBase=1802479753000,end=clockBase+1500;
const person={cid:'first-fixture',generation:2,caravan:{city:0,model:0,purchased:clockBase-50,plate:'杏·12345',rentedUntil:end}};
const epoch={request_id:'national-initial-world.formal.v1',world_ms:clockBase};
const snap=(worldMs,me=person)=>({now:clockBase,me,trafficClock:{worldMs,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',motionMs:5000,revision:1}});
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const range=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const visible=range('function registeredTitle(', 'function localRegisteredPlate(');
const callback=range(' if(registeredParked&&!visibleRegisteredParking()){','  if(car&&!society.canDrive');
function activate({snapshot,scope,record,driving=false}) {
 const operations=[],c={world63OwnerPlay:true,registeredParked:record,drivingRegistered:driving?record.key:null,
  car:driving,waypoint:{depotKey:record.key},operations,activeDepotTitle,currentDepotProjection,parkingActorCid,
  society:{canDrive:()=>true,sessionRejected:()=>false,tradeSnapshot:()=>snapshot,visualReturnScope:()=>scope},
  setCar:(...a)=>operations.push(['release',...a]),
  parkedLocations:{drop:(...a)=>operations.push(['forget',...a])},setWaypoint:(q)=>operations.push(['clear',q])};
 const out=runInNewContext(visible+'\nconst before=visibleRegisteredParking();'+callback+'\n[before,registeredParked];',c);
 return {before:out[0],after:out[1],operations}
}

test('a refreshed world clock or a new visual scope invalidates the same map entity exactly once',async()=>{
 const a=await world63VisualReturnScope(null,'uid-a',person,epoch);
 const b=await world63VisualReturnScope(null,'uid-b',person,epoch);
 const key=activeDepotTitle(snap(end-1),()=>true).key,record={model:0,key,scope:a,cid:person.cid,spot:{x:800,y:900,heading:0}};
 assert.equal(activate({snapshot:snap(end-1),scope:a,record}).after,record);
 for(const sample of [{snapshot:snap(end-1),scope:b},{snapshot:snap(end),scope:a}]){
  const outcome=activate({...sample,record,driving:true});
  assert.equal(outcome.before,null);
  assert.equal(outcome.after,null);
  assert.deepEqual(outcome.operations,[['release',false,0,true,true],['forget',a,key,person.cid],['clear',null]]);
 }
 assert.equal(vehicleCounterTime(person.caravan,snap(end),{official:true}).mayLocate,false);
});
test('same UID and generation with a new CID removes the old parking, even when the visual scope is unchanged',async()=>{
 const a=await world63VisualReturnScope(null,'uid-a',person,epoch);
 const rebound={...person,cid:'second-fixture'};
 const b=await world63VisualReturnScope(null,'uid-a',rebound,epoch);
 assert.notEqual(person.cid,rebound.cid);
 assert.equal(a,b,'visual namespace must not be described as an exact CID guard');
 const key=activeDepotTitle(snap(end-1),()=>true).key;
 const record={model:0,key,scope:a,cid:person.cid,spot:{x:800,y:900,heading:0}};
 const updated=activate({snapshot:snap(end-1,rebound),scope:b,record,driving:true});
 assert.equal(updated.before,null);
 assert.equal(updated.after,null);
 assert.deepEqual(updated.operations,[['release',false,0,true,true],['forget',a,key,person.cid],['clear',null]]);
 const cache=registeredParkedLocations(),known=snap(end-1),legacy=snap(end-1,{...person,cid:undefined});
 cache.put(a,key,record.spot,parkingActorCid(known));
 assert.deepEqual(cache.get(a,key,parkingActorCid(known)),record.spot);
 assert.equal(cache.get(a,key,parkingActorCid(snap(end-1,rebound))),null);
 cache.put(a,key,record.spot,parkingActorCid(known));
 assert.equal(parkingActorCid(legacy),null);
 assert.equal(activate({snapshot:legacy,scope:a,record}).after,null);
 assert.equal(cache.get(a,key,parkingActorCid(legacy)),null);
 assert.equal(cache.get(a,key,parkingActorCid(known)),null);
 assert.match(src,/const parked=cid\?saved:null/);
 assert.match(src,/registeredParked\?\.cid&&registeredParked.key===drivingRegistered&&visibleRegisteredParking\(\)/);
});
