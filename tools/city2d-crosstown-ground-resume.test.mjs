import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {survey} from '../site/city2d-crosstown-survey.js';
import {crosstown} from '../site/city2d-crosstown.js';
import {assemblyBounds} from '../site/city2d-associations.js';
import {national,blockKey,streetTop,streetInset} from '../site/city2d-grid.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {persistBoardedRide,readBoardedRide,restoreBoardedRide} from '../site/city2d-bus-ride-resume.js';
const key='ct329/2|6/-1/14',j=10918,mid=8322;
const list=[{city:2,number:6,name:'6路',hub:'鹿鸣田园站'}];
function route(entries=list){
 const stations=new Map(),net=crosstown({list:entries},stations),leg=net.service(key);
 assert.deepEqual([leg.from,leg.to],['鹿鸣田园·中心西行','鹿鸣田园·西口西行']);
 assert.deepEqual([stations.get(leg.from).i,stations.get(leg.to).i,stations.get(leg.from).j],[8331,8312,j]);
 return {stations,net,leg};
}
function original(w,net,leg){
 const t=net.next(1e9,key,leg.from),bus=net.at(w,t+1,key);
 assert.equal(bus.atStop,leg.from);assert.equal(bus.arrivalPhase-t,96000);
 return {key,from:leg.from,to:leg.to,line:leg.line,cycle:bus.cycle,vehicleId:bus.vehicleId,
  arrivalPhase:bus.arrivalPhase,serviceRevision:bus.groundRevision,lastPhase:t+1,wallAt:1000}
}
const scope='a'.repeat(64);
test('真实6路 survey：无关地块 revision 变化可复核同车，封路、错车和提前到站拒绝',{skip:!national},()=>{
 const {net,leg}=route();
 let rev=10,closed=false,missing=false,narrow=false,obstructed=false;
 const w={busGroundRevision:()=>rev,at:(x,y)=>{
  const i=Math.floor(x/840),dy=streetInset(j);
  if(missing&&i===mid)return null;
  return {key:blockKey(i,j),x:i*840,y:streetTop(j),dy,fourLane:true,
   roadWorks:closed&&i===mid,network:closed&&i===mid?{closed:1}:null,
   boxes:obstructed&&i===mid?[[410,dy+190,20,40]]:[],streetLights:[],
   streetSection:()=>({half:narrow&&i===mid?72:144})}
 }};
 const ride=original(w,net,leg),before={...ride};
 rev++; // only the unrelated global counter changed
 let recovered=net.rideIdentity(w,ride,[]);
 assert.ok(recovered?.routeGroundProof);
 assert.equal(recovered.vehicleId,before.vehicleId);assert.equal(recovered.cycle,before.cycle);
 assert.equal(recovered.arrivalPhase,before.arrivalPhase);
 Object.assign(ride,{serviceRevision:recovered.serviceRevision,routeGroundProof:recovered.routeGroundProof});
 const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 assert.equal(persistBoardedRide(storage,scope,{...ride,scope}),true);
 const restored=restoreBoardedRide(readBoardedRide(storage,scope),scope);
 assert.equal(restored.routeGroundNeedsProof,true);
 assert.deepEqual(restored.routeGroundProof,ride.routeGroundProof);
 assert.equal(net.rideIdentity(w,restored,[]).vehicleId,before.vehicleId);
 assert.equal(net.rideAt(w,recovered.start-1,ride,[]),null);
 assert.equal(net.arrived(w,ride.arrivalPhase-1,ride,[]),null);
 assert.deepEqual(net.arrived(w,ride.arrivalPhase,ride,[]),net.point(net.book.list[0].stops.find(s=>s.name===leg.to)));
 for(const wrong of [{vehicleId:'later-bus'},{cycle:ride.cycle+1},{arrivalPhase:ride.arrivalPhase+1},{to:'other-station'}])
  assert.equal(net.rideIdentity(w,{...ride,...wrong},[]),null);
 for(const change of ['closed','missing','narrow','obstructed']){
  rev++;closed=change==='closed';missing=change==='missing';narrow=change==='narrow';obstructed=change==='obstructed';
  assert.equal(net.rideIdentity(w,ride,[]),null,change);
  assert.equal(net.arrived(w,ride.arrivalPhase+500,ride,[]),null,change)
 }
 rev++;closed=missing=narrow=obstructed=false;
 const closure={l:mid*840,r:(mid+1)*840,t:streetTop(j)+100,b:streetTop(j)+600};
 assert.equal(net.rideIdentity(w,ride,[closure]),null);
 assert.equal(net.arrived(w,ride.arrivalPhase+500,ride,[closure]),null);
 assert.equal(net.rideIdentity(w,ride,null),null,'unknown current closure set cannot confirm a stale segment');
 assert.equal(net.rideIdentity(w,ride,[]).vehicleId,before.vehicleId);
});

