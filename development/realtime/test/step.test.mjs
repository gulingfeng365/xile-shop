import test from 'node:test';
import assert from 'node:assert/strict';
import {footRules,footRoom,walker,terrain} from '../fixtures/terrain.mjs';
import {intent} from '../fixtures/connection.mjs';
import {blocker} from '../../../site/city2d-geometry.js';
import {footGait} from '../../../site/city2d-journey-guide.js';
import {coreX,coreY} from '../../../site/city2d-grid.js';

function close(a,b){assert.ok(Math.abs(a-b)<1e-5,[a,b].join(' vs '))}
test('10Hz walk on the R849 map, fixed time and speed even for diagonal or repeated inputs',()=>{
 const a=walker(),r=footRoom(a),c=r.join(a);
 for(let k=1;k<=15;k++)assert.ok(r.send(c,intent(c,k,{dy:1})));
 close(c.actor.x,a.x);r.tick(90);
 assert.equal(c.processed,15);
 close(c.actor.x,a.x);r.tick(10);
 const step=Math.hypot(c.actor.x-a.x,c.actor.y-a.y);
 close(step,16);
 r.send(c,intent(c,16,{dx:0,dy:0}));r.tick(200);
 close(Math.hypot(c.actor.x-a.x,c.actor.y-a.y),step);
 assert.equal(r.sim.awake.size,0);assert.equal(c.wire.frames.at(-1).ack,16);
 assert.equal(c.wire.frames.at(-1).self.vx,0);
});
test('opposite directions, stop, no stale keys, recover without an accumulated jump',()=>{
 const a=walker(),r=footRoom(),c=r.join(a);
 r.send(c,intent(c,1));r.tick(100);
 close(c.actor.x,a.x+16);
 r.tick(20);r.send(c,intent(c,2,{dx:-1}));r.tick(100);
 close(c.actor.x,a.x+3.2);
 r.tick(20);r.send(c,intent(c,3,{dx:0}));r.tick(3000);
 close(c.actor.x,a.x);
 r.send(c,intent(c,4));r.tick(3500);
 close(c.actor.x,a.x);assert.equal(r.sim.awake.size,0);
 r.send(c,intent(c,5));for(let i=0;i<5;i++)r.tick(100);
 assert.ok(c.actor.x<=a.x+160*.36+1e-6);assert.equal(r.sim.awake.size,0);
});
test('same R849 ground predicate and axis slide at a wall, no tunnelling through fixtures',()=>{
 const a=walker('a',160,200),r=footRoom(a),c=r.join(a),w=terrain();
 for(let i=1;i<=8;i++){
  r.send(c,intent(c,i));r.tick(100);
  assert.ok(!blocker('street',c.actor.x,c.actor.y,w,true));
 }
 assert.ok(c.actor.x<coreX+220&&c.actor.x>a.x);
 const x=c.actor.x;
 for(let i=9;i<=13;i++){r.send(c,intent(c,i,{dy:1}));r.tick(100)}
 assert.ok(c.actor.x>x&&c.actor.y>coreY+230);
});
test('movement gate, dynamic vehicle footprint, custom floor, body limits and original formal scale',()=>{
 const a=walker(),cmd={dx:1,dy:0,run:true};
 const denied=footRules({permission:()=>false});
 assert.equal(denied.step(a,cmd,10),null);
 assert.equal(footRules({body:()=>({special:true})}).step(a,cmd,10),null);
 const door=footRules({canEnter:(_,x)=>x<a.x+7});
 const p=door.step(a,cmd,100);
 assert.ok(p.x<a.x+7&&p.x>a.x);
 const road=[{x:a.x+25,y:a.y,halfLength:12,halfWidth:10,c:1,s:0,level:'surface'}];
 assert.ok(footRules({bodies:()=>road}).step(a,cmd,100).x<a.x+10);
 const formal=footRules({body:()=>({formal:true,maxPace:50})});
 close(formal.step(a,cmd,100).x-a.x,footGait({formal:true}).walking/10);
 assert.equal(formal.step(a,cmd,101),null);
 const slow=footRules({body:()=>({formal:true,maxPace:10})});
 assert.equal(slow.step(a,cmd,100),null);
});
test('loss of server permission revokes the input stream rather than stepping through a door',()=>{
 let open=true;
 const a=walker(),r=footRoom(a,{},footRules({permission:()=>open})),c=r.join(a);
 r.send(c,intent(c,1));open=false;r.tick(100);
 assert.equal(c.wire.reason,'access');close(c.actor.x,a.x);
});

test('aligned groups preserve held time and the last valid step on a cell boundary',()=>{
 const a=walker(),r=footRoom(a),c=r.join(a);
 const old=c.actor;
 r.send(c,intent(c,1));
 for(const dt of [1,3,7,99,1,90,6,19,44,20]){
  r.advance(dt);r.sim.tick(r.region,r.now(),false,true);
 }
 close(old.x,a.x);close(c.actor.x,a.x+160*.29);
 const cell=r.region.bounds.cell;
 const b={...walker(),x:cell-4},room=footRoom(b,{},{
  allowed:()=>true,step:p=>({x:p.x+1.6,y:p.y})
 });
 const d=room.join(b),history=[];
 room.sim.cross=(_,q,t)=>{history.push({x:q.x,t});return false};
 room.send(d,intent(d,1));room.advance(100);room.sim.tick(room.region,room.now(),false,true);
 assert.equal(history.length,1);close(history[0].x,cell+.8);close(d.actor.x,cell-.8);
 assert.equal(history[0].t,1030);assert.equal(room.sim.awake.size,0);
});

test('start and reversal wake after one trusted quantum, held repeats cannot advance the next deadline',()=>{
 const p=walker(),room=footRoom(p,{},footRules(),{promptStart:true}),c=room.join(p);
 room.send(c,intent(c,1));room.tick(9);close(c.actor.x,p.x);
 room.tick(1);close(c.actor.x,p.x+1.6);
 room.send(c,intent(c,2));room.tick(90);close(c.actor.x,p.x+1.6);
 room.tick(10);close(c.actor.x,p.x+17.6);
 room.send(c,intent(c,3,{dx:-1}));room.tick(10);
 close(c.actor.x,p.x+16);assert.equal(c.processed,3);
 for(let i=0;i<10;i++)room.send(c,intent(c,i+4,{dx:i%2?-1:1}));
 close(c.actor.x,p.x+16);room.tick(10);close(c.actor.x,p.x+14.4);
 room.send(c,intent(c,14,{dx:0}));room.tick(500);
 close(c.actor.x,p.x+14.4);assert.equal(room.sim.awake.size,0);
});
