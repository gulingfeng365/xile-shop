import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {rememberMetroWalk,resumeMetroWalk,clearMetroWalk,metro2Sample} from '../site/city2d-corridors.js';
const scope='b'.repeat(64);
const {id,from,to}=metro2Sample(1802480400000);
const me={generation:2,metro2Journey:{id,from,to,generation:2}};
const destination={name:to,x:7894120,y:8350068};
const trip={scope,state:'metro-riding',service:id,from,to,index:1,legs:[{}],destination};
function tab(){
 let raw=null;
 return ()=>({getItem:()=>raw,setItem:(_,v)=>raw=v,removeItem:()=>raw=null})
}
test('same accepted service can resume its walk across repeated refreshes only until arrival',()=>{
 const s=tab();
 rememberMetroWalk(s,me,trip);
 for(let n=0;n<2;n++)assert.deepEqual(resumeMetroWalk(s,scope,me),
  {metro:true,state:'metro-riding',service:id,scope,from,to,destination});
 clearMetroWalk(s);
 assert.equal(resumeMetroWalk(s,scope,me),null);
});
test('no seat, different generation, character, service and direction cannot inherit a walk',()=>{
 const s=tab();rememberMetroWalk(s,me,trip);
 assert.equal(resumeMetroWalk(s,'c'.repeat(64),me),null);
 for(const who of [{},{...me,generation:3},...[{id:id+'1'},{from:to,to:from},{generation:3}].map(q=>({...me,metro2Journey:{...me.metro2Journey,...q}}))])
  assert.equal(resumeMetroWalk(s,scope,who),null);
});
test('manual, pending and intermediate rides cannot skip a transfer; storage failure is harmless',()=>{
 for(const alter of [{state:'metro-boarding'},{legs:[{},{}]},{service:null}]){
  const s=tab();rememberMetroWalk(s,me,{...trip,...alter});
  assert.equal(resumeMetroWalk(s,scope,me),null);
 }
 const denied=()=>{throw Error('blocked')};
 rememberMetroWalk(denied,me,trip);
 assert.equal(resumeMetroWalk(denied,scope,me),null);
});

test('resume the approved bus suffix once, never a stored vehicle or a boarding claim',()=>{
 const bus={from:'银杏路',to:'大学路',line:{mode:'公交',route:'silver-bus:01',name:'银杏 1 路'}};
 const s=tab();
 rememberMetroWalk(s,me,{...trip,index:2,legs:[{},{},{...bus,seat:true,paid:true}]});
 const resumed=resumeMetroWalk(s,scope,me);
 assert.deepEqual(resumed?.legs,[bus]);
 assert.equal(resumed?.index,0);
 assert.equal(resumed?.state,'metro-riding');
 assert.equal(resumeMetroWalk(s,'d'.repeat(64),me),null);
 assert.equal(resumeMetroWalk(s,scope,{...me,generation:3}),null);
 const data=JSON.parse(s().getItem());
 for(const buses of [null,[],[{}],[bus,bus],Array(6).fill(bus),
  [{...bus,to:bus.from}],[{...bus,line:{...bus.line,mode:'高铁'}}],[{...bus,line:{...bus.line,route:''}}]]){
  s().setItem('',JSON.stringify({...data,buses}));
  assert.equal(resumeMetroWalk(s,scope,me),null);
 }
});

test('a confirmed metro arrival starts only a walk to the real bus stop, not an immediate seat',()=>{
 const bus={from:'银杏路',to:'大学路',line:{mode:'公交',route:'silver-bus:01',name:'银杏 1 路'}};
 const s=tab();
 rememberMetroWalk(s,me,{...trip,legs:[{},bus]});
 const restored=resumeMetroWalk(s,scope,me);
 restored.state='metro-exit';
 const script=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const fn=script.slice(script.indexOf('function updateAutomaticMetro('),script.indexOf('function metroPlanningServices('));
 const calls=[];
 const ticket={metro2History:{id:'different',to}};
 const ctx={paused:()=>false,society:{visualReturnScope:()=>scope,tradeSnapshot:()=>({me:ticket})},
  inMetro:()=>true,metro:{name:to},path:[],near:()=> 'exit',interact:()=>calls.push('exit'),
  canPlanAtFeet:()=>true,routeStop:name=>ctx.transportStops.get(name),transportStops:new Map([[bus.from,{x:21,y:32}]]),
  transitPlatformPoint:p=>p,startAutoWalk:(p,exact)=>{calls.push([p.name,p.x,p.y,exact]);return true},restored};
 const step=()=>runInNewContext(fn+';updateAutomaticMetro(restored)',ctx);
 step();assert.deepEqual(calls,[]);
 ticket.metro2History.id=id;
 const platform=ctx.transitPlatformPoint;
 ctx.transitPlatformPoint=()=>null;
 ctx.silverService={localState:()=> 'validating'};
 step();step();
 assert.deepEqual(calls,['exit']);
 assert.equal(restored.state,'metro-connector');
 ctx.transitPlatformPoint=platform;
 step();assert.deepEqual(calls,['exit',['银杏路',21,32,true]]);
 assert.equal(restored.state,'approach');
 assert.equal(restored.metro,false);
 assert.deepEqual(restored.leg,bus);
});

import {savePlatformWait,takePlatformWait} from '../site/city2d-corridors.js';
const platform={scene:'indoor',locationId:'metro-0',floor:1,x:420,y:220,at:12345};
const self={generation:2};
const queue={...trip,state:'metro-platform',service:'expired',legs:[{},{
 from:to,to:'大学路',line:{mode:'公交',name:'银杏 1 路',route:'silver-bus:01'},seat:true
}]};
test('platform intent resumes once without a seat, with only the untravelled bus suffix',()=>{
 const s=tab();
 savePlatformWait(s,scope,platform,self,queue);
 const result=takePlatformWait(s,scope,platform,self);
 assert.equal(result.state,'metro-platform');
 assert.equal(result.service,undefined);
 assert.equal(result.legs[result.index].line.route,'silver-bus:01');
 assert.equal(result.legs[result.index].seat,undefined);
 assert.equal(takePlatformWait(s,scope,platform,self),null);
});
test('different owner, position, generation, real ride and cancelled waits cannot inherit boarding',()=>{
 for(const [key,pose,person] of [['d'.repeat(64),platform,self],[scope,{...platform,at:12346},self],
  [scope,{...platform,x:421},self],[scope,{...platform,locationId:'metro-1'},self],
  [scope,platform,{generation:3}],[scope,platform,me],[scope,platform,{...self,ride:{}}]]){
  const s=tab();
  savePlatformWait(s,scope,platform,self,queue);
  assert.equal(takePlatformWait(s,key,pose,person),null);
  assert.equal(takePlatformWait(s,scope,platform,self),null);
 }
 for(const state of ['metro-boarding','metro-approach','metro-riding',null]){
  const s=tab();
  savePlatformWait(s,scope,platform,self,queue);
  savePlatformWait(s,scope,platform,self,state?{...queue,state}:null);
  assert.equal(takePlatformWait(s,scope,platform,self),null);
 }
});
