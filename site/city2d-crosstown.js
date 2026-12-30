import {survey} from './city2d-crosstown-survey.js';
import {streetTop,streetInset,metre,blockKey} from './city2d-grid.js';
import {roadVehicleFootprint} from './city2d-traffic.js?v=w63owner2-r350-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-acceptedRoadClosureR1014v2';
import {onRoad} from './city2d-streets.js?v=w63owner2-r149-pr71-zebra-foot-4d0cf160bec8';
import {clearDriveHull} from './city2d-drive-ground.js?v=w63owner2-r356-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32fixture514-d3474dc3da63-waterHull-2e58066ea37c-vehicleWater-80952aa7dd34-fixtureCue-aa6c9b3d0391';

// One clock for traffic lights, departures, interpolation and seat recovery.
// At 210 px/s the centre crosses each junction at phase 1020 of its 4000 ms cycle.
const headway=720000,dwell=18000,speed=.21,ramp=2000,phase=1020-326/speed-ramp/2-dwell;
const localY=j=>streetTop(j)+streetInset(j)+280;
const sideNames=['西口','西街','西里','西苑','西坊','西门','西园','西区','西村','西郊','西郊新村','西郊南里','西郊外环'];
const shift=r=>{const f=Math.min(1,Math.max(0,(r-35)/330));return 57*(1-f*f*(3-2*f))};
let extra=0;
for(let r=35;r<365;r++)extra+=2*(Math.hypot(1,shift(r+1)-shift(r))-1);
function point(p){return {x:p.i*840+420-p.d*290,y:localY(p.j)+154*p.d}}
function pose(w,run,t){
 if(!run||!Number.isFinite(t)||t<0)return null;
 const k=Math.floor((t-run.start+.0001)/headway),start=run.start+k*headway;
 const elapsed=t-start,stopped=elapsed<dwell;
 if(elapsed>=run.duration-.0001){
  if(!run.terminal||elapsed>=run.duration+60000)return null;
  const {q,entry,key}=run,p=point(q);
  return {bus:true,vehicleId:entry.id+'/'+q.d+'/'+k,route:key+'#rest',name:entry.name,
   groundRevision:w.busGroundRevision?.()??0,cycle:k,color:entry.color,
   x:p.x-q.d*36,y:p.y-q.d*61,angle:q.d===1?0:Math.PI,spin:run.span/8,
   layover:true,alightOnly:true,brake:true,stopped:false,atStop:null,nextStop:null}
 }
 const {p,q,key,entry}=run,d=p.d;
 const u=Math.max(0,elapsed-dwell),v=run.duration-elapsed;
 const dist=u<ramp?speed*u*u/(2*ramp):v<ramp?run.span-speed*v*v/(2*ramp):(u-ramp/2)*speed;
 const remaining=run.span-dist;
 const offset=shift(Math.min(dist,remaining)),curb=point(p);
 const gradient=(shift(Math.min(dist,remaining)+.5)-shift(Math.min(dist,remaining)-.5))*(dist<remaining?1:-1);
 const y=localY(p.j)+d*(36+offset);
 return {bus:true,route:key,vehicleId:entry.id+'/'+d+'/'+k,name:entry.name,color:entry.color,
  groundRevision:w.busGroundRevision?.()??0,cycle:k,stopped,brake:stopped||remaining<365,
  x:curb.x+d*(dist-36),y,angle:(d===1?0:Math.PI)+Math.atan(gradient),
  atStop:stopped?p.name:null,nextStop:q.name,legElapsed:elapsed,arrivalPhase:start+run.duration,
  spin:dist/8,segmentMetres:run.metres,
  ...(stopped?{doorX:curb.x,doorY:y+d*30,footX:curb.x,footY:curb.y}:{})}
}
export function crosstown(old,stations){
 const byKey=new Map(),numbers=new Map(),hubs=new Set(),rows=new Map(),runs=new Map(),names=new Map();
 const list=old.list.map(source=>{
  const {city,number}=source,id=city+'|'+number;
  if(!city&&(number===5||number>=7&&number<=13)){
   for(const leg of source.legs)byKey.set(leg.key,source);
   numbers.set(id,source);hubs.add(source.hub);return source
  }
  const [j,first,deltas]=survey[id],cols=[first];
  for(const v of deltas)cols.push(cols.at(-1)+v.charCodeAt(0)-84);
  const mid=(cols.length-1)/2,stem=source.hub.replace(/站$/u,'');
  const entry={...source,id:'ct329/'+id,legs:[],stops:[],j,color:['#176b77','#ab573a','#53659e'][number%3]};
  for(const d of [1,-1]){
   const path=(d===1?cols:cols.slice().reverse()).map((i,index)=>{
    const a=(index-mid)*d;
    const district=!a?'中心':Math.abs(a)===mid?(a<0?'西枢纽':'东枢纽'):sideNames[Math.abs(a)-1].replace('西',a<0?'西':'东');
    const name=stem+'·'+district+(d===1?'东行':'西行');
    if(stations.has(name))throw Error('duplicate platform '+name);
    const p={name,city,i,j,d,crosstown:true};
    names.set(name,entry);stations.set(name,p);entry.stops.push(p);return p
   });
   hubs.add(path[0].name);
   let start=phase+(number*37%180)*4000+(d===1?0:360000);
   for(let index=0;index<path.length-1;index++){
    const p=path[index],q=path[index+1],key=entry.id+'/'+d+'/'+index;
    const span=(q.i-p.i)*d*840,metres=(span+extra)/metre,duration=dwell+ramp+span/840*4000;
    if(metres<400||duration>=headway)throw Error(key);
    const leg={key,from:p.name,to:q.name};
    runs.set(key,{p,q,entry,key,start,duration,span,metres,terminal:index===path.length-2});
    byKey.set(key,entry);entry.legs.push(leg);start+=duration
   }
  }
  entry.hub=entry.stops[0].name;
  entry.metres=((cols.at(-1)-first)*840+extra*(cols.length-1))/metre;
  if(entry.metres<12000||entry.metres>20000)throw Error(id);
  if(!rows.has(j))rows.set(j,[]);
  rows.get(j).push(entry);numbers.set(id,entry);
  return entry
 });
 function service(key){
  const r=runs.get(key);if(!r)return null;
  const {p,q,entry,metres}=r;
  return {from:p.name,to:q.name,line:{name:entry.name,label:entry.name,route:key,mode:'公交',path:[p.name,q.name],color:entry.color,metres}}
 }
 // The old counter belongs to one materialized world, not one road.
 // Revalidation is route-local: the same surveyed stop coordinates, exact
 // horizontal four-lane corridor and its junction width must still exist.
 // The fixed 240x60 bus follows the published shift profile. Its swept
 // lateral envelope is contained in [-26,140] on the travel side:
 // max |shift'|<=.26 and max(shift+120*|shift'|)<=74.  The
 // longitudinal envelope is <=166 including the -36 centre offset.
 // Reject any unknown tile, closure, construction or solid intrusion.
 let proofWorld=null,proofRevision=null,proofCache=new Map();
 function checkedRouteGround(w,r,revision,visualCache=null){
  if(!w||typeof w.at!=='function'||!Number.isSafeInteger(revision)||revision<0)return null;
  if(!visualCache&&(w!==proofWorld||revision!==proofRevision)){proofWorld=w;proofRevision=revision;proofCache=new Map()}
  const cache=visualCache??proofCache,cached=cache.get(r.key);
  if(cached&&(cached.value!==null||performance.now()-cached.at<1500))return cached.value;
  const {p,q}=r,from=point(p),to=point(q),y=localY(p.j);
  const left=Math.min(from.x,to.x)-166,right=Math.max(from.x,to.x)+166;
  const low=y+Math.min(-26*p.d,140*p.d),high=y+Math.max(-26*p.d,140*p.d);
  const keys=[];
  const intersects=(box,tx,ty,l,t,h,b)=>Array.isArray(box)&&box.length>=4&&
   [box[0],box[1],box[2],box[3]].every(Number.isFinite)&&
   tx+box[0]<h&&tx+box[0]+box[2]>l&&ty+box[1]<b&&ty+box[1]+box[3]>t;
  const save=record=>visualCache?remember(cache,r.key,record):cache.set(r.key,record);
  const fail=(known=true)=>{save({value:null,at:performance.now(),known});return null};
  try{
   if(p.j!==q.j||p.d!==q.d||p.d*(q.i-p.i)<=0)return fail();
   for(let i=Math.floor(left/840);i<=Math.floor(right/840);i++){
    const tile=w.at(i*840+420,y);
    if(!tile)return fail(false);
    if(tile.key!==blockKey(i,p.j)||tile.x!==i*840||tile.y+tile.dy+280!==y||
       tile.fourLane!==true||tile.roadWorks||tile.network?.closed||tile.water||tile.lake||
       tile.harbor||tile.place?.promenade)return fail();
    if(typeof tile.streetSection!=='function'||!Array.isArray(tile.boxes)||!Array.isArray(tile.streetLights))return fail(false);
    // Full 144-unit half-width through both transitions, not just a
    // painted centerline; exact original survey required for old rides.
    const lo=Math.max(0,left-tile.x),hi=Math.min(840,right-tile.x);
    if([lo,hi,Math.max(lo,Math.min(420,hi))].some(u=>tile.streetSection(0,u)?.half!==144))return fail();
    const boxes=[...tile.boxes,...tile.streetLights.map(light=>light?.base)];
    if(boxes.some(b=>!Array.isArray(b)||b.length<4||!b.slice(0,4).every(Number.isFinite)||
       intersects(b,tile.x,tile.y,left,low,right,high)))return fail();
    keys.push(tile.key);
   }
   for(const stop of [p,q]){
    const foot=point(stop),tile=w.at(foot.x,foot.y);
    if(!tile)return fail(false);
    if(tile.key!==blockKey(stop.i,stop.j)||
       tile.boxes.some(b=>{
        const base=b[4]==='bus-sign'?[b[0]+20,b[1]+40,6,4]:b;
        return intersects(base,tile.x,tile.y,foot.x-8,foot.y-8,foot.x+8,foot.y+8)
       })||tile.streetLights.some(light=>intersects(light.base,tile.x,tile.y,foot.x-8,foot.y-8,foot.x+8,foot.y+8)))return fail();
   }
   const value=JSON.stringify(['ct-ground-v1',r.key,p.name,q.name,from.x,from.y,to.x,to.y,p.d,keys]);
   save({value,at:performance.now(),known:true});return value
  }catch{return fail(false)}
 }
 // Cold visibility is deliberately separate from the original passenger
 // receipt owner. Only verified, resident signed geometry can establish that
 // an old surveyed run (or its current cold hull) is actually blocked.
 // Keep a small run/vehicle-cycle cache for continuity across viewport changes;
 // no formal vehicle, route, timetable, passenger or alighting state is written.
 let visualWorld=null,visualPin=null,visualRevision=null,visualArea=null,visualAt=null;
 let visualProofs=new Map(),visualCoverage=new Map(),knownRuns=new Map(),admitted=new Map();
 function remember(map,key,value,limit=256){
  map.delete(key);map.set(key,value);
  while(map.size>limit)map.delete(map.keys().next().value);
  return value
 }
 function visualContext(w,t){
  // Old source + new world and new source + old world both remain compatible.
  if(typeof w?.crosstownGroundScope!=='function')return null;
  try{
   const scope=w.crosstownGroundScope(),pin=scope?.pin,revision=w.busGroundRevision?.()??0;
   if(!pin||typeof pin.revision!=='string'||typeof pin.manifestDigest!=='string'||
     typeof scope.covers!=='function'||!Number.isSafeInteger(revision)||revision<0)return null;
   const identity=pin.revision+'|'+pin.manifestDigest;
   if(w!==visualWorld||identity!==visualPin||revision!==visualRevision){
    visualWorld=w;visualPin=identity;visualRevision=revision;visualArea=null;
    visualProofs=new Map();visualCoverage=new Map();knownRuns=new Map();admitted=new Map();visualAt=null
   }
   if(visualArea!==scope.area){visualArea=scope.area;visualProofs=new Map();visualCoverage=new Map()}
   if(Number.isFinite(visualAt)&&t<visualAt)admitted=new Map();
   visualAt=t;
   return {scope,revision}
  }catch{return null}
 }
 function fullRunVerdict(w,r,ctx){
  const {scope,revision}=ctx;
  if(!visualCoverage.has(r.key)){
   const a=point(r.p),b=point(r.q),y=localY(r.p.j),d=r.p.d;
   remember(visualCoverage,r.key,scope.covers(Math.min(a.x,b.x)-166,y+Math.min(-26*d,140*d),
    Math.max(a.x,b.x)+166,y+Math.max(-26*d,140*d)));
  }
  if(visualCoverage.get(r.key)===true){
   const value=checkedRouteGround(w,r,revision,visualProofs),record=visualProofs.get(r.key);
   if(record?.known)remember(knownRuns,r.key,!!value);
  }
  return knownRuns.has(r.key)?knownRuns.get(r.key):null
 }
 function localHullVerdict(w,b,scope){
  try{
   const shape=roadVehicleFootprint(b);
   if(!shape)return null;
   const wx=Math.abs(shape.c)*shape.halfLength+Math.abs(shape.s)*shape.halfWidth;
   const wy=Math.abs(shape.s)*shape.halfLength+Math.abs(shape.c)*shape.halfWidth;
   if(!scope.covers(shape.x-wx,shape.y-wy,shape.x+wx,shape.y+wy))return null;
   const tile=w.at(b.x,b.y);
   if(!tile)return null;
   if(!onRoad(tile,b.x,b.y))return false;
   let unknown=false;
   const read=Object.assign(Object.create(w),{at(x,y){const tile=w.at(x,y);if(!tile)unknown=true;return tile}});
   const clear=clearDriveHull(read,[shape.halfLength,shape.halfWidth],b.x,b.y,b.angle);
   return unknown?null:clear;
  }catch{return null}
 }
 function admitVisual(w,r,b,ctx){
  if(!ctx)return true;
  const key=b.vehicleId+'|'+r.key,seen=admitted.get(key);
  // A bus with a verified admission doesn't pop out when a neighbouring
  // district unloads. A rejected cold run cannot pop back in mid-leg.
  if(seen!==undefined)return seen;
  let full;
  try{full=fullRunVerdict(w,r,ctx)}catch{return true} // incomplete owner scope, not a proof
  if(full===false)return remember(admitted,key,false);
  if(full===true)return remember(admitted,key,true);
  const local=localHullVerdict(w,b,ctx.scope);
  if(local===null)return true; // no proof: original unverified model strategy
  return remember(admitted,key,local);
 }
 // Recover the actual scheduled vehicle, not the current occupant of a
 // route segment. The persisted arrival is a precise stamp on its timetable.
 // Legacy local rides lack the explicit ID; only this exact stamp can recover
 // it. A route-only string, a different cycle or stale ground revision cannot.
 function rideIdentity(w,ride,closures=[]){
  const r=runs.get(ride?.key);
  if(!r||ride.from!==r.p.name||ride.to!==r.q.name||!Number.isSafeInteger(ride.serviceRevision)||ride.serviceRevision<0||
    !Number.isFinite(ride.arrivalPhase))return null;
  const diff=ride.arrivalPhase-r.start-r.duration,cycle=Math.round(diff/headway);
  if(!Number.isSafeInteger(cycle)||Math.abs(diff-cycle*headway)>=.005)return null;
  const vehicleId=r.entry.id+'/'+r.p.d+'/'+cycle;
  if(ride.vehicleId!=null&&ride.vehicleId!==vehicleId||ride.cycle!=null&&ride.cycle!==cycle||
    ride.line?.throughVehicle!=null&&ride.line.throughVehicle!==vehicleId)return null;
  const revision=w.busGroundRevision?.()??0;
  const identity={vehicleId,cycle,start:r.start+cycle*headway,arrivalPhase:ride.arrivalPhase};
  // Event closures are time-varying and must not be hidden by the
  // static ground-proof cache. The map passes its current public closure set.
  const a=point(r.p),b=point(r.q),y=localY(r.p.j),d=r.p.d;
  const left=Math.min(a.x,b.x)-166,right=Math.max(a.x,b.x)+166;
  const low=y+Math.min(-26*d,140*d),high=y+Math.max(-26*d,140*d);
  if(!Array.isArray(closures)||closures.some(c=>!c||![c.l,c.r,c.t,c.b].every(Number.isFinite)||
     c.l>c.r||c.t>c.b||c.l<right&&c.r>left&&c.t<high&&c.b>low))return null;
  // The same-document fast path may reuse static ground only, never
  // dynamic closure state (which can change without a ground revision).
  if(ride.serviceRevision===revision&&!ride.routeGroundProof&&!ride.routeGroundNeedsProof)return identity;
  const routeGroundProof=checkedRouteGround(w,r,revision);
  if(!routeGroundProof)return null;
  // A through ride must prove each subsequent segment independently.
  // Old same-segment proof is immutable and must still match the lane.
  if(ride.routeGroundProof&&ride.routeGroundProof.key===ride.key&&ride.routeGroundProof.value!==routeGroundProof)return null;
  return {...identity,serviceRevision:revision,routeGroundProof:{key:ride.key,value:routeGroundProof}}
 }
 function close(x,y,radius){
  const out=[],j=Math.round((y-280)/720);
  for(let a=j-radius;a<=j+radius;a++)for(const e of rows.get(a)??[]){
   if(x>=(e.stops[0].i-radius)*840&&x<=(e.stops[e.legs.length/2].i+1+radius)*840)out.push(e)
  }
  return out
 }
 return {
  // Only fill unplanned land off the roadway. Preserve every surveyed road row.
  fringe(i,j){
   if(rows.has(j))return null;
   for(const offset of [-1,1,-2,2])for(const e of rows.get(j+offset)??[]){
    for(let a=0;a<e.stops.length/2;a++){
     if(Math.abs(e.stops[a].i-i)>2)continue;
     return {city:e.city,distance:Math.abs(offset)===1?.79:.92}
    }
   }
   return null
  },
  book:{list,byKey,numbers,hubs},service,owns:key=>runs.has(key),point,
  // Finder only. The render and door checks retain their local radius.
  boardingStops(x,y,planning=false){
   if(!Number.isFinite(x)||!Number.isFinite(y))return [];
   const limit=(planning?3000:1200)*metre,nearest=new Map();
   for(const e of close(x,y,Math.ceil(limit/720)+1)){
    for(const leg of e.legs){
     const {p}=runs.get(leg.key),q=point(p),distance=Math.hypot(x-q.x,y-q.y);
     if(distance>limit)continue;
     const key=e.id+'/'+p.d;
     if((nearest.get(key)?.distance??Infinity)>distance)nearest.set(key,{station:p,line:e.name,distance});
    }
   }
   return [...nearest.values()].sort((a,b)=>a.distance-b.distance).slice(0,planning?undefined:4)
  },
  services(x,y,selected){
   const set=new Set(close(x,y,3));
   if(selected?.id)set.add(selected);
   return [...set].flatMap(e=>e.legs.map(l=>service(l.key)))
  },
  lookup:name=>names.get(name),
  at(w,t,key){const b=pose(w,runs.get(key),t);return b?.layover?null:b},
  rideIdentity,
  rideAt(w,t,ride,closures=[]){
   const proof=rideIdentity(w,ride,closures);
   if(!proof||!Number.isFinite(t)||t<proof.start||t>=proof.arrivalPhase)return null;
   const b=pose(w,runs.get(ride.key),t);
   return b&&!b.layover&&b.vehicleId===proof.vehicleId&&b.cycle===proof.cycle&&
    Math.abs(b.arrivalPhase-proof.arrivalPhase)<.005?b:null
  },
  nearby(w,t,x,y){
   const out=[],ctx=visualContext(w,t);
   for(const e of close(x,y,3))for(const l of e.legs){
    const run=runs.get(l.key);
    if(Math.abs(run.p.i*840-x)>run.span+3000)continue;
    const b=pose(w,run,t);
    if(b&&Math.abs(b.x-x)<=1700&&Math.abs(b.y-y)<=1700&&admitVisual(w,run,b,ctx))out.push(b)
   }
   return out
  },
  next(t,key,name){
   const r=runs.get(key);if(!r||name!==r.p.name||!Number.isFinite(t))return null;
   const start=r.start+Math.floor((t-r.start)/headway)*headway;
   return t-start<dwell?t:start+headway
  },
  arrived(w,t,ride,closures=[]){
   const proof=rideIdentity(w,ride,closures);
   if(!proof||!Number.isFinite(t)||t<proof.arrivalPhase)return null;
   const run=runs.get(ride.key),curb=point(run.q);
   if(proof.routeGroundProof){
    // Reconstruct the original exact vehicle at its own stop boundary,
    // not a later bus and not elapsed time alone. Existing caller still
    // requires a currently walkable, unoccupied real alighting point.
    const index=run.entry.legs.findIndex(l=>l.key===ride.key);
    const next=runs.get(run.entry.legs[index+1]?.key);
    const actual=run.terminal?pose(w,run,proof.arrivalPhase+1):pose(w,next,proof.arrivalPhase+1);
    if(!actual||actual.vehicleId!==proof.vehicleId||actual.cycle!==proof.cycle)return null;
    if(run.terminal){
     if(!actual.layover||!actual.alightOnly||actual.route!==ride.key+'#rest'||
        Math.hypot(actual.x-curb.x,actual.y-curb.y)>72)return null;
    }else if(!actual.stopped||actual.atStop!==ride.to||actual.route!==next?.key||
       actual.footX!==curb.x||actual.footY!==curb.y)return null;
   }
   return curb
  },
  journey(key,to){
   const r=runs.get(key);if(!r)return null;
   let metres=0,count=0,seconds=-dwell/1000;
   for(const l of r.entry.legs.slice(r.entry.legs.findIndex(l=>l.key===key))){
    const next=runs.get(l.key);if(next.p.d!==r.p.d)break;
    metres+=next.metres;count++;seconds+=next.duration/1000;
    if(next.q.name===to)return {metres,count,seconds}
   }
   return null
  }
 }
}

