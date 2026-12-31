// Run the actual finder, budget panel and public price module. Only the DOM,
// dynamic import timing, map position and authenticated read are simulated.
import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {previewBudgetScene} from './national-map-assets.mjs';
import {runInNewContext} from 'node:vm';
import * as budget from '../site/city2d-area-budget.js';
import {areaPrices} from '../site/city2d-area-prices.js';

const script=previewBudgetScene();
const block=script.split(" $('tripIntro').before(controls);\n")[1].split(" $('vehicle').hidden=true;")[0];
const loader=/import\('\.\/city2d-area-budget\.js\?v=[\w-]+'\)/g;
assert.equal(block.match(loader)?.length,1);
const districts=[...areaPrices].filter(([,row])=>row[0]===0).map(([key])=>key);
assert.ok(districts.length>=2);

class Element {
 constructor(ownerDocument){
  this.ownerDocument=ownerDocument;this.listeners={};this.children=[];this.style={};
  this.value='';this.validity={badInput:false};this.open=false;this.hidden=false;
 }
 addEventListener(name,fn){this.listeners[name]=fn}
 fire(name){return this.listeners[name]()}
 append(...items){this.children.push(...items)}
 replaceChildren(...items){this.children=items}
 setAttribute(name,value){this[name]=value}
 set textContent(text){this.replaceChildren(text)}
 get textContent(){return this.children.map(x=>x.textContent??x).join('')}
 get options(){return this.children}
 get valueAsNumber(){return Number(this.value)}
 find(id){
  if(this.id===id||this.type===id)return this;
  for(const node of this.children){const item=node.find?.(id);if(item)return item}
 }
}

function fixture({gate=true,read=true}={}){
 const document=new Element(),window=new Element(),finder=new Element(),timers=new Set(),loads=[];
 document.createElement=()=>new Element(document);
 finder.open=true;
 const scope='a'.repeat(64);
 // A legacy character has a valid scope but may have neither cid nor generation.
 const packet={visualReturnScope:scope,readOnly:true,preview:false,paused:false,trafficClock:{paused:false},
  worldVersion:3,me:{},homeMarket:{term:42,revision:0,sale:null,quotes:[[0,70,8400]]},
  firms:[,,,,,,{city:0,sector:6,open:true,sealed:0,stock:3,price:18}]};
 const state={scope,rejected:false,pending:false,packet,x:0,searches:[],ready:true,reads:[]};
 const post={...packet};delete post.visualReturnScope;delete post.readOnly;delete post.worldVersion;
 let details;
 runInNewContext(block.replace(loader,'load()'),{
  document,window,finder,controls:{after(node){node.after=other=>{details=other}}},
  load(){const job=Promise.withResolvers();loads.push(job);return job.promise},
  setInterval(fn){timers.add(fn);return fn},clearInterval(fn){timers.delete(fn)},
  cityNames:['测试城'],wards:[{city:0}],schools:[],address:()=>({name:'合成场所'}),originY:()=>0,
  finderWorldPoint:()=>[state.x,0],world:{at:()=>({})},ruralProject:x=>x,ruralDistrictAtKm:x=>districts[x],
  society:{...(gate?{budgetReadReady:()=>state.ready}:{}),
   ...(read?{refreshResidents(...args){state.reads.push(args);return Promise.resolve(packet)}}:{}),
   visualReturnScope:()=>state.scope,sessionRejected:()=>state.rejected,roleChangePending:()=>state.roleChanged,
   visualReturnPending:()=>state.pending,tradeSnapshot:()=>state.packet,live:()=>true},
  resetDestinationSearch:term=>state.searches.push(term),$:()=>null
 });
 const toggle=open=>{details.open=open;return details.fire('toggle')};
 const mount=async()=>{const started=toggle(true);loads.at(-1).resolve(budget);await started};
 return {state,details,window,document,finder,timers,loads,toggle,mount,packet,post,
  get:id=>details.find('area-'+id),poll:()=>timers.forEach(fn=>fn())};
}

test('Only expand loads the budget. A late failed import cannot stop a newer session',async()=>{
 const f=fixture();
 assert.equal(f.loads.length,0);
 const old=f.toggle(true);
 await f.toggle(false);
 await f.mount();
 assert.match(f.get('offers').textContent,/本市可见挂牌 1 套/);
 f.loads[0].reject(Error('stale load'));await old;
 assert.equal(f.timers.size,1);
 f.state.pending=true;f.poll();
 assert.doesNotMatch(f.get('offers').textContent,/本市可见挂牌/);
 assert.ok(f.get('week').hidden);
 f.state.pending=false;f.poll();
 assert.match(f.get('offers').textContent,/本市可见挂牌 1 套/);
});

test('An identity switch during import never opens the old request for the next player',async()=>{
 const f=fixture(),opening=f.toggle(true);
 f.state.scope='b'.repeat(64);
 f.state.packet={...f.packet,visualReturnScope:f.state.scope};
 f.loads[0].resolve(budget);await opening;
 assert.equal(f.details.open,false);
 assert.equal(f.get('income'),undefined);
 assert.equal(f.timers.size,0);
});

