import {test} from 'node:test';
import assert from 'node:assert/strict';
import {observers,incidentSignal} from '../site/city2d-witness.js';
const locals=()=>['护士','教师','孩子','旅客','路人','采购员','远方'].map((job,i)=>({
 id:'local'+i,job,x:i===6?900:48+i*25,y:110,child:i===2
}));
test('call for help once, look after children and remember a resolved dispute',()=>{
 const group=observers(),e={key:'q',kind:'seize',x:90,y:115,target:'local5'};
 group.update(locals(),[e],0);
 const people=locals(),voices=group.update(people,[e],1100);
 assert.equal(voices.length,5);assert.equal(people[0].gesture,'aid');assert.equal(people[1].gesture,'direct');
 assert.equal(voices.filter(p=>p.gesture==='call').length,1);
 assert.equal(people[2].gesture,'back');assert.ok(people[2].x>98);
 assert.equal(people[5].speech,undefined);assert.equal(people[6].speech,undefined);
 const settled=locals();group.update(settled,[{...e,settled:true}],2000);
 assert.match(settled[2].greeting,/还回去/);
 const late=locals();group.update(late,[],42000);assert.deepEqual(late,locals())
});
test('no reaction behind a wall, in a different room or for a cancelled intent',()=>{
 const group=observers(),q={key:'a',kind:'scuffle',room:'street',x:92,y:111};
 for(const t of [0,1700]){
  assert.deepEqual(group.update(locals(),[q],t,()=>false),[]);
  assert.deepEqual(group.update(locals(),[q],t,()=>true,'room:2'),[]);
  assert.deepEqual(group.update(locals(),[],t),[])
 }
});
test('platform limits, escalated warnings and friendly competitions use separate gestures',()=>{
 const group=observers(),sample=()=>locals().slice(3,6).map((p,i)=>({...p,attendant:i===2,platform:[120,175]}));
 const train=stage=>incidentSignal({x:120,y:148,dir:1,tram:true,e:{stage,number:73},escort:-1});
 for(const [k,stage] of ['warning','driving'].entries()){
  const t=k*1900;
  group.update(sample(),[train(stage)],t);
  const voices=group.update(sample(),[train(stage)],t+1300);
  assert.equal(voices.filter(p=>p.gesture==='call').length,k);
  assert.ok(voices.some(p=>p.attendant&&p.gesture==='direct'));
  assert.ok(voices.every(p=>p.y===110&&p.x>=120&&p.x<=175))
 }
 const event={kind:'race',key:'race-1',x:90,y:115};
 group.update(locals(),[event],5000);
 assert.equal(group.update(locals(),[event],5600).filter(p=>p.gesture==='cheer').length,6)
});
test('Passengers at every tram door stay on the correct side at all 16 camera bearings',async()=>{
 const {orderScene}=await import('../site/city2d-projection.js');
 for(let k=0;k<16;k++){
  const a=k*Math.PI/8;
  if(Math.abs(Math.cos(a))<1e-6)continue;
  const item=(u,v,long=false)=>({u,v,long,rx:long?205:7,ry:long?23:6,depth:u*Math.sin(a)+v*Math.cos(a)});
  for(const u of [-185,-138,0,138,185]){
   const tram=item(0,0,true),other=item(0,-100,true),front=item(u,36),back=item(u,-36);
   const items=orderScene([front,tram,other,back],a);
   if(Math.cos(a)<0)items.reverse();
   assert.deepEqual(items,[other,back,tram,front])
  }
 }
});
test('A person standing on the sidewalk is not on the roof of the bus at the curb',async()=>{
 const {orderScene}=await import('../site/city2d-projection.js');
 for(let k=0;k<16;k++){
  const a=k*Math.PI/8,dy=Math.cos(a);
  const bus={u:255,v:249,rx:102,ry:21,long:true,depth:255*Math.sin(a)+249*dy};
  const hero={u:160,v:200,rx:8,ry:6,depth:160*Math.sin(a)+200*dy};
  const first=orderScene([bus,hero],a)[0];
  if(Math.abs(dy)>1e-6)assert.equal(first,dy>0?hero:bus)
 }
});
test('Real timetable across both tracks lets riders exit before boarding and keeps them clear of a moving train',async()=>{
 const {platformTrip}=await import('../site/city2d-crowd.js');
 const {rail,railY,railClock}=await import('../site/city2d-corridors.js');
 for(const d of [-1,1]){
  const seen=new Set();
  for(let ms=0;ms<32000;ms+=50){
   const passengers=[];
   for(const n of [0,1,2])for(const p of platformTrip(ms,d,n)){
    seen.add(p.verb);
    assert.ok(p.x>=481&&p.x<=817);
    const offset=(p.y-railY(d))*d;
    assert.ok(offset>=23&&offset<=rail.platform-rail.offset);
    if(offset<36)assert.ok(railClock(ms,d).waiting);
    if(p.verb==='上车')assert.ok(railClock(ms,d).phase>2);
    for(const q of passengers)assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>12);
    passengers.push(p)
   }
  }
  assert.deepEqual([...seen].sort(),['上车','下车','候车'].sort())
 }
});
test('Only the foreground bus crossing the projected line of sight can hide a pedestrian',async()=>{
 const {coversPerson}=await import('../site/city2d-projection.js');
 assert.ok(coversPerson(20,49,Math.PI/8,102,21,62));
 assert.ok(!coversPerson(20,-49,Math.PI/8,102,21,62));
 assert.ok(!coversPerson(20,49,Math.PI/2,102,21,62));
 assert.ok(coversPerson(120,0,Math.PI/2,102,21,62));
 assert.ok(!coversPerson(120,0,3*Math.PI/2,102,21,62))
});
test('Both sets of approach lanes stay clear of the full street response, including the farther patrol car',async()=>{
 const {responseTraffic}=await import('../site/city2d-traffic.js');
 const {rail,railY}=await import('../site/city2d-corridors.js');
 for(const dir of [-1,1])for(const gap of [520,270,190]){
  const x=1150,policeX=x+dir*gap;
  const scene={x,y:railY(dir),dir,tram:true,policeX,e:{stage:'driving'}};
  for(const side of [-1,1])for(const lane of [rail.inner,rail.outer]){
   const v={x:policeX,y:rail.mid+lane*side,angle:side===1?0:Math.PI};
   const [waiting]=responseTraffic([v],[scene]);
   assert.ok(waiting.brake);
   assert.ok(Math.abs(waiting.x-policeX)>145);
   assert.ok(Math.abs(waiting.x-x)>270);
   assert.equal(v.x,policeX);
   const free={...v,x:x+side*900};
   assert.equal(responseTraffic([free],[scene])[0],free);
   assert.equal(responseTraffic([v],[{...scene,e:{stage:'warning'}}])[0],v)
  }
 }
});
test('The same facade stays solid from the front and reveals the doorstep from behind',async()=>{
 const {orderScene,coversPerson}=await import('../site/city2d-projection.js');
 for(let k=0;k<16;k++){
  const a=k*Math.PI/8,s=Math.sin(a),c=Math.cos(a);
  const home={u:0,v:0,rx:88,ry:64.5,facade:true,depth:0};
  for(const u of [-76,0,76]){
   const hero={u,v:72,rx:8,ry:6,depth:u*s+72*c};
   if(Math.abs(c)<1e-6)continue;
   const intersects=Math.abs(u*c-72*s)<=96*Math.abs(c)+70.5*Math.abs(s);
   if(intersects)assert.equal(orderScene([hero,home],a).at(-1),c>0?hero:home);
   if(c>0||!u)assert.equal(coversPerson(-u,-72,a,88,64.5,1000),c<0)
  }
 }
});
