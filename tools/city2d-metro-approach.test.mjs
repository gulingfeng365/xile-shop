import test from 'node:test';
import assert from 'node:assert/strict';
import {saveMetroApproach,takeMetroApproach,saveBusQueue,takeBusQueue,visualReturnMemory} from '../site/city2d-visual-return.js';
import {metro2Stops,savePlatformWait,takePlatformWait} from '../site/city2d-corridors.js';
const scope='1'.repeat(64),other='2'.repeat(64),[from,to]=metro2Stops;
const outside={scene:'auto',x:101,y:202,at:300};
const hall={scene:'indoor',x:410,y:360,locationId:'metro-0',floor:1,at:400};
function storage(){
 const data=new Map();
 return Object.assign(()=>({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}),{data})
}
const bus=id=>({from:'站'+id,to:'站'+(id+1),line:{mode:'公交',route:'bus'+id,name:'路线'+id},seat:3});
function trip(inside=false){
 const leg={from,to,line:{mode:'地铁',route:'metro2:'+from+'>'+to},seat:8};
 return {scope,metro:true,from,to,index:2,leg,legs:[bus(1),leg,bus(2)],
  state:inside?'metro-platform':'metro-approach',longEgress:true,
  destination:{x:600,y:100,name:'终点',ticket:2},service:'stale',path:[5,6]}
}
test('reload at the same authenticated pose keeps the next bus, not old travel state',()=>{
 const local=storage(),session=storage(),memory=()=>visualReturnMemory({storage:local,walkable:()=>true});
 const first=memory();first.observe(scope);
 assert.equal(first.rememberPose({scene:'auto',x:100,y:200},true),true);
 saveMetroApproach(session,scope,first.pose(),trip(),undefined,true);
 const second=memory();second.observe(scope);
 const raw=[...session.data.values()][0];
 assert.doesNotMatch(raw,/bus1|ticket|seat|stale|"path":\[5/);
 const result=takeMetroApproach(session,scope,second.pose());
 assert.equal(result.state,'metro-approach');assert.equal(result.index,1);
 assert.equal(result.leg,result.legs[0]);assert.equal(result.runToGate,true);
 assert.equal(result.longEgress,true);assert.equal(result.legs[1].line.route,'bus2');
 assert.deepEqual(result.destination,{x:600,y:100,name:'终点'});
 assert.equal(takeMetroApproach(session,scope,second.pose()),null);
 saveMetroApproach(session,scope,second.pose(),result);
 assert.equal(takeMetroApproach(session,scope,second.pose()).from,from)
});
test('direct metro and hall walking restore only at the same location and floor',()=>{
 const s=storage(),t=trip(true);
 t.leg.line.route='metro2';t.legs=[t.leg];t.index=1;
 saveMetroApproach(s,scope,hall,t,from,true);
 const walk=takeMetroApproach(s,scope,hall,from);
 assert.equal(walk.state,'metro-platform');assert.equal(walk.runToGate,undefined);
 assert.equal(walk.leg.line.route,'metro2:'+from+'>'+to);
 for(const [p,name] of [[hall,to],[{...hall,floor:2},from],[{...hall,locationId:'metro-8'},from],[{...hall,scene:'auto'},from]]){
  saveMetroApproach(s,scope,hall,t,from);
  assert.equal(takeMetroApproach(s,scope,p,name),null);
  assert.equal(s.data.size,0)
 }
 const gate={...hall,x:420,y:220};
 savePlatformWait(s,scope,gate,{},walk);
 assert.equal(takePlatformWait(s,scope,gate,{})?.state,'metro-platform')
});
test('different player, stale street, malformed data and revoked storage fail closed',()=>{
 const s=storage();
 for(const [who,p] of [[other,outside],[scope,{...outside,x:4}],[scope,{...outside,at:305}],[scope,{...outside,scene:'street'}]]){
  saveMetroApproach(s,scope,outside,trip());
  assert.equal(takeMetroApproach(s,who,p),null);
  assert.equal(takeMetroApproach(s,scope,outside),null)
 }
 for(const mutation of [p=>p.legs.shift(),p=>p.legs.push(p.legs[0]),p=>p.legs[0].to=from,
  p=>p.legs[0].line.route='metro2',p=>p.destination.name='',p=>p.legs.push(bus(2)),p=>p.legs.push(...[3,4,5,6,7].map(bus))]){
  saveMetroApproach(s,scope,outside,trip());
  const [[key,raw]]=s.data,p=JSON.parse(raw);mutation(p);s.data.set(key,JSON.stringify(p));
  assert.equal(takeMetroApproach(s,scope,outside),null)
 }
 const deny=()=>{throw Error('storage denied')};
 saveMetroApproach(deny,scope,outside,trip());
 assert.equal(takeMetroApproach(deny,scope,outside),null)
});
test('cancellation, boarding and inconsistent steps clear stale intent',()=>{
 const s=storage();
 for(const bad of [null,{state:'metro-boarding'},{state:'metro-riding'},{index:1},{leg:null},{to:from},{scope:other}]){
  saveMetroApproach(s,scope,outside,trip());
  saveMetroApproach(s,scope,outside,bad&&Object.assign(trip(),bad));
  assert.equal(s.data.size,0)
 }
});
test('bus recovery still requires a bus first, and retains a later metro',()=>{
 const s=storage(),t=trip();
 t.metro=false;t.index=1;t.state='verify-wait';
 saveBusQueue(s,scope,outside,t);
 assert.equal(takeBusQueue(s,scope,outside),null);
 t.index=0;t.leg=t.legs[0];saveBusQueue(s,scope,outside,t);
 assert.deepEqual(takeBusQueue(s,scope,outside).legs.map(l=>l.line.mode),['公交','地铁','公交'])
});

test('a manual bus or ferry cannot be injected into a saved metro approach',()=>{
 for(const field of ['manual','coast']){
  const s=storage(),t=trip();
  saveMetroApproach(s,scope,outside,{...t,[field]:true});
  assert.equal(s.data.size,0);
  saveMetroApproach(s,scope,outside,t);
  const [[k,v]]=s.data;
  s.data.set(k,JSON.stringify({...JSON.parse(v),[field]:true}));
  assert.equal(takeMetroApproach(s,scope,outside),null);assert.equal(s.data.size,0);
 }
});
