import {metro2Link,metro2Name} from './city2d-corridors.js?v=w63owner2-r149-pr71';
const validScope=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const prefix='xile.world63.visual-return.v1:';
const coord=n=>Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER;
const indoorScene=value=>typeof value==='string'&&value.length>0&&value!=='street';

// Until both pieces of the first authoritative view exist, the initial
// camera is only a placeholder. A later network miss does not move it.
export function streetReentryStatus({painted,clockReady,pending,scope,locked}){
 if(locked)return 'identity-changed';
 return painted||clockReady&&!pending&&validScope(scope)?'ready':'waiting';
}

export function originPose(coreX,coreY){
 return {x:coreX+160,y:coreY+200};
}

// A restored local pose wins over a later origin/stale hydration sample.
export function preferLocalPose(local,incoming,origin=null){
 const usable=p=>p&&coord(p.x)&&coord(p.y);
 if(usable(local)){
  if(!usable(incoming))return local;
  if(origin&&incoming.x===origin.x&&incoming.y===origin.y&&(local.x!==origin.x||local.y!==origin.y))return local;
  if(Number.isFinite(local.at)&&Number.isFinite(incoming.at)&&incoming.at<local.at)return local;
  return local;
 }
 return usable(incoming)?incoming:usable(origin)?origin:null;
}

function normalizePose(p,walkable,lakewalkable=()=>false){
 if(!p||p.mode!=='national-63'||!coord(p.x)||!coord(p.y))return null;
 if(p.version===1&&p.scene==='street'){
  return walkable(p.x,p.y)?{version:1,mode:'national-63',scene:'street',x:p.x,y:p.y}:null;
 }
 if(p.version!==2)return null;
 // An explicitly local lake camera is not an ordinary walk, route or ride.
 if(p.scene==='lake'){
  if(!Number.isSafeInteger(p.lakeKey)||p.lakeKey<=0||!lakewalkable(p.x,p.y,p.lakeKey))return null;
  return {version:2,mode:'national-63',scene:'lake',x:p.x,y:p.y,lakeKey:p.lakeKey,at:p.at};
 }
 if(p.scene==='indoor'){
  if(!indoorScene(p.locationId)||!Number.isFinite(p.floor)||p.floor<1)return null;
  return {version:2,mode:'national-63',scene:'indoor',x:p.x,y:p.y,locationId:p.locationId,floor:p.floor,
   streetX:coord(p.streetX)?p.streetX:undefined,streetY:coord(p.streetY)?p.streetY:undefined,at:p.at};
 }
 if(p.scene==='drive'||p.scene==='auto'||p.scene==='street'){
  if(p.scene==='street'&&!walkable(p.x,p.y))return null;
  return {version:2,mode:'national-63',scene:p.scene,x:p.x,y:p.y,
   heading:Number.isFinite(p.heading)?p.heading:undefined,at:p.at};
 }
 return null;
}

