import {railPosition,durationText} from './city2d-rail-time.js';
import {expressJourney,confirmedContinuation,dwellMs} from './city2d-rail-express.js';
import {showExpressGate} from './city2d-rail-timetable.js';
import {expressPicker} from './city2d-rail-express-panel.js';
import {g102LuggageCarrying,g102LuggageCooldown,g102NearbyRack,g102NearbyWindow,isG102CabinLeg} from './city2d-g102-cabin.js';
import {metro2Name,metro2Stops,metro2Link,metro2SampleAtMotion,metro2JourneyDuration} from './city2d-corridors.js';
import {atG102JourneyNeighbor,g102RestSeat,atG102RestSeat,railwayPassage,railwayElapsed,legacyRailArrival,railCameraControls} from './city2d-rail-resume.js';
import {silverBusStops} from './city2d-traffic-clock.js';
import {placeBlock} from './city2d-grid.js';
import {transitVehicle,transitSize} from './city2d-vehicles.js';
import {aircraft,confirmedFlight,flightPlan,pilot} from './city2d-aviation.js';
import {travelKm} from './city2d-nation.js';
import {national,kilometres,kmh} from './city2d-grid.js';
import {distanceScene,consist} from './city2d-terminal.js';
import {trainPosition} from './city2d-alignment.js';
import {terminals,connections,railAxes} from './city2d-hubs.js';
import {catalog,groups,workingKits} from './city2d-catalog.js';
import {spines} from './city2d-network.js';
import {railways,stations,avenues,railClock} from './city2d-corridors.js';
import {specialPermit,quoteCar,yuan,liveries,liveryFor,modelGroup,fleet,paintNames,paintFor,stockPaint,colors} from './city2d-fleet.js';
import {wards,villages} from './city2d-atlas.js';
import {cityNames as towns,capitals,expansion} from './city2d-cities.js';
import {districts} from './city2d-roam.js';
import {width,originY,column,row} from './city2d-region.js';
import {vehicleScene} from './city2d-art.js';

export const cars=fleet;
export {colors};
export const stops=new Map([...districts,['大学路',...placeBlock(0,1,0)],['东湖花市',...placeBlock(0,0,1)],['喜乐市政厅',...placeBlock(0,60,4)],
 ['喜乐大学城',...placeBlock(0,61,4)],['松泽湖畔',...placeBlock(2,210,81)],['云埠码头',...placeBlock(1,424,174)]].map(([name,i,j])=>[name,{name,i,j}]));
