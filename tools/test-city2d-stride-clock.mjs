import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createEffortDisplay,endurance} from '../site/city2d-body.js';
import {readPublicClock} from '../site/city2d-world-calendar.js';

const client=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
const projectCode=client.match(/function strideClockAnchor\([\s\S]*?^\}\nfunction strideWorldTime\([\s\S]*?^\}/m)?.[0];
assert.ok(projectCode);
const {strideClockAnchor,strideWorldTime}=Function('readPublicClock',projectCode+'; return {strideClockAnchor,strideWorldTime}')(readPublicClock);
const player={fitness:50,health:100,energy:100,effort:{at:5_000_000,reserve:0,running:false,tired:true,strain:24}};
const legacy=(now=5_000_000)=>({now,paused:false,trafficClock:{worldMs:now,paused:false}});
const dual=(now=5_000_000)=>({...legacy(now),trafficClock:{worldMs:now,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',revision:9,motionMs:55_000}});
const project=(packet,delta,accepted=true)=>{
 const anchor=strideClockAnchor(packet,accepted);
 return strideWorldTime(anchor.worldMs,0,delta,anchor.rate);
};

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
 assert.ok(client.includes('effortClock=world63OwnerPlay||world63ReadOnly?strideClockAnchor(data,effortClockAccepted):null'));
 assert.ok(client.includes('world63OwnerPlay||world63ReadOnly?strideWorldTime(effortClock?.worldMs??data.now,last,now,effortClock?.rate??0):data.now+Math.max(0,now-last)*50'));
});

test('read-only GET keeps legitimate recovery when its persisted state lags the admitted clock',()=>{
 const persisted=5_099_900,prior=dual(persisted),get={...prior,trafficClock:{...prior.trafficClock,worldMs:persisted+30_000,motionMs:75_000}};
 const actor={...player,effort:{...player.effort,strain:0}};
 const before=endurance(actor,project(prior,20_000)).ratio;
 assert.ok(before>0);
 assert.equal(endurance(actor,project(get,0)).ratio,before);
 assert.equal(project(get,1000),get.trafficClock.worldMs+1500);
});

test('official POST uses its post-advance position and a paused GET adds no recovery',()=>{
 const processed=5_129_900,post=dual(processed);
 assert.equal(project(post,0),processed);
 assert.equal(project(post,1000),processed+1500);
 const paused={...post,paused:true,trafficClock:{...post.trafficClock,paused:true,rate:0}};
 assert.equal(project(paused,20_000),processed);
 assert.ok(client.includes('if(!data?.me||data.paused||data.me.incident||data.me.tram){effortDisplay.reset();effortShown=haltedEffort=null;return}'));
});
