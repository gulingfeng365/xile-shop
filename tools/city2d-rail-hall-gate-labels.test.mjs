import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const app=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const a=app.indexOf('function subway('),b=app.indexOf('\n}',a);
assert.ok(a>=0&&b>a);
const build=Function('world63OwnerPlay','tile',`
 let metro,room,locationId,floor,x,y,last='';
 const stop=()=>{},clearInput=()=>{},destinations=()=>{},refresh=()=>{},tell=s=>last=s;
 const metro2Gate={x:420,y:220},ordinaryRailGate={x:420,y:305},flightGate={x:420,y:205};
 const terminalGuideSign={x:181,y:409,box:[105,414,150,62]},terminalAccessCounter={point:[110,320],box:[85,305,50,30]};
 const store={exit:[0,0,'','',[0,499,840,61]]},locNames={},guideLines={};
 const hasOrdinaryRail=name=>['喜乐西站','松泽湖站'].includes(name);
 const hasTerminalGuide=station=>['高铁','航空'].includes(station.mode);
 ${app.slice(a,b+2)}
 subway(tile);return {room,locationId,floor,x,y,last,guideLines};
`);
const station=(name,mode,key)=>({key,terminal:{name,mode}});

test('both existing G102/K102 stations show choices to view trains, never claim a sale or a seat reservation',()=>{
 for(const tile of [station('喜乐西站','高铁',241469164),station('松泽湖站','高铁',226825328)]){
  const r=build(true,tile);
  assert.equal(r.locationId,'metro-'+tile.key);
  assert.deepEqual(r.room.service.slice(0,2),[420,220]);
  assert.deepEqual(r.room.ordinaryRail.slice(0,2),[420,305]);
  assert.equal(r.room.service[3],'查看本站高铁车次');
  assert.equal(r.room.ordinaryRail[3],'查看 K102 车次');
  assert.match(r.last,/暂不售票、选座或预留座位/);
  assert.match(r.guideLines.ordinaryRail,/开放时可现场核验乘车/);
 }
 const other=build(true,station('云埠东站','高铁',222682652));
 assert.equal(other.room.ordinaryRail,undefined);
 assert.equal(other.room.service[3],'查看本站高铁车次');
});

test('airport, subway and trial prompts keep their existing actions',()=>{
 const airport=build(true,station('喜乐银杏机场','航空',241461811));
 assert.equal(airport.room.service[3],'选择航班');
 assert.match(airport.last,/走到登机口出发/);
 assert.doesNotMatch(airport.last,/售票|预留/);
 const metro=build(true,{key:241594137,subway:{name:'银杏路'}});
 assert.equal(metro.room.service[3],'乘地铁');
 assert.match(metro.last,/过闸后到候车区上车/);
 const trial=build(false,station('喜乐西站','高铁',241469164));
 assert.equal(trial.room.service[3],'选择高铁');
 assert.equal(trial.room.ordinaryRail[3],'选择普通铁路');
 assert.match(trial.last,/走到检票口出发/);
});
