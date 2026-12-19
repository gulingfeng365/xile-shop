// Uses actual R136 UI fragments and the official title check. Mock DOM and
// authenticated outcomes in process; no account, gear, vehicle or server writes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {streetReentryStatus} from '../../site/city2d-visual-return.js';
import {activeDepotTitle,ownerVehiclePlate} from '../../site/city2d-depot-title.js';

const main=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const client=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const hunk=" if(world63OwnerPlay&&society?.sessionRejected()&&$('vehiclePlate')?.hidden===false)syncVehiclePlate();\n";
assert.equal(main.split(hunk).length,2);
const text=(a,b)=>{
 const i=main.indexOf(a),j=main.indexOf(b,i+a.length);
 assert.ok(i>=0&&j>i);
 return main.slice(i,j);
};
const view=text('function registeredTitle(model){','function projectRegisteredParking(');
const frame=text('function frame(t){',' if(officialHomeBuild&&')+'}';
const official401=client.split('\n').filter(l=>l.includes('if(res.status===401)'));
assert.ok(official401.some(l=>l.includes('sessionRejected=true'))&&official401.some(l=>l.includes('data=null;')&&l.includes('visualReturnScope=null;')));
const a='a'.repeat(64),b='b'.repeat(64),caravan={model:0,city:0,plate:'杏·00041',purchased:35,insuredUntil:1000};
const first={now:100,me:{caravan}},key=activeDepotTitle(first,()=>true).key;
function run(frameSource){
 return new Function('activeDepotTitle','ownerVehiclePlate','streetReentryStatus','first','key','a','b',`
  const world63OwnerPlay=true,world63Phone=()=>{};
  let car=true,registeredParked={model:0,key,scope:a},drivingRegistered=key,scope=a,rejected=false,data=first;
  let touches=0,hidden=true,caption='';
  const plate={get hidden(){return hidden},set hidden(v){hidden=v;touches++},get textContent(){return caption},set textContent(t){caption=t}};
  const $=id=>id==='vehiclePlate'?plate:null;
  const society={tradeSnapshot:()=>data,canDrive:()=>true,visualReturnScope:()=>scope,sessionRejected:()=>rejected};
  `+view+frameSource+`
  syncVehiclePlate();const initial=caption;
  scope=null;frame(1);const transient=caption;
  // The actual 401 return does not run the successful map callback.
  rejected=true;data=null;frame(2);const after401={hidden,caption,touches};
  frame(3);const steady={hidden,caption,touches};
  const canStillShowPaint=localRegisteredPlate(drivingRegistered);
  // New authorization cannot re-use the prior parked role's scoped marker.
  rejected=false;scope=b;data=first;syncVehiclePlate();const otherRole=caption;
  scope=a;syncVehiclePlate();const authenticatedAgain=caption;
  return {initial,transient,after401,steady,otherRole,authenticatedAgain,canStillShowPaint,car,drivingRegistered,parked:registeredParked.scope,
    readyWithoutScope:streetReentryStatus({painted:true,clockReady:false,pending:true,scope:null,locked:false})};
 `)(activeDepotTitle,ownerVehiclePlate,streetReentryStatus,first,key,a,b);
}
test('confirmed session rejection clears the old plate HUD without touching the real car or normal recovery',()=>{
 const old=run(frame.replace(hunk,'')),fixed=run(frame);
 assert.equal(old.readyWithoutScope,'ready');
 assert.equal(old.canStillShowPaint,null);
 assert.deepEqual(old.after401,{hidden:false,caption:'杏·00041',touches:1});
 assert.deepEqual(fixed.after401,{hidden:true,caption:'',touches:2});
 assert.deepEqual(fixed.after401,fixed.steady);
 assert.equal(fixed.transient,fixed.initial);
 assert.equal(fixed.otherRole,'');
 assert.equal(fixed.authenticatedAgain,fixed.initial);
 assert.equal(fixed.car,true);
 assert.equal(fixed.drivingRegistered,key);
 assert.equal(fixed.parked,a);
});
