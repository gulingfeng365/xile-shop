import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {SourceTextModule} from 'node:vm';

const map=readFileSync(process.env.XILE_GARDEN_MAP??new URL('../../site/city2d.js',import.meta.url),'utf8');
const clock=readFileSync(process.env.XILE_GARDEN_CLOCK??new URL('../../site/city2d-world-calendar.js',import.meta.url),'utf8');
const rawClock=clock.replace(/^import \{shiftMs\} from '[^']+';/m,'const shiftMs=14400000;');
assert.notEqual(rawClock,clock);
const {createWorldSceneClock}=await import('data:text/javascript;base64,'+Buffer.from(rawClock).toString('base64'));
const start=map.indexOf('  if(lot.tower&&floor>2){',map.indexOf('function desk(){'));
const end=map.indexOf('  if(floor===3){society.open',start);
assert.ok(start>=0&&end>start);
assert.equal(map.split("else if(k==='service')desk();").length,2,'real service desk connector still present');
const deskSource=map.slice(start,end);

function setup({formal=true,previous=true,validClock=true,paused=false}={}){
 const sample=createWorldSceneClock(),zone=28_800_000,day=86_400_000;
 const before=9*day-zone-1_500;
 let frameAt=20,scope='fixture-proof-A',saved=0,remembered=0;
 const rootBook={epoch:0,flowers:previous?1:0,...(previous?{garden:{'fixture-civic-tower':8}}:{})};
 const tower={tower:{floors:8},plotId:'fixture-civic-tower'};
 const document={hidden:false};
 const dialog={open:false,showModal(){this.open=true}};
 const panel={body:{},title:{},visit:{},rides:{children:[],replaceChildren(...x){this.children=x},append(x){this.children.push(x)}}};
 const npc={name:'合成园丁',greeting:'楼顶花园',reply:'欢迎。'};
 const oldDay=()=>Math.floor((before+(paused?0:(frameAt-20)*50)+zone)/day);
 const society={day:oldDay,npcWorldTime:()=>sample.worldMs(frameAt),visualReturnScope:()=>scope};
 if(validClock)sample.observe({worldMs:before,paused,rate:paused?0:1.5,motionMs:1254,
   protocol:'world63-dual-phase-v1',revision:1},null,frameAt);
 const desk=new Function('lot','floor','society','$','indoorCrowd','npcSceneSample','hour','floorLabel','button','remember','saveBook','book','modal','world63OwnerPlay','document',
   deskSource);
 const open=()=>desk(tower,8,society,id=>panel[id],()=>[npc],()=>({hour:23}),()=>23,()=> '天台',
   (label,activate)=>({label,activate}),()=>{remembered++},()=>{saved++},rootBook,dialog,formal,document);
 const action=()=>panel.rides.children.find(b=>b.label==='照料屋顶花园').activate();
 return {open,action,advance:ms=>{frameAt+=ms},changeScope:()=>{scope='fixture-proof-B'},
   clearClock:()=>sample.clear(),hidden:()=>{document.hidden=true},
   observe:()=>({body:panel.body.textContent,book:structuredClone(rootBook),saved,remembered})}
}

test('real rooftop desk does not publish yesterday as today, or run the original callback after a midnight boundary',()=>{
 const g=setup();g.open();const prior=g.observe();
 g.advance(1000);g.action();const crossed=g.observe();
 assert.match(crossed.body,/游戏日期已更新/);
 assert.deepEqual(crossed.book,prior.book);assert.equal(crossed.saved,0);assert.equal(crossed.remembered,0);
 g.open();g.action();const confirmed=g.observe();
 assert.match(confirmed.body,/园丁送来一束花/);
 assert.equal(confirmed.book.garden['fixture-civic-tower'],9);assert.equal(confirmed.book.flowers,2);
 assert.equal(confirmed.saved,1);assert.equal(confirmed.remembered,1);
 g.action();assert.match(g.observe().body,/今天已经浇过水/);assert.equal(g.observe().saved,1);
});

test('official desk fails closed if its clock becomes unknown; replaces no state with a default',()=>{
 const g=setup({previous:false});g.open();g.clearClock();g.action();
 const q=g.observe();assert.match(q.body,/暂未核对到当前角色和游戏日期/);
 assert.deepEqual(q.book,{epoch:0,flowers:0});assert.equal(q.saved,0);assert.equal(q.remembered,0);
});

test('originating control never confirms an old character or acts while hidden',()=>{
 for(const invalidate of ['changeScope','hidden']){
  const g=setup({previous:false});g.open();g[invalidate]();g.action();
  const q=g.observe();assert.match(q.body,/暂未核对到当前角色和游戏日期/);
  assert.deepEqual(q.book,{epoch:0,flowers:0});assert.equal(q.saved,0);assert.equal(q.remembered,0);
 }
});

test('formal click still uses normal original once-per-day logic when the clock is confirmed and unchanged',()=>{
 const g=setup({previous:false});g.open();g.advance(600);g.action();
 const q=g.observe();assert.match(q.body,/园丁送来一束花/);
 assert.equal(q.book.garden['fixture-civic-tower'],8);assert.equal(q.saved,1);assert.equal(q.remembered,1);
 g.action();assert.match(g.observe().body,/今天已经浇过水/);assert.equal(g.observe().saved,1);
});

test('trial desk and a confirmed paused sample keep their original same-day result',()=>{
 const preview=setup({formal:false,validClock:false});preview.open();preview.advance(1000);preview.action();
 assert.match(preview.observe().body,/今天已经浇过水/);assert.equal(preview.observe().saved,0);
 const paused=setup({paused:true});paused.open();paused.advance(100000);paused.action();
 assert.match(paused.observe().body,/今天已经浇过水/);assert.equal(paused.observe().saved,0);
});

test('complete map module parses',()=>assert.doesNotThrow(()=>new SourceTextModule(map)));