/** City-scoped materialization. The original full builder remains available
 * for parity and existing clients. Never use compact rows as route/ground
 * proof: every dynamic API delegates to the original materialized adapter.
 */
export function lazyCrosstown(old,stations){
 if(!(stations instanceof Map)||!Array.isArray(old?.list))throw TypeError('invalid crosstown inputs');
 const groups=new Map(),rows=new Map(),stems=new Map(),sources=new Map(),materialized=new Map();
 const retainedKeys=new Map(),retainedHubs=new Set();
 for(const source of old.list){
  const {city,number}=source,id=city+'|'+number;
  if(sources.has(id))throw Error('duplicate city bus number '+id);
  sources.set(id,source);
  if(!groups.has(city))groups.set(city,[]);
  groups.get(city).push(source);
  if(!city&&(number===5||number>=7&&number<=13)){
   for(const leg of source.legs)retainedKeys.set(leg.key,source);
   retainedHubs.add(source.hub);continue
  }
  const [j,first,deltas]=survey[id]??[];
  if(!Number.isSafeInteger(j)||!Number.isSafeInteger(first)||typeof deltas!=='string')throw Error('missing crosstown survey '+id);
  let last=first;for(const v of deltas)last+=v.charCodeAt(0)-84;
  const stem=source.hub.replace(/站$/u,'');
  if(!rows.has(j))rows.set(j,[]);
  rows.get(j).push({city,number,first,last,deltas});
  if(!stems.has(stem))stems.set(stem,new Set());
  stems.get(stem).add(city)
 }
 function prepare(city){
  if(!groups.has(city))return null;
  if(!materialized.has(city)){
   // Real, separate Maps. Commit only a completely validated original
   // factory result, with no partial station mutation or fake Map facade.
   const staged=new Map(stations),adapter=crosstown({list:groups.get(city)},staged);
   for(const [name,stop] of staged)if(!stations.has(name))stations.set(name,stop);
   materialized.set(city,adapter)
  }
  return materialized.get(city)
 }
 const number=(city,n)=>{const source=sources.get(city+'|'+n);
  if(!source)return undefined;
  return prepare(source.city)?.book.numbers.get(city+'|'+n)};
 function route(key){
  if(typeof key!=='string')return null;
  const match=/^ct329\/(\d+)\|(\d+)\/-?1\/\d+$/.exec(key);
  const source=match&&sources.get(match[1]+'|'+match[2]);
  if(!source)return null;
  const adapter=prepare(source.city);
  return adapter?.owns(key)?adapter:null
 }
 const entry=key=>retainedKeys.get(key)??route(key)?.book.byKey.get(key);
 function lookup(name){
  if(typeof name!=='string')return undefined;
  const at=name.lastIndexOf('·');if(at<0)return undefined;
  for(const city of stems.get(name.slice(0,at))??[]){
   const found=prepare(city).lookup(name);if(found)return found
  }
 }
 function station(name){
  if(stations.has(name))return stations.get(name);
  lookup(name);return stations.get(name)
 }
 function hub(name){
  if(retainedHubs.has(name))return true;
  const found=lookup(name);
  return !!found&&prepare(found.city).book.hubs.has(name)
 }
 function fringe(i,j){
  if(rows.has(j))return null;
  for(const offset of [-1,1,-2,2])for(const row of rows.get(j+offset)??[]){
   let col=row.first;
   if(Math.abs(col-i)<=2)return {city:row.city,distance:Math.abs(offset)===1?.79:.92};
   for(const v of row.deltas){
    col+=v.charCodeAt(0)-84;
    if(Math.abs(col-i)<=2)return {city:row.city,distance:Math.abs(offset)===1?.79:.92}
   }
  }
  return null
 }
 function close(x,y,radius){
  const out=[],j=Math.round((y-280)/720);
  for(let a=j-radius;a<=j+radius;a++)for(const q of rows.get(a)??[]){
   if(x>=(q.first-radius)*840&&x<=(q.last+1+radius)*840)out.push(number(q.city,q.number))
  }
  return out
 }
 const service=key=>route(key)?.service(key)??null;
 function services(x,y,selected){
  const set=new Set(close(x,y,3));if(selected?.id)set.add(selected);
  return [...set].flatMap(e=>e.legs.map(l=>service(l.key)))
 }
 function nearby(w,t,x,y){
  const ordered=close(x,y,3),cities=new Set(ordered.map(e=>e.city)),poses=new Map(),out=[];
  for(const city of cities)for(const bus of prepare(city).nearby(w,t,x,y)){
   const key=bus.route.endsWith('#rest')?bus.route.slice(0,-5):bus.route;
   poses.set(key,bus)
  }
  for(const e of ordered)for(const leg of e.legs){const b=poses.get(leg.key);if(b)out.push(b)}
  return out
 }
 function boardingStops(x,y,planning=false){
  if(!Number.isFinite(x)||!Number.isFinite(y))return [];
  const limit=(planning?3000:1200)*metre,ordered=close(x,y,Math.ceil(limit/720)+1);
  const rank=new Map(ordered.map((e,i)=>[e,i])),cities=new Set(ordered.map(e=>e.city)),out=[];
  for(const city of cities)for(const item of prepare(city).boardingStops(x,y,planning)){
   const e=prepare(city).lookup(item.station.name);
   out.push({item,rank:rank.get(e),side:item.station.d===1?0:1})
  }
  return out.sort((a,b)=>a.item.distance-b.item.distance||a.rank-b.rank||a.side-b.side)
   .slice(0,planning?undefined:4).map(q=>q.item)
 }
 return {cities:[...groups.keys()],forCity:city=>prepare(city)?.book.list??[],materializedCount:()=>materialized.size,
  entry,number,hub,station,fringe,service,services,nearby,boardingStops,point,lookup,
  owns:key=>!!route(key),at:(w,t,key)=>route(key)?.at(w,t,key)??null,
  next:(t,key,name)=>route(key)?.next(t,key,name)??null,
  journey:(key,to)=>route(key)?.journey(key,to)??null,
  rideIdentity:(w,ride,closures=[])=>route(ride?.key)?.rideIdentity(w,ride,closures)??null,
  rideAt:(w,t,ride,closures=[])=>route(ride?.key)?.rideAt(w,t,ride,closures)??null,
  arrived:(w,t,ride,closures=[])=>route(ride?.key)?.arrived(w,t,ride,closures)??null}
}
