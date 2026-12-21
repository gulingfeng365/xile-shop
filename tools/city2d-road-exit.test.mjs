import test from 'node:test';
import assert from 'node:assert/strict';
import {ordinaryApproachGuard} from '../site/city2d-traffic.js';
import {taperConflict} from '../site/city2d-ambient-motion.js';
import {national} from '../site/city2d-grid.js';
import {streetReplay} from '../site/city2d-road-view.js';

for(const axis of [0,1])for(const d of [-1,1])test('reserve far side for crossing traffic '+axis+'/'+d,()=>{
 const node={x:0,y:0,bars:[190,190],widths:[144,144],signal:true};
 const tile={dy:160,streetSection:()=>({mix:1})};
 const guard=ordinaryApproachGuard(new Map([[tile,{node,lights:[2,2]}]]));
 const actor={axis,d,route:(axis?'v':'h')+'125/-859/'+d};
 const body=(at,lane=36)=>({x:axis?-lane*d:at*d,y:axis?at*d:lane*d,
  halfLength:70,halfWidth:24,c:axis?0:d,s:axis?d:0,level:'surface'});
 assert.equal(guard.admit(actor,body(320),[body(5)],[],true),false);
 assert.equal(guard.admit(actor,body(320),[],[{to:body(100)}],true),false);
 assert.equal(guard.admit(actor,body(320),[body(5,108)],[],true),true);
 assert.equal(guard.admit(actor,body(520),[body(5)],[],true),true);
 assert.equal(guard.admit(actor,body(320),[body(-285)],[],true),true);
 assert.equal(guard(actor,body(308),body(320),[body(5)],[]),true)
});
test('taper keeps coach off the turning rear corner without blocking lead car',()=>{
 const lead={route:'h99/4/1',x:243,y:97,c:.946,s:.324,halfLength:48,halfWidth:20};
 const bus={route:'h99/3/1',x:63,y:39,c:1,s:0,halfLength:120,halfWidth:30};
 assert.ok(taperConflict(bus,lead));
 assert.ok(!taperConflict(lead,bus));
 assert.ok(!taperConflict(bus,{...lead,y:111}));
 assert.ok(!taperConflict(bus,{...lead,c:1,s:0}))
});
for(const city of [26,52,62])test('five minute exit regression '+city,{skip:!national},()=>{
 let last;
 for(const frame of streetReplay(city))last=frame;
 const {stats:s,elapsed}=last;
 assert.equal(elapsed,300);
 for(const k of ['red','busRed','stall','lost','insideSpawn'])assert.equal(s[k],0,JSON.stringify(s));
 assert.ok(s.exit>=80&&s.maxWait<45,JSON.stringify(s))
});
