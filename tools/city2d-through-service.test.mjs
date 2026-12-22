import test from 'node:test';
import assert from 'node:assert/strict';
import {saveBusQueue,takeBusQueue} from '../site/city2d-visual-return.js';
import {rideGroups,sameRun,throughTrip} from '../site/city2d-through-service.js';
const scope='a'.repeat(64),pose={scene:'auto',x:420,y:280,at:1234};
const legs=Array.from({length:28},(_,i)=>({from:String(i),to:String(i+1),line:{mode:'公交',name:'4 路',route:'run/'+i}}));
const rev=legs.slice().reverse().map(({from,to,line})=>({from:to,to:from,line:{...line,route:line.route+'/back'}}));
const entry={legs:[...legs,...rev].map(l=>({from:l.from,to:l.to,key:l.line.route}))};
const book={byKey:new Map(entry.legs.map(l=>[l.key,entry]))};
const cont=(a,b)=>sameRun(book,a,b);
const m=new Map(),storage=()=>({getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
const wait=l=>({planned:l,from:l.from,to:l.to,route:l.line.route});
const trip={scope,legs,index:0,leg:legs[0],state:'wait',destination:{x:123,y:123,name:'东门'}};
test('长线 28 段同车和地铁换乘保留，不保存车位、开门及票务状态',()=>{
 const rail={from:'银杏路',to:'喜乐市政厅',line:{mode:'地铁',route:'metro2:银杏路>喜乐市政厅'}};
 saveBusQueue(storage,scope,pose,{...trip,legs:[...legs,rail]},wait(legs[0]),false,cont);
 const p=takeBusQueue(storage,scope,pose,cont);
 assert.equal(p.legs.length,29);assert.equal(p.leg,p.legs[0]);
 assert.equal(p.state,'verify-wait');assert.equal(p.legs.at(-1).line.mode,'地铁');
 assert.equal(takeBusQueue(storage,scope,pose,cont),null)
});
test('手选终点保留，禁止代替手动上车，拒绝变更位置或身份',()=>{
 const a={...pose,scene:'street'},l={...legs[0],throughTo:'19',vehicleId:'stale'};
 const save=()=>saveBusQueue(storage,scope,a,null,wait(l));
 save();const p=takeBusQueue(storage,scope,a);
 assert.ok(p.manual);assert.equal(p.leg.throughTo,'19');assert.equal(p.leg.vehicleId,undefined);
 save();assert.equal(takeBusQueue(storage,scope,{...a,x:421}),null);
 save();assert.equal(takeBusQueue(storage,'b'.repeat(64),a),null);
 save();assert.equal(takeBusQueue(storage,scope,pose),null);
 save();saveBusQueue(storage,scope,a,null,null);assert.equal(takeBusQueue(storage,scope,a),null)
});
test('不把折返或跳站算成续乘，限制非连续行程',()=>{
 assert.equal(rideGroups(book,[...legs,...rev]).length,2);
 assert.equal(cont(legs[0],legs[2]),false);
 saveBusQueue(storage,scope,pose,trip,wait(legs[0]));
 assert.equal(takeBusQueue(storage,scope,pose),null);
 saveBusQueue(storage,scope,pose,trip,wait(legs[0]),false,cont);
 assert.equal(takeBusQueue(storage,scope,pose,()=>false),null)
});
test('双向直达须证明两端可步行，缺段则不推荐',()=>{
 const station=n=>({i:Number(n)*19,j:0}),point=s=>({x:s.i*840+420,y:280});
 for(const path of [legs,rev]){
  const find=(s,walk)=>throughTrip(book,s,point(station(path[0].from)),point(station(path.at(-1).to)),station,point,walk);
  assert.equal(find(path,()=>0).legs.length,28);
  assert.equal(find(path,()=>null),null);
  assert.equal(find(path.filter((_,i)=>i!==6),()=>0),null)
 }
});
