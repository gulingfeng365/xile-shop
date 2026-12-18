import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const traffic=readFileSync(new URL('../site/city2d-traffic.js',import.meta.url),'utf8');
const delayStart=traffic.indexOf('function passageDelay(');
const delayEnd=traffic.indexOf('export function createRoadClearance(',delayStart);
const holdStart=traffic.indexOf('  function hold(',delayEnd);
const holdEnd=traffic.indexOf('\n  for(const v of traffic){',holdStart);
assert.ok(delayStart>=0&&delayEnd>delayStart&&holdStart>delayEnd&&holdEnd>holdStart);

// The one selected branch uses the actual road-clearance function body.
// Placement and contact classification are already decided upstream; no
// real player, traffic clock, motion, signal or authorization is modified.
const trace=new Function(traffic.slice(delayStart,delayEnd)+traffic.slice(holdStart,holdEnd)+`
 const car={route:'h11592/9338/1',x:7843300,y:8346716,angle:0};
 const tracked=new Map(),output=[];
 const ticks=[['road',0],['road',5999],['road',6000],['road',6250],['zebra',6500],['road',7000],
  ['road',7999],['road',8000],['road',12999],['road',13000],['road',14000]];
 let time=0;
 return ticks.map(([ground,t])=>{
  time=t;hold(car,{kind:'pedestrian',roadPlace:ground,id:'same-standing-person'},tracked.get(car.route),{});
  const entry=tracked.get(car.route);
  return {t,held:entry.held,askedAt:entry.askedAt,pose:output.at(-1)};
 });
`);
test('a continuous obstruction cannot replay its old road text after a zebra transition',()=>{
 const frames=trace();
 assert.deepEqual(frames.filter(f=>f.pose.yieldPrompt).map(f=>[f.t,f.pose.yieldPrompt]),
  [[6000,'请让一下'],[6250,'请让一下'],[6500,'您先过']]);
 assert.deepEqual(frames.map(f=>f.askedAt),[null,null,6000,6000,6000,6000,6000,6000,6000,6000,6000]);
});
test('all eleven frames stay in place with brake engaged, including both surfaces',()=>{
 for(const {held,pose:{yieldPrompt,...actual}} of trace()){
  assert.equal(held,true);
  assert.deepEqual(actual,{route:'h11592/9338/1',x:7843300,y:8346716,angle:0,brake:true});
 }
});