test('Discard local income and quotes when leaving the area, session or foreground',async()=>{
 for(const leave of [
  f=>f.toggle(false),f=>f.finder.fire('close'),f=>f.window.fire('pagehide'),
  f=>{f.document.hidden=true;f.document.fire('visibilitychange')},
  f=>{f.state.x=1;f.poll()},f=>{f.state.rejected=true;f.poll()},
  f=>{f.state.roleChanged=true;f.window.fire('xile-npc-communication-scope')},
  f=>{f.state.roleChanged=true;f.state.packet=f.post;f.poll();assert.deepEqual(f.state.reads,[])},
  f=>{f.state.scope='b'.repeat(64);f.poll()}
 ]){
  const f=fixture();await f.mount();
  const input=f.get('income');input.value='9001';
  await leave(f);
  assert.equal(f.timers.size,0);
  assert.equal(f.get('income'),undefined);
  assert.equal(f.get('offers'),undefined);
  assert.equal(input.value,'');
 }
});

test('Only a current official read can supply offers, with static estimates kept separate',async()=>{
 const f=fixture();await f.mount();
 for(const patch of [{readOnly:false},{preview:true},{visualReturnScope:'b'.repeat(64)},{worldVersion:0},
    {me:null},{paused:true},{trafficClock:{paused:true}}]){
  f.state.packet={...f.packet,...patch};f.poll();
  assert.match(f.get('results').textContent,/参考月租/);
  assert.doesNotMatch(f.get('offers').textContent,/本市可见挂牌|面包房营养餐/);
  assert.ok(f.get('week').hidden);
  f.state.packet=f.packet;f.poll();
  assert.match(f.get('offers').textContent,/本市可见挂牌 1 套/);
 }
});

test('Check identity again on a search click, even between timer ticks',async()=>{
 const f=fixture();await f.mount();
 const button=f.details.find('button');
 f.state.scope='b'.repeat(64);
 button.fire('click');
 assert.deepEqual(f.state.searches,[]);
 assert.equal(f.details.open,false);
 assert.equal(f.timers.size,0);
 await f.mount();
 button.fire('click');
 assert.equal(f.details.open,true);
 assert.deepEqual(f.state.searches,[]);
 f.details.find('button').fire('click');
 assert.deepEqual(f.state.searches,['合成场所']);
 assert.equal(f.details.open,false);
});

test('After a POST refresh only once via the ordinary GET and consume only the current snapshot',async()=>{
 for(const gate of [true,false]){
  const f=fixture({gate});
  f.state.packet=f.post;
  await f.mount();
  assert.deepEqual(f.state.reads,[[]]);
  // The returned value does not authorize presentation until the current
  // session actually holds that same verified read.
  for(let i=0;i<6;i++)f.poll();
  assert.ok(f.get('week').hidden);
  assert.doesNotMatch(f.get('offers').textContent,/本市可见挂牌/);
  f.state.packet=f.packet;f.poll();
  assert.match(f.get('offers').textContent,/本市可见挂牌 1 套/);
  assert.equal(f.get('week').hidden,false);
  f.state.packet=f.post;f.poll();
  assert.ok(f.get('week').hidden);
  assert.deepEqual(f.state.reads,[[]]);
 }
});

test('Wait for a busy writer and reuse a concurrent read. No requests from a stale or hidden panel',async()=>{
 for(const reason of ['complete','read','close','switch','hidden','pending']){
  const f=fixture();f.state.packet=f.post;f.state.ready=false;
  await f.mount();f.poll();
  assert.equal(f.state.reads.length,0);
  if(reason==='read')f.state.packet=f.packet;
  if(reason==='close')await f.toggle(false);
  if(reason==='switch')f.state.scope='b'.repeat(64);
  if(reason==='hidden')f.document.hidden=true;
  if(reason==='pending')f.state.pending=true;
  f.state.ready=true;f.poll();f.poll();
  assert.equal(f.state.reads.length,reason==='complete'?1:0,reason);
  if(reason==='read')assert.match(f.get('offers').textContent,/本市可见挂牌/);
 }
 const legacy=fixture({gate:false,read:false});
 legacy.state.packet=legacy.post;await legacy.mount();
 assert.match(legacy.get('results').textContent,/参考月租/);
 legacy.state.packet=legacy.packet;legacy.poll();
 assert.match(legacy.get('offers').textContent,/本市可见挂牌/);
});

test('A closing panel cannot consume a late successful refresh or continue polling',async()=>{
 const f=fixture();f.state.packet=f.post;
 await f.mount();
 const [late]=f.timers;
 await f.toggle(false);
 f.state.packet=f.packet;late();
 assert.equal(f.get('offers'),undefined);
 assert.equal(f.timers.size,0);
 assert.deepEqual(f.state.reads,[[]]);
});

test('A write or foreground check suppresses the previous read until the session is ready again',async()=>{
 const f=fixture();await f.mount();
 assert.match(f.get('offers').textContent,/本市可见挂牌/);
 f.state.ready=false;f.poll();
 assert.ok(f.get('week').hidden);
 assert.doesNotMatch(f.get('offers').textContent,/本市可见挂牌/);
 f.state.ready=true;f.poll();
 assert.match(f.get('offers').textContent,/本市可见挂牌/);
 assert.deepEqual(f.state.reads,[]);
});

test('the map exposes the same refresh gate as the budget reader',()=>{
 const source=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
 assert.match(source,/clinicReadGate,budgetReadReady,refreshResidents:/);
 assert.match(source,/budgetReadReady=\(\)=>!busy&&!pending&&!visualReturnPending&&!sceneAsleep&&!sceneWakePending&&\s*!overviewAuthRejected&&!overviewRecovery&&!strideNeedsRead&&!sessionRejected&&!document.hidden&&!overviewBlocked\(\)/);
 assert.ok(source.includes('if(!command&&overviewBlocked())return;'));
});
