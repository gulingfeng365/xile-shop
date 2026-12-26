import test from 'node:test';
import assert from 'node:assert/strict';
import {taperConflict} from '../site/city2d-ambient-motion.js';
import {ownershipLabel} from '../site/city2d-vehicle-owner.js';
import {national} from '../site/city2d-grid.js';
import {wards} from '../site/city2d-atlas.js';
import {towns} from '../site/city2d-jobs.js';

function body(route,x,y,angle,halfLength){
 return {route,x,y,c:Math.cos(angle),s:Math.sin(angle),halfLength,halfWidth:22,level:'surface'}
}
test('a mixer completing its turn keeps room for a merging minibus on the new axis',()=>{
 const mixer=body('v7127/450016813/-1',475,-684,0,84);
 const bus=body('h16004/-449993659/1',600,-622,.32,50);
 assert.ok(taperConflict(mixer,bus));
 assert.equal(taperConflict(bus,mixer),false);
 for(const change of [{level:'underpass'},{x:650},{y:-610},{route:'player'},{c:1,s:0},{c:-1,s:0}])
  assert.equal(taperConflict(mixer,{...bus,...change}),false,JSON.stringify(change))
});
test('both directions and axes use the receiving street',()=>{
 for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
  const c=Math.cos(a),s=Math.sin(a);
  const leader=body('h2/1/1',118*c-50*s,118*s+50*c,a+.32,47);
  const follower=body('v1/2/-1',0,0,a,65);
  assert.ok(taperConflict(follower,leader));
  assert.equal(taperConflict(leader,follower),false)
 }
});
test('city name appears only once in household labels for every ward',{skip:!national},()=>{
 for(const {i,j,city} of wards){
  const text=ownershipLabel({owner:{kind:'household',i,j,city,family:2}});
  assert.ok(text.startsWith('家庭 · '+towns[city]));
  assert.ok(!text.includes(towns[city]+towns[city]),text)
 }
});