// Scope must come from the authenticated national view. The browser stores
// only its own last camera pose, not authority or identity.
export function visualReturnMemory({storage,walkable,lakewalkable=()=>false,now=()=>performance.now()}){
 let first=null,active=null,changed=false,lastAt=-Infinity,lastPoint='',restored=null;
 const validStreet=p=>p?.version===1&&p.mode==='national-63'&&p.scene==='street'&&
   coord(p.x)&&coord(p.y)&&walkable(p.x,p.y);
 return {
  saveHallWalk,takeHallWalk,
  // For asynchronous verified map admission only. No scope mutation, no
  // accepted pose, and no position write: observe still validates walkability.
  geometryCandidate(scope){
   if(!validScope(scope)||changed||first&&scope!==first)return null;
   try{return normalizePose(JSON.parse(storage().getItem(prefix+scope)),()=>true,()=>true)}catch{return null}
  },
  observe(scope){
   if(!validScope(scope)){active=null;return null}
   if(first&&scope!==first){active=null;changed=true;return null}
   if(changed)return null; // Another account/world appeared in this tab. Reload first.
   active=scope;
   if(first)return null;
   first=scope;
   try{
    const saved=normalizePose(JSON.parse(storage().getItem(prefix+scope)),walkable,lakewalkable);
    if(saved){restored=saved;lastPoint=saved.x+'/'+saved.y;return {x:saved.x,y:saved.y}}
   }catch{/* Storage unavailable or invalid. Do not guess. */}
   return null
  },
  pose:()=>restored,
  locked:()=>changed,
  remember(x,y,force=false){
   if(!active||changed)return false;
   const key=x+'/'+y,at=now();
   if(key===lastPoint||!force&&at-lastAt<250)return false;
   const p={version:1,mode:'national-63',scene:'street',x,y};
   if(!validStreet(p))return false;
   try{
    storage().setItem(prefix+active,JSON.stringify(p));
    lastPoint=key;lastAt=at;return true
   }catch{return false}
  },
  rememberPose(pose,force=false){
   if(!active||changed||!pose)return false;
   const next=normalizePose({version:2,mode:'national-63',at:Date.now(),...pose},walkable,lakewalkable);
   if(!next)return false;
   const key=[next.scene,next.locationId||'',next.floor||'',next.x,next.y].join('/');
   const at=now();
   if(key===lastPoint||!force&&at-lastAt<250)return false;
   try{
    storage().setItem(prefix+active,JSON.stringify(next));
    lastPoint=key;lastAt=at;restored=next;return true
   }catch{return false}
  }
 }
}

// Single-tab walking intent. Never restore an old path, arrival callback,
// transport leg or position. The current street pose must match independently.
const walkKey='xile.world63.walk-intent.v1';
export function saveWalkIntent(storage,scope,pose,marker,trip=null,running=false){
 try{
  storage().removeItem(walkKey);
  if(!validScope(scope)||pose?.scene!=='auto'||!coord(pose.x)||!coord(pose.y)||
     !marker?.station?.point||marker.mode!=='步行'||!marker.transit)return;
  const {x,y,name}=marker;
  if(trip){
   const end=trip.destination;
   if(trip.state!=='last'||trip.scope!==scope||!end||end.x!==x||end.y!==y||end.name!==name)return;
  }else if(!marker.station.point.personalWalk)return;
  storage().setItem(walkKey,JSON.stringify({scope,at:pose.at,px:pose.x,py:pose.y,x,y,name,running:running===true}));
 }catch{}
}
export function takeWalkIntent(storage,scope,pose){
 try{
  const raw=storage().getItem(walkKey);
  storage().removeItem(walkKey);
  if(!raw||!validScope(scope)||pose?.scene!=='auto')return null;
  const p=JSON.parse(raw);
  if(p?.scope!==scope||p.px!==pose.x||p.py!==pose.y||!Number.isFinite(p.at)||p.at!==pose.at||
     !coord(p.x)||!coord(p.y)||typeof p.name!=='string'||!p.name||p.name.length>160)return null;
  return {x:p.x,y:p.y,name:p.name,...(p.running===true?{running:true}:{})}
 }catch{return null}
}

