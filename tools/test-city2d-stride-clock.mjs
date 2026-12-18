import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createEffortDisplay,endurance} from '../site/city2d-body.js';
import {readPublicClock} from '../site/city2d-world-calendar.js';

const client=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
const projectCode=client.match(/function strideWorldRate\([\s\S]*?^\}\nfunction strideWorldTime\([\s\S]*?^\}/m)?.[0];
assert.ok(projectCode);
const {strideWorldRate,strideWorldTime}=Function('readPublicClock',projectCode+'; return {strideWorldRate,strideWorldTime}')(readPublicClock);
const player={fitness:50,health:100,energy:100,effort:{at:5_000_000,reserve:0,running:false,tired:true,strain:24}};
const legacy=(now=5_000_000)=>({now,paused:false,trafficClock:{worldMs:now,paused:false}});
const dual=(now=5_000_000)=>({...legacy(now),trafficClock:{worldMs:now,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',revision:9,motionMs:55_000}});
const project=(packet,delta,accepted=true)=>strideWorldTime(packet.now,0,delta,strideWorldRate(packet,accepted));

test('1.5× whole recovery bar survives the next authoritative clock snapshot',()=>{
 const shown=createEffortDisplay(),before=dual(),after=dual(before.now+30_000);
 assert.ok(endurance(player,before.now+20_000*50).ratio>.02); // previous estimate
 assert.equal(project(before,20_000),after.now);
 assert.equal(shown.sample(player,project(before,20_000),20_000,false).ratio,0);
 shown.resetTiming(); // visibility event
 assert.equal(shown.sample(player,project(after,0),20_000,false).ratio,0);
});

test('legacy live 50× sample retains established walking recovery',()=>{
 const packet=legacy(),time=project(packet,20_000);
 assert.equal(time,packet.now+1_000_000);
 assert.ok(endurance(player,time).ratio>.02);
});

test('clock missing, mismatched or rejected cannot advance a server sample',()=>{
 const packet=dual();
 for(const missing of [{...packet,trafficClock:null}, {...packet,trafficClock:{...packet.trafficClock,worldMs:1}}, {...packet,trafficClock:{...packet.trafficClock,paused:true,rate:0}}]){
  assert.equal(project(missing,20_000),packet.now);
 }
 assert.equal(project(packet,20_000,false),packet.now);
 assert.equal(project(packet,90_000),project(packet,30_000)); // no new snapshot
});

test('only accepted same-response clock rate enters the official exertion branch',()=>{
 assert.ok(client.includes('effortClockAccepted=sceneClock.observe(result.trafficClock,result.calendar,receiptTime)'));
 assert.ok(client.includes('effortRate=world63OwnerPlay||world63ReadOnly?strideWorldRate(data,effortClockAccepted):50'));
 assert.ok(client.includes('world63OwnerPlay||world63ReadOnly?strideWorldTime(data.now,last,now,effortRate):data.now+Math.max(0,now-last)*50'));
});
