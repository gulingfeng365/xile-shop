import {placeBlock,coreX,coreY,streetMotionMs} from './city2d-grid.js';
import {localLane} from './city2d-grid.js';
import {expansion} from './city2d-cities.js';
// One cross-section shared by vehicle centres, ballast, boarding and collision.
export const express=Object.freeze({half:8+3*localLane,lanes:[.5,1.5,2.5].map(k=>8+k*localLane)});
export const rail=Object.freeze({mid:360,offset:50,platform:86,inner:96+localLane/2,outer:96+1.5*localLane,half:96+2*localLane,clear:96});
export const pavement=(tram,d)=>rail.mid+d*((tram?rail:express).half+19);
export const railY=d=>rail.mid+rail.offset*d;
export const laneOffset=(tram,mix)=>localLane/2+mix*((tram?rail.inner:express.lanes[1])-localLane/2);
// The selected rows avoid the original road, residential lease entrances and
// business frontage reservations. Every line is a contiguous strip of blocks.
const plans=[
 [60,3,-10,'杏林大道','文昌快速路','喜乐市政厅','杏林广场 南书馆 学府东门 白塔巷 清河西岸 柳荫里 东城体育场 喜乐东站'],
 [360,171,162,'海港大道','临海货运路','云埠码头','海港会展中心 海关街 白沙湾 红仓库 铁路公园 灯塔路 客轮码头 云埠总站'],
 [175,78,94,'松溪大道','环湖公路','松泽湖畔','松溪花园 茶市口 林业大学 白鹭洲 水杉公园 牧场路 山麓村 松泽温泉']
].map(([i,j,k,...rest],city)=>[...placeBlock(city,i,j),placeBlock(city,i,k)[1],...rest]);
for(const q of expansion){
 const base=q.name.slice(0,-1);
 const stops=['广场','剧院','学院','花园','西街','东门','体育场','东站'].map(n=>base+n).join(' ');
 plans.push([q.left,q.top+q.tram,q.top+q.bypassRow,q.road,q.bypass,q.name,stops])
}
export const railways=[],avenues=[],stations=[];
for(const [city,[left,j,fast,road,express,hub,locations]] of plans.entries()){
 const old=locations.split(' '),extra=expansion[city-3];
 const infill=extra?['文苑','北园','桥头','大道','中街','长廊','书店','文化园','小剧院','展馆','小街','集市','步道','东广场'].map(n=>extra.name.slice(0,-1)+n):[
  '杏林书院 梧桐园 朱雀台 文庙南 白塔公园 美术馆 柳堤 清河桥 杏林剧院 文化街 运动公园 东城展馆 站前里 喜乐东广场',
  '海港公园 远洋街 灯船码头 海风里 旧港仓库 红砖厂 滨江剧院 白沙南 铁路新村 信号楼 灯塔公园 轮渡街 临港路 航运大厦',
  '松溪北门 茶岭路 茶市东 森林书屋 植物园 鹿鸣桥 白鹭洲东 湖滨公园 牧场西 松林路 山麓茶园 芦汀渡口 温泉街 汤泉广场'
 ][city].split(' ');
 const names=old.flatMap((name,n)=>[name,...infill.slice(n*2,n*2+2)]);
 const line=names.map((name,n)=>({name,city,i:left+4+3*n,j,index:n,rail:true,road}));
 stations.push(...line);
 const avenue={city,left,j,road,stops:line,express:line.filter(s=>s.index%3===0),tram:true};
 const bypass={city,left,j:fast,road:express,stops:[],tram:false};
 avenues.push(avenue,bypass);
 railways.push({mode:'有轨电车',name:extra?extra.road+' T'+(city+1):['杏林 T1','海港 T2','松溪 T3'][city],path:names,color:extra?.color??['#bd5236','#176f77','#468052'][city],seconds:4,railCity:city},
   {mode:'地铁',name:extra?extra.name+' 1 号线':['喜乐 3 号线','云埠 1 号线','松泽 1 号线'][city],path:[hub,...names],color:extra?.color??['#447b93','#9d543a','#466d61'][city],seconds:3,railCity:city})
}
export function corridor(i,j){
 const route=avenues.find(q=>j===q.j&&i>=q.left&&i<q.left+72);
 if(!route)return null;
 const n=i-route.left;
 return {...route,n,station:route.stops.find(s=>s.i===i),bridge:n>0&&n<71&&(route.tram?n%3===1:n%2===0),edge:n===0?-1:n===71?1:0}
}
export function shapeAvenue(tile,i,j,road,interchange=false,spine=false){
 const {station,tram,bridge}=road;
 tile.avenue=road;tile.area=road.road;
 tile.trees=[];tile.boxes=[];delete tile.water;
 const add=(id,u,v,name,action,box)=>{
  tile.stops[id]=[u+tile.x,v+tile.y,name,action,[tile.x+box[0],tile.y+box[1],box[2],box[3]]]
 };
 for(const k of Object.keys(tile.stops))delete tile.stops[k];
 for(const [n,lot] of tile.lots.entries()){
  lot.u=spine?(n%2?714:126):(n%2?636:174);lot.v=n<2?74:700;lot.footprint=n<2?74:68;
  // These parcels are re-centred independently of the curved local streets.
  lot.w=Math.min(lot.w,2*(Math.abs(lot.u-420)-(spine?2:1)*localLane-11));
  lot.h=Math.min(lot.h,n<2?136:68);
  const {u,v,w,h}=lot;
  if(lot.use){
   // The south-side parcel ends before the footbridge landing. Use
   // that footprint for both the solid wall and the rotating camera.
   const depth=lot.footprint??h+40;
   const box=[u-w/2-9,v-depth,w+18,depth+7];
   tile.boxes.push(box);
   add(lot.plotId,u,v+(n<2?30:18),lot.name,'进入'+lot.name,box)
  }
  for(const side of [-1,1]){
   if(interchange)continue;
   const x=u+side*148,y=v-42;
   if(x<14||x>826)continue;
   tile.trees.push([x,y,(n+side+1)%3]);tile.boxes.push([x-11,y-12,22,16])
  }
 }
 const id=tile.key;
 const north=pavement(tram,-1),south=pavement(tram,1);
 const bus=interchange?668:spine?234:308;
 add('stop'+id,bus,north,station?.name||'公交站','查看公交站牌',[bus-38,north-58,73,45]);
 if(bridge){
  add('skyN-'+id,82,north,'天桥北梯','过天桥到南侧',[64,north-74,171,89]);
  add('skyS-'+id,82,south,'天桥南梯','过天桥到北侧',[64,south-68,171,89])
 }
 if(station){
  add('tram-'+id,spine?604:562,north,'有轨电车','在'+station.name+'乘电车',[spine?572:530,north-60,62,59]);
  add('metro-'+id,747,north,'地铁入口','进入'+station.name+'地铁站',[696,north-67,107,59])
 }
}
// Progressive tapers make the arterial join its two-lane continuation.
export function section(road,u){
 const t=road.edge?Math.max(0,Math.min(1,(road.edge<0?u:840-u)/360)):1;
 const f=t*t*(3-2*t);
 return {mid:440+(rail.mid-440)*f,half:localLane+((road.tram?rail.half:express.half)-localLane)*f,mix:f}
}
export function railClock(t,dir=1){
 const seconds=streetMotionMs(t)/1000+(dir<0?7:0);
 const phase=((seconds%16)+16)%16;
 return {phase,cycle:Math.floor(seconds/16),waiting:phase<4,next:phase<4?0:Math.ceil(16-phase)}
}

