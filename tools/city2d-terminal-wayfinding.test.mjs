import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {terminalGuideSign,terminalWayfinding,terminalAccessStatus,terminalHall} from '../site/city2d-terminal.js';
import {metro2Gate} from '../site/city2d-corridors.js';
import {hasOrdinaryRail,ordinaryRailGate,terminals} from '../site/city2d-hubs.js';
import {flightGate} from '../site/city2d-aviation.js';
import {blocker,terminalAccessCounter} from '../site/city2d-geometry.js';
import {findFootPath} from '../site/city2d-journey-guide.js';
const code=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const subway=code.slice(code.indexOf('function subway(tile){'),code.indexOf('function walkBridge(dt){'));
const noOp=()=>{};
const context=vm.createContext({locationId:'street',locNames:{},guideLines:{},stop:noOp,closeNavDialogs:noOp,clearInput:noOp,destinations:noOp,refresh:noOp,tell:noOp,
 world63OwnerPlay:true,metro2Gate,ordinaryRailGate,hasOrdinaryRail,flightGate,terminalGuideSign,terminalAccessCounter,hasTerminalGuide:v=>['高铁','航空'].includes(v?.mode),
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
 const handler=code.slice(code.indexOf('function showTerminalWayfinding(){'),code.indexOf('function showTerminalAccess(){'));
 assert.match(handler,/near\(\)===\x27transfer\x27/);
 assert.match(handler,/walkable\(\.\.\.q.point,1\)/);
 assert.match(handler,/modal.close\(\);plan\(row.id\)/);
 assert.doesNotMatch(handler,/查询换乘班次|openTransit/);
 assert.doesNotMatch(handler,/railLife|compete\(|boardMetro|setWaypoint|\[x,y\]\s*=/);
});

test('all formal rail and airport halls use an existing solid counter but offer a reachable approach',()=>{
 const clear=(x,y)=>!blocker('metro-actual-terminal:1',x,y,{},true);
 for(const station of terminals){
  const hall=enter(station),counter=hall['terminal-access'];
  assert.deepEqual(Array.from(counter.slice(0,2)),terminalAccessCounter.point);
  assert.strictEqual(counter[4],terminalAccessCounter.box);
  const [left,top,width,height]=counter[4];
  assert.equal(clear(left+width/2,top+height/2),false,'counter does not allow walking through the desk');
  assert.ok(clear(...terminalAccessCounter.point),station.name);
  assert.ok(findFootPath([420,470],terminalAccessCounter.point,{width:840,maxNodes:4000,passable:clear}).length>2);
  const report=terminalAccessStatus(station,hall,context.floor,point=>{
   const end=findFootPath(terminalAccessCounter.point,point,{width:840,maxNodes:4000,passable:clear}).at(-1);
   return !!end&&Math.hypot(end[0]-point[0],end[1]-point[1])<29;
  });
  const checks=station.mode==='航空'?['登机口','出站口']:hasOrdinaryRail(station.name)?['01 高铁检票口','02 普铁检票口','出站口']:['01 高铁检票口','出站口'];
  assert.deepEqual(report.entries.map(q=>q.name),checks,station.name);
  assert.ok(report.entries.every(q=>q.reachable),station.name);
  assert.match(report.headline,station.mode==='航空'?/国内出发层.*1F/:/地面候车层.*1F/);
  assert.match(report.limit,/未核实/);
 }
});

test('the modeled hall is all that can be certified: blocked exits, unmodeled floors and older maps are not called accessible',()=>{
 const station=terminals.find(q=>q.name==='喜乐西站');
 const hall=enter(station);
 assert.equal(terminalAccessStatus(station,hall,2,()=>true),null);
 assert.equal(terminalAccessStatus(station,{exit:hall.exit},1,()=>true),null);
 assert.equal(terminalAccessStatus(undefined,hall,1,()=>true),null);
 const report=terminalAccessStatus(station,hall,1,point=>point[1]<490);
 assert.equal(report.entries.find(q=>q.id==='exit').reachable,false);
 context.world63OwnerPlay=false;
 try{assert.equal(enter(station)['terminal-access'],undefined)}finally{context.world63OwnerPlay=true}
});

test('the new countertop is drawn at its solid footprint; the old wayfinding board remains independent',()=>{
 const log=[],stroke=()=>{};
 const canvas=new Proxy({roundRect:(...arg)=>log.push(arg),fillText:(...arg)=>log.push(arg),
  createLinearGradient:()=>({addColorStop:stroke})},{get:(obj,key)=>obj[key]||stroke,set:(obj,key,value)=>{obj[key]=value;return true}});
 terminalHall(canvas,terminals[0],0,true);
 assert.ok(log.some(arg=>arg[0]==='通行问询'));
 assert.ok(log.some(arg=>arg[0]==='站内导览  →'));
 assert.ok(log.some(arg=>[...terminalAccessCounter.box].every((n,i)=>arg[i]===n)));
});

test('only a passenger standing by the real counter can open the status, which never moves or charges a player',()=>{
 const handler=code.slice(code.indexOf('function showTerminalAccess(){'),code.indexOf('function nearbyAssembly(){'));
 const station=terminals.find(x=>x.name==='喜乐西站'),nodes={title:{},visit:{},rides:{replaceChildren:noOp},body:{}};
 let place='transfer',opens=0;const scope=vm.createContext({world63OwnerPlay:true,document:{hidden:false},passage:false,
  inMetro:()=>true,near:()=>place,terminalAccessStatus,metro:station,room:enter(station),floor:1,
  walkable:()=>true,route:(x,y)=>[[x,y]],$:id=>nodes[id],stop:noOp,closeNavDialogs:noOp,clearInput:noOp,modal:{showModal:()=>opens++}});
 vm.runInContext(handler,scope);
 assert.equal(scope.showTerminalAccess(),false);
 place='terminal-access';
 assert.equal(scope.showTerminalAccess(),true);
 assert.equal(opens,1);
 assert.match(nodes.body.textContent,/01 高铁检票口：可由本层步行到达/);
 assert.equal(nodes.body.textContent.includes('02 普铁检票口：可由本层步行到达'),hasOrdinaryRail(station.name));
 scope.document.hidden=true;
 assert.equal(scope.showTerminalAccess(),false);
 assert.equal(opens,1);
 assert.doesNotMatch(handler,/railLife|compete\(|boardMetro|setWaypoint|plan\(/);
});

test('manual station exit names the actual station and preserves the street entrance',()=>{
 const exitBlock=code.slice(code.indexOf('const origin=officialRentalExit();'),code.indexOf('else if(residents[k])talkTo(k);')).trim().slice(0,-1);
 for(const name of ['喜乐市政厅','银杏路','喜乐西站','松泽湖站']){
  let message;
  const room={locationId:'metro-1',metro:{name},street:{'metro-1':[234,567]},inMetro:()=>true,
   officialRentalExit:()=>undefined,world:{syncFronts:noOp},companyList:[],canvas:{dataset:{}},
   lastSafeStreet:null,workplaceContinuity:{exit:(id,prior)=>{
    assert.equal(id,'metro-1');assert.equal(prior,null);return undefined
   }},
   destinations:noOp,tell:v=>{message=v}};
  vm.runInNewContext('(function(){'+exitBlock+'})()',room);
  assert.equal(room.locationId,'street');
  assert.deepEqual([room.x,room.y],[234,567]);
  assert.equal(message,'已从'+name+'出站。');
 }
});

test('changing train type in the same hall walks to the signed gate, never boards or exits',()=>{
 const station=terminals.find(t=>t.mode==='高铁'&&hasOrdinaryRail(t.name));
 const hall=enter(station),walks=[],messages=[];
 const scope={world63OwnerPlay:true,inMetro:()=>true,indoor:()=>true,passage:null,
  floor:1,metro:station,room:hall,terminalWayfinding,walkable:()=>true,
  plan:id=>walks.push(id),tell:message=>messages.push(message)};
 const part=code.slice(code.indexOf('guideToTransitStop:('),code.indexOf('tramPlatform:name=>'));
 const begin=code.indexOf('function currentRailGate('),end=code.indexOf('\n}',begin);
 assert.ok(begin>=0&&end>begin);
 const gate=code.slice(begin,end+2);
 const fn=vm.runInNewContext(gate+'\n({'+part+'}).guideToTransitStop',scope);
 const opts={onArrival:()=>assert.fail('unexpected boarding')};
 fn(station,'普通铁路',opts);fn(station,'高铁',opts);
 assert.deepEqual(walks,['ordinaryRail','service']);
 assert.deepEqual(messages,[]);
 fn({...station,name:'其他站'},'高铁');
 scope.walkable=()=>false;fn(station,'普通铁路');
 scope.walkable=()=>true;scope.passage={};fn(station,'高铁');
 assert.equal(walks.length,2);
 assert.equal(messages.length,3);
});
