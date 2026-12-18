import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {connections,terminals} from '../site/city2d-hubs.js';
import {blocker,terminalWaitingSeat,atTerminalWaitingSeat,streetBenchPosture,terminalAccessCounter} from '../site/city2d-geometry.js';
import {terminalHall,terminalGuideSign,terminalWayfinding,hasTerminalGuide} from '../site/city2d-terminal.js';
import {hasOrdinaryRail,ordinaryRailGate} from '../site/city2d-hubs.js';

const code=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const segment=(start,end)=>code.slice(code.indexOf(start),code.indexOf(end,code.indexOf(start)));
function player(station){
 const status=[],action={disabled:false},opened=[];
 const dummy=()=>{},pass=()=>false;
 const enter=new Function('tile','fixture','env',String.raw`
  const {terminalWaitingSeat,atTerminalWaitingSeat,streetBenchPosture,terminalAccessCounter,
   hasOrdinaryRail,ordinaryRailGate,terminalGuideSign,hasTerminalGuide,blocker}=fixture;
  let locationId='street',floor=0,x=0,y=0,room,metro,passage=null,path=[],nav='',scope='role-a',autoTrip=null,busWait=null;
  let silverRide=null,coastRide=null,cycleRide=null,car=null,cab=null,bridgeRide=null,nearbyPerson=null,drawingLandscape=false,trainRide=null;
  const world63OwnerPlay=true,mapEntryPainted=true,locNames={},guideLines={},world={};
  const inMetro=()=>locationId.startsWith('metro-'),indoor=inMetro,roomKey=()=>locationId+':'+floor;
  const store={exit:[0,0,'','',[341,495,158,60]]},metro2Gate={x:420,y:220},flightGate=metro2Gate;
  const officialHomeBuild=null,armory={held:env.pass},helper={deliver:env.pass};
  const society={visualReturnScope:()=>scope,sessionRejected:env.pass,live:()=>true};
  const jumpHeight=()=>0,walkable=(x,y)=>!blocker(roomKey(),x,y,world,true),pois=()=>room,local=()=>room;
  const stop=()=>{path=[];nav=''},clearInput=env.dummy,paused=env.pass,destinations=env.dummy,refresh=env.dummy;
  const tell=t=>env.status.push(t), $=()=>env.action;
  const nearbyAssembly=env.pass,marketHere=env.pass,silverPlatformInteraction=env.pass,streetInspection=env.pass;
  const showTerminalWayfinding=env.pass,showTerminalAccess=env.pass;
  const openTransit=(q,m)=>env.opened.push([q.name,m]);
  `+segment('const near=','function target()')+segment('function subway(tile){','function walkBridge(')
   +segment('function interact(preferStall',"$('action').onclick=interact")+
   segment('const benchPosture=streetBenchPosture();','function localBench(){')+String.raw`
  subway(tile);
  return {move:(u,v)=>{x=u;y=v},get room(){return room},get position(){return [x,y]},get near(){return near()},
   step:()=>interact(true),get seated(){return benchPosture.active(benchScope(),x,y,benchOnFoot())},
   role:id=>{scope=id},motion:()=>benchPosture.active(benchScope(),x,y,benchOnFoot(),true),
   walkable,exit:()=>{locationId='street'},view:()=>env.status.at(-1)};
 `);
 return Object.assign(enter({terminal:station,key:station.i*10000+station.j},{terminalWaitingSeat,atTerminalWaitingSeat,streetBenchPosture,terminalAccessCounter,hasOrdinaryRail,ordinaryRailGate,terminalGuideSign,hasTerminalGuide,blocker},{action,opened,status,dummy,pass}),{opened});
}
test('existing seat in both K102 public halls: painted, reachable, sit/stand with original action; no ticket',()=>{
 const service=connections.find(q=>q.name==='K102');
 assert.equal(service.path.length,2);
 for(const name of service.path){
  const station=terminals.find(t=>t.name===name),app=player(station);
  const draws=[],noop=()=>{};
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop:noop}),roundRect:(...a)=>draws.push(a)},{
   get:(t,k)=>t[k]??noop,set:(t,k,v)=>(t[k]=v,true)
  });
  terminalHall(ctx,station,0,true);
  assert(draws.some(([x,y,w,h])=>x===469&&y===294&&w===39&&h===30),'east aisle-end seat already drawn');
  const seat=terminalWaitingSeat;
  assert.equal(app.room[seat.id][3],'坐下候车');
  assert.deepEqual(terminalWayfinding(station,app.room).map(q=>q.id),['service','ordinaryRail','exit']);
  assert.deepEqual(app.position,[420,470]);
  for(let i=0;i<=110;i++)assert(app.walkable(420+(seat.x-420)*i/110,470+(seat.y-470)*i/110));
  app.move(seat.x,345);assert.equal(app.near,undefined);app.step();assert.equal(app.seated,null);
  app.move(seat.x,seat.y);assert.equal(app.near,seat.id);app.step();
  assert.equal(app.seated,seat.id);assert.deepEqual(app.position,[seat.x,seat.y]);assert.equal(app.opened.length,0);
  assert.match(app.view(),/已坐下候车/);app.step();assert.equal(app.seated,null);
  app.step();assert.equal(app.motion(),null);app.step();app.role('role-b');assert.equal(app.seated,null);
  app.move(420,220);app.step();app.move(420,305);app.step();
  assert.deepEqual(app.opened,[[name,'高铁'],[name,'普通铁路']]);
 }
 const airport=player(terminals.find(t=>t.mode==='航空'));
 assert.equal(airport.room[terminalWaitingSeat.id],undefined);
});
