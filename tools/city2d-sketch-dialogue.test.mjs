import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {address}=await import('../site/city2d-jobs.js');
const {passers,nearbySketchReply}=await import('../site/city2d-footfall.js');
const {delayAt,second}=await import('../site/city2d-routine.js');
const {blocker,streetBench}=await import('../site/city2d-geometry.js');
const citySource=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const world=expand(region(simulate(0)),0,()=>{});

test('real existing art outing answers only by stable ID, active afternoon phase, and real nearby clear geometry',()=>{
 for(const city of [0,1,2]){
  const info=address(city,0),tile=world.at(info.i*width,originY(info.j));
  let stationary,approach,departure;
  for(let t=430;t<650;t+=.25){
   const visible=[];passers(tile,t*second,{},delayAt,visible);
   const p=visible.find(q=>q.sketchOuting);
   if(!p)continue;
   if(p.activity==='带画夹去街角')approach={t,p};
   if(p.activity==='在长椅旁画街景'&&!stationary)stationary={t,p};
   if(p.activity==='收好画夹走向站牌')departure={t,p};
  }
  assert.ok(approach&&stationary&&departure);
  const {p,t}=stationary,observer={room:'street',x:p.x+10,y:p.y};
  assert.equal(nearbySketchReply(world,p.id,t*second,{},delayAt,observer),
   '在画'+info.name+'门口这一段街景，旁边这张长椅也画进去了。');
  assert.equal(nearbySketchReply(world,p.id,approach.t*second,{},delayAt,observer),null,'not yet drawing');
  assert.equal(nearbySketchReply(world,p.id,departure.t*second,{},delayAt,observer),null,'already packed up');
  assert.equal(nearbySketchReply(world,p.id,t*second,{},delayAt,{...observer,y:observer.y+85}),null,'too far');
  assert.equal(nearbySketchReply(world,p.id,t*second,{},delayAt,{...observer,room:info.id+':1'}),null,'not same space');
  assert.equal(nearbySketchReply(world,p.id,t*second,{},delayAt,observer,()=>true),null,'live road obstacle');
  assert.equal(nearbySketchReply(world,'some-other-actor',t*second,{},delayAt,observer),null);
  assert.equal(nearbySketchReply(world,p.id,NaN,{},delayAt,observer),null,'no official clock');
  const bench=streetBench(tile);
  assert.equal(bench.id,p.sketchOuting);
  const behind=[-25,-30,-40,-50,-55].map(dy=>({room:'street',x:p.x-55,y:p.y+dy})).find(a=>{
   if(blocker('street',a.x,a.y,world))return false;
   return Array.from({length:20},(_,k)=>blocker('street',a.x+(p.x-a.x)*k/20,a.y+(p.y-a.y)*k/20,world)).includes('metal')
  });
  assert.ok(behind,'existing metal bench occludes an otherwise valid observer');
  assert.equal(nearbySketchReply(world,p.id,t*second,{},delayAt,behind),null,'existing bench between observer and artist');
  const real=tile.lots.find(q=>q.plotId===info.id),old=real.closed;real.closed=true;
  try{assert.equal(nearbySketchReply(world,p.id,t*second,{},delayAt,observer),null,'not projected with the venue closed')}
  finally{real.closed=old}
 }
});

function exercisePanel(){
 let active=true,poll,stopped=0,close;
 const choices={items:[],contains(n){return this.items.includes(n)},append(n){this.items.push(n)}};
 const body={textContent:'你好，有什么事吗？'};
 const modal={open:true,addEventListener(_type,fn){close=fn},removeEventListener(){}};
 const scope=vm.createContext({modal,
  button(label,run){return {label,run,remove(){choices.items=choices.items.filter(n=>n!==this)}}},
  setInterval(fn,ms){assert.equal(ms,250);poll=fn;return 1},
  clearInterval(n){assert.equal(n,1);stopped++}
 });
 vm.runInContext(citySource.slice(citySource.indexOf('function offerSketchQuestion('),citySource.indexOf('function greet(p){')),scope);
 const answer='在画喜乐城市政厅门口这一段街景。';
 return {start:()=>scope.offerSketchQuestion(()=>active?answer:null,choices,body),
  deactivate:()=>{active=false},poll:()=>poll(),calls:()=>stopped,close:()=>close(),
  choices,body,modal,answer}
}
test('same live action rechecks on click, automatically removes a stale answer, and never writes server or relation state',()=>{
 const session=exercisePanel();session.start();
 const ask=session.choices.items[0];
 assert.equal(ask.label,'你在画什么？');ask.run();
 assert.equal(session.body.textContent,session.answer);
 session.deactivate();session.poll();
 assert.equal(session.choices.items.length,0);assert.equal(session.calls(),1);
 assert.notEqual(session.body.textContent,session.answer);

 const race=exercisePanel();race.start();race.deactivate();
 race.choices.items[0].run();
 assert.equal(race.choices.items.length,0);assert.equal(race.body.textContent,'你好，有什么事吗？');

 const unopened=exercisePanel();unopened.deactivate();unopened.start();
 assert.equal(unopened.choices.items.length,0);

 const ended=exercisePanel();ended.start();ended.modal.open=false;ended.close();assert.equal(ended.calls(),1);
 assert.equal(ended.choices.items.length,0);
 const handler=citySource.slice(citySource.indexOf('function offerSketchQuestion('),citySource.indexOf('function greet(p){'));
 assert.doesNotMatch(handler,/compete\(|remember\(|\.railLife|setWaypoint|syncWallet|localStorage/);
});
