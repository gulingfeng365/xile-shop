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
lab.ferry355=()=>{
 coastService=createCoastFerry(world);
 if(!coastService)throw Error('no route');
 const half=coastService.result.period/2;
 const real=Date.now,log=[];
 let tick=100;
 society.trafficTime=()=>tick;
 Date.now=()=>1700000000000+tick;
 try{
  for(let i=0;i<2;i++){
   const boat=coastService.at(tick);
   [x,y]=boat.pier;
   draw(performance.now());
   if(!boardCoast(tick,null))throw Error('board '+JSON.stringify(coastRendered));
   const at=half*(i+1);
   while(tick<at-1){
    tick=Math.min(at-1,tick+500);
    updateCoastRide();
    if(!coastRide)throw Error('early');
   }
   tick=at+1;
   const target=coastService.at(tick);
   const [a,b]=target.pier;
   roadBodies=[{x:a,y:b,c:1,s:0,halfLength:20,halfWidth:5}];
   updateCoastRide();
   if(!coastRide)throw Error('blocked');
   roadBodies=[];
   updateCoastRide();
   if(coastRide||x!==a||y!==b)throw Error('arrival');
   log.push([boat.atPort,target.atPort,at]);
  }
 }finally{Date.now=real}
 return log
};
import {roadCenter as center356} from './city2d-streets.js?v=w63owner2-r149-pr71';
lab.bend356=(dir,block)=>{
 const [i,j,v]=dir>0?[8349,10885,90]:[10633,10691,605],tile=world.at(i*840+420,originY(j)+300);
 const cx=u=>tile.x+center356(tile,u)-36*dir;
 const spot={x:cx(v),y:tile.y+v,heading:dir*Math.PI/2};
 testMe={caravan:{model:0,plate:'测试356',city:0,purchased:1,rentedUntil:1000000}};
 society={...society,canDrive:n=>n===0,tradeSnapshot:()=>({...state340(),now:2,me:testMe})};
 const title=registeredTitle(0);
 registeredParked={...title,spot,scope:testScope};
 x=spot.x-36*dir;y=spot.y;roadBodies=[];roadWalkers=[];
 waypoint={...spot,depotKey:title.key,pickup:true};
 setCar(true);
 if(!car||drivingRegistered!==title.key)throw Error('door '+JSON.stringify([spot,x,y,title]));
 const u=v+dir*154;
 if(block)roadBodies.push({x:cx(u),y:tile.y+u,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',level:'surface'});
 const h=spot.heading+Math.PI/90;
 stick=[Math.cos(h),Math.sin(h)];
 let peak=0,err=0,off=0,steps=0;
 for(;steps<300&&dir*(y-spot.y)<278;steps++){
  update(.016);
  peak=Math.max(peak,Math.abs(bodyYaw-heading));
  err=Math.max(err,Math.abs(x-cx(y-tile.y)));
  if(driveSurface(tile,x,y)!=='paved')off++;
  if(steps>10&&!throttle)break
 }
 draw(performance.now());
 return {dir,block,model:cars[0][0],steps,peak,err,off,travel:dir*(y-spot.y),bend:tile.place?.bend}
};
lab.world356=()=>world;
lab.resume356=resumeAmbientGround;
import {spines as spines356} from './city2d-network.js?v=w63owner2-r149-pr71';
import {streetDriveBoxes as boxes356} from './city2d-drive-ground.js?v=w63owner2-r149-pr71';
lab.ramp356=(vertical,d,block)=>{
 let tile;
 outer:for(const s of spines356)for(let j=s.top;j<s.top+60;j++){
  const t=world.at(s.i*840+420,originY(j)+300);
  if(t?.network?.tunnel){tile=t;break outer}
 }
 const u=tile.x+420,v=tile.y+rail.mid;
 x=u+d*(vertical?-108:-380);y=v+d*(vertical?-400:188);
 bodyYaw=heading=vertical?d*Math.PI/2:d===1?0:Math.PI;
 car=true;roadBodies=[];roadWalkers=[];throttle=100;toggleRamp();down.add('KeyW');
 const plan=rampPlan(tile,x,y,heading);
 if(!plan)throw Error('missing ramp');
 if(block){const [a,b]=rampPoint(plan,plan.lead+plan.radius);roadBodies.push({x:a,y:b,c:1,s:0,halfLength:7,halfWidth:7,kind:"pedestrian",level:"surface"})}
 let err=0,delta=0,n=0;
 for(;n<420&&planned;n++){
  const prior=bodyYaw;
  update(.02);
  const [a,b]=rampPoint(plan,ramp?.distance??plan.length);
  err=Math.max(err,Math.hypot(x-a,y-b));
  delta=Math.max(delta,Math.abs(Math.atan2(Math.sin(bodyYaw-prior),Math.cos(bodyYaw-prior))))
 }
 return {near:boxes356(tile).filter(([a,b,w,h])=>Math.abs(tile.x+a+w/2-x)<70+w/2&&Math.abs(tile.y+b+h/2-y)<70+h/2),spot:[x-tile.x,y-tile.y],u,v,n,err,delta,heading,phase:canvas.dataset.ramp,throttle}
};
import {avenues as avenues356} from './city2d-corridors.js?v=w63owner2-r149-pr71';
lab.sweep356=()=>{
 let count=0,bad=[],cities=new Set();
 for(const s of spines356){
  const j=avenues356.find(a=>a.city===s.city&&!a.tram)?.j;
  if(!Number.isFinite(j))continue;
  const tile=world.at(s.i*840+420,originY(j)+300);
  if(!tile?.network?.tunnel)continue;
  cities.add(s.city);
  install356(tile);
  for(const d of [1,-1])for(const vertical of [true,false]){
   const plan=rampPlan(tile,tile.x+420+d*(vertical?-108:-380),tile.y+360+d*(vertical?-400:188),vertical?d*Math.PI/2:d===1?0:Math.PI);
   if(!plan)throw Error('plan');
   count++;
   let [a,b]=rampPoint(plan,0);
   for(let i=1;i<plan.length+1;i++){
    const [x,y]=rampPoint(plan,Math.min(i,plan.length));
    if(!clearDriveHull(world,[54,20],x,y,Math.atan2(y-b,x-a))){
     bad.push([s.city,s.i,j,d,vertical,Math.round(x-tile.x),Math.round(y-tile.y)]);break
    }
    a=x;b=y
   }
  }
 }
 return [count,cities.size,bad.length,bad.slice(0,5)]
};
import {installStreetLights as install356} from './city2d-streets.js?v=w63owner2-r149-pr71';
lab.cruise356=()=>{
 let routes=0,bends=0,maxAngle=0,maxGap=0;
 for(const l of expressLinks()){
  const q=motorway(...seats[l.from].center.map(n=>n*24000),l.to,{surveyOnly:true,expressId:l.id});
  if(!q)continue;
  routes++;
  for(let i=0;i<500;i++){
   const at=i*q.length/500,p=q.point(at),b=q.point(at+q.length/500);
   const turn=Math.atan2(Math.sin(b.heading-p.heading),Math.cos(b.heading-p.heading));
   if(Math.abs(turn)<.003||q.gates.some(g=>g.at>=at&&g.at<=at+q.length/500+1000))continue;
   let lo=at,hi=at+q.length/500;
   while(hi-lo>1){
    let mid=(lo+hi)/2;
    if(Math.abs(q.point(mid).heading-p.heading)<.0001)lo=mid;else hi=mid
   }
   q.gates=q.gates.filter(g=>g.at>=at);q.at=lo;q.speed=410;q.cruise=true;
   let prev=q.point(q.at,q.side);
   for(let k=0;k<60;k++){
    const step=driveRoad(q,.02,false,0,false,false,660,410),now=q.point(q.at,q.side);
    const d=now.heading-prev.heading;
    maxAngle=Math.max(maxAngle,Math.abs(Math.atan2(Math.sin(d),Math.cos(d))));
    maxGap=Math.max(maxGap,Math.hypot(now.x-prev.x,now.y-prev.y));
    if(step.heading!==now.heading||!step.delta)throw Error('cruise');
    prev=now
   }
   bends++;break
  }
 }
 return {routes,bends,maxAngle,maxGap}
};
import {surveyLine as survey357,cityRunAt as bus357} from './city2d-apricot-network.js?v=w63owner2-r357';
lab.audit357=()=>{
 let cache=new Map(),turns=0,err=0,maxStep=0,runs=0,curves=0,peak=0,doorSpeed=0,nearHold=Infinity;
 for(const line of apricotLines){
  let work=survey357(world,line,cache),q;do q=work.next();while(!q.done);
  if(!q.value)throw Error(line.name);
  const table=q.value;
  for(const run of table.runs){
   runs++;
   const {leg,dir,holds}=run;
   const base=table.policy.period+table.policy.offset;
   const opening=base+run.open,closing=base+run.close,due=base+run.arrival;
   const at=t=>bus357(table,t);
   const open=at(opening+1),closed=at(closing+1),arrive=at(due+1);
   if(!open.stopped||open.atStop!==run.from||closed.stopped||at(closing-1).atStop!==run.from||open.nextStop!==run.to||Math.abs(open.arrivalPhase-due)>.01||at(due-1).stopped||Math.hypot(at(due-1).x-arrive.x,at(due-1).y-arrive.y)>.02||closing-opening<7000)throw Error(JSON.stringify([run.from,run.to,open.atStop,closed.stopped,at(due-1).stopped,at(due+1).atStop,closing-opening]));
   for(let k=0;k<holds.length;k+=2)nearHold=Math.min(nearHold,holds[k]-9000,leg.travel+9000-holds[k]);
   for(const t of [base+run.close,base+run.arrival-20]){
    const a=bus357(table,t),b=bus357(table,t+19.99);
    doorSpeed=Math.max(doorSpeed,Math.hypot(b.x-a.x,b.y-a.y)*150/19.99);
   }
   let last;
   for(let t=base+run.close;t<base+run.arrival;t+=100){
    const b=bus357(table,t);
    if(last){
     const dx=b.x-last.x,dy=b.y-last.y,len=Math.hypot(dx,dy);
     if(len>1){
      const change=Math.atan2(Math.sin(b.angle-last.angle),Math.cos(b.angle-last.angle));
      const diff=Math.atan2(dy,dx)-last.angle-change/2;
      if(Math.abs(change)>.02)curves++;
      err=Math.max(err,Math.abs(Math.atan2(Math.sin(diff),Math.cos(diff))));
      maxStep=Math.max(maxStep,len);
      peak=Math.max(peak,Math.abs(change))
     }
    }
    last=b
   }
  }
 }
 return {runs,curves,err,peak,maxStep,doorSpeed,nearHold}
};
lab.migrate357=()=>{
 const ride=silverRide,due=ride.arrivalPhase;
 ride.arrivalPhase-=1000;
 change340(due-500);updateSilverBus(due-500);
 if(ride!==silverRide||ride.arrivalPhase!==due)throw Error('old trip lost or early');
 apricotLocal.reconcile(world,ride);
 if(ride.arrivalPhase!==due)throw Error('duplicate correction');
 change340(due+1);updateSilverBus(due+1);
 return !silverRide
};
lab.fields359=()=>{
 const fields=new Map(),cities=new Set(),kinds=new Set(),stages=[],seen=new Set();
 let count=0;
 for(const area of villages){
  const t=world.at(area.i*840+420,originY(area.j)+300);
  if(!t?.place?.area?.village||fieldPhase(t,0)===null)continue;
  count++;cities.add(area.city);kinds.add(t.landscape?.kind??'local');
  const crop=t.landscape?.crop??'小麦';
  fields.set(crop,t)
 }
 const out=document.createElement('canvas');out.width=1100;out.height=fields.size*138;
 const g=out.getContext('2d');
 let i=0;
 for(const [name,t] of fields){
  const lot=t.lots.find(l=>!l.use&&!l.tower);
  const hashes=new Set();
  for(let j=0;j<5;j++){
   let time=0;
   while(fieldPhase(t,time)!==j&&time<4000000)time+=10000;
   if(time>=4000000)throw Error('phase '+j);
   const b=blockArt(t,false,1,fieldPhase(t,time));
   g.drawImage(b,lot.u-110,lot.v-125,220,138,j*220,i*138,220,138);
   const data=g.getImageData(j*220,i*138,220,138).data;
   hashes.add(data.reduce((a,n)=>(a*31+n)>>>0,0));
  }
  stages.push([name,hashes.size]);i++
 }
 const t=fields.values().next().value,lot=t.lots.find(l=>!l.use&&!l.tower);
 x=t.x+lot.u;y=t.y+lot.v-35;
 let m=0;
 society.npcWorldTime=()=>m;
 lab.grow359=ms=>{m=ms;draw(performance.now());refresh();return [(angle()?grounds:cache).get(t.key)?.fieldPhase,fieldPhase(t,ms),fieldCaption(t)]};
 return {count,cities:cities.size,kinds:[...kinds],stages,preview:out.toDataURL()}
};
lab.ponds359=()=>{
 const list=[],scenes={},uses=new Set(),seen=new Set();
 for(const area of wards){
  const t=world.at(area.i*840+420,originY(area.j)+300);
  if(t?.water){
   list.push([area.city,area.n]);
   const b=blockArt(t,false,1),[u,v]=t.water;
   const data=b.getContext('2d').getImageData(u-100,v-65,200,130).data;
   seen.add(data.reduce((a,n)=>(a*31+n)>>>0,0))
  }
  if(t?.scenery)scenes[t.scenery]=(scenes[t.scenery]||0)+1;
  for(const lot of t?.lots??[])if(lot.use)uses.add(lot.use)
 }
 return [list,seen.size,scenes,[...uses]]
};
