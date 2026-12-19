import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {terminalFor,ordinaryRailGate,hasOrdinaryRail} from '../site/city2d-hubs.js';
import {terminalGuideSign,hasTerminalGuide} from '../site/city2d-terminal.js';
import {terminalAccessCounter,blocker} from '../site/city2d-geometry.js';
import {flightGate} from '../site/city2d-aviation.js';
import {metro2Gate} from '../site/city2d-corridors.js';
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function slice(a,b){const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return src.slice(i,j)}
const subway=slice('function subway(tile','function walkBridge(');
const arrive=slice('  arrive({i,j,name,x:homeX','\n});\nconst metro2Board=');
assert.ok(src.includes("exit:[420,490,\'出口\',\'走出超市\',[341,495,158,60]]"));
const open=new Function('d',`
 const {tile,mode,confirmed,metro2Gate,terminalGuideSign,hasOrdinaryRail,ordinaryRailGate,hasTerminalGuide,terminalAccessCounter,flightGate}=d;
 const world={at:()=>tile},street={['stop'+tile.key]:[0,0]},store={exit:[0,0,0,0,[341,495,158,60]]};
 const locNames={},guideLines={},book={visited:[]},world63OwnerPlay=true;
 const noop=()=>{},stop=noop,clearInput=noop,destinations=noop,refresh=noop,setWaypoint=noop,saveBook=noop;
 const canvas={dataset:{},focus:noop},width=840,originY=y=>y,car=false,autoTrip=null;
 let metro,locationId,floor,x,y,room,bridgeRide,trail,throttle,msg;
 function tell(s){msg=s}
 ${subway}
 const ride={${arrive}};
 if(mode)ride.arrive({...tile.terminal,name:tile.terminal.name},mode,confirmed?{railAlightedAt:tile.terminal.name}:undefined);
 else subway(tile);
 return {msg,feet:[x,y],room,locationId,floor};
`);
const tile=terminal=>({terminal,key:[terminal.i,terminal.j].join('-'),stops:{['metro-'+[terminal.i,terminal.j].join('-')]:true}});
const scene=(terminal,mode,confirmed=false)=>open({tile:tile(terminal),mode,confirmed,metro2Gate,terminalGuideSign,hasOrdinaryRail,ordinaryRailGate,hasTerminalGuide,terminalAccessCounter,flightGate});
const lineClear=(from,to,key)=>{
 const n=Math.ceil(Math.hypot(to[0]-from[0],to[1]-from[1]));
 for(let i=0;i<=n;i++){const f=i/n;assert.equal(blocker(key,from[0]+f*(to[0]-from[0]),from[1]+f*(to[1]-from[1]),{},true),undefined)}
};
for(const [city,name] of [[0,'喜乐西站'],[1,'云埠东站']])test(name+' actual arrival leads to existing ground-floor exit and board',()=>{
 const terminal=terminalFor(city,'高铁');assert.equal(terminal?.name,name);
 const arrival=scene(terminal,'高铁',true),entry=scene(terminal,null);
 assert.equal(scene(terminal,'高铁').msg,entry.msg,'failed boarding return does not announce arrival');
 assert.equal(arrival.msg,'已到'+name+'一楼。沿中央通道往下到出口；查换乘可去左侧的「站内导览」。');
 assert.equal(entry.msg,'已到'+name+'，走到检票口出发。');
 assert.equal(arrival.floor,1);assert.deepEqual(arrival.feet,[420,470]);
 assert.deepEqual(arrival.room,entry.room);
 const exit=arrival.room.exit.slice(0,2),guide=arrival.room.transfer.slice(0,2);
 assert.deepEqual(exit,[420,499]);assert.deepEqual(guide,[181,409]);
 const key=arrival.locationId+':1';
 lineClear(arrival.feet,exit,key);
 lineClear(arrival.feet,[guide[0],arrival.feet[1]],key);
 lineClear([guide[0],arrival.feet[1]],guide,key);
});
test('K102 and airport remain outside the limited high-speed arrival notice',()=>{
 const west=terminalFor(0,'高铁'),airport=terminalFor(0,'航空');
 assert.equal(scene(west,'普通铁路').msg,'已到喜乐西站，走到检票口出发。');
 assert.match(scene(airport,'航空').msg,/走到登机口出发/);
});

const trans=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const nextStart=trans.indexOf('  async function next(){'),nextEnd=trans.indexOf('  let interfere;',nextStart);
assert.ok(nextStart>=0&&nextEnd>nextStart);
const finish=new Function('reply',`
 const calls=[],leg={from:'喜乐西站',to:'云埠东站'},line={mode:'高铁',name:'G101'};
 const railTrip={id:'checked',generation:3},railRide=true,boarded=true,journey=Promise.resolve(),metroRide=null;
 const formalVehicles=true,railRecord=()=>null,railLife=async()=>reply,progress={};
 const setTimeout=()=>{},hud={hidden:true},releaseKeys=null,leave=()=>{},dialog={close(){}};
 let trip=[leg],finishing=false,from,alight=false,to,boarding;
 const arrive=(...args)=>calls.push(args),stops=new Map([[leg.to,{name:leg.to}]]);
 ${trans.slice(nextStart,nextEnd)}
 return next().then(()=>calls)
`);
test('only the native exact arrival receipt enables the new hint',async()=>{
 const row={id:'checked',generation:3,line:'G101',to:'云埠东站'};
 const out=r=>({me:{railHistory:r}});
 assert.deepEqual(await finish(out([])),[]);
 assert.deepEqual(await finish(out([{...row,to:'喜乐西站'}])),[]);
 assert.deepEqual(await finish(out([row])),[[{name:row.to},'高铁',{railAlightedAt:row.to}]]);
});
