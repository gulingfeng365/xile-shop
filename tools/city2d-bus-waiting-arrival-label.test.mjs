import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {silverRightBus} from '../site/city2d-physical-bus.js';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const nextFunction=source.indexOf('function matchingBusLine(leg){');
const start=source.lastIndexOf(' const wait=remaining?',nextFunction);
const end=source.lastIndexOf('\n}',nextFunction);
const caption=Function('remaining','leg','bus','canBoard','society','label',source.slice(start,end));
const [from,to]=silverRightBus.stops.map(stop=>stop.name);
const leg={from,to,route:silverRightBus.key,line:{label:silverRightBus.name}};
const stoppedAtBerth={route:leg.route,atStop:from,nextStop:to,stopped:true};
function render(bus,{canBoard=false,issue=null,remaining=0}={}){
 let notice;caption(remaining,leg,bus,canBoard,{boardingIssue:()=>issue},value=>notice=value);return notice;
}
test('same real route arrives but the vehicle is not yet available to board',()=>{
 assert.equal(render(stoppedAtBerth),'开往 大学路 的银杏 1 路已到本站，正在核对车门和上车位置。');
 assert.equal(render(stoppedAtBerth,{canBoard:true}),'银杏 1 路已停稳开门 · 开往 大学路');
 assert.equal(render(stoppedAtBerth,{issue:'世界暂停'}),'世界暂停');
});
test('no observed bus, an opposite or another bus, or alighting-only stay in existing wait',()=>{
 const waiting='在 银杏路 等候开往 大学路 的银杏 1 路实车 · 预计等候 37 秒（现实时间）';
 for(const bus of [null,{...stoppedAtBerth,stopped:false},{...stoppedAtBerth,atStop:to,nextStop:from},
   {...stoppedAtBerth,nextStop:from},{...stoppedAtBerth,route:'other'},{...stoppedAtBerth,alightOnly:true}]){
  assert.equal(render(bus,{remaining:37}),waiting);
 }
});
