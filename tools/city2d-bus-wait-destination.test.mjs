import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {metresFor} from '../site/city2d-grid.js';
import {destinationDistanceLabel} from '../site/city2d-destination-search.js';

const js=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const update=js.slice(js.indexOf('function updateSilverBus('),js.indexOf('function matchingBusLine('));
const planned={from:'甲站',to:'乙站'},destination={x:24000,y:0,name:'总统府'};
function show({trip={state:'wait',leg:planned,destination},wait={from:'甲站',to:'乙站',route:'1',planned,line:{label:'1路',throughTo:'总站'}},issue='',board=false,menu=false,at=true,bus=null,x=0,y=0,enter=false}={}){
 const ctx={autoTrip:trip,busWait:wait,world63OwnerPlay:false,silverRide:null,
  busCaption:{textContent:''},busBoard:{},busCancel:{},busHud:{},x,y,metresFor,destinationDistanceLabel,
  arrivedAtTransitPlatform:()=>at,routeStop:name=>ctx.transportStops.get(name),transportStops:new Map(),silverTraffic:()=>bus,canEnterSilver:()=>board,
  pocketModalOpen:()=>menu,$:{},enterSilverBus:()=>enter,
  stationWaitText:()=> ' · 预计等候 20 秒（现实时间）',
  society:{trafficTime:()=>100,boardingIssue:()=>issue},renderedBuses:new Map(),paused:()=>false,
  cancelAutoTrip:()=>{ctx.autoTrip=null}};
 runInNewContext(update+';updateSilverBus()',ctx);
 return ctx;
}
test('planned wait retains serving line end, clock countdown and straight-line final destination',()=>{
 const c=show();
 assert.equal(c.busCaption.textContent,'在 甲站 等候开往 总站 的1路实车 · 预计等候 20 秒（现实时间） · 最终目的地：总统府（直线 '+destinationDistanceLabel(metresFor(24000))+'）');
 assert.equal(c.busBoard.hidden,true);
});
test('same final location is labeled current position',()=>assert.match(show({x:24000}).busCaption.textContent,/总统府（当前位置）/));
for(const [name,trip] of [['manual',null],['different leg',{state:'wait',leg:{...planned},destination}],['canceled',{state:'ride',leg:planned,destination}],['invalid coordinates',{state:'wait',leg:planned,destination:{...destination,x:NaN}}],['blank name',{state:'wait',leg:planned,destination:{...destination,name:' '}}]]){
 test(name+' wait does not expose stale or invalid destination',()=>assert.doesNotMatch(show({trip}).busCaption.textContent,/最终目的地/));
}
test('boarding warning retains priority',()=>assert.equal(show({issue:'正在核对'}).busCaption.textContent,'正在核对'));
test('open doors retain original boarding label and manual control',()=>{
 const c=show({board:true,trip:null});
 assert.equal(c.busCaption.textContent,'1路已停稳开门 · 开往 总站');assert.equal(c.busBoard.hidden,false);
});
test('pocket warning and wrong-platform cancellation are unchanged',()=>{
 assert.match(show({board:true,menu:true}).busCaption.textContent,/请合上背包或手机/);
 const c=show({at:false});assert.equal(c.busWait,null);assert.equal(c.autoTrip,null);assert.equal(c.busHud.hidden,true);
});