test('R463实际6路原班次：同页面临时封路与跨刷新一致，邻路不阻断，解除可恢复原车',{skip:!national},()=>{
 const stations=new Map(),net=crosstown({list},stations),key='ct329/2|6/-1/15',leg=net.service(key);
 assert.deepEqual([leg.from,leg.to],['鹿鸣田园·西口西行','鹿鸣田园·西街西行']);
 const w={busGroundRevision:()=>7,at:(x,y)=>{
  const i=Math.floor(x/840),row=stations.get(leg.from).j;
  return {key:blockKey(i,row),x:i*840,y:streetTop(row),dy:streetInset(row),fourLane:true,
   boxes:[],streetLights:[],streetSection:()=>({half:144})}
 }};
 const t=36738515401,bus=net.at(w,t,key);
 assert.equal(bus.vehicleId,'ct329/2|6/-1/51023');
 const ride={key,from:leg.from,to:leg.to,line:leg.line,cycle:bus.cycle,vehicleId:bus.vehicleId,
  arrivalPhase:bus.arrivalPhase,serviceRevision:7,lastPhase:t,wallAt:1000};
 const restored=restoreBoardedRide({...ride,scope},scope);
 const phase=t+25000,p=net.point(stations.get(leg.from)),q=net.point(stations.get(leg.to)),
  middle=(p.x+q.x)/2;
 // Both rectangles change without touching the terrain revision.
 const closure={l:middle-40,r:middle+40,t:p.y+20,b:p.y+130};
 const adjacent={...closure,t:p.y+300,b:p.y+400};
 for(const r of [ride,restored]){
  assert.equal(net.rideIdentity(w,r,[]).vehicleId,bus.vehicleId);
  assert.equal(net.rideAt(w,phase,r,[]).vehicleId,bus.vehicleId);
  assert.equal(net.rideIdentity(w,r,[adjacent]).vehicleId,bus.vehicleId);
  assert.equal(net.rideAt(w,phase,r,[adjacent]).vehicleId,bus.vehicleId);
  assert.deepEqual(net.arrived(w,ride.arrivalPhase+500,r,[adjacent]),q);
  assert.equal(net.rideIdentity(w,r,[closure]),null,'live changing event must never be bypassed by same-page fast path');
  assert.equal(net.rideAt(w,phase,r,[closure]),null);
  assert.equal(net.arrived(w,ride.arrivalPhase+500,r,[closure]),null,'elapsed time cannot prove arrival through current closure');
  assert.equal(net.rideIdentity(w,r,null),null,'pending current closure snapshot cannot confirm the ride');
  const recovered=net.rideIdentity(w,r,[]);
  assert.equal(recovered.vehicleId,bus.vehicleId);assert.equal(recovered.cycle,ride.cycle);
  assert.equal(recovered.arrivalPhase,ride.arrivalPhase);
  assert.equal(net.rideAt(w,phase,r,[]).vehicleId,bus.vehicleId);
  assert.equal(net.arrived(w,ride.arrivalPhase-1,r,[]),null);
 }
 assert.equal(w.busGroundRevision(),7);
});

test('实际公共活动边界：同页公交受真实生成的沿线活动影响而非外城市活动',{skip:!national},()=>{
 const stations=new Map(),net=crosstown({list:[{city:3,number:2,name:'2路',hub:'测试站'}]},stations),
  key='ct329/3|2/1/9',leg=net.service(key),w={busGroundRevision:()=>0};
 const t=net.next(1e9,key,leg.from),b=net.at(w,t+1,key),
  ride={key,from:leg.from,to:leg.to,arrivalPhase:b.arrivalPhase,serviceRevision:0,cycle:b.cycle,vehicleId:b.vehicleId};
 const event={city:3,start:0,end:6000000,turnout:1000,kind:0};
 const closures=(events,now)=>events.map(e=>assemblyBounds(e,now)).filter(Boolean);
 assert.equal(net.rideIdentity(w,ride,closures([event],-1)).vehicleId,b.vehicleId);
 assert.equal(net.rideIdentity(w,ride,closures([{...event,city:2}],3000000)).vehicleId,b.vehicleId);
 assert.equal(net.rideIdentity(w,ride,closures([event],3000000)),null);
 assert.equal(net.rideAt(w,t+25000,ride,closures([event],3000000)),null);
 assert.equal(net.arrived(w,b.arrivalPhase+500,ride,closures([event],3000000)),null);
 assert.equal(net.rideIdentity(w,ride,closures([event],6000000)).vehicleId,b.vehicleId);
});

