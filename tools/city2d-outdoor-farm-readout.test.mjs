import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {readOfficialFarm} from '../development/society/world63-farm-read.mjs';
import {outdoorFarmReadout} from '../site/city2d-farm-visual.js';
import {indoorFarmTrialId,outdoorFarmTrial} from '../site/city2d-farm-sites.js';

const start=1700000000000,calendar={revision:'fixed-game-date',localIso:'1995-05-08T10:00:00.000+08:00',
 displayInstantMs:Date.parse('1995-05-08T10:00:00.000+08:00')};
function view(plotSite,elapsed,paused=false){
 const crop=plotSite===undefined?null:{site:plotSite,startedAt:start,readyAt:start+720000};
 const authority={ok:true,uid:'existing-fixture-owner',clock:{worldMs:start+elapsed,paused},world:{processedMs:start}};
 return readOfficialFarm({now:start,people:{'existing-fixture-owner':{farmTrial:crop}}},authority.uid,authority);
}
const packet=officialFarm=>({officialFarm,calendar,trafficClock:{worldMs:officialFarm.worldMs,paused:officialFarm.paused}});
const outdoor=outdoorFarmTrial.id;
test('outdoor progress is only the verified same-plot clock sample, and a calendar is attached only from that response',()=>{
 const paused=view(outdoor,480000,true),data=packet(paused);
 const text=outdoorFarmReadout(paused,data);
 assert.match(text,/喜乐城 · 室外小麦示范田\n/);
 assert.match(text,/截至同步 66%/);assert.match(text,/游戏日期 1995-05-08/);assert.match(text,/时钟已暂停/);
 assert.doesNotMatch(outdoorFarmReadout(paused,{...data,trafficClock:{...data.trafficClock,worldMs:start}}),/游戏日期/);
 assert.doesNotMatch(outdoorFarmReadout(paused,{...data,officialFarm:{...paused}}),/游戏日期/);
 const done=view(outdoor,720000);
 assert.match(outdoorFarmReadout(done,packet(done)),/小麦已成熟（记录） · 截至同步 100%/);
 assert.match(outdoorFarmReadout(done,packet(done)),/暂不开放播种或收获/);
});

test('empty, unknown, indoor and fixture records do not imply outdoor seeding, maturity or a countdown',()=>{
 for(const [sample,expected] of [
  [view(undefined,720000),/暂无这块田的种植记录/],
  [view('another-plot',720000),/暂无法确认/],
  [view(indoorFarmTrialId,720000),/记录在农场一楼/],
  [{...view(outdoor,720000),source:'trial-fixture'},/暂无法确认/],
  [undefined,/暂无法确认/]
 ]){
  const text=outdoorFarmReadout(sample,sample?packet(sample):{trafficClock:{worldMs:start,paused:false},calendar});
  assert.match(text,expected);assert.doesNotMatch(text,/%|已成熟|可播种|可收获|可购买/);
  assert.match(text,/不发放种子和作物/);
 }
});

test('the real formal field panel does one read and never exposes fixture planting even if a trial-shaped packet is present',async()=>{
 const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8'),begin=map.indexOf('async function outdoorFarmDialog(){'),end=map.indexOf('modal.showModal();\n}',begin);
 assert.ok(begin>=0&&end>begin);
 const fn=new Function('ctx','const {$,button,modal,society,outdoorFarmNearby,paused,path,stop,clearInput,world63OwnerPlay,outdoorFarmTrial,outdoorFarmReadout}=ctx;\n'+
  map.slice(begin,end+'modal.showModal();\n}'.length)+'\nreturn outdoorFarmDialog()');
 const own=view(undefined,2000),data={...packet(own),farmTrial:{plot:null,seed:99}};
 let reads=0,commands=0,opened=0;
 const nodes={title:{},body:{},visit:{removeAttribute(){}},rides:{replaceChildren(...children){this.children=children}}};
 await fn({$:key=>nodes[key],button:label=>({label}),modal:{showModal(){opened++}},
  society:{refreshResidents:async()=>{reads++;return data},tradeSnapshot:()=>data,officialFarm:()=>own,compete(){commands++}},
  outdoorFarmNearby:()=>true,paused:()=>false,path:[],stop(){},clearInput(){},world63OwnerPlay:true,outdoorFarmTrial,outdoorFarmReadout});
 assert.equal(opened,1);assert.equal(reads,1);assert.equal(commands,0);
 assert.match(nodes.title.textContent,/只读/);assert.match(nodes.body.textContent,/暂无这块田的种植记录/);
 assert.deepEqual(nodes.rides.children,[{label:'返回田边'}]);
});
