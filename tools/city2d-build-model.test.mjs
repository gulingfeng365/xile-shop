import test from 'node:test';
import assert from 'node:assert/strict';
import {generate,rect,wallRects,walk,rooms,validate,delta,restore} from '../site/city2d-build-model.js';

const unit='test-1';
test('deterministic versioned baseline and room area',()=>{
 for(let n=0;n<9;n++){
  const plan=generate(n);
  assert.deepEqual(plan,restore(n,null));
  assert.equal(delta(n,plan),null);
  assert.equal(validate(plan),'');
  assert.deepEqual(rooms(plan).map(r=>r.area),[91.1,394.2,94.2]);
 }
 assert.throws(()=>restore(unit,{v:2}),/版本/);
});
test('walking and collision match rotated and stored furniture',()=>{
 const plan=generate(unit),sofa=plan.items[0];
 sofa.r=1;
 assert.deepEqual(rect(sofa),[360,170,32,72]);
 assert.equal(walk(plan,400,230),false);
 sofa.stored=true;
 assert.equal(walk(plan,400,230),true);
 sofa.stored=false;
 sofa.y=110;
 assert.match(validate(plan),/重叠/);
 sofa.x=390;sofa.y=450;
 assert.match(validate(plan),/出口/);
 sofa.y=480;
 assert.match(validate(plan),/边界/);
 sofa.kind='constructor';
 assert.match(validate(plan),/类型/);
});
test('doors, room division, merge and blocked access',()=>{
 const plan=generate(unit);
 const w={id:'w3',x:580,y:90,length:435,vertical:true,door:240};
 plan.walls.push(w);
 assert.deepEqual(wallRects(w),[[580,90,8,210],[580,360,8,165]]);
 assert.equal(validate(plan),'');
 assert.equal(rooms(plan).length,4);
 assert.equal(walk(plan,584,330),true);
 w.door=20;
 assert.match(validate(plan),/门洞/);
 w.door=null;
 assert.equal(walk(plan,584,330),false);
 assert.match(validate(plan),/路线/);
 plan.walls.pop();
 plan.walls.pop();
 assert.equal(rooms(plan).length,2);
 assert.equal(validate(plan),'');
 Object.assign(plan.items[0],{x:290,y:360});
 assert.match(validate(plan),/门洞/);
});
test('single final edit per id, deletion, addition, storage and labels round trip',()=>{
 const plan=generate(unit);
 for(let x=380;x<=400;x++)plan.items[0].x=x;
 plan.items[0].y=250;
 plan.items[1].stored=true;
 plan.items.push({id:'c2',kind:'chair',x:490,y:350,r:3,stored:false});
 plan.floor=1;plan.paper=2;plan.ceiling=3;
 plan.labels['30_90']='卧室';
 plan.walls.pop();
 const d=delta(unit,plan);
 assert.equal(d.items.length,3);
 assert.deepEqual(restore(unit,JSON.parse(JSON.stringify(d))),plan);
 assert.throws(()=>restore(unit,{v:1,items:[['bad',1]]}),/增量/);
});
