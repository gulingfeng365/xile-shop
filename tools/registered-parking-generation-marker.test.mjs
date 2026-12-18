import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';

// Focus on the production marker/projector and pose validator; geometry is a
// synthetic already-surveyed site. No repository storage or sessions run.
const src=readFileSync(new URL('../site/city2d-depot-bays.js',import.meta.url),'utf8');
const poseContract=src.match(/^const pose=.*;$/m)[0];
const start=src.indexOf('export function verifiedDepotParkingPose(');
assert.ok(start>=0);
const bag=src.slice(start).replace(/^export /mg,'');
const bay={key:'existing-bay',x:120,y:200,heading:0,length:64,width:28};
const geom={};
const {createPrivateParkingProjector}=new Function('chooseRegisteredDepotBay','models','fleet','clearDriveHull',
 poseContract+'\n'+bag+'\nreturn {createPrivateParkingProjector}')(
 world=>{assert.equal(world,geom);return {ok:true,pickup:bay}},{registered:[8,4]},[[0,0,0,0,'registered']],()=>true
);

const oldRole='a'.repeat(64),newRole='b'.repeat(64);
const sameTitle={key:'existing-registered-car',city:0,model:0};
const projection=(scope,state,extra={})=>({
 mode:'private-depot-parking-v1',scope,title:sameTitle.key,city:0,model:0,state,...extra
});

test('new role generation omitting parking metadata cannot make the same title fall back to a phantom depot marker',()=>{
 const show=createPrivateParkingProjector();
 // Fresh pages where the optional authority was never mounted retain the
 // original compatibility path; observing it does not manufacture a pose.
 assert.equal(show(geom,sameTitle,oldRole,undefined).kind,'unmounted');
 assert.equal(show(geom,sameTitle,oldRole,projection(oldRole,'unrecorded')).kind,'awaiting-scene');
 assert.equal(show(geom,sameTitle,newRole,undefined).kind,'awaiting-scene');
 const pose={x:bay.x,y:bay.y,heading:bay.heading};
 const stale=projection(oldRole,'parked',{bay:bay.key,pose});
 assert.equal(show(geom,sameTitle,newRole,stale).kind,'awaiting-scene');
 assert.equal(show(geom,sameTitle,newRole,projection(newRole,'unrecorded')).kind,'awaiting-scene');
 assert.equal(show(geom,sameTitle,newRole,undefined).kind,'awaiting-scene');
 const valid=projection(newRole,'parked',{bay:bay.key,pose});
 assert.deepEqual(show(geom,sameTitle,newRole,valid),{kind:'parked',pose});
 assert.equal(show(geom,sameTitle,newRole,stale).kind,'awaiting-scene');
 assert.equal(show(geom,sameTitle,newRole,undefined).kind,'awaiting-scene');
 assert.equal(createPrivateParkingProjector()(geom,sameTitle,newRole,undefined).kind,'unmounted')
});
