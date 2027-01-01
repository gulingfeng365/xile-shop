import test from 'node:test';
import assert from 'node:assert/strict';
import {create,act} from '../../society/model.mjs';
import {associationView} from '../../society/associations.mjs';
import {junctionAt,progressDrivers,publicOrders,trafficAction} from '../../society/traffic.mjs';
import {assemblyBounds,square} from '../../../site/city2d-associations.js';
import {instruction,departure} from '../../../site/city2d-junction.js';
import {responseTraffic} from '../../../site/city2d-traffic.js';
import {streetTraffic} from '../src/traffic.mjs';
import {isolated,member} from '../fixtures/connection.mjs';

function controlled(){
 for(let city=0;city<63;city++){
  const s=create(0),spot={room:'street',...square(city)};spot.x+=190;
  act(s,'organizer',{type:'association',op:'start',city,kind:1,slogan:'市民图书馆'},null,spot);
  const e=associationView(s,'guest').events[0],at=e.start+1800000;
  const box=assemblyBounds(e,at),y=(box.b+box.t)/2;
  for(let u=box.l;u<box.r;u+=110){
   const node=junctionAt(u,y);
   if(node&&instruction(node,at,[],[e]).mode==='人群过街')return {s,e,node,at,box,y};
  }
 }
 throw Error('sample intersection not found');
}
test('only original event geometry affects cars, buses and courier departure. All three views converge and clear',async t=>{
 const {s,e,node,at,box,y}=controlled();
 const driver=member('driver',{x:node.x,y:node.y,vehicle:true,canRide:true,seat:'driver'});
 const h=isolated(driver);
 const grant={node:node.key,world:driver.world,epoch:driver.epoch,room:'street'};
 const roles=[driver,member('rider',{...driver,alias:'rider',handle:'rider',seat:'passenger'}),
  member('walk',{x:node.x,y:node.y})];
 const vehicles=[{id:'bus',x:box.l-8,y:y-65,bus:true,angle:0,owner:'private',route:'secret'},
  {id:'car',x:box.r+6,y:y+65,shape:'sedan',angle:Math.PI,plate:'secret'},
  {id:'excluded',x:box.l-520,y,shape:'van',angle:0}];
 const frame={revision:1,version:1,node,events:[],orders:publicOrders(s),scenes:[],vehicles,
  at,motionMs:at/50,observed:1000};
 const readers=roles.map(p=>{
  const c=h.join(p),sub=streetTraffic(h.region,c,{grant,permitted:()=>true,
   visible:(_p,_g,v)=>v.id!=='excluded',
   read:a=>({...grant,...frame,alias:a.alias,life:a.life})});
  return async()=>{
   await sub.refresh();
   const q=c.wire.frames.at(-1);
   assert.doesNotMatch(JSON.stringify(q),/owner|plate|secret|observed|private|excluded|route|slogan|actor/);
   return q.value;
  };
 });
 async function compare(){
  const all=await Promise.all(readers.map(r=>r()));
  const first=all[0];
  for(const r of all)assert.deepEqual(r,first);
  const {mode,lights}=instruction(node,frame.at,frame.orders,frame.events,frame.motionMs);
  assert.equal(first.mode,mode);assert.deepEqual(first.lights,lights);
  const expected=responseTraffic(vehicles,[],frame.events.map(e=>assemblyBounds(e,frame.at)).filter(Boolean));
  assert.deepEqual(first.poses,expected.filter(v=>v.id!=='excluded').map(({id,x,y,angle,brake,bus})=>({id,x,y,angle,brake:!!brake,bus:!!bus})));
  return first;
 }
 const ordinary=await compare();
 assert.equal(ordinary.mode,'自动');assert.ok(ordinary.poses.every(x=>!x.brake));
 frame.events=[e];frame.version++;
 const held=await compare();
 assert.equal(held.mode,'人群过街');assert.deepEqual(held.lights,[0,0]);
 assert.equal(held.poses.length,2);assert.ok(held.poses.every(x=>x.brake));
 const run={node,index:41,city:e.city,arrive:at,rush:false,style:'van',paint:0};
 s.couriers=[run];
 assert.equal(departure(run,at+1250000,s.trafficOrders,s.assemblies),undefined);
 assert.ok(progressDrivers(s,at+1250000));assert.equal(run.cancelled,true);
 assert.match(s.npcs[41].memory,/改走/);assert.equal(progressDrivers(s,at+1250001),false);
 frame.version++;frame.at=e.end;frame.motionMs=e.end/50;
 const released=await compare();
 assert.equal(released.mode,'自动');assert.deepEqual(released.poses,ordinary.poses);
 const officer={firm:1,work:{elapsed:0}},point={room:'street',x:node.x,y:node.y};
 s.now=e.end;
 const direct=op=>trafficAction(s,'test-office',officer,{op},point,assert.ok);
 direct('南北放行');
 const refresh=async()=>{
  frame.version++;frame.at=s.now;frame.motionMs=s.now/50;frame.orders=publicOrders(s);
  return compare();
 };
 assert.equal((await refresh()).mode,'清空路口');
 s.now+=110000;assert.equal((await refresh()).mode,'南北放行');
 direct('恢复自动');assert.equal((await refresh()).mode,'自动');
 frame.version++;frame.motionMs--;
 for(const read of readers)assert.equal(await read(),undefined);
 t.diagnostic(JSON.stringify({city:e.city,viewers:roles.length,stopped:held.poses.length,rerouted:1}));
});