// 2号线首开两站。时间源是正式世界；线路没有单独启动时间。
export const metro2Name='喜乐 2 号线';
export const metro2Stops=Object.freeze(['银杏路','喜乐市政厅']);
export const metro2Gate=Object.freeze({x:420,y:220,radius:29});
// Formal station centres are 2.103 km apart (24,000 world units/km).
// 150 physical seconds gives a mean running speed of about 50.5 km/h.
// A 20 s station dwell allows real clients time to confirm actual doors.
export const metro2LegacyRun=250000,metro2PhysicalRun=7500000,metro2Dwell=200000,metro2Run=metro2LegacyRun;
// Old accepted 5-second journeys retain their saved arrival anchor.
// A new service ID cannot alias a legacy timetable cycle even if due matches.
export function metro2JourneyDuration(journey){
 if(!journey||!metro2Link(journey.from,journey.to)||
  !Number.isSafeInteger(journey.depart)||journey.depart<0||!Number.isSafeInteger(journey.until))return null;
 const duration=journey.until-journey.depart;
 return duration===metro2LegacyRun||duration===metro2PhysicalRun?duration:null;
}
export const metro2Cycle=2*(metro2Dwell+metro2Run);
export function metro2Link(from,to){
 return metro2Stops.includes(from)&&metro2Stops.includes(to)&&from!==to
}
// Confirmed timetable arguments are legacy-normalized physical ticks;
// do not feed display calendar or the current world rate to this adapter.
export function metro2SampleAtMotion(phaseMs){
 return Number.isFinite(phaseMs)&&phaseMs>=0?metro2Sample(phaseMs*50):null;
}
export function metro2Sample(now){
 if(!Number.isFinite(now)||now<0)return null;
 const start=Math.floor(now/metro2Cycle)*metro2Cycle;
 const local=now-start,leg=metro2Dwell+metro2Run,n=local<leg?0:1;
 const due=start+n*leg,elapsed=now-due,from=metro2Stops[n],to=metro2Stops[1-n];
 const depart=due+metro2Dwell,until=depart+metro2Run;
 const doors=Math.max(0,Math.min(1,elapsed/25000,(metro2Dwell-elapsed)/25000));
 return {id:metro2Name+':'+due,from,to,due,depart,until,docked:elapsed<metro2Dwell,doors,
   fraction:Math.max(0,Math.min(1,(now-depart)/metro2Run))};
}
// Call only after world.expand has installed the national collision bounds.
export function installSilverMetro2Entrance(world,station,crossable){
 const tile=world?.at(coreX,coreY),x=coreX+565,y=coreY+204;
 if(tile?.key!==0||station?.name!==metro2Stops[0]||!crossable(x,y))return null;
 tile.subway={...station,city:0};
 return tile.stops['metro-0']=[x,y,'银杏路地铁站','进站乘地铁',[x-19,y-12,38,24]]
}
export function metro2Platform(station,now){
 const state=metro2Sample(now);
 if(!state||!metro2Stops.includes(station))return null;
 const f=state.fraction,origin=station===state.from;
 const direction=state.from===metro2Stops[0]?1:-1;
 return {state,direction,doors:origin?state.doors:0,offset:direction*(origin?f*f*2400:-(1-f)*(1-f)*2400)||0,
  next:origin?metro2Cycle+state.due-now:state.until-now};
}

