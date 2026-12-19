import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {SourceTextModule} from 'node:vm';

const read=(k,p)=>readFileSync(process.env[k]??new URL(p,import.meta.url),'utf8');
const map=read('XILE_HOBBY_MAP','../../site/city2d.js');
const daily=read('XILE_HOBBY_DAILY','../../site/city2d-everyday.js');
const leisure=read('XILE_HOBBY_MODULE','../../site/city2d-leisure.js');
const clock=read('XILE_HOBBY_CLOCK','../../site/city2d-world-calendar.js');
const jobs=read('XILE_HOBBY_JOBS','../../site/city2d-jobs.js');
const src=clock.replace(/^import \{shiftMs\} from '[^']+';/m,'const shiftMs=14400000;');
assert.notEqual(src,clock);
const moduleOf=s=>import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
const {createWorldSceneClock}=await moduleOf(src),{hobbies,project,activeHobby}=await moduleOf(leisure);
const j=jobs.indexOf('export const emotes='),end=jobs.indexOf('\n};',j);
assert.ok(j>=0&&end>j);const {emotes}=await moduleOf(jobs.slice(j,end+3));
const linked=/leisureRead:world63OwnerPlay\?\(\)=>\{/.test(map);
assert.match(map,/\$\('everyday'\)\.onclick=\(\)=>\{if\(!paused\(\)&&!cab&&!car\)daily\.gestures\(\)\}/);
assert.match(map,/\bdaily\.update\(\);/);
const bare=daily.replace(/^import [^\n]+\n/gm,'').replace(/^export /gm,'');
const newNode=(textContent='',onclick)=>{
 const n={textContent,onclick,children:[],dataset:{},attrs:new Map(),hidden:false,disabled:false,
  setAttribute(k,v){this.attrs.set(k,v)},append(...c){this.children.push(...c)},
  add(v){this.append(v)},replaceChildren(...v){this.children=v},contains(v){return this.children.includes(v)},
  focus(){},flat(){return this.children.flatMap(c=>[c,...(c.flat?.()??[])])},
  querySelector(selector){return this.flat().find(v=>selector==='[aria-pressed=true]'&&v.attrs?.get('aria-pressed')==='true')}
 };return n
};
const init=new Function('document','Option','emotes','hobbies','project','activeHobby',bare+'\nreturn everyday;');
const start=1700000000000,space={room:'fixture-public-lobby:1',x:120,y:160,counter:false};
const old={index:6,until:start+1500,theme:'双角开局',room:space.room,x:space.x,y:space.y};
function rig({legacy=false}={}){
 const currentClock=createWorldSceneClock();let t=0,scope='fixture-role-a',here=space;
 currentClock.observe({worldMs:start,motionMs:1,rate:1.5,paused:false,protocol:'world63-dual-phase-v1',revision:1},null,t);
 let data={visualReturnScope:scope,now:start,paused:false,me:{leisure:{active:{...old},skills:[],album:[]}}};
 const nodes=Object.fromEntries(['title','body','visit','rides'].map(k=>[k,newNode()]));
 const modal={open:false,showModal(){this.open=true},close(){this.open=false}};
 const doc={getElementById:k=>nodes[k],createElement:()=>newNode()};
 const calls=[],notices=[];
 const source=init(doc,function(text,v){return {text,v}},emotes,hobbies,project,activeHobby);
 const controller=source({state:()=>data,location:()=>({...here,...(linked&&!legacy?{leisureRead:()=>{
   const now=currentClock.worldMs(t);return scope&&Number.isFinite(now)?{scope,now}:null
  }}:{})}),button:newNode,modal,tell:v=>notices.push(v),stop(){},clearInput(){},
  classNow:()=>null,people:()=>[],post:async c=>{calls.push(c);return {error:'合成只读夹具，从不提交。'};}});
 const entry=(nodes_,label)=>nodes_.flat().find(n=>n.textContent===label);
 return {open(){controller.gestures();entry(nodes.rides,'场景行动').onclick();entry(nodes.rides,'我的闲暇').onclick();},
  current:()=>entry(nodes.rides,'结束当前活动'),title:()=>nodes.title.textContent,body:()=>nodes.body.textContent,
  update:()=>controller.update(),phase:v=>{t=v},goAway:()=>{here={...here,x:space.x+250}},
  proof:v=>{scope=v},switchActivity:()=>{data={...data,me:{leisure:{...data.me.leisure,active:{...old,until:start+8000}}}}},
  clickEnd:()=>{const b=entry(nodes.rides,'结束当前活动');return b?.onclick({currentTarget:b})},calls,notices,modal}
}

test('opening the real leisure drawer after the confirmed time has expired never advertises an end command',()=>{
 const f=rig();f.phase(1000);f.open();
 assert.equal(f.title(),'我的闲暇');assert.equal(f.current(),undefined);
 assert.match(f.body(),/时段已结束/);assert.deepEqual(f.calls,[]);
});

test('the real update path drops a once-visible end action on the original deadline',()=>{
 const f=rig();f.open();const b=f.current();assert.ok(b&&!b.hidden);
 f.phase(999);f.update();assert.equal(b.hidden,false);
 f.phase(1000);f.update();assert.equal(b.hidden,true);assert.equal(b.disabled,true);
 assert.match(f.body(),/时段已结束/);assert.deepEqual(f.calls,[]);
});

test('a delayed click without an animation frame does not call the original action on an already-expired practice',async()=>{
 const f=rig();f.open();f.phase(1001);await f.clickEnd();
 assert.deepEqual(f.calls,[]);assert.match(f.body(),/时段已结束/);assert.equal(f.modal.open,true);
});

test('different activity, missing role proof, and a changed location never use the old control',async()=>{
 for(const change of [f=>f.switchActivity(),f=>f.proof(null),f=>f.goAway()]){
  const f=rig();f.open();change(f);await f.clickEnd();
  assert.deepEqual(f.calls,[]);assert.ok(f.current()?.hidden);assert.equal(f.modal.open,true);
 }
});

test('the verified exact current activity retains the original callback and the absent-hook legacy UI is unaffected',async()=>{
 const f=rig();f.open();await f.clickEnd();
 assert.deepEqual(f.calls,[{type:'leisure',op:'end',index:undefined,theme:undefined}]);
 assert.match(f.body(),/合成只读夹具/);
 const old=rig({legacy:true});old.phase(1000);old.open();assert.ok(old.current());
});

test('both complete asset modules parse',()=>{new SourceTextModule(map);new SourceTextModule(daily)});
