import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldSceneClock} from '../site/city2d-world-calendar.js';
const freeze={worldMs:1802479753842,paused:true};
const local=(iso)=>({localIso:iso,displayInstantMs:Date.parse(iso),revision:'xile-era-1995-v1'});
test('two page lifetimes use the same paused official hour, without local fallback',()=>{
 const first=createWorldSceneClock(),reloaded=createWorldSceneClock();
 assert.equal(reloaded.hour(4000),null);
 const cal=local('1995-01-01T00:00:00.000+08:00');
 for(const [clock,start] of [[first,18000],[reloaded,673]])assert.equal(clock.observe(freeze,cal,start),true);
 assert.equal(first.hour(321111),0);assert.equal(reloaded.hour(701),0);
 assert.notEqual(new Date(freeze.worldMs+28800000).getUTCHours(),0);
});
test('running dawn advances from the official sample at 50x across separate reloads',()=>{
 const first=createWorldSceneClock(),reloaded=createWorldSceneClock();
 const a=local('1995-01-01T05:59:00.000+08:00');
 first.observe({...freeze,paused:false},a,10000);
 assert.equal(first.hour(11000),5);assert.equal(first.hour(11200),6);
 reloaded.observe({...freeze,worldMs:freeze.worldMs+95000,paused:false},local('1995-01-01T06:00:35.000+08:00'),2);
 assert.equal(reloaded.hour(2),6);
 assert.equal(reloaded.observe({worldMs:0,paused:null},null,44),false);assert.equal(reloaded.hour(44),6);
 reloaded.clear();assert.equal(reloaded.hour(44),null);
});
test('a clock-only action or foreground reply cannot switch from the game calendar to the raw epoch',()=>{
 const scene=createWorldSceneClock(),minute=60000;
 const raw=Date.parse('2027-02-12T12:14:00.000+08:00');
 scene.observe({worldMs:raw,paused:false},local('1995-01-01T18:14:00.000+08:00'),1000);
 const expected=(18*60+15)/60;
 assert.equal(scene.preciseHour(2200),expected);
 // The new sample may be paused even if the optional calendar is missing.
 assert.equal(scene.observe({worldMs:raw+minute,paused:true},null,2200),true);
 assert.equal(scene.preciseHour(2200),expected);
 assert.equal(scene.preciseHour(99999),expected);
 // Bad optional data cannot change the light. A later valid revision can.
 assert.equal(scene.observe({worldMs:raw+2*minute,paused:false},{...local('1995-01-01T09:16:00.000+08:00'),displayInstantMs:0},102000),true);
 assert.ok(Math.abs(scene.preciseHour(102000)-(18*60+16)/60)<1e-8);
 scene.observe({worldMs:raw+2*minute,paused:true},{...local('2001-01-01T10:16:00.000+08:00'),revision:'approved-v2'},102050);
 assert.ok(Math.abs(scene.preciseHour(102050)-(10*60+16)/60)<1e-8);
 // A fresh page or signed-out state does not inherit a previous session's offset.
 scene.clear();
 assert.equal(scene.preciseHour(102051),null);
 scene.observe({worldMs:raw,paused:true},null,102100);
 assert.ok(Math.abs(scene.preciseHour(102100)-(12*60+14)/60)<1e-8);
});