// Only the existing signed 2-line segment: exterior walking connections
// on both ends are required; a station name alone is never access proof.
export function metro2AutoJourney({from,to,modes,gate,walk,longWalk}){
 if(!modes?.has('地铁')||![from?.x,from?.y,to?.x,to?.y].every(Number.isFinite)||
    typeof gate!=='function'||typeof walk!=='function')return null;
 let best=null;
 const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 for(const src of metro2Stops){
  const dst=metro2Stops.find(other=>other!==src),start=gate(src),end=gate(dst);
  if(!start||!end)continue;
  const a=gap(from,start),b=gap(end,to);
  if(!Number.isFinite(a+b)||a+b>=gap(from,to))continue;
  const access=walk(from,start);
  const accessProof=!Number.isFinite(access)||access>1700?longWalk?.(from,start):null;
  const walkedAccess=Number.isFinite(access)&&access<=1700?access:accessProof?.distance;
  if(!Number.isFinite(walkedAccess)||walkedAccess<a-1e-6)continue;
  const proof=b>1700?longWalk?.(end,to):null;
  const exit=proof?.points?.length?proof.distance:walk(end,to);
  if(!Number.isFinite(exit)||exit<b-1e-6||(b>1700&&!proof?.points?.length)||walkedAccess+exit>=gap(from,to))continue;
  if(!best||walkedAccess+exit<best.score)best={kind:'metro2',from:src,to:dst,gate:start,longEgress:!!proof,score:walkedAccess+exit};
 }
 return best
}