// A tab can remember an approved queue, never a seat or a vehicle position.
const busQueueKey='xile.world63.bus-queue.v1';
function busQueuePlan(scope,pose,source,continues,metroFirst=false){
 // A platform walk and its following buses use the existing five-bus
 // continuation limit. Preserve the separate manual and through-bus rules.
 if(metroFirst&&(source?.manual||source?.coast||source?.legs?.length>6||
    !['auto','indoor'].includes(pose?.scene)))return null;
 if(!validScope(scope)||!metroFirst&&pose?.scene!==(source?.manual===true?'street':'auto')||!coord(pose.x)||!coord(pose.y)||!Number.isFinite(pose.at)||
    source?.scope!==scope||!Array.isArray(source.legs)||!source.legs.length||source.legs.length>192)return null;
 const text=v=>typeof v==='string'&&v.trim()&&v.length<=160;
 if(source.manual===true){
  const {from,to,line,throughTo}=source.legs[0]??{};
  if(source.legs.length!==1||source.approach||line?.mode!=='公交'||from===to||
     ![from,to,line.name,line.route].every(text)||throughTo!=null&&!text(throughTo))return null;
  return {scope,manual:true,legs:[{from,to,throughTo,line:{mode:'公交',name:line.name,route:line.route}}]}
 }
 const {x,y,name}=source.destination??{};
 if(!coord(x)||!coord(y)||!text(name))return null;
 const legs=[],seen=new Set();
 for(const part of source.legs){
  const {from,to,line}=part??{};
  // A platform walk starts with one metro. A saved bus queue starts at a curb.
  if(!legs.length&&metroFirst!==(line?.mode==='地铁'))return null;
  if(line?.mode==='地铁'){
   if(legs.some(l=>l.line.mode==='地铁')||!metro2Link(from,to)||
      line.route!=='metro2:'+from+'>'+to||seen.has(line.route))return null;
   seen.add(line.route);
   legs.push({from,to,line:{mode:'地铁',route:line.route,label:metro2Name,path:[from,to]}});
   continue;
  }
  if(line?.mode!=='公交'||from===to||![from,to,line.name,line.route].every(text)||seen.has(line.route))return null;
  seen.add(line.route);
  legs.push({from,to,line:{mode:'公交',name:line.name,route:line.route}});
 }
 if(legs.filter((leg,i)=>!i||!continues?.(legs[i-1],leg)).length>6)return null;
 return {scope,legs,destination:{x,y,name},partial:source.partial===true,longEgress:source.longEgress===true};
}
export function saveBusQueue(storage,scope,pose,trip,wait,running=false,continues=null){
 try{
  storage().removeItem(busQueueKey);
  if(!trip&&wait?.planned&&wait.from===wait.planned.from&&wait.to===wait.planned.to&&wait.route===wait.planned.line?.route){
   trip={index:0,scope,manual:true,leg:wait.planned,legs:[wait.planned],state:'wait'}
  }
  if(!Number.isInteger(trip?.index)||trip.index<0||!trip.leg||trip.leg!==trip.legs?.[trip.index])return;
  const approach=trip.state==='approach'||trip.state==='verify-approach';
  if(approach&&(trip.metro||trip.coast||wait||trip.leg.line?.mode!=='公交'))return;
  if(!approach&&trip.state!=='verify-wait'&&(trip.state!=='wait'||!wait||trip.leg!==wait.planned||
     wait.route!==trip.leg.line.route||wait.from!==trip.leg.from||wait.to!==trip.leg.to))return;
  const plan=busQueuePlan(scope,pose,{...trip,legs:trip.legs.slice(trip.index)},continues);
  const runToStop=approach&&(trip.state==='verify-approach'?trip.runToStop===true:running===true);
  if(plan)storage().setItem(busQueueKey,JSON.stringify({...plan,approach,runToStop,runAfterWait:!approach&&running===true,at:pose.at,px:pose.x,py:pose.y}));
 }catch{}
}
export function takeBusQueue(storage,scope,pose,continues=null){
 try{
  const raw=storage().getItem(busQueueKey);
  storage().removeItem(busQueueKey);
  if(!raw||!pose)return null;
  const p=JSON.parse(raw);
  if(p?.px!==pose.x||p.py!==pose.y||p.at!==pose.at)return null;
  const plan=busQueuePlan(scope,pose,p,continues);
  return plan?{...plan,...(p.approach===false&&p.runAfterWait===true?{runAfterWait:true}:{}),index:0,leg:plan.legs[0],...(p.approach===true&&p.runToStop===true?{runToStop:true}:{}),state:p.approach===true?'verify-approach':'verify-wait'}:null;
 }catch{return null}
}