test('实际生成地图：隔离无关施工变更可重认6路，实际原路段封闭必须拒绝',{skip:!national},()=>{
 const entries=Object.keys(survey).map(id=>{const [city,number]=id.split('|').map(Number);
  return {city,number,name:number+'路',hub:id==='2|6'?'鹿鸣田园站':id}});
 const {net,leg}=route(entries),world=region(simulate(0));
 expand(world,0,()=>{},false,net.fringe);
 const ride=original(world,net,leg),before=ride.serviceRevision;
 const work=(i,row)=>({key:blockKey(i,row),i,j:row,slot:4,kind:'walk',phase:'done'});
 world.syncWorks({unrelated:work(100,100)});
 assert.notEqual(world.busGroundRevision(),before);
 // A real fresh document can have the same numeric counter despite
 // different physical ground. Demand a complete current proof even then.
 const sameCounterRide=original(world,net,leg);
 const restoredSame=restoreBoardedRide({...sameCounterRide,scope},scope);
 assert.equal(restoredSame.routeGroundNeedsProof,true);
 assert.equal(restoredSame.serviceRevision,world.busGroundRevision());
 assert.ok(net.rideIdentity(world,restoredSame,[])?.routeGroundProof,'equal counter alone never substitutes for current physical proof');
 const other=region(simulate(0));expand(other,0,()=>{},false,net.fringe);
 other.syncWorks({closure:work(mid,j)});
 assert.equal(other.busGroundRevision(),restoredSame.serviceRevision,'counter coincides across different documents');
 assert.equal(net.rideIdentity(other,restoredSame,[]),null,'same counter with actual route closure must fail');
 assert.equal(net.arrived(other,restoredSame.arrivalPhase+500,restoredSame,[]),null);
 const recovered=net.rideIdentity(world,ride,[]);
 assert.ok(recovered?.routeGroundProof,'actual surveyed street must remain physically safe after unrelated construction');
 assert.equal(recovered.vehicleId,ride.vehicleId);
 Object.assign(ride,{serviceRevision:recovered.serviceRevision,routeGroundProof:recovered.routeGroundProof});
 world.syncWorks({unrelated:work(100,100),closure:work(mid,j)});
 assert.equal(net.rideIdentity(world,ride,[]),null);
 assert.equal(net.arrived(world,ride.arrivalPhase+500,ride,[]),null);
});

test('跨段续乘若真实地面复核拒绝，不把旧段标成新段或跳站',()=>{
 const code=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const start=code.indexOf('function continueCityBus('),end=code.indexOf('if(world63OwnerPlay)for(const line',start);
 const continueCityBus=runInNewContext(code.slice(start,end)+'\ncontinueCityBus');
 const ride={key:'a',from:'甲',to:'乙',arrivalPhase:100,vehicleId:'same',cycle:1,serviceRevision:9,
  line:{throughTo:'丁',throughVehicle:'same'},routeGroundProof:{key:'a',value:'a-proof'}};
 const legs=[{key:'a',from:'甲',to:'乙'},{key:'b',from:'乙',to:'丙'},{key:'c',from:'丙',to:'丁'}];
 const book={byKey:new Map(legs.map(l=>[l.key,{legs}]))};
 const pose=(key,t)=>({stopped:true,vehicleId:'same',groundRevision:9,route:key,
  atStop:key==='b'?'乙':'丙',nextStop:key==='b'?'丙':'丁',arrivalPhase:key==='b'?200:300});
 assert.equal(continueCityBus(ride,350,book,pose,r=>r.key==='b'?{serviceRevision:9,routeGroundProof:{key:'b',value:'b-proof'}}:null),false);
 assert.equal(ride.key,'b');assert.equal(ride.to,'丙');assert.equal(ride.line.throughTo,'丁');
 assert.equal(ride.vehicleId,'same');assert.equal(ride.cycle,1);assert.equal(ride.arrivalPhase,200);
});