// This tab remembers route intent, never a seat, position or arrival.
// The caller must have already resumed a server-confirmed metro journey.
const metroWalkKey='xile.world63.metro-walk.v1';
function metroWalkIdentity(scope,me){
 const ride=me?.metro2Journey;
 if(!/^[a-f0-9]{64}$/.test(scope??'')||!ride||ride.generation!==(me.generation??0)||
    !metro2Link(ride.from,ride.to)||typeof ride.id!=='string'||!ride.id)return null;
 return JSON.stringify([scope,ride.generation,ride.id,ride.from,ride.to]);
}
export function clearMetroWalk(storage){
 try{storage().removeItem(metroWalkKey)}catch{}
}
// Copy only the identifiers used to look up live bus lines. The planner
// permits six boardings in all, including the currently accepted metro.
function remainingBuses(legs){
 if(!Array.isArray(legs)||!legs.length||legs.length>5)return null;
 const result=[],seen=new Set();
 for(const leg of legs){
  const {from,to,line}=leg??{};
  if(line?.mode!=='公交'||from===to||seen.has(line.route)||
     ![from,to,line.route,line.name].every(v=>typeof v==='string'&&v.trim()&&v.length<=160))return null;
  seen.add(line.route);
  result.push({from,to,line:{mode:'公交',route:line.route,name:line.name}});
 }
 return result;
}
export function rememberMetroWalk(storage,me,trip){
 clearMetroWalk(storage);
 const key=metroWalkIdentity(trip.scope,me),ride=me?.metro2Journey;
 if(!key||trip.service!==ride.id||trip.from!==ride.from||trip.to!==ride.to||
    trip.state!=='metro-riding')return;
 let buses;
 if(trip.legs!=null){
  if(!Array.isArray(trip.legs)||!Number.isInteger(trip.index)||trip.index<1||trip.index>trip.legs.length)return;
  if(trip.index<trip.legs.length){
   buses=remainingBuses(trip.legs.slice(trip.index));
   if(!buses)return;
  }
 }
 const {name,x,y}=trip.destination;
 try{storage().setItem(metroWalkKey,JSON.stringify({key,name,x,y,buses}))}catch{}
}
export function resumeMetroWalk(storage,scope,me){
 const key=metroWalkIdentity(scope,me);
 if(!key)return null;
 try{
  const saved=JSON.parse(storage().getItem(metroWalkKey));
  if(saved?.key!==key||typeof saved.name!=='string'||!saved.name||saved.name.length>160||
     !Number.isFinite(saved.x)||!Number.isFinite(saved.y))return null;
  const legs=saved.buses===undefined?undefined:remainingBuses(saved.buses);
  if(legs===null)return null;
  const {id,from,to}=me.metro2Journey;
  return {metro:true,state:'metro-riding',service:id,scope,from,to,
   ...(legs?{legs,index:0}:{}),
   destination:{name:saved.name,x:saved.x,y:saved.y}};
 }catch{return null}
}

// A pending platform wait is a one-shot instruction, never a train ticket.
const platformKey='xile.world63.metro-platform.v1';
function platformIdentity(scope,pose,me){
 if(!/^[a-f0-9]{64}$/.test(scope??'')||!me||me.metro2Journey||me.ride||me.tram||me.incident||
    me.railJourney||pose?.scene!=='indoor'||pose.floor!==1||!/^metro-\d+$/.test(pose.locationId)||
    ![pose.x,pose.y,pose.at].every(Number.isFinite)||
    Math.hypot(pose.x-metro2Gate.x,pose.y-metro2Gate.y)>=metro2Gate.radius)return null;
 return JSON.stringify([scope,me.generation??0,pose.locationId,pose.at,pose.x,pose.y]);
}
export function savePlatformWait(storage,scope,pose,me,trip){
 try{
  storage().removeItem(platformKey);
  const key=platformIdentity(scope,pose,me);
  if(!key||trip?.scope!==scope||trip.state!=='metro-platform'||!metro2Link(trip.from,trip.to)||
     !Number.isInteger(trip.index)||!Array.isArray(trip.legs)||trip.index<1||trip.index>trip.legs.length)return;
  const left=trip.legs.slice(trip.index),buses=left.length?remainingBuses(left):undefined;
  if(buses===null)return;
  const {x,y,name}=trip.destination;
  storage().setItem(platformKey,JSON.stringify({key,from:trip.from,to:trip.to,x,y,name,buses}));
 }catch{}
}
export function takePlatformWait(storage,scope,pose,me){
 try{
  const raw=storage().getItem(platformKey);
  storage().removeItem(platformKey);
  const key=platformIdentity(scope,pose,me),p=JSON.parse(raw);
  if(!key||p?.key!==key||!metro2Link(p.from,p.to)||typeof p.name!=='string'||!p.name.trim()||p.name.length>160||
     ![p.x,p.y].every(Number.isFinite))return null;
  const buses=p.buses===undefined?[]:remainingBuses(p.buses);
  if(!buses)return null;
  const {from,to,x,y,name}=p;
  return {scope,metro:true,from,to,state:'metro-platform',index:1,destination:{x,y,name},
   legs:[{from,to,line:{mode:'地铁'}},...buses]};
 }catch{return null}
}
