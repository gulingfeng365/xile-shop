// Offline source replay with real registered City Hall station entrance.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
function read(n){return readFileSync(new URL('../site/'+n,import.meta.url),'utf8')}
function pick(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j)}
const city=read('city2d.js'),guide=read('city2d-journey-guide.js');
const publish=pick(city,' publish:update=>{','\n}):null;').replace(' publish:update=>','const publish=update=>');
const head=pick(city,'function updateAutomaticMetro(',' const ticket=society?.tradeSnapshot()?.me;');
const cancel=pick(city,'function cancelAutoTrip(){','function startAutoWalk(');
const guideSource=pick(guide,'export function journeyGuide','// Long travel').replace('export function','function');
const replay=new Function('which','gate',guideSource+'\n'+publish+'\n'+head+'}\n'+cancel+
 (function(){/*
 const journeyHud={},retryJourney={},journeyStatus={},statuses=[],busHud={},canvas={dataset:{}};
 const document={hidden:false},paused=()=>false,society={visualReturnScope:()=>null};
 let busWait=null,silverRide=null,coastRide=null;
 const tell=p=>statuses.push(p),stop=()=>{};
 let position=[gate.x-.3,gate.y];
 const base={metro:true,scope:'previous',from:'喜乐市政厅',to:'银杏路',destination:{name:'银杏路以外目标'}};
 let autoTrip=which==='foot'?null:{...base,state:which};
 const transitGuide=journeyGuide({
  atPlatform:()=>Math.hypot(position[0]-gate.x,position[1]-gate.y)<.15,
  canWalk:()=>true,currentPosition:()=>position,startWalk:()=>1,walkActive:()=>true,
  stopWalk:()=>{},setMarker:()=>{},clearMarker:()=>{},publish
 });
 transitGuide.start({name:'喜乐市政厅',point:gate},'步行',gate);
 position=[gate.x,gate.y];
 if(autoTrip)updateAutomaticMetro(autoTrip);
 transitGuide.tick();
 const beforeCancel=statuses.at(-1),stage=autoTrip?.state;
 const cancelled=cancelAutoTrip(),afterCancel=statuses.at(-1);
 return {beforeCancel,afterCancel,stage,cancelled};
 */}).toString().split('/*')[1].split('*/')[0]);

test('Metro 2 approach waits at the surveyed station entrance, not at the ultimate destination', ()=>{
 const gate={x:7894120,y:8350068};
 const atEntrance=replay('metro-approach',gate);
 assert.deepEqual(atEntrance,{
  beforeCancel:'喜乐市政厅 · 已到站口，等待继续进站。',
  afterCancel:'已取消自动出行，可继续手动操作。',
  stage:'metro-approach',cancelled:true
 });
 assert.equal(replay('foot',gate).beforeCancel,'喜乐市政厅 · 已到目的地。');
 assert.equal(replay('last',gate).beforeCancel,'喜乐市政厅 · 已到目的地。');
});
