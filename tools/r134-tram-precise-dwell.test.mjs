import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const corridors=read('city2d-corridors.js');
const transit=read('city2d-transit.js');
const boulevard=read('city2d-boulevard.js');
const clockSource=read('city2d-traffic-clock.js');
const clockMatch=corridors.match(/export (function railClock\([^\n]*\{[\s\S]*?\n\})/);
assert.ok(clockMatch);
const railClock=new Function(clockMatch[1]+'\nreturn railClock')();
const rails=corridors.match(/railways\.push\(\{mode:'有轨电车',name:[^\n]*?\['杏林 T1'[^\n]*?path:names[^\n]*?seconds:4/);
assert.ok(rails,'actual corridor is 杏林 T1 (not a new timetable)');

function departure(options){
 const begin=transit.indexOf("  const disruption=line.mode==='有轨电车'");
 const end=transit.indexOf('  const paintRailPosition=',begin);
 assert.ok(begin>=0&&end>begin);
 return new Function('line','leg','delay','boarding','enforcePlatforms','through','resumed','clock','metroRide','railClock',
   transit.slice(begin,end)+'\nreturn start')(options.line,options.leg,()=>options.delay,options.boarding,
   options.enforcePlatforms,options.through,options.resumed,options.clock,options.metroRide,railClock);
}
test('T1 departures use exact shared motion phase but station and carriage clocks remain rounded for display',()=>{
 const line={mode:'有轨电车',railCity:0,path:['杏林广场','杏林书院','梧桐园']};
 const east={from:'杏林广场',to:'杏林书院'},west={from:'杏林书院',to:'杏林广场'};
 const start=(at,leg=east,extra={})=>departure({line,leg,clock:()=>at,enforcePlatforms:true,...extra});
 assert.equal(railClock(15999,1).next,1,'the rendered station sign still says 1 second');
 assert.equal(start(15999),16000,'east bound actual old 16999, one millisecond before dock');
 assert.equal(railClock(15999,1).nextMs,1);
 assert.equal(start(8999,west),9000,'west bound has the existing seven-second direction offset');
 assert.equal(start(16000),16000,'inside lawful window: immediate');
 assert.equal(start(3999),3999);
 assert.equal(start(4000),16000,'exact end of dwell waits for the subsequent existing slot');
 assert.equal(start(15999,east,{delay:true}),19000,'keep original three-second disruption delay');
 assert.equal(start(15999,east,{through:true}),15999);
 assert.equal(start(15999,east,{resumed:true}),15999);
 assert.equal(start(15999,east,{enforcePlatforms:false}),15999);
 assert.equal(start(15999,east,{enforcePlatforms:false,boarding:line}),16000);
 assert.equal(start(15999,east,{line:{...line,mode:'公交车'}}),15999);
 assert.equal(start(15999,east,{line:{...line,mode:'地铁'},metroRide:{depart:850000}}),17000);
 let reads=0;assert.equal(start(0,east,{clock:()=>15999+reads++}),16000);
 assert.equal(reads,1,'phase and start must be sampled together');
 assert.match(boulevard,/clock\.next\+' 秒'/);
 assert.match(transit,/Math\.ceil\(\(start-t\)\/1000\)\+' 秒'/);
 assert.match(clockSource,/sample\.phase\+\(sample\.paused\?0:Math\.max\(0,frameAt-sample\.receivedAt\)\)/);
});
