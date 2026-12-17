import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {activeCounterTitle,activeDepotTitle} from '../site/city2d-depot-title.js';

const now=1802479753000, expires=now+1500;
const me={caravan:{city:0,model:0,purchased:now-500,plate:'杏·12345',rentedUntil:expires}};
const clock=(worldMs=expires,overrides={})=>({worldMs,paused:false,rate:1.5,
 protocol:'world63-dual-phase-v1',motionMs:99999,revision:2,...overrides});
const title=(trafficClock,data={})=>activeDepotTitle({now,me,trafficClock,...data},()=>true);
test('the current authenticated world clock retires stale rental and insurance titles at the exact boundary',()=>{
 assert.ok(title(clock(expires-1)));
 assert.equal(title(clock()),null);
 assert.equal(activeCounterTitle({city:0},{now,me,trafficClock:clock()},()=>true),null);
 const owned={caravan:{...me.caravan,rentedUntil:undefined,insuredUntil:expires}};
 assert.ok(title(clock(expires-1),{me:owned}));
 assert.equal(title(clock(),{me:owned}),null);
 assert.equal(title(clock(expires-30),{now:expires}),null);
});
test('traffic motion, display date and malformed samples cannot retire lease early; paused world expiry is exact',()=>{
 assert.ok(title(clock(expires-1,{motionMs:expires+50000}),{calendar:{displayInstantMs:expires+50000}}));
 assert.ok(title(clock(expires,{protocol:'unknown'})));
 assert.ok(title(clock(expires-1,{paused:true,rate:0})));
 assert.equal(title(clock(expires,{paused:true,rate:0})),null);
});
test('official map controls and the actively driving cleanup use the shared title after the next verified snapshot',()=>{
 const code=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(code,/activeDepotTitle\(society\?\.tradeSnapshot\(\),index=>society\.canDrive/);
 assert.match(code,/depot\.scope!==society\?\.visualReturnScope\(\)\|\|registeredTitle\(depot\.model\)\?\.key!==depotKey/);
 assert.match(code,/if\(registeredParked&&[^\n]+\)\{\s*if\(car&&drivingRegistered\)setCar\(false,0,true,true\);/);
});