// Persist only the remaining itinerary. Train legs use the index of the
// following leg, unlike bus queues which use the current leg's index.
const metroApproachKey='xile.world63.metro-approach.v1';
function approachSite(pose,from,station){
 if(pose?.scene==='auto')return 'street';
 if(pose?.scene==='indoor'&&pose.floor===1&&/^metro-(0|[1-9]\d*)$/.test(pose.locationId)&&
    station===from)return pose.locationId;
 return null
}
export function saveMetroApproach(storage,scope,pose,trip,station,running=false){
 try{
  storage().removeItem(metroApproachKey);
  if(trip?.metro!==true||trip.manual||trip.coast||!Array.isArray(trip.legs)||!Number.isInteger(trip.index)||
     trip.index<1||trip.index>trip.legs.length)return;
  const site=approachSite(pose,trip.from,station),current=trip.legs[trip.index-1];
  if(!site||trip.state!==(site==='street'?'metro-approach':'metro-platform')||
     !current||trip.leg!==current||current.from!==trip.from||current.to!==trip.to||
     current.line?.mode!=='地铁')return;
  const legs=trip.legs.slice(trip.index-1);
  // A direct trip uses the short service key. Store the directed key.
  if(current.line.route==='metro2'&&trip.legs.length===1)
   legs[0]={...current,line:{mode:'地铁',route:'metro2:'+current.from+'>'+current.to}};
  const plan=busQueuePlan(scope,pose,{...trip,legs},null,true);
  if(plan)storage().setItem(metroApproachKey,JSON.stringify({...plan,site,px:pose.x,py:pose.y,
   at:pose.at,running:site==='street'&&running===true}));
 }catch{}
}
export function takeMetroApproach(storage,scope,pose,station){
 try{
  const raw=storage().getItem(metroApproachKey);
  storage().removeItem(metroApproachKey);
  if(!raw||!pose)return null;
  const p=JSON.parse(raw);
  if(p?.px!==pose.x||p.py!==pose.y||p.at!==pose.at)return null;
  const plan=busQueuePlan(scope,pose,p,null,true);
  if(!plan)return null;
  const leg=plan.legs[0],{from,to}=leg,site=approachSite(pose,from,station);
  if(!site||p.site!==site)return null;
  return {...plan,metro:true,from,to,index:1,leg,state:site==='street'?'metro-approach':'metro-platform',
   ...(site==='street'&&p.running===true?{runToGate:true}:{})}
 }catch{return null}
}

// One tab may resume a walk to a public hall sign. The goal is only a
// local landmark ID, never a saved path, ticket, seat or board operation.
const hallWalkKey='xile.world63.hall-walk.v1';
const hallGoals=new Set(['service','ordinaryRail','exit']);
function hallIdentity(scope,pose,data){
 const me=data?.me,life=me?.generation??data?.life?.generation;
 if(!validScope(scope)||data?.visualReturnScope!==scope||!me||me.railJourney||me.metro2Journey||
    me.ride||me.tram||me.incident||!Number.isSafeInteger(life)||life<1||
    data.life?.generation!=null&&data.life.generation!==life||
    pose?.scene!=='indoor'||pose.floor!==1||!/^metro-(0|[1-9]\d*)$/.test(pose.locationId)||
    ![pose.x,pose.y,pose.at].every(coord))return null;
 return JSON.stringify([scope,life,pose.locationId,pose.at,pose.x,pose.y]);
}
export function saveHallWalk(storage,scope,pose,data,id){
 try{
  const tab=storage();tab.removeItem(hallWalkKey);
  const key=hallIdentity(scope,pose,data);
  if(key&&hallGoals.has(id))tab.setItem(hallWalkKey,JSON.stringify({key,id}));
 }catch{}
}
export function takeHallWalk(storage,scope,pose,data){
 try{
  const tab=storage(),raw=tab.getItem(hallWalkKey);
  tab.removeItem(hallWalkKey);
  const key=hallIdentity(scope,pose,data),saved=JSON.parse(raw);
  return key&&saved?.key===key&&hallGoals.has(saved.id)?saved.id:null;
 }catch{return null}
}
