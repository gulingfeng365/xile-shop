// Intercepted by check340.py only. No live route, cookie, database or account.
if(!world)rebuild();
const testScope='a'.repeat(64);
let clock340=1800000000000,origin340=performance.now();
const phase340=()=>Math.round(clock340+performance.now()-origin340);
const state340=()=>({visualReturnScope:testScope,paused:false,armoryDrops:[],law:{statutes:[]},me:{},trafficClock:{revision:1,protocol:'world63-dual-phase-v1',motionMs:phase340(),worldMs:Math.round(phase340()*1.5),rate:1.5,paused:false}});
society={...society,sceneClockReady:()=>true,visualReturnPending:()=>false,visualReturnScope:()=>testScope,
 tradeSnapshot:state340,live:()=>true,boardingIssue:()=>null,sessionRejected:()=>false,roadClockPaused:()=>false,
 sceneLightHour:()=>11,trafficTime:phase340,roadVisualTime:phase340,refreshResidents:async()=>state340()};
x=7894172;y=8325628;
let trace340=[],start340=performance.now();
const originalDraw340=draw;
draw=t=>{const a=performance.now();originalDraw340(t);trace340.push([t,performance.now()-a,x,y,cam.sx,cam.sy,roadBodies.length,phase340()])};
window.lab={active:()=>mapEntryPainted,info:()=>[x,y,trace340[0],grounds.size,performance.now()-start340],trace:()=>trace340};
import {connections as lines340} from './city2d-hubs.js?v=w63owner2-r149-pr71';
let testMe={};const base340=society.tradeSnapshot;
society.tradeSnapshot=()=>({...base340(),me:testMe});
const change340=p=>{clock340=p;origin340=performance.now()};
Object.assign(lab,{
 info2:()=>[x,y,path.length,waypoint?.name,personalWalkActive,canvas.dataset.yaw,trace340.at(-1),$('pin').textContent],
 plan:(dx,dy)=>startAutoWalk({name:'街边步行',x:x+dx,y:y+dy}),
 road:()=>Array.from({length:15},(_,i)=>[i*30,walkable(x+i*30,y,0),walkable(x-i*30,y,0),walkable(x,y+i*30,0),walkable(x,y-i*30,0)]),
 rail:(name,back)=>{
  const line=lines340.find(l=>l.name===name),[from,to]=back?[...line.path].reverse():line.path;
  const departMotion=phase340()-5200;
  testMe={energy:64,generation:2,railJourney:{id:'fixture-'+name,line:name,from,to,generation:2,motionProtocol:'world63-dual-phase-v1',departMotion,arriveMotion:departMotion+line.seconds*1000,passenger:'同行旅客',scene:'车厢测试'}};
  return openTransit.resumeRail(testMe)
 },
 seat:()=>[canvas.dataset.passenger,canvas.dataset.train,canvas.dataset.cabin,canvas.dataset.cabinYaw,passage?.leg.from,passage?.leg.to,testMe.railJourney?.id,x,y,canvas.dataset.chainage],
 view:()=>[...document.querySelectorAll('#trainHud button')].map(b=>b.textContent),
});
Object.assign(lab,{
 atBusStop(back){
  const from=back?'杏花商街':'杏花旧坊',to=back?'杏花旧坊':'杏花商街';
  const line=cityBuses.numbers.get('0|8'),route=line.legs.find(q=>q.from===from&&q.to===to).key;
  let n=0;
  while(apricotLocal.pendingRoute(world,route)&&++n<500)apricotLocal.pump(world,{x,y,priority:route});
  const stop=transportStops.get(from),p=transitPlatformPoint(stop,'公交');
  x=p.x;y=p.y;
  const at=apricotLocal.nextArrival(world,phase340()+50000,route,from);
  change340(at+500);
  const b=silverTraffic(route,phase340());
  busWait={from,to,route,line:{name:line.name,route,label:'8 路',mode:'公交'}};
  busHud.hidden=false;
  return [x,y,b.atStop,b.vehicleId,b.arrivalPhase,route]
 },
 gate(){
  const bus=silverTraffic(busWait.route,phase340());
  if(!bus||!canEnterSilver(bus))return false;
  const old=x,v=y;
  x=2*bus.x-old;y=2*bus.y-v;
  const wrong=canEnterSilver(bus);
  x=old;y=v;
  if(wrong)throw Error('cross-body entry');
  const obstacle={...localRoadBody(bus),route:'fixture',kind:'car',x,y,halfLength:8,halfWidth:8};
  roadBodies.push(obstacle);const blocked=canEnterSilver(bus);roadBodies.pop();
  if(blocked)throw Error('obstacle ignored');
  return enterSilverBus()
 },
 ride:()=>[silverRide?.key,silverRide?.to,silverRide?.lastPhase,silverRide?.waitingClock,x,y,canvas.dataset.yaw,document.hidden,busCaption.textContent],
 failClock(){society.refreshResidents=async()=>null},
 recover(){society.refreshResidents=async()=>state340();silverRide.nextClockRead=0;refreshBoardedBusClock()},
 badClock(){society.trafficTime=()=>phase340()+900000},
 normal(){society.trafficTime=phase340},
 finish(){
  const dest=transitPlatformPoint(transportStops.get(silverRide.to),'公交');
  change340(silverRide.arrivalPhase-1);updateSilverBus(silverRide.arrivalPhase-1);
  if(!silverRide)throw Error('early alight');
  change340(silverRide.arrivalPhase+1);updateSilverBus(silverRide.arrivalPhase+1);
  return [!silverRide,Math.hypot(x-dest.x,y-dest.y),readBoardedRide(sessionStorage,testScope)]
 }
});
import {stations as tram340} from './city2d-corridors.js?v=w63owner2-r149-pr71';
Object.assign(lab,{
 metro(){
  const now=phase340(),from='银杏路',to='喜乐市政厅',depart=now*50-10000;
  const auth={from,to,id:'metro-fixture',generation:2,depart,until:depart+250000};
  testMe={generation:2,metro2Journey:auth};
  return openTransit.resumeMetro2(auth,2)
 },
 tram(){
  const q=tram340[2],tile=world.at(q.i*840+420,originY(q.j)+280);
  for(let t=0;t<64000;t+=50){
   const pose=tramPose(tile,t,1);
   if(pose?.doors===1){
    x=pose.x;y=tile.y+rail.mid+rail.platform;
    change340(t);
    return [q.name,x,y,t,pose]
   }
  }
 },
 impact(){
  let count=0;
  const hit=()=>count++;
  canvas.addEventListener('xile:local-vehicle-contact',hit);
  const d=driverBody(x,y,0),other={...d,kind:'car',route:'test-road',x:x+d.halfLength*2+1};
  roadBodies=[other];roadWalkers=[];roadContactEpisodes.reset();
  const initial=[x,y];
  car=true;heading=0;throttle=660;
  drivingLook.reset();
  let t=performance.now();
  for(let k=0;k<60;k++)drivingLook.sample(t-1200+k*20,{active:true,speed:throttle,heading,scale:cam.scale});
  draw(t);
  const before=cam.sx;
  roadBodies=[other];roadWalkers=[];
  const impact=()=>{const contact=carContactAt(x+2,y,0,0);if(!contact)throw Error('no contact');stopOnVehicleContact(contact)};
  for(let k=0;k<180;k++)impact();
  const first=count;
  roadContactEpisodes.observe(d,[{...other,x:other.x+25}]);impact();
  const after=[x,y,throttle];draw(t+33);
  const delta=Math.abs(cam.sx-before);
  car=false;canvas.removeEventListener('xile:local-vehicle-contact',hit);
  return {initial,after,delta,first,count}
 },
 yielding(){
  const solve=createRoadClearance(),base={shape:'sedan',axis:0,angle:0,y,route:'h30',spin:0,dx:1,dy:0};
  const foot={x:x+200,y,c:1,s:0,halfLength:8,halfWidth:8,kind:'pedestrian',level:'surface',roadPlace:'road'};
  const frames=[];let min=Infinity;
  for(let i=0;i<=250;i++){
   if(i>70&&i<=170)foot.x+=1;
   const v=solve([{...base,x:x+i*6}],i>170?[]:[foot],i*40,localRoadBody,null,world)[0];
   if(!v)throw Error('car disappeared');
   const body=roadVehicleFootprint(v);
   if(i<=170)min=Math.min(min,foot.x-v.x-body.halfLength-8);
   frames.push(v.x)
  }
  return [min,frames[170]-frames[70],frames[250]-frames[170]]
 }
});
lab.compare=prior=>{
 const options={fade:()=>true,original:back.street,trees,treeStamp,frontStamp};
 const old=prior(options),next=streetscape(options),results=[];
 for(let i=0;i<16;i++){
  const w=i%2?844:390,h=i%2?390:844;
  const view=camera(streetBearing(i),x,y,w,h,1.13,0,0);
  const blocks=[];
  for(let j=row(view.skyline.top);j<=row(view.skyline.bottom);j++)for(let k=column(view.skyline.left);k<=column(view.skyline.right);k++)blocks.push(world.at(k*840,originY(j)));
  function paint(fn){
   const layer=document.createElement('canvas');layer.width=w;layer.height=h;
   const c=layer.getContext('2d');view.apply(c);
   let count=0;const create=document.createElement;
   document.createElement=function(name,...args){if(name==='canvas')count++;return create.call(this,name,...args)};
   try{fn(c,blocks,view,x,y,i%3===0,w,h,[],1000)}finally{document.createElement=create}
   return [count,new Uint32Array(c.getImageData(0,0,w,h).data.buffer)]
  }
  const [a,u]=paint(old),[b,v]=paint(next);
  let diff=0;for(let j=0;j<v.length;j++)if(u[j]!==v[j])diff++;
  results.push([a,b,diff])
 }
 return results
};
import {createTrafficClock as createClock340} from './city2d-traffic-clock.js?v=w63owner2-r340';
lab.delay=async()=>{
 const c=createClock340(),a=performance.now();
 c.observe(state340().trafficClock,a);
 society.trafficTime=()=>c.phase(performance.now());
 society.roadVisualTime=()=>c.visualPhase(performance.now());
 const frames=[];
 const end=performance.now()+7000;
 function record(now){
  frames.push([now,c.phase(now),c.visualPhase(now),x,y,roadBodies.length]);
  if(now<end)requestAnimationFrame(record)
 }
 requestAnimationFrame(record);
 const reads=[];
 for(const lag of [520,710,540]){
  await new Promise(r=>setTimeout(r,900));
  const t=performance.now(),packet=state340().trafficClock;
  const response=await fetch('/delayed?ms='+lag);
  if(!response.ok)throw Error('clock fixture unavailable');
  const at=performance.now(),before=c.phase(at);
  if(!c.observe(packet,at,t))throw Error('rejected');
  reads.push([at-t,before-c.phase(at)])
 }
 await new Promise(r=>setTimeout(r,Math.max(0,end-performance.now()+100)));
 return {reads,frames}
};
lab.palace=()=>{
 const {i,j,busCurb}=federalAvenueBus.stops[0];
 const tile=destinationTile(i,j),point=publicDoorPoint(tile,busCurb.entrance);
 const from=transitPlatformPoint(transportStops.get('大学路东站'),'公交');
 x=from.x;y=from.y;
 const dest={name:point[2],x:point[0],y:point[1]};
 lab.summary=()=>[tripSummary.textContent,tripConfirm.hidden,tripConfirm.disabled,autoTrip?.state,x,y];
 offerAutomaticTrip(point[2],point[0],point[1],new Set(["公交"]));
 return [point.slice(0,3),throughCandidates(cross,{x,y},dest,72000).map(l=>[l.from,l.to,Math.round(l.lower/24)]).slice(0,5)]
};
lab.advance345=()=>{
 const state=autoTrip?.state;
 let delta=0;
 for(let i=0;i<160&&state&&autoTrip?.state===state;i++){
  if(state==='ride'||state==='wait'){
   clock340+=800;
   updateAutoTrip();updateSilverBus();
   if(state==='wait'&&silverTraffic(busWait?.route,phase340())?.atStop===busWait?.from)break
  }else{
   const a=x,b=y;
   update(.04);updateAutoTrip();transitGuide.tick();
   if(state==='approach'||state==='last')delta=Math.max(delta,Math.hypot(a-x,b-y))
  }
 }
 return [autoTrip?.state??canvas.dataset.autoTrip,x,y,path.length,delta,silverRide?.line.throughVehicle??null,busCaption.textContent.slice(0,55),journeyStatus.textContent.slice(0,36)]
};
lab.remote346=()=>{
 const e=cross.book.numbers.get('0|1'),mid=e.legs.length/4;
 const dest=e.stops[mid],start=e.stops[mid-6];
 const curb=cross.point(start);
 x=curb.x;y=curb.y;
 for(let offset=64;offset<=68;offset++){
  const tile=destinationTile(dest.i,dest.j-offset);
  for(const key of Object.keys(tile.stops)){
   if(!key.startsWith('road-'))continue;
   const point=publicDoorPoint(tile,key);
   if(!point||!walkable(point[0],point[1],0))continue;
   lab.summary=()=>[tripSummary.textContent,tripConfirm.hidden,tripConfirm.disabled,autoTrip?.state,x,y];
   offerAutomaticTrip(point[2],point[0],point[1],new Set(['公交']));
   return [point.slice(0,4),key,start.name,dest.name]
  }
 }
};
lab.blocked346=()=>{
 const e=cross.book.numbers.get('0|1'),mid=e.legs.length/4;
 const leg=cross.service(e.legs[mid-1].key),stop=cross.point(e.stops[mid]);
 const {i,j,busCurb}=federalAvenueBus.stops[0];
 const tile=destinationTile(i,j),door=publicDoorPoint(tile,busCurb.entrance);
 const [u,v,w,h]=door[4],destination={name:'封闭地块',x:u+w/2,y:v+h/2};
 if(walkable(destination.x,destination.y,0))throw Error('unexpected access');
 x=stop.x;y=stop.y;
 autoTrip={scope:testScope,state:'resume-connector',legs:[leg],leg,index:1,longEgress:true,
  actualAlight:{name:leg.to,x,y},destination};
 lab.hold=()=>[autoTrip?.state,busCaption.textContent,busLastWalk.hidden,x,y];
 updateAutoTrip();
 return lab.hold()
};
lab.pick347=()=>{
 const rect=canvas.getBoundingClientRect(),found={};
 for(let j=40;j<rect.height-30;j+=8)for(let i=18;i<rect.width-16;i+=8){
  const px=i+rect.left,py=j+rect.top;
  if(document.elementFromPoint(px,py)!==canvas)continue;
  const [a,b]=cam.point(i,j),tile=world.at(a,b),hit=hitFace(faces,(i-cam.sx)/cam.scale,(j-cam.sy)/cam.scale);
  const key=hit?'building':!walkable(a,b,0)?'wall':pedestrianRoadPlace(tile,a,b)||onRoad(tile,a,b)?'road':'blank';
  if(!found[key]&&(!hit||street[hit]?.[2]))found[key]=[px,py,a,b,hit,street[hit]?.[2]]
 }
 return found
};
lab.picked347=()=>[pickingDestination,$('status').textContent,$('travel').open,document.querySelector('[data-civic-destination]')?.parentNode.textContent,waypoint?.name];
lab.entrances347=()=>{
 let n=0,missing=0,changed=0,cities=new Set();
 for(const ward of wards){
  const tile=destinationTile(ward.i,ward.j);
  for(const [id,d] of Object.entries(tile?.stops??{})){
   if(!id.startsWith('road-'))continue;
   const r=mapPickDestination(d[0],d[1],id,false);
   n++;cities.add(ward.city);
   if(!r){missing++;continue}
   if(r.approximate)changed++;
   if(!walkable(...r.point,0)||!r.name.startsWith(d[2]))throw Error('bad door')
  }
 }
 return [n,missing,changed,cities.size]
};
lab.index347=()=>{
 const stats={},bad=[];
 for(const e of destinationEntries()){
  const type=e.key.split(':')[0];
  if(type==='bus')continue;
  const p=e.point();
  const live=resolveMapAccess(e.name,p,{safeArea:type==='area'||type==='center'?publicAreaGround:
   p&&!walkable(p[0],p[1],0)?(a,b)=>world.at(a,b)===world.at(p[0],p[1])&&publicAreaGround(a,b):null});
  const row=stats[type]??=[0,0,0];
  row[0]++;
  if(!live){row[1]++;if(bad.length<6)bad.push([type,e.name,e.key,p?.slice(0,2)])}
  if(live?.approximate)row[2]++
 }
 return [stats,bad]
};
lab.near347=()=>near();
import {surveyFreightApron as survey347} from './city2d-depot-bays.js?v=w63owner2-r347';
lab.depot347=city=>{
 const {i,j,id}=address(city,8),tile=destinationTile(i,j);
 const old=freightPickupCounter(world,id),p=old?.apron??survey347(world,city);
 return p?[p.x-tile.x,p.y-tile.y,Math.round(p.heading/(Math.PI/2)+4)%4,p.access.x-tile.x,p.access.y-tile.y]:null
};
lab.doors350=()=>{
 const faults=[],other=[],stats={cross:0,local:0,east:0,west:0};
 const sample=(line,l,b,pt)=>{
  const fail=e=>faults.push([line.name,l.key,l.from,e]);
  if(!b?.stopped||b.atStop!==l.from||!pt)return fail('missing');
  const right=(pt.y-b.y)*Math.cos(b.angle)-(pt.x-b.x)*Math.sin(b.angle);
  if(!(right>0)||!streetBusStandingPoint(b))return fail('side');
  const allow=(x,y,bodies=[])=>visibleStreetBusBoarding(b,b,x,y,{walkable:(u,v)=>walkable(u,v,0),bodies});
  if(!allow(pt.x,pt.y))return fail('gate');
  if(allow(2*b.x-pt.x,2*b.y-pt.y))return fail('wrong');
  if(allow(pt.x,pt.y,[{x:pt.x,y:pt.y,c:1,s:0,halfWidth:6,halfLength:8,kind:'car'}]))return fail('blocked');
  stats[Math.cos(b.angle)>0?'east':'west']++
 };
 for(const line of cityBuses.list){
  if(!line.id&&!apricotLocal.owns(line.legs[0].key)){other.push([line.name,line.legs[0].key]);continue}
  for(const l of line.legs){
   const t=1800000000000;
   if(cross.owns(l.key)){
    stats.cross++;
    const b=cross.at(world,cross.next(t,l.key,l.from),l.key);
    sample(line,l,b,cross.point(transportStops.get(l.from)))
   }else if(apricotLocal.owns(l.key)){
    let n=0;
    while(apricotLocal.pendingRoute(world,l.key)&&++n<500)apricotLocal.pump(world,{x,y,priority:l.key});
    stats.local++;
    const b=silverTraffic(l.key,apricotLocal.nextArrival(world,t,l.key,l.from));
    sample(line,l,b,transitPlatformPoint(transportStops.get(l.from),'公交'))
   }else other.push([line.name,l.key])
  }
 }
 return [stats,faults.length,faults.slice(0,8),other.slice(0,12)]
};
lab.alight350=()=>{
 const ride=silverRide,dest=transitPlatformPoint(transportStops.get(ride.to),'公交');
 const obstruction={x:dest.x+11,y:dest.y,c:0,s:1,halfLength:20,halfWidth:5};
 const at=ride.arrivalPhase;
 change340(at-1);updateSilverBus(at-1);
 if(ride!==silverRide)throw Error('early');
 roadBodies.push(obstruction);
 change340(at+1);updateSilverBus(at+1);
 if(ride!==silverRide||!readBoardedRide(sessionStorage,testScope)||!busCaption.textContent.includes('站边有车辆'))throw Error('occupied');
 obstruction.level='underpass';
 change340(at+201);updateSilverBus(at+201);
 roadBodies.pop();
 return [!silverRide,Math.hypot(x-dest.x,y-dest.y),readBoardedRide(sessionStorage,testScope)]
};
lab.silver350=()=>{
 const stages=[];getSilverRightRoute();
 for(let i=0;i<500&&silverRightSurvey.state(world)==='validating';i++)silverRightSurvey.pump(world);
 const route=getSilverRightRoute();
 if(!route)return silverRightSurvey.state(world);
 for(const s of route.stations){
  const t=silverRightNextArrival(1800000000000,route,s.name);
  const b=silverRightRunAt(t+1,route),pt=silverRightPlatform(s.name);
  const gate=(x,y)=>visibleStreetBusBoarding(b,b,x,y,{walkable:(a,v)=>walkable(a,v,0)});
  stages.push([s.name,b.atStop,gate(pt.x,pt.y),gate(b.x*2-pt.x,b.y*2-pt.y)])
 }
 return stages
};
import {transitDoorAccess as access350,transitPassengerDoorSides as sides350} from './city2d-vehicles.js?v=w63owner2-r338';
lab.coach350=()=>{
 let passes=0;
 for(const mode of ['公交','大巴']){
  if(String(sides350(mode))!=='1')throw Error(mode);
  for(let i=0;i<64;i++){
   const angle=i*Math.PI/32,c=Math.cos(angle),s=Math.sin(angle);
   const b={mode,bus:true,stopped:true,atStop:'站',x:0,y:0,angle,route:'sample',doorX:36*c-30*s,doorY:36*s+30*c,footX:36*c-44*s,footY:36*s+44*c};
   const allow=bodies=>visibleStreetBusBoarding(b,b,b.footX,b.footY,{walkable:()=>true,bodies});
   if(access350(b,mode,-1)||access350(b,mode,1)?.side!==1||!allow([])||allow([{x:b.footX,y:b.footY,c,s,halfLength:7,halfWidth:6}]))throw Error(mode+i);
   passes++
  }
 }
 for(const m of ['地铁','高铁','有轨电车'])if(sides350(m).length!==2)throw Error(m);
 return passes
};
lab.homes352=()=>wards.map((w,i)=>{
 const a=apartment(i),t=destinationTile(a.i,a.j),l=t?.lots?.find(l=>l.plotId===a.id);
 const r=l&&residentialUnits(l).next().value;
 const p=r&&rentalDoorAccess(t,a.id,(u,v)=>walkable(u,v,0),(u,v)=>pedestrianRoadPlace(world.at(u,v),u,v));
 return [i,r?.room,p?.point,a.id,r?.capacity,l?.use,l?.name]
});
lab.continuity354=()=>{
 const ride=silverRide,original=ride.line,at=ride.arrivalPhase;
 if(boardedBusShouldAlight({ride,phase:at-1,proof:{x,y}}))throw Error('premature proof');
 ride.line={...original,throughTo:ride.from,throughVehicle:'missing-vehicle'};
 change340(at+1);updateSilverBus(at+1);
 if(silverRide!==ride||!busCaption.textContent.includes('核对原班次')||!readBoardedRide(sessionStorage,testScope))throw Error('dropped at intermediate');
 ride.line=original;
 change340(at+201);updateSilverBus(at+201);
 return !silverRide&&!readBoardedRide(sessionStorage,testScope)
};
lab.signal355=()=>{
 const saved=society,orders=dutyOrders,node={x,y,key:'street-test'};
 try{
  let calendar=2700000000000,motion=2000;
  society={...society,npcWorldTime:()=>calendar,trafficTime:()=>motion};
  dutyOrders=[];
  const rule=()=>streetInstruction(node,[]);
  const a=rule();calendar+=100000;const b=rule();
  motion=4000;const c=rule();
  dutyOrders=[{key:node.key,at:calendar-150000,until:calendar+120000,mode:'南北放行'}];
  const d=rule();calendar+=119999;const e=rule();calendar++;
  const f=rule();motion=null;
  return [a,b,c,d,e,f,rule()]
 }finally{society=saved;dutyOrders=orders}
};
lab.stall355=driving=>{
 if(driving){
  const ex=expressLinks().map(l=>tollExercise(l,false)).find(Boolean);
  roadTrip=ex.q;car=true
 }else down.add('KeyD');
 const pos=()=>driving?roadTrip.at:x;
 const a=pos(),t=performance.now();
 last=t-600000;frame(t);
 const b=pos();frame(t+120);
 return [a,b,pos()]
};