export const lines=[
 ['公交','银杏 1 路','#24795f',3,'银杏路 大学路 湖畔公园 东湖花市'],
 ['地铁','喜乐 2 号线','#ba5341',4,'湖畔公园 银杏路 喜乐市政厅 喜乐大学城 风车原'],
 ['城际','南北纵贯线','#336988',6,'北辰港 雪杉岭 白桦镇 银杏路 茶山驿 花田镇 椰风港'],
 ['城际','三城快线','#336988',5,'银杏路 喜乐市政厅 松泽湖畔 云埠码头 南湾港'],
 ['大巴','北境山线','#9c642e',6,'白桦镇 霜河城 冰镜湾 云顶牧场 长桥港'],
 ['大巴','青松山线','#9c642e',5,'风车原 青松岭 松泽湖畔 红枫谷 星野城'],
 ['城际','东西干线','#336988',6,'星野城 向阳农场 云港市 杏仁镇 东海岸'],
 ['大巴','南岭专线','#9c642e',6,'茶山驿 南湖城 稻香原 青竹谷 珊瑚湾'],
 ['渡轮','南海航线','#226f80',7,'云埠码头 南湾港 椰风港 珊瑚湾 东海岸'],
 ['渡轮','北海航线','#226f80',7,'北辰港 冰镜湾 长桥港']
].map(([mode,name,color,seconds,path])=>({mode,name,color,seconds,path:path.split(' ')}));
for(const station of [...capitals,...stations,...terminals])stops.set(station.name,station);
lines.push(...railways,...connections);
const feeds=new Map(),routes=new Map();
for(const area of [...wards,...villages]){
 const {name,hub,city,village}=area;
 const line={mode:village?'大巴':'公交',name:name+(village?'乡村客运':'社区接驳'),
  color:village?'#925f3a':'#22765c',seconds:village?6:3,path:[hub,name],city};
 stops.set(name,area);lines.push(line);
 if(village)feeds.set(name,line)
}
// A 4-block grid uses the actual green signs at existing curb stops. Keep
// special addresses such as the university, ports and tram platforms intact.
const occupied=new Map([...stops.values()].map(s=>[s.i+','+s.j,s]));
const compass=['西北','北','东北','西','东','西南','南','东南'];
for(const {name,i,j,city} of wards){
 let k=0;
 for(const dy of [-4,0,4])for(const dx of [-4,0,4]){
  if(!dx&&!dy)continue;
  if(national&&city===0&&name==='杏花北苑'&&(typeof document==='undefined'||document.body?.hasAttribute('data-world63-owner-play')))continue;
  const label=name+compass[k++]+'站',key=(i+dx)+','+(j+dy);
  if(occupied.has(key))continue;
  const stop={name:label,i:i+dx,j:j+dy,city};
  const bus={mode:'公交',name:name+' '+k+' 路',city,seconds:3,color:'#25836c',path:[name,label]};
  stops.set(label,stop);lines.push(bus);occupied.set(key,stop);feeds.set(label,bus)
 }
}
// A graph edge is no evidence that a vehicle and its doors are connected.
// Dedicated station modes retain their existing hall/platform/boarding gate.
// This says nothing about a connection onto a second service.
export function officialFirstGatedRun(legs){
 const lead=legs?.[0],mode=lead?.line?.mode;
 // A mapped XL route has no approved scheduled civilian passenger supply.
 // The paid charter opens separately at the real airport gate.
 if(!['高铁','普通铁路','地铁','有轨电车'].includes(mode)||!stops.has(lead.from)||!stops.has(lead.to)||
    !lines.includes(lead.line)||!lead.line.path.includes(lead.from)||!lead.line.path.includes(lead.to))return [];
 if(['高铁','普通铁路'].includes(mode)&&stops.get(lead.from).mode!=='高铁')return [];
 if(lead.line.name===metro2Name)return metro2Link(lead.from,lead.to)?[lead]:[];
 const retained=[lead];
 for(const next of legs.slice(1)){
  const previous=retained.at(-1);
  if(transfersAtArrival(previous,next))break;
  retained.push(next);
 }
 return retained;
}
// Keep directory deduplication separate from the trip graph and boarding checks.
const groundDirectoryModes=new Set(['公交','大巴','城际']);
const directionIdentity=(line,from,to)=>JSON.stringify([line.mode,line.name,from,to]);
export function transitServiceDirectory(live,catalogue){
 const directions=new Map(),byDirection=new Set();
 for(const leg of live){
  const {line,from,to}=leg,base=directionIdentity(line,from,to);
  const route=line.route??'';
  if(!directions.has(base))directions.set(base,new Map());
  const entries=directions.get(base);
  if(route)entries.delete('');
  if(route||entries.size===0)if(!entries.has(route))entries.set(route,leg);
  byDirection.add(base);
 }
 const operating=[...directions.values()].flatMap(g=>[...g.values()]);
 const rows=new Set(),planned=[];
 for(const line of catalogue){
  if(!groundDirectoryModes.has(line.mode)||line.path.length<2)continue;
  const reversed=line.path.slice().reverse();
  const key=JSON.stringify([line.mode,line.name,line.route??'',JSON.stringify(line.path)<JSON.stringify(reversed)?line.path:reversed]);
  if(rows.has(key))continue;
  rows.add(key);
  const remaining=[];
  for(let i=1;i<line.path.length;i++)for(const [from,to] of [[line.path[i-1],line.path[i]],[line.path[i],line.path[i-1]]]){
   const base=directionIdentity(line,from,to);
   if(!byDirection.has(base)||line.route&&!directions.get(base)?.has(line.route))remaining.push({from,to});
  }
  if(remaining.length)planned.push({line,remaining});
 }
 return {operating,planned}
}
export function officialTransitPresentation(legs,serves,liveLegs){
 const operating=Array.isArray(liveLegs)?liveLegs.filter(leg=>leg?.line?.mode==='公交'&&leg.from!==leg.to&&
  stops.has(leg.from)&&stops.has(leg.to)&&leg.line.path?.[0]!==undefined&&leg.line.path.includes(leg.from)&&
  leg.line.path.includes(leg.to)&&serves(leg)):silverBusStops.flatMap((from,i)=>{
  const to=silverBusStops[1-i],line=lines.find(l=>l.name==='银杏 1 路'),leg={line,from,to};
  return line&&serves(leg)?[leg]:[];
 });
 const unsupportedAir=(legs??[]).findIndex(l=>l.line?.mode==='航空');
 const visible=unsupportedAir<0?(legs??[]):legs.slice(0,unsupportedAir);
 const itinerary=visible.map(leg=>({leg,operating:serves(leg)}));
 const first=itinerary[0]?.operating?itinerary[0].leg:null;
 // The only current adapter can start an individual physical bus leg.
 // A second leg is never auto-connected merely because a station name matches.
 return {operating,itinerary,first,gated:officialFirstGatedRun(visible),
  airUnavailable:unsupportedAir>=0,wholeTrip:!!first&&itinerary.length===1&&unsupportedAir<0};
}
// List signed/verified running bus legs only. Check actual pedestrian access
// from the map character, not the catalogue ID of a generic bus-shaped stop.
export function reachableOperatingStops(legs,from,findPlatform,walkingDistance,maxDistance=1700){
 if(!Number.isFinite(from?.x)||!Number.isFinite(from?.y))return [];
 const byStation=new Map();
 for(const leg of legs){
  const station=leg.from,point=byStation.get(station)?.point??findPlatform(station);
  if(![point?.x,point?.y].every(Number.isFinite)||Math.hypot(point.x-from.x,point.y-from.y)>maxDistance)continue;
  if(!byStation.has(station))byStation.set(station,{station,point,lines:new Set()});
  byStation.get(station).lines.add(leg.line.label??leg.line.name);
 }
 return [...byStation.values()].sort((a,b)=>Math.hypot(a.point.x-from.x,a.point.y-from.y)-Math.hypot(b.point.x-from.x,b.point.y-from.y))
  .slice(0,6).map(q=>({...q,distance:walkingDistance(from,q.point),lines:[...q.lines]}))
  .filter(q=>Number.isFinite(q.distance)&&q.distance<=maxDistance).sort((a,b)=>a.distance-b.distance).slice(0,3);
}
// Destination-only directory view. A published direction is different
// from a vehicle presently at the curb; this performs no boarding.
export function targetBusReachability(target,operating,from,findPlatform,walkingDistance,localState){
 const direct=operating.filter(leg=>leg.to===target);
 const nearby=(legs)=>findPlatform&&walkingDistance?
  reachableOperatingStops(legs,from,findPlatform,walkingDistance):[];
 const nearDirect=nearby(direct);
 const byStop=new Map(nearDirect.map(p=>[p.station,p]));
 const legs=direct.filter(l=>byStop.has(l.from));
 return {direct:legs,nearby:legs.length?nearDirect:nearby(operating),
  state:legs.length?'walk-to-running':direct.length?'no-verified-walk':
   localState==='validating'?'validating':localState==='unavailable'?'not-open':'not-listed'}
}
export const transitStopPageSize=72;
// Search the full registry, but materialize only one bounded page. Keep the
// selected exact station reachable even when it lives outside the local list.
export function transitStopPage(registry,{origin,destination,query='',page=0,nationalMode=national,isCapital=s=>capitals[s.city]===s}={}){
 const term=query.trim(),city=registry.get(origin)?.city??0;
 const buckets=[[],[],[],[]];
 for(const [name,stop] of registry){
  if(name===origin||term&&!name.includes(term))continue;
  if(nationalMode&&!term&&name!==destination&&stop.city!=null&&stop.city!==city&&!stop.mode&&!isCapital(stop))continue;
  const rank=name===destination?0:term&&name===term?1:stop.city===city?2:3;
  buckets[rank].push([name,stop]);
 }
 const matches=buckets.flat(),total=matches.length;
 const selectedPage=Math.min(Math.max(0,Number.isSafeInteger(page)?page:0),Math.max(0,Math.ceil(total/transitStopPageSize)-1));
 const from=selectedPage*transitStopPageSize;
 return {rows:matches.slice(from,from+transitStopPageSize),page:selectedPage,total,city}
}
export function nearest(x,y){
 const here=occupied.get(column(x)+','+row(y));
 if(here)return here;
 let station,dist=Infinity;
 for(const s of stops.values()){
  const d=(x-s.i*width-300)**2+(y-originY(s.j)-360)**2;
  if(d<dist){dist=d;station=s}
 }
 return station
}
// Only route the transfer network. Leaf stops have exactly one feeder.
// Cache the complete shortest-path tree per origin rather than exploring
// almost a thousand destinations on every selection.
function adjacency(network){
 const map=new Map();
 for(const line of network)for(let i=0;i<line.path.length;i++){
  const from=line.path[i];
  if(!map.has(from))map.set(from,[]);
  for(const to of [line.path[i-1],line.path[i+1]])if(to)map.get(from).push({from,to,line})
 }
 return map
}
const trunk=adjacency(lines.filter(line=>!feeds.has(line.path[1])));
function shortest(from,graph){
 const queue=[{at:from,legs:[],cost:0}],seen=new Set(),best=new Map();
 while(queue.length){

  const {at,legs,cost}=queue.pop(),prev=legs.at(-1)?.line,key=at+'|'+prev?.name;
  if(seen.has(key))continue;
  seen.add(key);
  if(!best.has(at))best.set(at,legs);
  for(const leg of graph.get(at)||[]){
   if(seen.has(leg.to+'|'+leg.line.name))continue;
   const wait=prev&&prev!==leg.line?12:0;
   const next={at:leg.to,legs:[...legs,leg],cost:cost+leg.line.seconds+wait};
   let lo=0,hi=queue.length;
   while(lo<hi){
    const mid=(lo+hi)>>1;
    if(queue[mid].cost>=next.cost)lo=mid+1;
    else hi=mid
   }
   queue.splice(lo,0,next)
  }
 }
 return best
}
export function itinerary(from,to,network=lines){
 if(from===to)return [];
 if(network!==lines)return shortest(from,adjacency(network)).get(to);
 const a=feeds.get(from),b=feeds.get(to),u=a?.path[0]||from,v=b?.path[0]||to;
 if(!routes.has(u)){
  if(routes.size>=4)routes.delete(routes.keys().next().value);
  routes.set(u,shortest(u,trunk))
 }
 const path=routes.get(u).get(v);
 if(!path)return;
 return [...(a?[{from,to:u,line:a}]:[]),...path,...(b?[{from:v,to,line:b}]:[])]
}
// Resolve the existing airport, not a painted aviation connection or a
// suggested route's origin. The platform and the physical gate must agree.
export function charterAirportOrigin(station,atGate,atPlatform){
 if(station?.mode!=='航空'||typeof atGate!=='function'||typeof atPlatform!=='function')return null;
 const mapped=terminals.find(t=>t.mode==='航空'&&t.name===station.name&&t.city===station.city&&t.i===station.i&&t.j===station.j);
 return mapped&&atGate(mapped.name)&&atPlatform(mapped,'航空')?mapped:null;
}
export function officialCivilCharter(reply,command){
 const leg=command.model===0&&confirmedFlight(reply,command);
 if(!leg)return null;
 const f=reply.me.flight;
 const at=Number.isSafeInteger(f.dispatchedAt)?f.dispatchedAt:f.until-leg.line.seconds*50000;
 // The official dispatch and bank debit are committed together. A map edge,
 // a quote, or a flight object unaccompanied by the matching debit is not
 // fare evidence for the public gate panel.
 if(!Number.isSafeInteger(at)||at<0||at>reply.now||!Array.isArray(reply.ledger)||
   !reply.ledger.some(r=>r.delta===-aircraft[0].fee&&r.world_ms===at))return null;
 return {...leg,paidCivilCharter:true};
}
// Only ground legs can run unattended up to an airport. Air connections
// always start again from the actual gate at their named terminal.
export function boardableTransitLegs(legs,atAirportGate,isNational=national){
 if(!isNational)return legs;
 const air=legs.findIndex(leg=>leg.line.mode==='航空');
 if(air===-1)return legs;
 if(air>0)return legs.slice(0,air);
 return atAirportGate(legs[0].from)?legs.slice(0,1):[];
}
// Airport-bound public transport must also be boarded at its real ground origin.
export function airportGroundBoarding(legs,target,origin,atTransitStop,isNational=national){
 if(!isNational||!legs.length||legs[0].line.mode==='航空')return true;
 const airportBound=target?.mode==='航空'||legs.some(leg=>leg.line.mode==='航空');
 return !airportBound||!!(origin&&atTransitStop(origin));
}
export function transitPlatformKind(mode){
 switch(mode){
  case '公交':case '大巴':case '城际':return 'bus';
  case '有轨电车':return 'tram';
  case '地铁':return 'metro';
  case '高铁':return 'rail';
  case '普通铁路':return 'ordinaryRail';
  case '航空':return 'air';
  case '渡轮':return 'ferry';
  default:return null;
 }
}
// Use the mapped tram frontage for both directions of the passenger handoff.
export function tramPlatformAnchor(station,tile){
 const actual=tile?.avenue?.station;
 if(!actual||!station||actual.name!==station.name||actual.i!==station.i||actual.j!==station.j)return null;
 const id='tram-'+tile.key,point=tile.stops?.[id];
 return Number.isFinite(point?.[0])&&Number.isFinite(point?.[1])?{x:point[0],y:point[1],id}:null
}
export function tramLegsHavePlatforms(legs,lookup){
 return legs.every(leg=>leg.line.mode!=='有轨电车'||lookup(leg.from)&&lookup(leg.to))
}
export function canBoardTransitLeg(leg,origin,atPlatform,enforced=true){
 if(!enforced)return true;
 return !!(leg&&origin&&origin.name===leg.from&&transitPlatformKind(leg.line?.mode)&&atPlatform(origin,leg.line.mode));
}
export function transfersAtArrival(current,next){
 return !!next&&(next.from!==current.to||next.line!==current.line);
}
// Railway overlays are non-modal. Collapsing a tray is not a new camera,
// ride or movement state; it only hides the existing controls.
// An existing control keeps its callback and disabled state on resize.
export function dockLegacyRailConfirmation(control,desktop,handheld,layout){
 if(!handheld||!layout){desktop.append(control);return}
 const place=()=>{const next=layout.matches?handheld:desktop;if(control.parentNode!==next)next.append(control)};
 place();layout.addEventListener('change',place)
}
// Arrival can be committed by another tab for the same character. The
// authenticated snapshot, not another POST or a local timer, is decisive.
export function metro2ArrivalConfirmed(ride,me,originalCid=null){
 return !!ride&&!!me&&(me.generation??0)===ride.generation&&
  (originalCid===null||me.cid===originalCid)&&!me.metro2Journey&&
  me.metro2History?.id===ride.id&&me.metro2History.to===ride.to&&
  Number.isFinite(me.metro2History.at);
}
export async function settleMetro2Arrival(ride,read,arrive,originalCid=null){
 const confirmed=me=>metro2ArrivalConfirmed(ride,me,originalCid);
 const before=read?.();
 if(confirmed(before))return {me:before};
 if(before&&((before.generation??0)!==ride.generation||
    originalCid!==null&&before.cid!==originalCid||
    before.metro2Journey&&before.metro2Journey.id!==ride.id))return null;
 const result=await Promise.resolve().then(()=>arrive({op:'arrive',service:ride.id})).catch(()=>null);
 const current=read?.();
 // A role change or new journey during the request must never move this view.
 if(current&&((current.generation??0)!==ride.generation||
    originalCid!==null&&current.cid!==originalCid||
    current.metro2Journey&&current.metro2Journey.id!==ride.id))return null;
 if(confirmed(current))return {me:current};
 return confirmed(result?.me)?result:null;
}
export function railJourneyHud(world){
 const make=(tag,cls,text='')=>{
  const node=world.ownerDocument.createElement(tag);node.className=cls;node.textContent=text;return node
 };
 const hud=make('aside','');hud.id='trainHud';hud.hidden=true;hud.setAttribute('aria-label','当前列车行程');
 const bar=make('div','railJourneyBar'),number=make('span','railJourneyNumber');
 bar.setAttribute('role','group');
 const next=make('span','railJourneyNext'),left=make('span','railJourneyRemaining');
 const toggle=make('button','railJourneyToggle','选项');toggle.type='button';
 const tray=make('div','railJourneyTray');tray.id='railJourneyOptions';
 toggle.setAttribute('aria-controls',tray.id);
 function expanded(open){
  tray.hidden=!open;toggle.setAttribute('aria-expanded',String(open));
  toggle.textContent=open?'收起':'选项'
 }
 toggle.onclick=()=>{
  const open=tray.hidden;
  expanded(open);
  if(open)world.dispatchEvent(new Event('rail-options-open'))
 };
 world.addEventListener('map-view-tools-open',()=>expanded(false));
 hud.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!tray.hidden){
   e.preventDefault();e.stopPropagation();expanded(false);toggle.focus({preventScroll:true})
  }
 });
 bar.append(number,next,left,toggle);hud.append(bar,tray);world.append(hud);expanded(false);
 return {element:hud,show(panel,{name,to,remaining}){
  number.textContent=name;next.textContent=to;next.title='下一站：'+to;
  left.textContent='剩 '+remaining+' 站';left.setAttribute('aria-live','polite');
  bar.setAttribute('aria-label',number.textContent+' · '+next.title+' · '+left.textContent);
  tray.replaceChildren(panel);tray.scrollTop=0;expanded(false);hud.hidden=false
 },requestStop(active,remaining){
  left.textContent=active?'下站下车':'剩 '+remaining+' 站';
  bar.setAttribute('aria-label',number.textContent+' · '+next.title+' · '+left.textContent)
 },stationStop(station,destination,seconds){
  const text=seconds>0?station+' · 停靠 '+seconds+' 秒':destination;
  if(next.textContent===text)return;
  next.textContent=text;
  next.title=seconds>0?text:'下一站：'+destination;
  bar.setAttribute('aria-label',number.textContent+' · '+next.title+' · '+left.textContent)
 },collapse(){expanded(false)},hide(){
  expanded(false);hud.hidden=true
 }};
}
export function transport({expressEnabled=()=>false,expressScheduled=()=>false,passengerClock,flight,enforcePlatforms=false,formalVehicles=false,streetBus,navigateBusDestination,busPlatform,busWalkingConnection,findPlace,canDepart=()=>true,boardingIssue=()=> '世界时间当前未运行，请稍候。',atAirportGate=()=>false,atTransitStop=()=>false,guideToTransitStop,currentRailGate,tramPlatform,track,passenger,railLife,railRecord,railArrivalCheckpoint,railArrivalSaved,metro2,clock=()=>performance.now(),position,arrive,garage,drive,locate,paintModel,decorate,dealership,canDrive,attempt,delay,canChallenge,challenge}){
 const dialog=document.getElementById('transport'),panel=dialog.querySelector('section'),screen=dialog.querySelector('canvas');
 const dialogHome=formalVehicles?dialog.parentElement:document.body;
 const heading=dialog.querySelector('h2'),modes=dialog.querySelector('nav');
 const closeButton=dialog.querySelector('form button'),findReturn='return-to-destination';
 let returnToFinder=null;
 function finderBack(callback){
  returnToFinder=callback??null;
  if(!closeButton)return;
  const returning=!!returnToFinder;
  dialog.toggleAttribute('data-return-to-finder',returning);
  closeButton.textContent=returning?'返回找地点':'×';
  closeButton.setAttribute('aria-label',returning?'返回找地点':'关闭交通');
  closeButton.value=returning?findReturn:'';
 }
 let bearing=0,flightHud;
 const world=document.getElementById('game').parentElement;
 const railHud=railJourneyHud(world),hud=railHud.element;
 const game=document.getElementById('game');
 const dock=document.getElementById('routeCard');
 let turnRail;
 document.addEventListener('keydown',e=>{
  if(!turnRail||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog:modal'))return;
  const cabin=!!game.dataset.cabin,key=e.key.toLowerCase();
  // Cabin arrows still move feet; only Q/C/X are camera shortcuts there.
  const left=key==='q'||!cabin&&key==='arrowleft',right=key==='c'||!cabin&&key==='arrowright',reset=key==='x';
  if(!left&&!right&&!reset||cabin&&!turnRail.cabin)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!cabin||!e.repeat)turnRail(left?-1:1,{relative:true,reset})
 },true);
 let frame,trip,from,to,boarding,selected=0,paint=0,drag;
 game.addEventListener("pointerdown",e=>{
  if(turnRail&&!game.dataset.cabin){
   game.setPointerCapture(e.pointerId);drag={x:e.clientX,a:bearing,id:e.pointerId,rail:true};return
  }
 });
 game.addEventListener('pointermove',e=>{
  if(drag?.rail&&drag.id===e.pointerId)turnRail?.(drag.a+Math.round((e.clientX-drag.x)*16/game.clientWidth))
 });
 game.addEventListener('lostpointercapture',()=>{drag=null});
 screen.onpointerdown=e=>{
  if(heading.textContent!=='私家车库')return;
  screen.setPointerCapture(e.pointerId);drag={x:e.clientX,a:Number(screen.dataset.angle??.58),id:e.pointerId}
 };
 screen.onpointermove=e=>{

  if(drag?.id===e.pointerId)screen.dataset.angle=drag.a+(e.clientX-drag.x)*Math.PI*2/screen.clientWidth
 };
 screen.onpointerup=screen.onlostpointercapture=screen.onpointercancel=()=>{drag=null};
 const add=(parent,tag,title,fn)=>{
  const e=document.createElement(tag);parent.append(e);e.textContent=title;if(fn)e.onclick=fn;return e
 };
 const btn=(parent,label,fn)=>add(parent,'button',label,fn);
 const note=t=>add(panel,'p',t);
 const approvedFlights=new WeakSet();
 const confirmedOrdinary=new WeakMap(),verifiedRail=new WeakMap(),verifiedMetro2=new WeakMap();
 let pendingFlight=false,ordinaryPending=false;
 const originOf=leg=>leg.origin??stops.get(leg.from);
 const atBoardingPoint=leg=>canBoardTransitLeg(leg,originOf(leg),atTransitStop,enforcePlatforms);
 const clockReady=()=>!enforcePlatforms||Number.isFinite(clock());
 const departureReady=()=>clockReady()&&(!enforcePlatforms||canDepart());
 function offerWalk(leg,go,{automatic=false}={}){
  const origin=originOf(leg);
  if(!origin||!guideToTransitStop)return;
  const mode=leg.line.mode;
  const gate=currentRailGate?.(origin,mode);
  btn(panel,gate?'步行到'+gate.name:'步行导航到出发站',()=>{dialog.close();guideToTransitStop(origin,mode)});
  if(automatic)
   btn(panel,'步行到站并上车',()=>{
    dialog.close();guideToTransitStop(origin,mode,{onArrival:go});
   });
 }
 // Some mobile pages discard the RAF queued before a freeze. Replace it
 // instead of creating a second animation loop on every visibility event.
 let activeRideFrame=null;
 const resumePassenger=()=>{
  if(!trip||document.hidden||!activeRideFrame)return;
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(activeRideFrame)
 };
 document.addEventListener('visibilitychange',resumePassenger);
 document.addEventListener('resume',resumePassenger);
 window.addEventListener('pageshow',e=>{if(e.persisted)resumePassenger()});
 function draw(mode,color,style,update,model,controls,onMissingClock){
  activeRideFrame=trip&&update?tick:null;
  screen.hidden=false;
  cancelAnimationFrame(frame);
  function tick(t){
   if(!dialog.open&&hud.hidden&&!flightHud)return;
   frame=requestAnimationFrame(tick);
   if(!hud.hidden||flightHud){if(clockReady())update(clock());else onMissingClock?.();return}
   else if(model!=null)distanceScene(screen,t,mode,model,bearing+(controls?.state.heading||0)*8/Math.PI,controls?.state.altitude);
   else if(bearing&&transitSize[mode]){
    const c=screen.getContext('2d'),a=bearing*Math.PI/8;
    const [l,w,h]=transitSize[mode];
    const scale=Math.min(1,112/(h+.43*(l*Math.abs(Math.sin(a))+w*Math.abs(Math.cos(a)))));
    c.save();c.setTransform(2,0,0,2,0,0);
    c.fillStyle=mode==='航空'?'#c4e1df':'#e5d9bc';c.fillRect(0,0,450,128);
    c.translate(225,64+.43*h*scale);c.scale(scale,scale);
    transitVehicle(c,0,0,a,mode,color,t);
    c.restore()
   }else if(mode==='高铁'||mode==='航空')distanceScene(screen,t,mode);
   else vehicleScene(screen,t,mode,color,style);
   if(clockReady())update?.(clock());else onMissingClock?.()
  }
  frame=requestAnimationFrame(tick)
 }
 function reset(title){
  bearing=0;panel.replaceChildren();heading.textContent=title;modes.hidden=!!trip||formalVehicles;
  dialog.querySelector('form').hidden=!!trip
 }
 function plan(preferred,browsed,view={}){
  reset('公共交通');
  const official=!!(enforcePlatforms&&streetBus);
  // Viewing a specific line does not move the passenger or replace the
  // computed origin for the next search. A true platform remains usable.
  if(official&&!browsed){
   const actual=nearest(...position()),anchored=stops.get(from);
   if(!anchored||!atTransitStop(anchored,preferred?.mode??anchored.mode??'公交'))from=actual?.name??from;
  }
  const shownFrom=browsed?.from??from;
  const legList=browsed?[browsed]:preferred&&itinerary(shownFrom,to,[preferred])||itinerary(shownFrom,to);
  const navigateHere=()=>{
   const destination=stops.get(to);
   if(!destination||!navigateBusDestination)return;
   dialog.close();navigateBusDestination(destination);
  };
  const presented=official?officialTransitPresentation(legList,l=>streetBus.serves(l),streetBus.publicServices?.()??streetBus.services?.()):null;
  // The official game has one destination planner (Find Place). This
  // panel is retained only for real station interactions or an active trip.
  if(official){
   heading.textContent='本站乘车';
   note('出行请用「找地点」启动自动导航。这里只办理当前实际站点的乘车操作。');
   const stationMode=stops.get(shownFrom)?.mode;
   const choices=connections.filter(line=>(line.mode===stationMode||stationMode==='高铁'&&line.mode==='普通铁路')&&line.path.includes(shownFrom));
   if(stationMode==='高铁'&&expressEnabled()){
    expressPicker(panel,shownFrom,p=>{
     const first=p.legs[0];to=first.to;
     plan(first.line,null,{express:p});panel.scrollTop=0;
    },view.express,expressScheduled(),clock);
   }
   if(choices.length){
    const local=add(panel,'div','');
    for(const line of choices){
     const destination=line.path.find(name=>name!==shownFrom);
     if(officialFirstGatedRun([{line,from:shownFrom,to:destination}]).length)
      btn(local,line.name+' → '+destination,()=>{to=destination;plan(line);panel.scrollTop=0});
    }
   }
  }else{
   const label=add(panel,'label','从 '+from+' 出发　');
   const select=add(label,'select','');
   select.setAttribute('aria-label','目的站');
   const search=add(label,'input','');
   search.type='search';search.placeholder='搜索站名、机场或街区';search.setAttribute('aria-label','查找车站');
   label.insertBefore(search,select);
   search.value=view.search??'';
   let page=view.page??0;
   const hint=add(panel,'small','');
   hint.setAttribute('aria-live','polite');
   const pager=add(panel,'div','');
   const previous=btn(pager,'上一页',()=>{page--;list()});
   const next=btn(pager,'下一页',()=>{page++;list()});
   function list(){
    const result=transitStopPage(stops,{origin:shownFrom,destination:to,query:search.value,page});
    page=result.page;select.dataset.page=String(page);
    select.replaceChildren(new Option(result.total?'选择站点':'没有匹配站点','',true,false));
    const groups=new Map();
    const group=city=>{
     if(!groups.has(city)){const element=add(select,'optgroup','');element.label=towns[city]??'干线';groups.set(city,element)}
     return groups.get(city)
    };
    if(result.rows.some(([,stop])=>stop.city===result.city))group(result.city);
    for(const [name,stop] of result.rows)add(group(stop.city),'option',name).value=name;
    if(result.rows.some(([name])=>name===to))select.value=to;
    else select.value='';
    const first=page*transitStopPageSize;
    hint.textContent=result.total?'显示 '+(first+1)+'–'+(first+result.rows.length)+' / '+result.total+' 站':'无匹配站点';
    previous.disabled=page===0;next.disabled=first+result.rows.length>=result.total;
    pager.hidden=previous.disabled&&next.disabled;
   }
   list();search.oninput=()=>{page=0;list()};
   select.onchange=()=>{if(select.value){to=select.value;plan()}};
  }
  if(!legList?.length){
   note(official?'本站暂未核实可乘班次，请用「找地点」启动自动导航。':'暂无可用路线，请选择其他目的站。');
   return;
  }
  const first=legList[0].line;
  if(official&&first.mode==='航空'){cancelAnimationFrame(frame);screen.hidden=true}
  else draw(first.mode,first.color);
  if(official){
   for(const {leg,operating} of presented.itinerary){
    const {line,from:start,to:end}=leg;
    const throughGate=presented.gated.includes(leg);
    if(!operating&&!throughGate)continue;
    const text=operating?'实车运行 · 到站候车':'按本站流程核对乘车条件';
    const row=add(panel,'div',line.mode+' · '+(operating&&streetBus.displayName?streetBus.displayName(leg):line.name)+'　'+start+' → '+end+'　'+text);
    row.dataset.service=operating?'active':'station-gate';row.style.borderColor=line.color;
   }
   if(presented.airUnavailable)note('普通民航客运尚未开放。只显示可核对的地面接驳；如要申请民用直升机，请本人走到实际机场登机口。');
   if(!presented.first&&!presented.gated.length){
    if(!presented.airUnavailable)note('本站未核实到这段可乘实车。');
    return;
   }
   if(presented.gated.length&&presented.gated.length<legList.length)
    note('本次只按原站内流程办理至 '+presented.gated.at(-1).to+'；后续换乘未接通。');
   else if(presented.first&&!presented.wholeTrip)
    note('实车只到 '+presented.first.to+'；剩余路段没有可乘实车，到站后可另查步行。');
  }else{
   let prev;
   for(const {line,from:start,to:end} of legList){
    if(prev!==line){
     const row=add(panel,'div',(prev?'换乘 ':'')+line.mode+' · '+line.name+'　'+start);
     row.style.borderColor=line.color;prev=line
    }
    panel.lastChild.append(' → '+end)
   }
  }
  const departureLegs=presented?.gated.length?presented.gated:legList;
  if(enforcePlatforms&&departureLegs[0]?.line.mode==='有轨电车'&&!tramLegsHavePlatforms(departureLegs,tramPlatform??(()=>false))){
   note('这段电车线路尚未接通实际站台，不能乘车。');return
  }
  const available=boardableTransitLegs(departureLegs,atAirportGate);
  const firstLeg=legList[0],origin=originOf(firstLeg);
  if(first.mode==='普通铁路')note('K102 普通旅客列车试运行 · 本试运行不收费，请到 02 普铁检票口。');
  const destination=stops.get(to);
  if(enforcePlatforms&&first.name===metro2Name){
   if(!metro2Link(firstLeg.from,firstLeg.to)){
    note('喜乐 2 号线试运行仅开通喜乐市政厅 ↔ 银杏路，其他站点尚未开放。');return
   }
   note('两站试运行不收费。到实际站台等列车停稳开门，再点「乘上此班地铁」。');
   if(!atBoardingPoint(firstLeg))offerWalk(firstLeg,()=>false);
   else btn(panel,'返回站台候车',()=>dialog.close()).className='primary';
   return
  }
  if(national&&first.mode==='航空'){
   if(!departureReady())note(boardingIssue());
   if(!origin||!atAirportGate(firstLeg.from)||!atBoardingPoint(firstLeg)){
    note('请先进入 '+firstLeg.from+'，走到登机口办理航班。看线路不会发车或扣费。');
    if(enforcePlatforms)offerWalk(firstLeg,()=>false);
   }else if(departureReady()&&flight)airService(origin,stops.get(firstLeg.to));
   return
  }
  const ticket=view.express;
  let departure=()=>null;
  if(ticket&&(ticket.origin!==firstLeg.from||ticket.legs[0].line!==firstLeg.line||ticket.legs[0].to!==firstLeg.to))return;
  const boardFromHere=()=>departureReady()&&atBoardingPoint(firstLeg)&&
   airportGroundBoarding(legList,destination,origin,s=>atTransitStop(s,first.mode));
  const board=()=>{
   const confirmed=boardableTransitLegs(departureLegs,atAirportGate);
   if(ordinaryPending||pendingFlight)return false;
   if(trip||!confirmed.length||!boardFromHere())return false;
   if(first.mode==='普通铁路'||enforcePlatforms&&first.mode==='高铁'){
    const [leg]=confirmed;
    if(!railLife)return false;
    ordinaryPending=true;
    const departureId=departure();
    const explain=message=>{if(dialog.open){plan(preferred,browsed,view);note(message)}};
    Promise.resolve().then(()=>railLife({op:'board',line:leg.line.name,from:leg.from,to:leg.to,
      ...(ticket?{service:ticket.service,...(departureId?{departureId}:{}),terminal:ticket.terminal,generation:railRecord?.()?.generation??0}:{})})).then(reply=>{
     const auth=reply?.me?.railJourney;
     const certified=railwayPassage(auth,leg.line,reply?.me?.generation);
     const legacy=!enforcePlatforms&&Number.isFinite(auth?.until)&&Number.isFinite(reply?.now)&&auth.until>reply.now;
     if(ticket&&(expressJourney(auth,reply?.me?.generation)?.terminal!==ticket.terminal||auth?.express?.service!==ticket.service||departureId&&auth?.express?.departureId!==departureId)){
      explain(reply?.error||'贯通车未确认');return
     }
     if(!auth||reply.error||auth.line!==leg.line.name||auth.from!==leg.from||auth.to!==leg.to||(!certified&&!legacy)){
      explain(reply?.error||'这趟列车尚未获得正式行程确认。');return
     }
     if(!boardFromHere()){explain('请留在检票口，等行程确认后再登车。');return}
     (certified?verifiedRail:confirmedOrdinary).set(leg,reply);
     trip=[leg];ride()
    }).catch(()=>explain('这趟列车尚未获得正式行程确认。')).finally(()=>ordinaryPending=false);
    return true
   }
   trip=confirmed.slice();ride();return !!trip;
  };
  const groundBus=['公交','大巴'].includes(first.mode);
  if(enforcePlatforms&&(groundBus||first.mode==='城际')&&streetBus&&!streetBus.serves(firstLeg)){
   note('这段线路还没有可搭乘的实车班次；可以导航到站，但不会直接送达。');
   if(!atBoardingPoint(firstLeg))offerWalk(firstLeg,()=>false);
   return;
  }else if(enforcePlatforms&&groundBus&&streetBus){
   const start=()=>{
    if(!departureReady()||!atBoardingPoint(firstLeg))return false;
    dialog.close();return streetBus.wait(firstLeg);
   };
   if(!departureReady()){
    note(boardingIssue());if(!atBoardingPoint(firstLeg))offerWalk(firstLeg,()=>false);
   }else if(!atBoardingPoint(firstLeg)){
    note('这是线路预览；导航按当前位置重新选择可步行到达的上车点。');
    if(navigateBusDestination)btn(panel,'从当前位置规划到目的站',navigateHere);
    else offerWalk(firstLeg,()=>false);
   }else{
    note('步行到站后请在地图候车。班车停稳开门时才会显示上车按钮。');
    btn(panel,'回到地图候车',start).className='primary';
   }
   return;
  }else if(enforcePlatforms&&!departureReady()){
   note(boardingIssue());
   if(!atBoardingPoint(firstLeg))offerWalk(firstLeg,board);
  }else if(!available.length||!boardFromHere()){
   const mode=first.mode;
   const place=mode==='航空'?'航站楼登机口':mode==='普通铁路'?'02 普铁检票口':mode==='高铁'?'候车厅检票口':mode==='地铁'?'地铁站台':mode==='有轨电车'?'电车站台':'指定站点';
   const gate=currentRailGate?.(origin,mode);
   note(gate?'请在本站步行到'+gate.name+'，到达后自行确认乘车。':'请先前往 '+firstLeg.from+' 的'+place+'，在站内或站牌旁上车。');
   if(enforcePlatforms)offerWalk(firstLeg,board,{automatic:['公交','大巴'].includes(mode)&&
    destination?.mode!=='航空'&&!legList.some(l=>l.line.mode==='航空')});
   else if(available.length&&origin&&guideToTransitStop)btn(panel,'导航到出发站',()=>{dialog.close();guideToTransitStop(origin,mode)});
  }else{
   const firstAir=first.mode==='航空',endsAtAirport=available.length<legList.length&&!firstAir&&!presented?.gated.length;
   note((endsAtAirport?'先乘地面交通到机场；到航站楼登机口再选航班。':firstAir&&available.length<legList.length?
    '抵达后，请到下一程的登机口重新选航班。':'')+'本段 '+available.length+' 站 · 预计约 '+durationText(available.reduce((s,l)=>s+l.line.seconds,0)));
   const gateButton=btn(panel,ticket?'乘 '+ticket.service+' 至 '+ticket.terminal:firstAir&&national?'登机出发':endsAtAirport&&!presented?.gated.length?'先乘车到机场':'上车出发',()=>{
    if(!board()&&!ordinaryPending)plan(preferred,browsed,view);
   });
   gateButton.className='primary';
   if(ticket&&expressScheduled())departure=showExpressGate(gateButton,ticket,clock);
  }
  if(official)return;
  if(stops.get(from)?.mode){
   const mode=stops.get(from).mode;
   if(national&&mode==='航空'&&flight&&atAirportGate(from)&&departureReady())airService(stops.get(from));
   const row=add(panel,'div',mode==='航空'?'直飞航班':'本站铁路');add(row,'br','');
   for(const line of connections.filter(r=>(r.mode===mode||mode==='高铁'&&r.mode==='普通铁路')&&r.path.includes(from))){
    const dest=line.path.find(n=>n!==from);
    btn(row,line.name+' → '+dest,()=>{to=dest;plan(line);panel.scrollTop=0})
   }
  }
  add(panel,'h3','干线与当前接驳 · 其余线路可从目的站选择');
  for(const line of lines){
   if(official&&groundDirectoryModes.has(line.mode))continue; // classified above; do not repeat routes with ambiguous service
   if(line.railCity>=3&&!line.path.includes(from)&&!line.path.includes(to))continue;
   if(line.city!=null&&!line.path.includes(to)&&!line.path.includes(from))continue;
   const row=add(panel,'div',line.mode+' · '+line.name);row.style.borderColor=line.color;
   add(row,'br','');
   for(const name of line.path)btn(row,name,()=>{to=name;plan(line);panel.scrollTop=0}).disabled=name===from
  }
 }
 function airService(origin,preferred){
  const box=add(panel,'div',formalVehicles?'民用直升机 · 现场通航调度':'通航调度 · 从航站楼出发');
  const dest=add(box,'select',''),model=add(box,'select','');
  dest.setAttribute('aria-label','通航目的机场');model.setAttribute('aria-label','飞行器');
  const mapped=terminals.filter(q=>q.mode==='航空'&&q.city!==origin.city&&flightPlan(origin.city,q.city,0));
  if(!mapped.length){add(box,'p','本站没有已接通的民用直升机目的机场。');return}
  for(const t of mapped)add(dest,'option',t.name).value=t.city;
  if(mapped.some(t=>t===preferred))dest.value=preferred.city;
  const crew=railRecord?.();
  const showModel=i=>!!aircraft[i]&&(i===0||!formalVehicles||!!crew?.assignment&&crew?.unit?.branch===aircraft[i].branch);
  aircraft.forEach((spec,i)=>{if(showModel(i))add(model,'option',spec.name).value=i});
  const info=add(box,'p',''),status=add(box,'small','');
  const preview=()=>{
   const spec=aircraft[+model.value],q=flightPlan(origin.city,+dest.value,+model.value);
   info.textContent=q.line.km.toFixed(1)+' 公里 · 约 '+q.line.seconds+' 秒 · '+
    (spec.fee?spec.fee+' 元':spec.branch===1?'驻军值勤 · 5 体力':'消防值勤 · 5 体力');
   draw('航空',spec.color,null,null,+model.value)
  };
  dest.onchange=model.onchange=preview;preview();
  const go=btn(box,'申请起飞',async()=>{
   if(pendingFlight||ordinaryPending||trip)return;
   if(!departureReady()||!atAirportGate(origin.name)||
      !canBoardTransitLeg({from:origin.name,line:{mode:'航空'}},origin,atTransitStop,enforcePlatforms)){
    status.textContent='请先走到本航站楼登机口，并等待正式时钟连接。';return
   }
   const command={type:'flight',origin:origin.city,destination:+dest.value,model:+model.value};
   if(!mapped.some(t=>t.city===command.destination)||!showModel(command.model))return;
   pendingFlight=true;go.disabled=true;
   try{
    const reply=await flight(command),leg=formalVehicles&&command.model===0?
     officialCivilCharter(reply,command):confirmedFlight(reply,command);
    if(!leg){
     status.textContent=reply?.error||'尚未收到起飞确认，请先核对行程，不要重复申请。';
     return
    }
    approvedFlights.add(leg);
    trip=[leg];ride();
   }catch{
    status.textContent='未能确认航班状态，请先核对行程，不要重复申请。';
   }finally{pendingFlight=false;go.disabled=false}
  })
 }
 function ride({through=false,resumed=false}={}){
  const leg=trip[0],{line}=leg,metroRide=verifiedMetro2.get(leg),verified=verifiedRail.get(leg);
  // Keep the original boarding anchors even when the live snapshot changes.
  const railTrip=verified&&{...verified.me.railJourney};
  const express=expressJourney(railTrip,railTrip?.generation);
  const sameRail=row=>!!railTrip&&row?.id===railTrip.id&&row.generation===railTrip.generation&&
   row.from===leg.from&&row.to===leg.to&&row.line===line.name;
  const railArrived=me=>!!railTrip&&(me?.generation??0)===railTrip.generation&&
   !me?.railJourney&&Array.isArray(me?.railHistory)&&me.railHistory.some(row=>
    sameRail(row)&&Number.isSafeInteger(row.arrivedAt)&&row.arrivedAt>=0);
  const metroCid=metroRide?(railRecord?.()?.cid??null):null;
  const metroArrived=me=>metro2ArrivalConfirmed(metroRide,me,metroCid);
  const checkTime=passengerClock?.(me=>{
   if(railTrip){
    const live=railwayPassage(me.railJourney,line,me.generation);
    return express&&confirmedContinuation(railTrip,me)||railArrived(me)||sameRail(live)&&live.departMotion===railTrip.departMotion&&
     live.arriveMotion===railTrip.arriveMotion
   }
   if(metroRide)return me.metro2Journey?
    ['id','from','to','generation','depart','until','motionProtocol'].every(k=>me.metro2Journey[k]===metroRide[k]):
    metroArrived(me);
   return true
  });
  if(!clockReady()||(!through&&!resumed&&(!departureReady()||!atBoardingPoint(leg)))||
     (national&&line.mode==='航空'&&(!approvedFlights.has(leg)||!atAirportGate(leg.from)))||
     (line.mode==='普通铁路'&&!confirmedOrdinary.has(leg)&&!railTrip)||
     (enforcePlatforms&&line.mode==='高铁'&&!railTrip)||
     (enforcePlatforms&&line.name===metro2Name&&!metroRide)){
   trip=null;boarding=null;if(dialog.open)plan();return
  }
  const disruption=line.mode==='有轨电车'&&delay?.(line.railCity);
  const dir=line.mode==='有轨电车'?Math.sign(line.path.indexOf(leg.to)-line.path.indexOf(leg.from)):1;
  const wait=(line.mode==='有轨电车'&&(boarding===line||enforcePlatforms&&!through&&!resumed)?railClock(clock(),dir).next:0)+(disruption?3:0);
  boarding=null;
  const railRide=line.mode==='高铁'||line.mode==='普通铁路';
  const ordinary=line.mode==='普通铁路';
  let start=metroRide?metroRide.depart/50:clock()+wait*1000,route,railRatio=null;
  const paintRailPosition=()=>{
   if(!route||railRatio===null)return;
   const pose=trainPosition(route.alignment,leg.from,railRatio,route.focus,consist.pitch);
   // The selected outside car may change; the cabin's own window may not.
   const windowPose=restore.windowSide?.()?trainPosition(route.alignment,leg.from,railRatio,1,consist.pitch):null;
   track({...route,...pose,windowPose});
  };
  reset(line.mode+' · '+line.name);
  if(disruption)note('线路临时调整，调配接驳车需多等 3 秒');
  if(!railRide)note(leg.from+' → '+leg.to+'　还剩 '+trip.length+' 站');
  const progress=add(panel,'progress','');progress.max=railTrip?railTrip.arriveMotion-railTrip.departMotion:line.seconds*1000;
  if(railRide)progress.setAttribute('aria-label','到下一站的行程进度');
  // Boarding replaces the modal planner with a non-modal journey card.
  // Keep the walking map, pocket, phone and normal action sheet interactive.
  finderBack(null);
  if(dialog.open)dialog.close();
  const restore=passenger(leg);
  if(!railRide)dock.classList.add('journey');
  if(national&&line.mode==='航空'){
   flightHud=add(world,'div','');flightHud.id='flightHud';
   if(leg.paidCivilCharter)add(flightHud,'p','民用直升机 · 已核对原派发扣款');
   world.classList.add('flying');
   leg.fromCity=stops.get(leg.from).city;leg.toCity=stops.get(leg.to).city;
   game.focus({preventScroll:true})
  }else if(!railRide){
   dock.append(dialog);dialog.classList.add('aboard');dialog.show();
  }
  function leave(){
   activeRideFrame=null;
   flightHud?.remove();flightHud=null;world.classList.remove('flying');
   dock.classList.remove('journey');
   restore();
   if(dialog.classList.contains('aboard')){
    dialog.close();dialog.classList.remove('aboard');dialogHome.append(dialog)
   }
  }
  if(railRide){
   const alignment=railAxes.find(r=>r.name===(line.alignment??line.name));
   route={alignment,color:line.color,origin:stops.get(leg.from),line:line.name,ordinary,focus:0};
   railHud.show(panel,{name:express?.service??line.name,to:leg.to,remaining:express?express.legs.length-express.index:trip.length});
   if(express)note(express.service+' · 终到 '+express.terminal+' · 余下 '+express.legs.slice(express.index).map(s=>s.to).join(' → '));
   const cameraControl=railCameraControls({inside:()=>!!game.dataset.cabin,
    setInside:inside=>restore.view(inside),repaint:paintRailPosition});
   const left=btn(panel,'↶',()=>turnRail(-1,{relative:true}));
   const turn=btn(panel,'',()=>turnRail(0,{reset:true}));
   const right=btn(panel,'↷',()=>turnRail(1,{relative:true}));
   const refreshTurnLabels=inside=>{
    const cabin=inside&&!!restore.turnCabin;
    left.setAttribute('aria-label',cabin?'车厢左转':'跟车左转');
    right.setAttribute('aria-label',cabin?'车厢右转':'跟车右转');
    turn.textContent=cabin?'车厢 '+restore.cabinYaw()+'° · 回正':'跟车 '+(bearing+1)+'/16 · 复位'
   };
   turnRail=(value,{relative=false,reset=false}={})=>{
    if(game.dataset.cabin&&restore.turnCabin){
     if(restore.turnCabin(reset?0:value))refreshTurnLabels(true);
     return
    }
    cameraControl.follow(()=>{
     const i=reset?0:relative?bearing+value:value;
     bearing=((i%16)+16)%16;game.dataset.follow=bearing;route.bearing=bearing;
     refreshTurnLabels(false)
    })
   };
   turnRail.cabin=!!restore.turnCabin;
   turnRail(0);
   function focusCar(index){
    route.focus=index;
    car.textContent=(index===consist.cars-1?'车尾':index?'车厢':'车头')+' · '+(index+1)+'/'+consist.cars;
    tail.textContent=index===consist.cars-1?'看车头':'看车尾'
   }
   const car=btn(panel,'',()=>cameraControl.follow(()=>focusCar((route.focus+1)%consist.cars)));
   const tail=btn(panel,'',()=>cameraControl.follow(()=>focusCar(route.focus===consist.cars-1?0:consist.cars-1)));
   focusCar(0);
   const view=btn(panel,cameraControl.label(),()=>cameraControl.toggle());
   view.dataset.railCameraToggle='';
   // The primary switch must not sit below three rows in a short phone tray.
   // Move the same button so its focus order matches the on-screen order.
   if(formalVehicles&&isG102CabinLeg(leg))panel.prepend(view);
   restore.onview=inside=>{view.textContent=cameraControl.label();refreshTurnLabels(inside)}
  }else if(!flightHud&&transitSize[line.mode]){
   const turn=btn(panel,'车辆视角 1/16',()=>{
    bearing=(bearing+1)%16;turn.textContent='车辆视角 '+(bearing+1)+'/16'
   })
  }
  let journey,finishing=false,boarded=false,boardingPending=false,paintCabinRest,paintCabinInquiry,paintCabinWindow,paintCabinLuggage;
  if(railRide&&railLife){
   boardingPending=true;
   journey=verified?Promise.resolve(verified):ordinary?Promise.resolve(confirmedOrdinary.get(leg)):railLife({op:'board',line:line.name,from:leg.from,to:leg.to});
   const scene=note('车厢里 · '+line.name);
   Promise.resolve(journey).then(r=>{
    boardingPending=false;
    if(!scene.isConnected)return;
    if(r?.error){
     finishing=true;cancelAnimationFrame(frame);
     railHud.hide();dialog.append(panel);turnRail=drag=null;delete game.dataset.follow;track(null);
     leave();trip=null;arrive(stops.get(leg.from),line.mode);
     return
    }
    if(!r?.me?.railJourney){
     scene.textContent='当前仅可搭车游览';
     return
    }
    boarded=true;
    start=railTrip?railTrip.departMotion:r.me.railJourney.until/50-progress.max;
    scene.textContent=r.me.railJourney.scene;
    const seat=r.me.railJourney;
    if(railTrip&&line.name==='G102'){
     leg.cabinRestAvailable=true;
     const details=add(panel,'div','');details.className='railCabinInteraction';
     const status=add(details,'output','小憩可恢复少量体力。本程一次。');
     status.setAttribute('role','status');
     let busy=false;
     const resting=()=>{const current=railRecord?.()?.railJourney;return current?.id===seat.id?current:null};
     // Mirror the server's strict finish-before-arrival check. A rest
     // already registered may still finish in the last few seconds.
     const restAction=t=>{
      const me=railRecord?.(),current=railwayPassage(me?.railJourney,line,me?.generation);
      if(!current||current.id!==seat.id||current.generation!==seat.generation||current.from!==seat.from||current.to!==seat.to||
         !Number.isFinite(t)||t<current.departMotion)return ['正在核对行程'];
      if(t>=current.arriveMotion)return ['正在到站'];
      const data=current.cabinRest;
      if(data?.completedAt!=null)return ['本程已小憩'];
      if(!data&&t+g102RestSeat.duration>=current.arriveMotion)return ['即将到站，暂停小憩'];
      if(!Number.isFinite(me.energy)||me.energy<0||me.energy>100)return ['正在核对体力'];
      if(!data&&me.energy===100)return ['体力已满'];
      if(data&&!Number.isFinite(data.readyMotion))return ['正在核对小憩'];
      if(data&&t<data.readyMotion)return ['小憩中 · '+Math.ceil((data.readyMotion-t)/1000)+' 秒'];
      const [u,v]=position();
      if(!game.dataset.cabin||!atG102RestSeat(u,v))return ['请走到小憩位'];
      return data?['结束小憩','cabinRestFinish']:['在座位旁小憩','cabinRest'];
     };
     const rest=btn(details,'在座位旁小憩',async()=>{
      const [,op]=restAction(clock());
      if(busy||!op)return;
      busy=true;rest.disabled=true;
      try{
       const result=await railLife({op,line:'G102',journey:seat.id});
       if(status.isConnected)status.textContent=result?.error||result?.me?.history?.[0]||'暂未确认，请再试。'
      }catch{
       if(status.isConnected)status.textContent='暂未确认，请再试。'
      }finally{busy=false;paintCabinRest?.(clock())}
     });
     paintCabinRest=t=>{
      const [label,op]=restAction(t);
      if(rest.textContent!==label)rest.textContent=label;
      rest.disabled=busy||!op
     };
     paintCabinRest(clock());
     if(isG102CabinLeg(leg)){
      const windowButton=btn(details,'到车窗旁看窗外',()=>{
       const current=resting(),t=clock(),[x,y]=position(),near=g102NearbyWindow(leg,x,y);
       if(!near||!current||!game.dataset.cabin||!Number.isFinite(t)||t>=current.arriveMotion)return;
       if(restore.window?.(near.side)){
        railHud.collapse();paintRailPosition()
       }
      });
      windowButton.dataset.g102WindowAction='';
      paintCabinWindow=t=>{
       const current=resting(),[x,y]=position(),near=g102NearbyWindow(leg,x,y);
       const label=near?'看窗外':'到车窗旁看窗外';
       if(windowButton.textContent!==label)windowButton.textContent=label;
       windowButton.disabled=!near||!current||!game.dataset.cabin||!Number.isFinite(t)||t>=current.arriveMotion||!!restore.windowSide?.();
      };
      paintCabinWindow(clock());
     }
     if(line.path.length===2&&seat.passenger){
      leg.cabinJourneyNeighbor=seat.passenger;
      const replyLine=add(details,'output','走到同车旅客旁，可以问下一站。');
      replyLine.setAttribute('role','status');
      let asking=false;
      const ask=btn(details,'向'+seat.passenger+'问下一站',async()=>{
       const current=resting(),now=clock(),[u,v]=position();
       if(asking||!game.dataset.cabin||!current||current.nextStopInquiry||
          !Number.isFinite(now)||now>=current.arriveMotion||!atG102JourneyNeighbor(u,v))return;
       asking=true;ask.disabled=true;
       try{
        const result=await railLife({op:'askNextStop',line:'G102',journey:seat.id});
        if(replyLine.isConnected)replyLine.textContent=result?.error||result?.me?.railJourney?.nextStopInquiry?.answer||'暂未确认，请再试。'
       }catch{
        if(replyLine.isConnected)replyLine.textContent='暂未确认，请再试。'
       }finally{asking=false;paintCabinInquiry?.(clock())}
      });
      paintCabinInquiry=t=>{
       const inside=!!game.dataset.cabin,current=resting(),[u,v]=position();
       ask.hidden=replyLine.hidden=!inside;
       ask.disabled=asking||!inside||!current||!!current.nextStopInquiry||
        !Number.isFinite(t)||t>=current.arriveMotion||!atG102JourneyNeighbor(u,v);
       const recorded=current?.nextStopInquiry?.answer;
       if(recorded&&replyLine.textContent!==recorded)replyLine.textContent=recorded
      };
      paintCabinInquiry(clock());
     }
     if(isG102CabinLeg(leg)){
      const bagLine=add(details,'output','上车时行李在手上，走到行李架旁可以放下。');
      bagLine.setAttribute('role','status');
      let packing=false;
      const luggage=btn(details,'把行李放到行李架',async()=>{
       const current=resting(),now=clock(),[u,v]=position(),near=g102NearbyRack(leg,u,v);
       const bag=current?.cabinLuggage,carrying=g102LuggageCarrying(current);
       if(packing||!game.dataset.cabin||!current||!near||!Number.isFinite(now)||now>=current.arriveMotion)return;
       if(bag?.stowed&&near.rack!==bag.rack)return;
       packing=true;luggage.disabled=true;
       try{
        const result=await railLife({op:carrying?'cabinLuggageStow':'cabinLuggageRetrieve',line:'G102',journey:seat.id});
        if(bagLine.isConnected)bagLine.textContent=result?.error||result?.me?.history?.[0]||'暂未确认，请再试。'
       }catch{
        if(bagLine.isConnected)bagLine.textContent='暂未确认，请再试。'
       }finally{packing=false;paintCabinLuggage?.(clock())}
      });
      luggage.dataset.g102LuggageAction='';
      paintCabinLuggage=t=>{
       const current=resting(),[u,v]=position(),near=g102NearbyRack(leg,u,v);
       const bag=current?.cabinLuggage,carrying=g102LuggageCarrying(current);
       const inside=!!game.dataset.cabin;
       const wait=bag&&Number.isSafeInteger(bag.lastMotion)&&Number.isFinite(t)?
        Math.max(0,Math.ceil((bag.lastMotion+g102LuggageCooldown-t)/1000)):0;
       leg.cabinLuggage=bag??{carrying:true,stowed:false};
       luggage.hidden=bagLine.hidden=!inside;
       const side=Number.isInteger(bag?.rack)?(bag.rack?'右侧':'左侧'):'';
       const label=!inside?'把行李放到行李架':wait?'行李整理中 · '+wait+' 秒':
        !near?(carrying?'请走到行李架':'请回到'+side+'行李架'):
        carrying?'把行李放到行李架':near.rack===bag.rack?'取回行李':'请回到'+side+'行李架';
       if(luggage.textContent!==label)luggage.textContent=label;
       luggage.disabled=packing||!inside||!current||!near||!!wait||!Number.isFinite(t)||t>=current.arriveMotion||
        (!carrying&&near.rack!==bag?.rack);
       const recorded=carrying?'行李在手上，车厢里走得慢一些。放下后可恢复少量体力。':
        '行李已放在'+side+'行李架，空手行走恢复正常。';
       const known=['上车时行李在手上，走到行李架旁可以放下。',
        '行李在手上，车厢里走得慢一些。放下后可恢复少量体力。',
        '行李已放在左侧行李架，空手行走恢复正常。',
        '行李已放在右侧行李架，空手行走恢复正常。',
        '已把行李放到左侧行李架','已把行李放到右侧行李架',
        '已把行李放到左侧行李架 · 体力 +1','已把行李放到左侧行李架 · 体力 +2',
        '已把行李放到右侧行李架 · 体力 +1','已把行李放到右侧行李架 · 体力 +2',
        '已从左侧行李架取回行李','已从右侧行李架取回行李'];
       if(!packing&&known.includes(bagLine.textContent)&&bagLine.textContent!==recorded)
        bagLine.textContent=recorded
      };
      paintCabinLuggage(clock());
     }
    }
    if(!seat.spoke&&typeof seat.passenger==='string'&&seat.passenger.trim()){
     const chat=btn(panel,seat.action==='restless'?'陪'+seat.passenger+'说说话':'和'+seat.passenger+'打招呼',async()=>{
      chat.disabled=true;
      const result=await railLife({op:'talk',line:line.name});
      if(!result?.me)chat.disabled=false;
      scene.textContent=result?.me?.railJourney?.scene||result?.error||'正在同步，请稍等'
     })
    }

   })
  }
  const controls=flightHud?pilot(leg):null;
  if(controls){
   leg.controls=controls;
   const view=btn(flightHud,'机内活动',()=>{leg.inside=!leg.inside;world.classList.toggle('flying',!leg.inside);view.textContent=leg.inside?'跟随飞行':'机内活动'})
  }
  let lastFlight=start,releaseKeys;
  if(controls&&line.model!=null){
   const bar=add(flightHud,'div','');bar.className='flightControls';
   const keys={j:'left',l:'right',i:'fast',k:'slow',u:'up',o:'down',...(line.model<3?{h:'hover'}:{}),p:'auto'};
   for(const [n,name] of ['左转','右转','加速','减速','爬升','下降',...(line.model<3?['悬停 / 巡航']:[]),'自动返航线'].entries()){
    const key=Object.keys(keys)[n];
    btn(bar,name+' '+key.toUpperCase(),()=>controls.control(keys[key]))
   }
   const listen=e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||leg.inside||document.querySelector('dialog:modal')||e.target.matches('input,textarea,select'))return;
    const op=keys[e.key.toLowerCase()];
    if(op){e.preventDefault();e.stopImmediatePropagation();controls.control(op)}
   };
   window.addEventListener('keydown',listen,true);
   releaseKeys=()=>window.removeEventListener('keydown',listen,true)
  }
  const phase=line.mode==='航空'?add(flightHud||panel,'p','准备离港'):null;
  let alight=!!(express?.next&&railTrip.stopRequested),stopPending=false;
  if(trip.length>1||line.mode!=='航空'){
  const exit=btn(flightHud||panel,line.mode==='航空'?'抵达后出站':'下一站下车',async()=>{
   if(finishing||stopPending)return;
   if(express?.next){
    stopPending=true;exit.disabled=true;
    try{
     const reply=await railLife({op:'requestStop',journey:railTrip.id,generation:railTrip.generation,stop:!alight});
     if(!sameRail(reply?.me?.railJourney)||reply.me.railJourney.stopRequested!==!alight){
      note(reply?.error||'请重新确认下车请求');return
     }
    }catch{note('下车请求未确认，请重试');return}
    finally{stopPending=false;exit.disabled=false}
   }
   alight=!alight;
   exit.textContent=alight?'取消下车':line.mode==='航空'?'抵达后出站':'下一站下车';
   exit.setAttribute('aria-pressed',String(alight));
   if(railRide)railHud.requestStop(alight,express?express.legs.length-express.index:trip.length)
  });
  exit.setAttribute('aria-pressed',String(alight));
  if(alight){exit.textContent='取消下车';railHud.requestStop(true,express.legs.length-express.index)}
  }
  async function next(){
   if(finishing||stopPending)return;
   finishing=true;
   if(metroRide){
    const result=await settleMetro2Arrival(metroRide,railRecord,metro2,metroCid);
    if(!metroArrived(result?.me)){progress.title=result?.error||'等待到站确认';setTimeout(()=>{finishing=false},1000);return}
   }
   if(journey){
    await journey;
    if(boarded){
     const record=railRecord?.();
     const alreadyArrived=railArrived(record);
     if(express?.next&&sameRail(record?.railJourney))alight=record.railJourney.stopRequested===true;
     if(express?.next&&!alreadyArrived&&(!alight||confirmedContinuation(railTrip,record))){
      const result=confirmedContinuation(railTrip,record)?{me:record}:
       await railLife({op:'onward',journey:railTrip.id,generation:railTrip.generation}).catch(()=>null);
      if(!confirmedContinuation(railTrip,result?.me)){
       progress.title=result?.error||'等待续乘确认';
       setTimeout(()=>{finishing=false},1000);return
      }
      railHud.hide();dialog.append(panel);turnRail=drag=null;delete game.dataset.follow;track(null);
      leave();
      const nextLeg={...express.next};
      verifiedRail.set(nextLeg,result);trip=[nextLeg];from=leg.to;
      ride({through:true});return
     }
     if(railTrip)railArrivalCheckpoint?.(railTrip,verified.me,line);
     const reply=alreadyArrived?{me:record}:await railLife({op:'arrive',line:line.name,...(railTrip?{journey:railTrip.id}:{})}).catch(()=>null);
     if(!reply?.me||railTrip&&!railArrived(reply.me)){
      progress.title=reply?.error||'等待到站确认';
      setTimeout(()=>{finishing=false},1000);return
     }
    }
   }
   if(!hud.hidden){
    railHud.hide();dialog.append(panel);turnRail=drag=null;delete game.dataset.follow;track(null);

   }

   releaseKeys?.();leave();trip.shift();from=leg.to;
   if(!trip.length||alight){
    trip=null;dialog.close();arrive(leg.target||stops.get(from),line.mode);
    if(railTrip)railArrivalSaved?.();
    return
   }
   if(enforcePlatforms&&transfersAtArrival(leg,trip[0])){
    const final=trip.at(-1).to,nextLeg=trip[0];
    trip=null;dialog.close();arrive(stops.get(from),line.mode);
    // Never jump from an arriving cabin to a different service. The next
    // planner starts at the actual alighting point and offers its own walk.
    to=final;boarding=null;dialog.showModal();plan(nextLeg.line);return
   }
   ride({through:true})
  }

  let interfere;
  if(line.mode==='有轨电车'&&!leg.resumed&&canChallenge()){
   interfere=btn(panel,'争抢驾驶权',()=>{

    cancelAnimationFrame(frame);trip=null;boarding=null;leave();dialog.close();
    challenge(leg,()=>{
     trip=[{...leg,resumed:true,line:{...line,seconds:Math.max(.1,(progress.max-progress.value)/1000)}}];
     dialog.showModal();ride({resumed:true})
    })
   });
   interfere.disabled=!!wait
  }
  draw(line.mode,line.color,null,t=>{
   if(finishing||boardingPending)return;
   if(checkTime){
    t=checkTime(t);
    if(!Number.isFinite(t))return
   }
   if(interfere)interfere.disabled=t<start;
   if(metroRide)heading.textContent=t<start?'车门即将关闭 · '+line.name:line.mode+' · '+line.name;
   if(wait)heading.textContent=t<start?'候车 · '+Math.ceil((start-t)/1000)+' 秒':line.mode+' · '+line.name;
   paintCabinRest?.(t);paintCabinInquiry?.(t);paintCabinWindow?.(t);paintCabinLuggage?.(t);
   if(express)railHud.stationStop(leg.from,leg.to,Math.ceil((railTrip.departMotion-t)/1000));
   if(express&&t<railTrip.departMotion){
    heading.textContent=express.service+' · '+leg.from+' 停靠中 · '+Math.ceil((railTrip.departMotion-t)/1000)+' 秒后开车';
    railRatio=0;paintRailPosition();return
   }
   if(express)heading.textContent=express.service+' · 下一站 '+leg.to+' · 到站还需 '+durationText((railTrip.arriveMotion-t)/1000);
   const elapsed=railTrip?railwayElapsed(railTrip,t):Math.max(0,t-start);
   if(elapsed===null)return;
   progress.value=elapsed;
   if(phase){
    const label=progress.position<.12?'起飞爬升':progress.position<.85?'巡航':'进近降落';
    phase.textContent=label+' · 剩余 '+Math.ceil((progress.max-progress.value)/1000)+' 秒'
   }
   if(controls){
    const landed=controls.step(Math.max(0,t-lastFlight)/1000),s=controls.state;
    lastFlight=t;
    progress.value=progress.max*Math.max(0,1-s.remaining/line.km);
    phase.textContent=(s.auto?'自动':'手动')+' · '+s.phase+' · 航向 '+s.course+'° / 目标 '+s.bearing+'° · '+s.remaining.toFixed(1)+' km · '+s.speed+' km/h · '+s.altitude+' m'+(s.remaining<2&&s.altitude>400?' · 请下降':'');
    if(landed&&t-start>=progress.max)next();
    return
   }
   if(progress.value>=progress.max){if(!railTrip||departureReady())next();return}
   if(route){
    railRatio=railRide&&railTrip?.timing==='distance-v2'&&line.km?railPosition(line,progress.position):progress.position;
    paintRailPosition()
   }
  },line.model,controls,()=>{checkTime?.(null);paintCabinRest?.(null)})
 }
 function carsPage(){
  reset('私家车库');
  const [name,top,accel,,style]=cars[selected];
  draw('私家车',colors[paint],style);
  const turn=add(panel,'div','拖动车身查看各面　');
  for(const [label,angle] of [['正面',Math.PI/2],['侧面',0],['斜前',.58],['车尾',-1.94]])
   btn(turn,label,()=>screen.dataset.angle=angle);
  note(name+' · 最高 '+Math.round(kmh(top))+' km/h · 加速至极速 '+(top/accel).toFixed(1)+' 秒');
  const spec=catalog[style],group=modelGroup(selected);
  screen.dataset.model=style;
  const selector=add(panel,'section','');selector.className='catalog';
  const picker=add(selector,'select','');picker.setAttribute('aria-label','车型分类');
  groups.forEach((label,i)=>picker.add(new Option(label+' · '+(i===0?6:10),i)));
  picker.value=String(group);
  const search=add(selector,'input','');search.type='search';search.placeholder='搜索 '+cars.length+' 款车型';
  search.setAttribute('aria-label','查找车辆');
  const row=add(panel,'div','');
  function choose(i){
   selected=i;paint=paintFor(garage(),i);screen.dataset.working='false';carsPage()
  }
  function fill(){
   row.replaceChildren();
   const term=search.value.trim();
   for(const [i,[title]] of cars.entries()){
    if(term?!title.includes(term):modelGroup(i)!==Number(picker.value))continue;
    const item=btn(row,title,()=>choose(i));
    item.dataset.model=cars[i][4];item.setAttribute('aria-pressed',String(i===selected))
   }
   if(!row.children.length)row.textContent='未找到车型，试试“消防”或“旅行”'
  }
  picker.onchange=()=>choose(cars.findIndex((_,i)=>modelGroup(i)===Number(picker.value)));
  search.oninput=fill;fill();
  note((spec?.axles||2)+' 轴 · '+cars[selected][5]+' 位乘客 · '+cars[selected][6]+' 箱货'+(spec?.rough?' · 可通行风雨路段':''));
  if(spec&&workingKits.includes(spec.kit)){
   const control=btn(panel,'演示作业',()=>{screen.dataset.working=String(screen.dataset.working!=='true');control.setAttribute('aria-pressed',screen.dataset.working)});
   control.setAttribute('aria-pressed',screen.dataset.working||'false')
  }
  screen.dataset.paint=paint;
  const finish=liveryFor(garage(),selected);
  screen.dataset.livery=finish;
  const palette=add(panel,'div','车漆 · '+paintNames[paint]+'　');
  btn(palette,'原厂色',()=>{paint=stockPaint(selected);paintModel(selected,null);decorate(selected,0);carsPage()});
  add(palette,'br','');
  colors.forEach((color,i)=>{
   const b=btn(palette,i===paint?'✓':'',()=>{paint=i;paintModel(selected,i);carsPage()});
   b.style.background=color;b.className='swatch';b.setAttribute('aria-label',paintNames[i]);
   b.setAttribute('aria-pressed',String(paint===i));b.title=paintNames[i]
  });
  const trim=add(palette,'select','');
  trim.setAttribute('aria-label','车身涂装');
  liveries.forEach((name,i)=>trim.add(new Option('涂装 · '+name,i)));
  trim.value=String(finish);
  trim.onchange=()=>{
   const n=Number(trim.value);
   decorate(selected,n);screen.dataset.livery=n
  };
  const info=garage();
  const price=quoteCar(selected);
  note('裸车 '+yuan(price.retail)+' · 落地约 '+yuan(price.total));
  const blocked=!canDrive(selected);
  if(blocked)note('特种车辆 · 限'+specialPermit(selected).label+'使用。当前身份不可驾驶、购买或租借。');
  else if(!formalVehicles)note('免费试驾不取得车辆产权，不能接营运订单。');
  if(canChallenge())btn(panel,'去车行看报价',()=>{dialog.close();dealership(selected)});
  if(formalVehicles){
   note('正式世界只允许驾驶已购或租借且有合规提车位的车辆。');
   if(!blocked)btn(panel,'查找本人车辆',()=>{dialog.close();drive(selected,paint)});
   return
  }
  note('本机车库 · 累计行驶 '+kilometres(info.distance).toFixed(2)+' km');
  if(blocked){
   if(canChallenge()){
    const warn=btn(panel,'违规尝试驾驶',()=>{
     warn.disabled=true;
     note('未经许可驾驶特种车辆属于游戏内违法行为。警方会制止，可能带往警察局拘留。');
     btn(panel,'放弃，返回看车',carsPage);
     btn(panel,'确认违规尝试',()=>{
      const station=nearest(...position());
      const city=station?.city??(station?.name==='云埠码头'?1:station?.name==='松泽湖畔'?2:0);
      dialog.close();attempt(selected,city)
     }).scrollIntoView({block:'nearest'})
    })
   }
   return
  }
  btn(panel,'调车并驾驶',()=>{dialog.close();drive(selected,paint)}).className='primary';
  for(const dir of [-1,1,-2])btn(panel,dir===-2?'驶向西方':dir===-1?'驶向北方':'驶向南方',()=>{
   dialog.close();drive(selected,paint,dir)
  });
  if(info.parked)btn(panel,'导航到停车处',()=>{dialog.close();locate(info.parked)})
 }
 function shuttle(target){
  if(national&&(target.mode==='航空'||stops.get(target.name)?.mode==='航空')){
   if(dialog.open)dialog.close();return
  }
  const [x,y]=position();
  if(streetBus){
   reset('查车次与路线');
   const operating=officialTransitPresentation([],l=>streetBus.serves(l),streetBus.publicServices?.()??streetBus.services?.()).operating;
   const check=targetBusReachability(target.name,operating,{x,y},busPlatform,busWalkingConnection,streetBus.localState?.());
   const message={
    'walk-to-running':'有开往「'+target.name+'」的运营线路。先步行到站；车辆未到时在站牌候车。',
    'no-verified-walk':'有开往「'+target.name+'」的运营线路，但尚未核对从当前位置步行去发车站的路线。',
    validating:'附近实车线路仍在核验；当前还不能确认能否到「'+target.name+'」。',
    'not-open':'本地接驳未通过开放核验，当前没有可确认直达「'+target.name+'」的实车。',
    'not-listed':'当前运营列表未查到直达「'+target.name+'」的实车，可另查换乘或步行。'
   };
   note(message[check.state]);
   for(const leg of check.direct)btn(panel,leg.line.name+' · '+leg.from+' → '+leg.to+' · 查候车点',()=>{
    to=leg.to;plan(leg.line,leg);
   });
   for(const {station,distance,lines} of check.nearby){
    const metres=kilometres(distance)*1000;
    const label=metres<1?'已在附近':'步行 '+Math.ceil(metres)+' 米';
    note(station+' · '+label+' · '+lines.join('、'));
    if(guideToTransitStop)btn(panel,'步行到 '+station,()=>{
     dialog.close();guideToTransitStop(stops.get(station),'公交')
    });
   }
   if(!check.nearby.length)note('未查到从当前位置短程步行可达的运营站牌。');
   btn(panel,'查看运营班次',()=>{
    from=nearest(...position())?.name;
    to=stops.has(target.name)&&target.name!==from?target.name:undefined;
    plan();
   }).className='primary';
   if(findPlace)btn(panel,'找地点或改为步行',()=>{dialog.close();findPlace()});
   return;
  }
  const origin=enforcePlatforms?nearest(x,y):null;
  const u=origin?origin.i*width+300:x,v=origin?originY(origin.j)+280:y;
  const distance=travelKm(u,v,target)*24000;
  const seconds=Math.max(3,Math.ceil(kilometres(distance)*3600/(60*50)));
  // The charter alights at the destination curb, not inside an arbitrary
  // building or at a saved coordinate selected from the menu.
  const destination=enforcePlatforms?{name:target.name,i:target.i,j:target.j}:target;
  const leg={from:origin?.name??'当前位置',origin,to:target.name,target:destination,line:{name:'接驳车',mode:'公交',color:'#287574',seconds}};
  const board=()=>{
   if(trip||!departureReady()||!atBoardingPoint(leg))return false;
   trip=[leg];ride();return !!trip;
  };
  if(!enforcePlatforms){board();return}
  reset('接驳车');
  note(leg.from+' → '+leg.to+'，到目的区域的站牌下车。');
  if(!departureReady()){
   note(clockReady()?'正式世界暂停或角色尚未启用，车辆暂不发车。':'正式时钟未连接，暂不能上车。');
   if(!atBoardingPoint(leg))offerWalk(leg,board);
  }else if(atBoardingPoint(leg))btn(panel,'上车出发',board).className='primary';
  else offerWalk(leg,board,{automatic:true});
 }
 function rapid(){
  reset('轨道交通与城市干道');
  note(enforcePlatforms?'先步行到站牌或进入站厅；选站只规划路线。':'选站可以乘坐接驳车，沿街上天桥或从 M 入口进地铁。');
  towns.forEach((name,i)=>{
   const road=avenues[i*2],express=avenues[i*2+1];
   add(panel,'h3',name+' · '+road.road);
   const layout=expansion[i-3];
   if(layout)note(layout.layout+' · '+layout.columns.length+' 条南北干道 · '+(layout.tram<layout.bypassRow?'电车在快速路以北':'电车在快速路以南'));
   const row=add(panel,'div','');
   btn(row,'直达'+road.stops[0].name,()=>{shuttle(road.stops[0])});
   btn(row,'六车道 · '+express.road,()=>{shuttle({name:express.road,i:express.left+4,j:express.j})});
   for(const axis of spines.filter(s=>s.city===i)){
    btn(row,'南北 · '+axis.name,()=>{shuttle({name:axis.name,i:axis.i,j:express.j-1})})
   }
   for(const route of railways.filter(r=>r.railCity===i)){
    const r=add(panel,'div',route.mode+' · '+route.name);
    r.style.borderColor=route.color;
    add(r,'br','');
    for(const name of route.path)btn(r,name,()=>{to=name;plan(route);panel.scrollTop=0}).disabled=from===name
   }
  })
 }
 function intercity(){
  reset('铁路与航空');
  draw('高铁','#25658b');
  note('到机场后步行进大厅，到登机口选航班。高铁请进站到检票口。');
  for(const [i,town] of towns.entries()){
   if(!terminals.some(t=>t.city===i))continue;
   add(panel,'h3',town);
   for(const q of terminals.filter(station=>station.city===i)){
    const row=add(panel,'div',q.name+' · '+(q.mode==='航空'?'机场':'高铁站'));
    row.style.borderColor=q.mode==='航空'?'#287574':'#336494';add(row,'br','');
    if(!national||q.mode!=='航空')btn(row,'接驳到'+q.name,()=>{shuttle(q)});
    else if(guideToTransitStop)btn(row,'导航到机场',()=>{dialog.close();guideToTransitStop(q,'航空')});
    if(q.name!==from)btn(row,'规划到站路线',()=>{to=q.name;plan();panel.scrollTop=0})
   }
  }
  panel.scrollTop=0
 }
 if(!formalVehicles){btn(modes,'乘车',()=>plan());btn(modes,'轨道交通',rapid);btn(modes,'铁路与航空',intercity);btn(modes,'私家车',carsPage)}
 // Pending authorization retains the existing Escape gate. The finder
 // back form must respect that same gate while a real booking is in flight.
 dialog.querySelector('form').addEventListener('submit',e=>{
  if(!returnToFinder)return;
  e.preventDefault();
  if(!trip&&!pendingFlight&&!ordinaryPending)dialog.close(findReturn);
 });
 dialog.oncancel=e=>{
  if(trip||pendingFlight||ordinaryPending){e.preventDefault();return}
  if(returnToFinder){e.preventDefault();dialog.close(findReturn)}
 };
 dialog.onclose=()=>{
  if(dialog.open)return;
  const back=dialog.returnValue===findReturn?returnToFinder:null;
  finderBack(null);
  if(hud.hidden&&!flightHud)cancelAnimationFrame(frame);
  back?.();
 };
 const open=(station,mode,{onBack}={})=>{
  if(trip||onBack&&(pendingFlight||ordinaryPending||dialog.open))return false;
  if(formalVehicles&&(!station?.name||!mode||mode==='shuttle')){findPlace?.();return false}
  dialog.returnValue='';
  finderBack(onBack);
  if(mode==='shuttle'){dialog.showModal();shuttle(station);return true}
  if(formalVehicles&&mode==='航空'){
   const origin=charterAirportOrigin(station,atAirportGate,atTransitStop);
   boarding=null;cancelAnimationFrame(frame);screen.hidden=true;reset('机场现场服务');
   if(!dialog.open)dialog.showModal();
   note('普通民航客运尚未开放。这里不提供航班售票或自动登机。');
   if(!origin){note('请本人进入实际机场，并走到该机场的登机口。');return true}
   if(!flight||!departureReady()){note(boardingIssue()||'现场通航调度暂不可用。');return true}
   draw('航空',aircraft[0].color);
   airService(origin);
   return true
  }
  ({selected,paint}=garage());screen.dataset.working='false';
  const [x,y]=position(),here=nearest(x,y)?.name;
  from=station?.name&&(!enforcePlatforms||atTransitStop(station,mode??station.mode??'公交'))?station.name:here;
  boarding=enforcePlatforms&&mode==='地铁'&&metro2Stops.includes(from)?lines.find(r=>r.name===metro2Name):lines.find(r=>r.mode===mode&&r.path.includes(from))||null;
  if(boarding){
   const idx=boarding.path.indexOf(from);
   to=enforcePlatforms&&boarding.name===metro2Name?metro2Stops.find(name=>name!==from):boarding.path[idx+1]||boarding.path[idx-1]
  }else if(formalVehicles)to=from;
  else to=from==='银杏路'?'湖畔公园':'银杏路';
  dialog.showModal();plan(boarding);return true
 }
 open.resumeRail=me=>{
  if(!enforcePlatforms||trip||pendingFlight||ordinaryPending||!clockReady())return false;
  const auth=me?.railJourney;
  const line=connections.find(l=>l.name===auth?.line&&['高铁','普通铁路'].includes(l.mode));
  if(!railwayPassage(auth,line,me?.generation)||(railwayElapsed(auth,clock())===null&&!(expressJourney(auth,me.generation)&&Number.isFinite(clock())&&clock()>=auth.departMotion-dwellMs)))return false;
  const leg={line,from:auth.from,to:auth.to};
  verifiedRail.set(leg,{me});trip=[leg];ride({resumed:true});return !!trip
 };
 open.legacyRailChoice=(me,worldClock)=>legacyRailArrival(me?.railJourney,
  connections.find(l=>l.name===me?.railJourney?.line),worldClock);
 open.confirmLegacyRail=async(me,worldClock)=>{
  const choice=open.legacyRailChoice(me,worldClock);
  if(!enforcePlatforms||!choice?.ready||trip||pendingFlight||ordinaryPending||!departureReady()||!railLife)return null;
  const {line,from,to,departedAt,until}=choice,generation=me.generation??0;
  const destination=stops.get(to),mode=connections.find(q=>q.name===line)?.mode;
  if(!destination||!['高铁','普通铁路'].includes(mode))return null;
  ordinaryPending=true;
  try{
   const reply=await railLife({op:'legacyArrive',line,from,to,departedAt});
   const current=railRecord?.();
   const same=r=>r.generation===generation&&r.line===line&&r.from===from&&r.to===to&&r.departedAt===departedAt&&
    r.arrivedAt===until&&typeof r.legacyBoardReceipt==='string';
   if(reply?.me?.railHistory?.some(same)&&current?.railHistory?.some(same)&&
      (me.cid==null||me.cid===current.cid)){
    dialog.close();arrive(destination,mode);return {ok:true};
   }
   return {error:reply?.error||'未核对到原行程到站回执。'}
  }finally{ordinaryPending=false}
 };
 function enterMetro2(auth,resumed){
  const duration=metro2JourneyDuration(auth);
  if(trip||pendingFlight||ordinaryPending||!duration||!departureReady())return false;
  const line={...lines.find(l=>l.name===metro2Name),seconds:duration/50000};
  const leg={line,from:auth.from,to:auth.to};
  verifiedMetro2.set(leg,auth);
  trip=[leg];ride({resumed});return !!trip
 }
 open.resumeMetro2=(auth,generation)=>auth?.generation===(generation??0)&&enterMetro2(auth,true);
 open.boardMetro2=async station=>{
  const service=metro2SampleAtMotion(clock());
  if(trip||pendingFlight||ordinaryPending||!metro2||!departureReady()||!service||service.from!==station||!service.docked||service.doors<.8||
     !atTransitStop(stops.get(station),'地铁'))return {error:'请等列车停稳开门，并在真实站台上车。'};
  const reply=await metro2({op:'board',from:service.from,to:service.to,service:service.id});
  const auth=reply?.me?.metro2Journey;
  if(!auth||auth.id!==service.id||auth.from!==service.from||auth.to!==service.to)
   return {error:reply?.error||'尚未收到正式乘车确认。'};
  if(!enterMetro2(auth,false))return {error:'行程已登记，等同步后恢复。'};
  return {ok:true}
 };
 open.refreshPhysicalServices=()=>{
  if(!dialog.open||trip||heading.textContent!=='公共交通')return;
  const top=panel.scrollTop,search=panel.querySelector('[aria-label="查找车站"]')?.value;
  const page=Number(panel.querySelector('[aria-label="目的站"]')?.dataset.page??0);
  plan(undefined,undefined,{search,page});
  panel.scrollTop=top
 };
 return open
}
