import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {terminalGuideSign,terminalWayfinding} from '../site/city2d-terminal.js';
import {metro2Gate} from '../site/city2d-corridors.js';
import {hasOrdinaryRail,ordinaryRailGate,terminals} from '../site/city2d-hubs.js';
import {flightGate} from '../site/city2d-aviation.js';
import {blocker} from '../site/city2d-geometry.js';
import {findFootPath} from '../site/city2d-journey-guide.js';
const code=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const subway=code.slice(code.indexOf('function subway(tile){'),code.indexOf('function walkBridge(dt){'));
const noOp=()=>{};
const context=vm.createContext({locationId:'street',locNames:{},guideLines:{},stop:noOp,clearInput:noOp,destinations:noOp,refresh:noOp,tell:noOp,
 world63OwnerPlay:true,metro2Gate,ordinaryRailGate,hasOrdinaryRail,flightGate,terminalGuideSign,hasTerminalGuide:v=>['高铁','航空'].includes(v?.mode),
 store:{exit:[0,0,'','',[341,495,158,60]]}});
const enter=station=>{
 context.tile={terminal:station,key:'actual-terminal'};
 vm.runInContext(subway+'\nsubway(tile)',context);
 return context.room;
};
test('real station rooms can actually walk from the painted guide point to every offered gate and exit',()=>{
 for(const station of terminals){
  const hall=enter(station),choices=terminalWayfinding(station,hall);
  assert.deepEqual(choices.map(q=>q.id),hasOrdinaryRail(station.name)?['service','ordinaryRail','exit']:['service','exit'],station.name);
  assert.equal(hall.transfer[0],terminalGuideSign.x);
  assert.equal(hall.transfer[1],terminalGuideSign.y);
  assert.equal(hall.transfer[4],terminalGuideSign.box);
  assert.equal(hall.transfer[3],'查看站内导览');
  const clear=(x,y)=>!blocker('metro-actual-terminal:1',x,y,{},true);
  for(const q of choices){
   const p=findFootPath([terminalGuideSign.x,terminalGuideSign.y],q.point,{width:840,maxNodes:3500,passable:clear});
   assert.ok(clear(...q.point),station.name+' '+q.name);
   assert.ok(p.length>2,station.name+' '+q.name+' has no collision-safe room route');
   assert.ok(Math.hypot(p.at(-1)[0]-q.point[0],p.at(-1)[1]-q.point[1])<29);
  }
 }
 assert.ok(terminals.length>5);
});
test('advice never invents gates, ordinary stations cannot gain a K102 gate, and a cabin is not a terminal',()=>{
 const station=terminals.find(t=>t.name==='喜乐西站'),hall=enter(station);
 assert.deepEqual(terminalWayfinding(station,{exit:hall.exit}).map(q=>q.id),['exit']);
 assert.deepEqual(terminalWayfinding(station,{service:[NaN,220],exit:hall.exit}).map(q=>q.id),['exit']);
 assert.equal(terminalWayfinding({name:'G102',mode:'车厢'},hall).length,0);
 const ordinaryWithoutK=terminals.find(t=>t.mode==='高铁'&&!hasOrdinaryRail(t.name));
 assert.equal(terminalWayfinding(ordinaryWithoutK,hall).some(q=>q.id==='ordinaryRail'),false);
});
test('map choice rechecks actual room and reach, and invokes walking rather than ticket state',()=>{
 const handler=code.slice(code.indexOf('function showTerminalWayfinding(){'),code.indexOf('function nearbyAssembly(){'));
 assert.match(handler,/near\(\)===\x27transfer\x27/);
 assert.match(handler,/walkable\(\.\.\.q.point,1\)/);
 assert.match(handler,/modal.close\(\);plan\(row.id\)/);
 assert.match(handler,/查询换乘班次/);
 assert.doesNotMatch(handler,/railLife|compete\(|boardMetro|setWaypoint|\[x,y\]\s*=/);
});
