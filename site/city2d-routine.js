import {coreX,coreY,national} from './city2d-grid.js?v=w63owner2-r149-pr71';
import {localJob} from './city2d-cities.js?v=w63owner2-r149-pr71';
import {visitor,visitorAt,passers} from './city2d-footfall.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-xl32frontage581-bd4dddcc83e0-xl32junction514-6058e30dfe09-districtInfill692-8e069f14-legacy-street-density-v1-ruralIndependent572v1-ruralFeederTyped595v1-ruralParcelBatch603v1-ruralParcel6504v1-ruralParcel16822v1-ruralDistrictShardV1-ruralLongFeeder10kmV1-ruralVerifiedTownChainV1';
import {pastime} from './city2d-leisure.js?v=w63owner2-r149-pr71';
import {appearance,uniforms} from './city2d-crowd.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
// Positions are sampled from world time. The server and renderer use the same
// address book and walking geometry; no tick or saved row per distant walker.
import {width,originY,column,row} from './city2d-region.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {streetStops as coreStops,blocker} from './city2d-geometry.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8';
import {address,industries,resident,layouts,fixedWorkers,jobAt} from './city2d-jobs.js?v=w63owner2-r149-pr71';
import {areaAt} from './city2d-atlas.js?v=w63owner2-r149-pr71';
import {blockCoords} from './city2d-grid.js?v=w63owner2-r149-pr71';
import {findFootPath} from './city2d-journey-guide.js?v=w63owner2-r149-pr71-xl32bus507-7ebf1269b533-zebra-foot-4d0cf160bec8';
import {pedestrianRoadPlace} from './city2d-streets.js?v=w63owner2-r149-pr71-zebra-foot-4d0cf160bec8';
import {inspectActivity,intentFromActivity} from './city2d-npc-activity.js?v=w63owner2-r149-pr71-zebra-foot-4d0cf160bec8';
import {blockResidentCount,isStudentSlot,parseOccasionalId,occasionalSchedule,SCENE_RESIDENT_CAP,isWeekendAt,LEGACY_BLOCK_POPULATION,sceneResidentSlots,sceneOccasionalSlots} from './city2d-settlement-population.js?v=w63owner2-r361-legacy-street-density-v1';

export const populationPerBlock=19;
export const sceneResidentCap=SCENE_RESIDENT_CAP;
export const second=50000,day=86400000;
const mod=(x,m)=>((x%m)+m)%m;
// NPC schedules are projected from an authoritative world instant, not
// from the cosmetic transport phase or the date label. These scene units
// are fixed conversion units from the original artwork, not a clock rate.
export function npcSceneSample(worldMs){
 if(!Number.isFinite(worldMs)||worldMs<0)return null;
 return {worldMs,artMs:worldMs/50,hour:Math.floor(mod(worldMs+28800000,day)/3600000)};
}
const tileAt=(map,i,j)=>map.at(i*width,originY(j));
const cache=new WeakMap();
export function invalidateRoutines(map){
 cache.delete(map);
}
function memo(map){
 if(!cache.has(map))cache.set(map,{paths:new Map(),blocks:new Map(),scenes:new Map(),commutes:new Map()});
 return cache.get(map);
}
function bounded(m,k,v,limit){
 if(m.size>=limit)m.delete(m.keys().next().value);
 m.set(k,v);return v;
}
const line=(x,y)=>[x,y];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function clear(map,a,b){
 const count=Math.ceil(distance(a,b)/5);
 for(let i=0;i<=count;i++){
  const f=i/(count||1);
  if(blocker('street',a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,map,true))return false;
 }
 return true;
}
// First try the two main pavements. If a tree, building or canal obstructs
// them, search only the surrounding blocks, never the entire city.
function pathBetween(map,a,b){
 const ax=a[0],ay=a[1],bx=b[0],by=b[1];
 for(const y of [ay,by,...[row(ay),row(by)].flatMap(j=>[j*720+215,j*720+520])]){
  const list=[a,line(ax,y),line(bx,y),b];
  if(list.every((v,i)=>!i||clear(map,list[i-1],v)))return list;
 }
 const stride=400000,pack=(x,y)=>y*stride+x;
 const q=[],visited=new Set(),cost=(x,y)=>Math.abs(x-bx)+Math.abs(y-by);
 const add=(x,y,prev)=>{
  const k=pack(x,y);
  if(visited.has(k)||!clear(map,prev?.p||a,[x,y]))return;
  visited.add(k);
  const g=(prev?.g||0)+1,f=cost(x,y)+g*9;
  let l=0,r=q.length;
  while(l<r){const m=(l+r)>>1;if(q[m].f>f)l=m+1;else r=m}
  q.splice(l,0,{p:[x,y],g,f,prev});
 };
 const x=Math.round(ax/10)*10,y=Math.round(ay/10)*10;
 for(const dx of [0,-10,10])for(const dy of [0,-10,10])add(x+dx,y+dy);
 while(q.length&&visited.size<15000){
  const v=q.pop(),[x,y]=v.p;
  if(cost(x,y)<25&&clear(map,v.p,b)){
   const pts=[b];for(let p=v;p;p=p.prev)pts.push(p.p);
   return [...pts,a].reverse();
  }
  for(const [u,w] of [[x-10,y],[x+10,y],[x,y-10],[x,y+10]])add(u,w,v);
 }
 return [];
}
export function sidewalk(map,a,b){
 const key=a.join(',')+'>'+b.join(','),paths=memo(map).paths;
 if(paths.has(key))return paths.get(key);
 const pts=pathBetween(map,a,b),lengths=[0];
 for(let i=1;i<pts.length;i++)lengths.push(lengths[i-1]+distance(pts[i-1],pts[i]));
 return bounded(paths,key,{pts,lengths,total:lengths.at(-1)},512);
}
function walk(map,a,b,f,seed,verified=null){
 const {pts,lengths,total}=verified??sidewalk(map,a,b);
 if(!total)return {x:a[0],y:a[1],step:0,dir:1};
 // Keep appointment and door times identical, but vary pace along a
 // shared route. Neighbors leaving a shift no longer march in lockstep.
 const d=total*(verified?f:f+Math.sin(Math.PI*f)*((seed%11)-5)*.011);
 let lo=1,hi=pts.length-1;
 while(lo<hi){const m=(lo+hi)>>1;if(lengths[m]<=d)lo=m+1;else hi=m}
 const [x,y]=pts[lo-1],dx=pts[lo][0]-x,dy=pts[lo][1]-y;
 const k=(d-lengths[lo-1])/(lengths[lo]-lengths[lo-1]||1);
 let u=x+dx*k,v=y+dy*k;
 if(!verified&&Math.abs(dy)>65&&Math.abs(dx)<2){
  const side=(seed%5-2)*6;
  const offset=side*Math.sin(Math.PI*k);
  if(offset&&!blocker('street',u+offset,v,map,true)&&!blocker('street',u+offset*.5,v,map,true))u+=offset;
 }
 return {x:u,y:v,dir:Math.sign(dx)||1,step:2.2*Math.sin(d/4)};
}
function door(tile,lot){
 const point=lot&&tile.stops[lot.plotId];
 return point&&{name:lot.name,room:lot.plotId+':1',at:point.slice(0,2)};
}
function block(map,i,j){
 const key=i+','+j,m=memo(map).blocks;
 if(m.has(key))return m.get(key);
 const tile=tileAt(map,i,j);
 if(!tile?.place?.area)return;
 const next=tileAt(map,i+1,j);
 const work=next?.place?.area===tile.place.area?next:tile;
 const home=door(tile,tile.lots.find(l=>l.use==='residential')||tile.lots[1]),office=door(work,work.lots[0]);
 if(!home||!office)return;
 const shop=door(tile,tile.lots.find(l=>l.use==='retail'))||door(work,work.lots.find(l=>l.use==='retail'))||
  {name:'巷口餐车',room:'street',at:tile.stops['stop'+tile.key].slice(0,2)};
 // The existing local household contact is another member of this same
 // home address. The next block is the workplace, not a relative's house.
 // Dinner ends at home instead of creating a second artificial crossing.
 return bounded(m,key,{home,office,shop,visit:home,city:tile.place.area.city},192);
}
// Use the same relative as the contact book, including when that relative
// is at work. A visit can end with a note at an empty apartment.
export const nextOfKin=slot=>[1,0,3,4,2][slot];
function district(map,firm){
 const city=Math.floor(firm/12),sector=firm%12,{i,j}=address(city,sector);
 const m=memo(map).blocks;
 if(m.has(firm))return m.get(firm);
 const tile=tileAt(map,i,j),office=door(tile,tile.lots[sector%2]);
 const sites=[tile,...layouts[city].map(([u,v])=>tileAt(map,u,v))];
 const near=sites.slice().sort((a,b)=>distance([a.x,a.y],[tile.x,tile.y])-distance([b.x,b.y],[tile.x,tile.y]));
 const homes=[...new Set(near)].map(t=>door(t,t.lots.find(l=>l.use==='residential'))).filter(Boolean);
 if(!homes.length){
  for(const dx of [1,-1,2,-2]){
   const group=block(map,i+dx,j);
   if(group)homes.push(group.home);
  }
 }
 const institution=k=>{
  const {i,j}=address(city,k),block=tileAt(map,i,j);
  return door(block,block.lots[k%2]);
 };
 const shop=institution(6),clinic=institution(4),school=institution(5);
 return bounded(m,firm,Array.from({length:5},(_,slot)=>{
  const relative=nextOfKin(slot);
  const host=homes[relative%homes.length];
  const visit=host&&{...host,name:resident(firm,relative).name+'家 · '+host.name};
  return {office,home:homes[slot%homes.length],visit,shop,clinic,school,city};
 }),192);
}
// A meeting uses the existing retail frontage. Its door may be in a traffic
// lane, so look for a group of adjacent, unobstructed pavement positions.
// Server settlement and the visible routine sample the same named parcel.
const gatherings=new WeakMap();
export function gatheringSite(map,city,block){
 const coords=layouts[city]?.[block];
 if(!coords)return;
 const tile=tileAt(map,...coords),lot=tile?.lots?.[3];
 const door=lot&&tile.stops[lot.plotId];
 if(!door||lot.use!=='retail'||lot.closed||lot.site||lot.rebuilt)return;
 if(gatherings.has(tile))return gatherings.get(tile);
 const safe=([x,y])=>map.at(x,y)===tile&&pedestrianRoadPlace(tile,x,y)===null&&!blocker('street',x,y,map,true);
 // Side-facing entrances often have a narrow strip right under the
 // projecting awning. Prefer two side-by-side pairs on the nearest clear
 // pavement so the people behind them are not hidden by the facade.
 for(const [u,v] of [[1,0],[0,1]])for(let radius=0;radius<=120;radius+=12){
  for(let a=0;a<24;a++){
   const x=Math.round(door[0]+radius*Math.cos(a*Math.PI/12));
   const y=Math.round(door[1]+radius*Math.sin(a*Math.PI/12));
   const places=[-42,-17,17,42].map(k=>[x+k*u,y+k*v]);
   if(!places.every(safe))continue;
   let clear=true;
   for(let k=-42;k<=42;k++)if(!safe([x+k*u,y+k*v])){clear=false;break}
   if(!clear)continue;
   const site={plot:lot.plotId,places,scenery:tile.scenery};
   gatherings.set(tile,site);
   return site;
  }
 }
}
function gatheringStop(map,p,meeting){
 const site=gatheringSite(map,p.city,meeting.block);
 const at=site?.plot===meeting.plot&&site.places[meeting.seat];
 if(at)return {room:'street',at,name:meeting.name,anchor:site.places[0]};
}
// The last painted stripe is up to 4.2 units short of the numerical lane
// boundary. Only bridge that seam if opposite samples in the same axis
// actually touch both a stripe and the pavement. Never walk along a lane.
function crossingPoint(map,x,y){
 if(blocker('street',x,y,map,true))return false;
 const tile=map.at(x,y);
 if(pedestrianRoadPlace(tile,x,y)!=='road')return true;
 const seam=(a,b)=>a===null&&b==='zebra'||b===null&&a==='zebra';
 return seam(pedestrianRoadPlace(tile,x-5,y),pedestrianRoadPlace(tile,x+5,y))||
  seam(pedestrianRoadPlace(tile,x,y-5),pedestrianRoadPlace(tile,x,y+5));
}
function outingPath(map,a,b){
 const paths=memo(map).outings??=new Map(),key=a.join(',')+'>'+b.join(',');
 if(paths.has(key))return paths.get(key);
 const foot=(x,y)=>crossingPoint(map,x,y);
 const link=(x,y,u,v)=>{
  const count=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/2));
  for(let i=0;i<=count;i++)if(!foot(x+(u-x)*i/count,y+(v-y)*i/count))return false;
  return true;
 };
 // One bounded route for each shop-to-front or front-to-home pair, shared
 // by all four seats. Narrow pavements sometimes need the finer grid.
 if(foot(...a)&&foot(...b))for(const cell of [12,6]){
  const raw=findFootPath(a,b,{width:map.w,passable:foot,edgePassable:link,cell,maxNodes:16000});
  if(!raw.length||!link(...raw.at(-1),...b))continue;
  const pts=[a,...raw,b].filter((q,i,list)=>!i||distance(q,list[i-1])>0),lengths=[0];
  for(let i=1;i<pts.length;i++)lengths.push(lengths[i-1]+distance(pts[i-1],pts[i]));
  return bounded(paths,key,{pts,lengths,total:lengths.at(-1)},256);
 }
 return bounded(paths,key,null,256);
}
function meetingWalk(map,book,stop){
 const {anchor,at}=stop;
 const there=outingPath(map,book.shop.at,anchor),back=outingPath(map,anchor,book.home.at);
 if(there?.total&&back?.total)return {there,back,extra:distance(anchor,at)};
}
export function canReachMeeting(map,p,meeting){
 const stop=gatheringStop(map,p,meeting);
 const book=stop&&district(map,p.firm)[p.slot];
 return !!(book?.home&&book.shop&&meetingWalk(map,book,stop));
}
function walkMeeting(map,route,stop,outbound,f,seed){
 const {extra}=route,{anchor,at}=stop;
 const path=outbound?route.there:route.back;
 const d=f*(path.total+extra);
 if(extra&&(outbound?d>path.total:d<extra)){
  const r=outbound?(d-path.total)/extra:1-d/extra;
  return {x:anchor[0]+(at[0]-anchor[0])*r,y:anchor[1]+(at[1]-anchor[1])*r,
   step:2.2*Math.sin(d/4),dir:outbound?1:-1};
 }
 return walk(map,path.pts[0],path.pts.at(-1),(outbound?d:d-extra)/path.total,seed,path);
}
const oldDoor=(key,room='street')=>({room,at:coreStops[key].slice(0,2),name:coreStops[key][2]});
const old={home:{...oldDoor('home'),name:'银杏路小院'},office:{...oldDoor('bank'),name:'银行街口'},
 shop:{...oldDoor('shop','shop:1'),name:'喜乐超市'},visit:{...oldDoor('school'),name:'中学门前'},city:0};
// Each permanent resident uses the same safe pavement position when coming
// to a street stop and when starting from it. The legacy camera demo placed
// idle figures beside the moving endpoint, making them jump at every phase.
function oldHomeRoute(map,p){
 if(!national)return old;
 const routes=memo(map).blocks,key='ginkgo-route:'+p.slot;
 if(routes.has(key))return routes.get(key);
 const spread=stop=>{
  if(stop.room!=='street')return stop;
  const point=[stop.at[0]+(p.slot%3-1)*18,stop.at[1]+6+Math.floor(p.slot/3)*8];
  return clear(map,stop.at,point)?{...stop,at:point}:stop;
 };
 return bounded(routes,key,{...old,home:spread(old.home),office:spread(old.office),visit:spread(old.visit)},192);
}
const names=['小禾','柏川','云青','夏桐','阿岚','何安','余佳','小满','周悦'];
const palette=['#42746d','#ab5241','#755488','#d48338','#477691','#946447'];
export function identity(id){
 if(typeof id!=='string')return;
 if(id.startsWith('walk-'))return visitor(id);
 const local=/^local-(\d{1,5})-(-?\d{1,5})-(\d{1,3})$/.exec(id);
 if(local){
  const i=+local[1],j=+local[2],slot=+local[3],area=areaAt(i,j);
  if(slot>=blockResidentCount(i,j)||!area||id!=='local-'+i+'-'+j+'-'+slot)return;
  const seed=i*4019+j*11+slot,student=isStudentSlot(area,slot);
  return {id,i,j,slot,seed,city:area.city,...appearance(i,j,slot),
   job:student?'学生':localJob(area.city,slot),student,role:student?'student':localJob(area.city,slot)};
 }
 const occasional=parseOccasionalId(id);
 if(occasional){
  const {i,j,slot,area,seed}=occasional;
  return {id,i,j,slot,seed,city:area.city,...appearance(i+19,j-7,slot+11),
   job:['采购员','顾客','访客','过路旅客','轮班工'][seed%5],occasional:true,role:'intermittent'};
 }
 if(/^ginkgo-[0-8]$/.test(id)){
  const slot=+id.slice(-1);
  return {id,slot,seed:10+slot,city:0,name:names[slot],job:['店员','设计师','会计'][slot%3],old:true};
 }
 const m=/^civic-(\d{1,4})$/.exec(id);
 if(!m||+m[1]>=fixedWorkers||+m[1]===32||id!=='civic-'+(+m[1]))return;
 const index=+m[1],firm=Math.floor(index/5),slot=index%5;
 return {...resident(firm,slot),firm,index,slot,seed:41000+index,city:Math.floor(firm/12),job:industries[firm%12].jobs[slot].title};
}
// Existing city-0 formal crew and the already-authored district home map.
// Targets are arrival times in game-local seconds. Do not create
// households, staff or a new clock. The west route ends at the existing
// municipal and public-service entrances, not the school/market cluster.
const morningArrivals=new Map([[0,30480],[5,30505],[28,28500],[31,28515],[51,28530]]);
const westernCorridor=new Map([
 [0,{home:'road-966293242:1',office:'district-0-0:1',shop:'district-0-6:1'}],
 [5,{home:'road-966293242:1',office:'district-0-1:1',shop:'district-0-6:1'}]
]);
function cityCrew(p){return national&&p?.city===0&&morningArrivals.has(p.index)}
const commutePace=32; // existing national units: 32/24 metres per game second
function protectedCommute(map,a,b,western=false){
 const key=+western+':'+a.join(',')+'>'+b.join(','),paths=memo(map).commutes;
 if(paths.has(key))return paths.get(key);
 const foot=(x,y)=>{
  if(blocker('street',x,y,map,true))return false;
  // Normalize floating-point noise at exact surveyed stripe edges only.
  if(western){x=Math.round(x*1e6)/1e6;y=Math.round(y*1e6)/1e6}
  const tile=map.at(x,y);
  if(pedestrianRoadPlace(tile,x,y)!=='road')return true;
  // The stripes stop a few units before the curb's numeric lane edge. On
  // the two surveyed west routes only, allow this join to the actual zebra;
  // ordinary lane surface and unmarked crossings are still forbidden.
  return western&&(pedestrianRoadPlace(tile,x-4,y)==='zebra'||pedestrianRoadPlace(tile,x+4,y)==='zebra'||
   pedestrianRoadPlace(tile,x,y-4)==='zebra'||pedestrianRoadPlace(tile,x,y+4)==='zebra');
 };
 const link=(x,y,u,v)=>{
  const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/(western?.5:2)));
  for(let k=0;k<=n;k++)if(!foot(x+(u-x)*k/n,y+(v-y)*k/n))return false;
  return true
 };
 // No road detour or doorway snap when the mapped route is unavailable.
 let raw=foot(...a)&&foot(...b)?findFootPath(a,b,{width:map.w,passable:foot,edgePassable:link,cell:6,maxNodes:western?8000:5000}):[];
 if(!raw.length||!link(...raw.at(-1),...b))return bounded(paths,key,null,16);
 const pts=[a,...raw,b].filter((q,k,list)=>!k||distance(q,list[k-1])>0),lengths=[0];
 for(let i=1;i<pts.length;i++)lengths.push(lengths[i-1]+distance(pts[i-1],pts[i]));
 const total=lengths.at(-1);
 return bounded(paths,key,total>0?{pts,lengths,total}:null,16)
}
// A routine foot patrol is an ordinary NPC work appointment, never an
// incident, dispatch, arrival confirmation or a second police character.
// Only the existing sector-1 patrol-worker slot may leave its real station.
function patrolWorker(p,f,n,phase,cover=false){
 return !!(national&&phase.index===1&&p.index!=null&&p.slot===1&&p.firm%12===1&&
  p.id==='civic-'+p.index&&p.index===p.firm*5+p.slot&&f?.sector===1&&f.city===p.city&&
  f.open&&!f.sealed&&n?.id===p.id&&n.index===p.index&&!n.detained&&!n.resting&&!cover);
}
function precinctDoor(map,city,sector){
 if(!Number.isInteger(city)||!layouts[city])return null;
 const {i,j}=address(city,sector),tile=tileAt(map,i,j);
 const lot=tile?.lots?.find(q=>q.plotId==='district-'+city+'-'+sector);
 // Only the actual mapped public destination of each known sector.
 return lot?.use===industries[sector].use&&!lot.closed?door(tile,lot):null
}
const patrolStarts=[180,420]; // two appointments within the existing on-duty phase, not extra work shifts
const patrolWindow=20*60*1000,checkpointDwell=5*60*1000;
// Local scheduled-scene decisions only; never a durable dispatch or actual
// arrival receipt. A map may remeasure its route without forgetting whether
// this appointment was already observed on the street.
const patrolAdmissions=new WeakMap();
function patrolAdmission(map,id,from,now,available){
 let list=patrolAdmissions.get(map);
 if(!list){list=new Map();patrolAdmissions.set(map,list)}
 const key=id+'@'+Math.round(from),prior=list.get(key);
 if(prior&&now>=prior.firstSeen)return prior.allowed;
 // Historical inspection must not rewrite an already observed appointment.
 if(prior)return available;
 return bounded(list,key,{allowed:available,firstSeen:now},256).allowed;
}
function patrolAt(map,p,f,n,phase,cover,addressBook,companies,now,changes){
 if(!patrolWorker(p,f,n,phase,cover))return null;
 const elapsed=patrolStarts.map(at=>(phase.time-at)*second).find(t=>t>=0&&t<patrolWindow);
 if(elapsed==null)return null;
 const station=precinctDoor(map,p.city,1);
 if(!station||station.room!==addressBook.office.room||distance(station.at,addressBook.office.at)>0)return null;
 // A fixed public-service frontage is selected only when the actual pedestrian
 // path is verifiable. The city-0 bakery curb seam is the already surveyed
 // police-station→shop route used by civic-5, not a new blanket road exception.
 let checkpoint,route,surveyedWest=false;
 for(const sector of [0,2,4,8,6]){
  const candidate=precinctDoor(map,p.city,sector);
  if(!candidate||candidate.room===station.room)continue;
  const west=westernCorridor.get(5);
  const surveyed=p.city===0&&station.room===west.office&&candidate.room===west.shop;
  const path=protectedCommute(map,station.at,candidate.at,surveyed);
  if(path&&path.total>=20&&2*path.total/commutePace*1000+checkpointDwell<=patrolWindow){
   checkpoint=candidate;route=path;surveyedWest=surveyed;break
  }
 }
 // No fallback to a visual-only sidewalk or a fabricated curb/checkpoint.
 if(!route)return null;
 const travel=route.total/commutePace*1000,total=2*travel+checkpointDwell;
 if(total>patrolWindow||elapsed>=total)return null;
 // Preserve a real staffed station throughout the appointment. Check only
 // the existing other fixed roles, their current roster identity and actual
 // indoor route projection. The end calculation is a schedule, not proof
 // of future availability or an emergency dispatch.
 const from=now-elapsed,to=from+total;
 const deskAvailable=[0,2,3,4].some(slot=>{
  const other=identity('civic-'+(p.firm*5+slot)),staff=f.crew?.[slot];
  if(!other||staff?.id!==other.id||staff.index!==other.index||staff.detained||staff.resting||
   staff.coverStart!=null||changes[other.id]?.until>from)return false;
  const startPhase=routinePhase(other,from,delayAt(changes[other.id],from));
  if(startPhase.index!==1||startPhase.remainingMs<total)return false;
  return [from,now,to].every(t=>locate(map,other,t,companies,changes)?.room===station.room);
 });
 // A blocked appointment stays blocked, even if desk coverage recovers
 // halfway through. Conversely, don't teleport a patrol already observed
 // walking just because another officer subsequently becomes unavailable.
 // In that case the station may temporarily be unstaffed; represent the
 // gap truthfully and finish the existing continuously mapped return.
 if(!patrolAdmission(map,p.id,from,now,deskAvailable))return null;
 const back=elapsed>=travel+checkpointDwell,atCheckpoint=elapsed>=travel&&!back;
 const progress=atCheckpoint?1:back?1-(elapsed-travel-checkpointDwell)/travel:elapsed/travel;
 const pos=atCheckpoint?{x:checkpoint.at[0],y:checkpoint.at[1],step:0,dir:1}:
  walk(map,station.at,checkpoint.at,progress,p.seed,route);
 if(back)pos.dir*=-1;
 const end=back?station:checkpoint,stage=atCheckpoint?'checkpoint':back?'return':'outbound';
 return {pos:{room:'street',...pos},end,origin:back?checkpoint:station,progress,moving:!atCheckpoint,
  activity:atCheckpoint?'日常巡查停留':back?'日常巡逻后回岗':'日常步行巡逻',
  // This is a reproducible scheduled scene position, not an authoritative
  // receipt from a police dispatcher or proof of response to a citizen.
  evidence:{kind:'scheduled-patrol',stage,dispatched:false,surveyedWest,station:station.room,checkpoint:checkpoint.room,...(!deskAvailable?{deskCoverageLost:true}:{})}}
}
// The original scene convention has 1728 fixed sampling units per day;
// worldMs already reflects the configured authority rate, including 1.5×.
export function routinePhase(p,now,delay=0){
 // Nine named residents used an eight-loop animation demo, in which they
 // bought dinner and returned home every three in-game hours. Country-wide
 // play follows the same authoritative day as all other residents instead.
 const dailyOld=p.old&&national,legacyOld=p.old&&!dailyOld;
 const householdStart=p.student?(isWeekendAt(now)?9+p.slot%3:7+p.slot%2):
  p.slot<9?7+p.slot%3:p.slot<LEGACY_BLOCK_POPULATION?[5,6,10,11,12,13,14,17,20,22][p.slot-9]:
  [5,6,7,8,10,11,13,14,16,17,19,21][p.slot%12];
 // The city's previously surveyed desk officer keeps the morning route.
 // Three other existing capital police roles overlap a 24h desk rotation,
 // so the loss of that particular commute cannot empty the whole station.
 const capitalDeskStart=national&&p.city===0&&p.firm===1?({2:20,3:12,4:4})[p.slot]:undefined;
 const start=capitalDeskStart!=null?capitalDeskStart*72:cityCrew(p)?morningArrivals.get(p.index)/50-63-p.seed%13:
  dailyOld?7*72+(p.slot*13)%76:legacyOld?0:
  p.index!=null?mod(4-p.slot*4,24)*72:72*householdStart;
 const period=legacyOld?216:1728;
 const time=mod((now-delay)/second+576-start+(legacyOld?p.slot*24:-(p.seed%13)),period);
 const shiftEnd=620+(p.slot%4)*20;
 const times=dailyOld?[28,shiftEnd,shiftEnd+30,shiftEnd+76,shiftEnd+110,shiftEnd+222,shiftEnd+250]:
  legacyOld?[28,54,82,110,138,161,190]:[63,648,714,766,834,915,990];
 const k=times.findIndex(t=>time<t),index=k<0?7:k;
 const a=times[index-1]||0,b=times[index]||period;
 return {index,time,f:(time-a)/(b-a),remaining:Math.ceil(b-time),remainingMs:(b-time)*second};
}
export const legs=['出门通勤','在岗','下班买饭','选购晚餐','前往亲友家','探亲','回家','在家休息'];
const householdLegs=['出门通勤','在岗','下班买饭','选购晚餐','买好饭回家','在家吃晚饭','在家休息','在家休息'];
const studentLegs=['出门上学','在校上课','午间离校','校园附近办事','放学回家','在家休息','在家休息','在家休息'];
const studentWeekendLegs=['出门活动','街区停留','午间办事','选购','前往亲友家','回家','在家休息','在家休息'];
const oldLegs=['去交班','等同事','去买饭','挑选面包','去见亲友','等家人','回家','在家门口'];
const oldDailyLegs=['出门通勤','在工作地点','下班买饭','选购晚餐','前往亲友家','在校门等家人','回家','在家门口'];
export function activityAt(p,k,n,inactive,cover,note,now){
 if(cover)return '代班';
 if(note?.until>now)return note.label;
 if(inactive&&k<2)return k?'求职登记':'去求职';
 if(k===3&&n?.plan?.phone)return n.plan.phone;
 const meeting=n?.plan?.meeting;
 if(meeting&&k===4)return '赴约 · '+meeting.name;
 if(meeting&&k===5)return meeting.finished?meeting.activity:'在'+meeting.name+'等朋友';
 if(k>=4&&k<=6){
  if(n?.plan?.visit==='home')return k===4?(n.plan.rain?'避雨回家':'提早回家'):'在家休息';
  if(k===5&&n?.familyVisit&&now>=n.familyVisit.at&&now-n.familyVisit.at<120*second)
   return n.familyVisit.met?'和家人聊天':'给家人留话';
  if(n?.plan?.visit==='clinic'&&k<6)return k===4?'前往医院':'复诊';
 }
 if(p.student)return (isWeekendAt(now)?studentWeekendLegs:studentLegs)[k];
 return (p.old?(national?oldDailyLegs:oldLegs):p.i!=null&&p.index==null?householdLegs:legs)[k];
}
const routeKeys=['home','office','office','shop','shop','visit','visit','home','home'];
export function delayAt(note,now){
 if(!note||now>=note.end)return 0;
 return now<note.until?note.delay-(note.until-now):(note.end-now)/4;
}
function insideStop(p,stop){
 if(stop.room==='street')return {x:stop.at[0],y:stop.at[1],step:0,dir:1};
 const market=stop.room==='shop:1',place=mod(p.seed,market?12:21);
 return {x:market?104+place%5*110:108+place%7*99,y:market?204+Math.floor(place/5)*24:240+Math.floor(place/7)*35,step:0,dir:place%2?1:-1}
}
// A fixed NPC displayed at work must come from the same scoped company
// roster as the existing economic identity. No new people, attendance
// receipts, payroll rights or formal presence are inferred from scenery.
function exactCivilianRoster(p,f,n){
 return p.index!=null&&Number.isSafeInteger(p.index)&&p.id==='civic-'+p.index&&
  p.index===p.firm*5+p.slot&&p.firm%12!==1&&f?.city===p.city&&f.sector===p.firm%12&&
  n?.id===p.id&&n.index===p.index&&n.name===p.name;
}
function civilianWorksite(map,p,f,book){
 const plotId='district-'+p.city+'-'+f.sector,lot=map.venues?.get(plotId);
 return !f.sites?.length&&book.office.room===plotId+':1'&&lot&&!lot.closed&&
  lot.city===p.city&&lot.sector===f.sector&&lot.use===industries[f.sector].use?plotId:null;
}
// Painted, walkable first-floor work positions already present in lobby().
// The reception/teaching desk is not a clinical procedure, actual lesson,
// attendance proof or a new workplace. Do not place a worker on an unknown
// branch site or in an inaccessible tile (changed map geometry).
function civilianWorkstation(map,p,f,n,book,phase,pos,cover,note,now){
 if(!national||!exactCivilianRoster(p,f,n)||!f.open||f.sealed||cover||
  note?.until>now||phase.index!==1||pos.room!==book.office.room)return null;
 const plotId=civilianWorksite(map,p,f,book);
 if(!plotId)return null;
 const feet=[[f.sector===5?359:420,153],[107,244],[704,244],[107,297],[704,297]][p.slot];
 if(!feet||blocker(pos.room,feet[0],feet[1],map,true))return null;
 return {x:feet[0],y:feet[1],step:0,dir:p.slot%2?1:-1,
  scheduledWorkstation:{kind:'legacy-scheduled-workstation',plotId,role:p.slot,formalPresence:false}};
}
function schoolDoor(map,city){
 if(city==null||!layouts[city])return;
 const {i,j}=address(city,5),tile=tileAt(map,i,j);
 return door(tile,tile?.lots?.find(l=>l.use==='education')||tile?.lots?.[0]);
}
function occasionalLocate(map,p,now,rate=1.5){
 const book=block(map,p.i,p.j);
 if(!book?.home||!book?.shop)return;
 const outing=occasionalSchedule(p,now);
 // Preserve the appointment, including a stop inside the destination.
 // Both legs reuse one surveyed route and the return reverses that route.
 if(outing.active&&(outing.kind==='shop'||outing.kind==='errand')){
  const {home,shop}=book;
  const path=protectedCommute(map,home.at,shop.at);
  if(!path)return;
  const seconds=outing.duration*50,elapsed=mod(now+28800000,86400000)/1000-outing.start*50;
  const travel=path.total/commutePace*rate;
  if(2*travel>=seconds)return;
  const back=elapsed>=seconds-travel,walking=elapsed<travel||back;
  const f=walking?Math.min(1,(back?seconds-elapsed:elapsed)/travel):1;
  const pos=walking?{room:'street',...walk(map,home.at,shop.at,f,p.seed,path)}:
   {room:shop.room,...insideStop(p,shop)};
  if(back)pos.dir*=-1;
  const end=back?home:shop,phase=back?'购物后回家':walking?'出门购物':shop.room==='street'?'在餐车购物':'在店购物';
  return {...p,...pos,activity:phase,phase,intent:back?'return_home':'shop',
   origin:walking&&!back?home.name:shop.name,destination:end.name,home:home.name,workplace:null,
   progress:back?1-f:f,role:'intermittent',door:end.at,entrance:end.room,
   color:p.color??palette[mod(p.seed,6)],hair:p.hair??mod(p.seed,5),
   commuting:false,purpose:phase,reply:'我从附近过来买点东西。',greeting:'我现在'+phase+'。'};
 }
 const dest=outing.kind==='visit'?(book.visit||book.home):
  outing.kind==='travel'?book.office||book.shop:
  outing.kind==='shift'?book.office||book.shop:book.shop;
 const from=!outing.active||outing.progress<0.45?book.home:dest;
 const to=outing.active?(outing.progress<0.45?dest:book.home):book.home;
 const moving=outing.active&&from!==to&&(from.room!==to.room||distance(from.at,to.at)>0);
 let pos;
 if(moving)pos={room:'street',...walk(map,from.at,to.at,outing.progress<0.45?outing.progress/0.45:(outing.progress-0.45)/0.55,p.seed)};
 else if(to.room==='street')pos={room:'street',x:to.at[0],y:to.at[1],dir:1,step:0};
 else pos={room:to.room,...insideStop(p,to)};
 return {...p,...pos,activity:outing.phase,intent:outing.intent,phase:outing.phase,
  origin:from.name,destination:to.name,home:book.home.name,workplace:dest.name,
  progress:outing.progress,role:'intermittent',door:to.at,entrance:to.room,
  color:p.color??palette[mod(p.seed,6)],hair:p.hair??mod(p.seed,5),
  commuting:outing.active&&(outing.kind==='shift'||outing.kind==='travel'),
  greeting:'我是附近的'+p.job+'，现在'+outing.phase+'。'};
}
export function locate(map,p,now,companies,changes={},forDialogue=false,observedRoster=false){
 if(p.visitor)return visitorAt(tileAt(map,p.i,p.j),p,now,changes[p.id],delayAt(changes[p.id],now));
 if(p.occasional)return occasionalLocate(map,p,now);
 const f=companies[p.firm],n=f?.crew?.[p.slot];
 // A scoped server roster can omit distant crews. In the nationwide scene
 // this is unknown, not a licence to create an occupied civilian work slot.
 // Legacy/offline previews and the independently governed police routine
 // keep their established behavior.
 // Internal legacy daybook uses raw household rows, not the public
 // company DTO. The renderer explicitly asks for observed roster evidence.
 if(national&&(observedRoster||companies.length)&&p.index!=null&&p.firm%12!==1&&
  (observedRoster||f?.city!==undefined||f?.sector!==undefined)&&!exactCivilianRoster(p,f,n))return;
 if(n?.detained||n?.resting)return;
 if(national&&exactCivilianRoster(p,f,n))p={...p,job:jobAt(f,p.slot).title};
 let addressBook=p.old?oldHomeRoute(map,p):p.index!=null?district(map,p.firm)[p.slot]:block(map,p.i,p.j);
 if(p.student&&addressBook){
  const school=schoolDoor(map,p.city);
  if(school)addressBook={...addressBook,office:school};
 }
 if(!addressBook?.home||!addressBook?.shop||!addressBook?.office)return;
 const note=changes[p.id],delay=delayAt(note,now);
 const phase=routinePhase(p,now,delay),k=phase.index;
 const inactive=f&&(!f.open||f.sealed);
 // Without the mapped open worksite do not display an on-duty worker at
 // an obsolete or closed venue. Branch relocation uses separate routing.
 if(national&&exactCivilianRoster(p,f,n)&&!inactive&&k<=1&&!civilianWorksite(map,p,f,addressBook))return;
 const cover=!inactive&&n?.coverStart!=null&&now>=n.coverStart&&now<n.coverUntil*14400000;
 const meeting=k>=4&&k<=6&&n?.plan?.meeting;
 const gathering=meeting&&gatheringStop(map,p,meeting);
 if(meeting&&!gathering)return;
 const stop=stage=>{
  const key=routeKeys[stage];
  if(key==='office'&&inactive)return addressBook.school;
  if(key==='visit'&&gathering)return gathering;
  if(key==='visit'&&n?.plan)return addressBook[n.plan.visit]||addressBook.visit;
  return addressBook[key];
 };
 const from=stop(k),to=stop(k+1);
 const moving=from!==to&&(from.room!==to.room||distance(from.at,to.at)>0);
 // Do not turn a failed route into a paid visit on the next sample.
 const route=gathering&&meetingWalk(map,addressBook,gathering);
 if(gathering&&!route)return;
 const activity=activityAt(p,k,n,inactive,cover,note,now);
 const west=cityCrew(p)?westernCorridor.get(p.index):null;
 const rostered=cityCrew(p)&&!inactive&&!cover&&n?.index===p.index;
 if(rostered&&west&&Object.keys(west).some(key=>addressBook[key]?.room!==west[key]))return;
 const dinnerWalk=!!west||p.index===28;
 const homeWalk=p.index!==51;
 const verified=rostered&&moving&&(k===0||k===2&&dinnerWalk||k===4&&to===addressBook.home&&homeWalk);
 const trip=verified?protectedCommute(map,from.at,to.at,!!west):null;
 // This route is explicitly surveyed. If current topology blocks it, don't
 // show the resident in the destination room for work / arrival anyway.
 if(rostered){
  const ends=k<=1?[addressBook.home,addressBook.office]:
   k<=3&&dinnerWalk?[addressBook.office,addressBook.shop]:
   k>=4&&homeWalk&&n.plan?.visit==='home'?[addressBook.shop,addressBook.home]:null;
  if(ends&&ends[0].room!==ends[1].room&&!protectedCommute(map,ends[0].at,ends[1].at,!!west))return;
 }
 const commuteRatio=trip?1-phase.remainingMs/(trip.total/commutePace*1000):null;
 let pos;
 if(verified&&(!trip||commuteRatio<0))pos={room:from.room,...insideStop(p,from)};
 else if(moving&&route)pos={room:'street',...walkMeeting(map,route,gathering,k===4,phase.f,p.seed)};
 else if(moving)pos={room:'street',...walk(map,from.at,to.at,trip?Math.min(1,commuteRatio):phase.f,p.seed,trip)};
 else if(to.room==='street'){
  const spread=gathering||p.old&&national?0:1;
  pos={room:'street',x:to.at[0]+spread*(p.slot%3-1)*18,y:to.at[1]+spread*12,
   dir:gathering&&meeting.seat%2?-1:1,step:0}
 }
 else pos={room:to.room,...insideStop(p,to)};
 let coverRoute=null;
 if(cover){
  // Start the detour at the last point on the normal schedule.
  const basis={...n,coverStart:null},list=companies.slice();
  list[p.firm]={...f,crew:f.crew.slice()};list[p.firm].crew[p.slot]=basis;
  const last=locate(map,p,n.coverStart,list,changes);
  const a=last.room==='street'?[last.x,last.y]:last.door,b=addressBook.office.at;
  const trip=sidewalk(map,a,b);
  const ratio=trip.total?Math.min(1,(now-n.coverStart)/second*72/trip.total):1;
  if(ratio<1){pos={room:'street',...walk(map,a,b,ratio,p.seed)};if(forDialogue)coverRoute=trip.total}

  else pos={room:addressBook.office.room,x:157+p.slot*117,y:297,step:0,dir:1};
 }
 const patrol=patrolAt(map,p,f,n,phase,cover,addressBook,companies,now,changes);
 if(patrol)pos=patrol.pos;
 const workstation=civilianWorkstation(map,p,f,n,addressBook,phase,pos,cover,note,now);
 if(workstation)pos={...pos,...workstation};
 if(note?.until>now)pos.step=0;
 const waiting=verified&&pos.room===from.room&&pos.step===0&&(!trip||commuteRatio<0);
 const end=patrol?patrol.end:cover?addressBook.office:waiting?from:to;
 const label=patrol&&!(note?.until>now)?patrol.activity:waiting&&(!note||note.until<=now)?'准备出门':activity;
 const free=!cover&&!patrol&&!(note?.until>now);
 const outing=gathering&&free&&k<=5?{
  plot:meeting.plot,seat:meeting.seat,metAt:meeting.metAt,
  stage:k===4?'walking':meeting.metAt<=now?'talking':meeting.finished?'leaving':'waiting'
 }:null;
 const checkingPhone=free&&k===3&&n?.plan?.phone;
 const speech=forDialogue?{
  delayed:note?.until>now,
  actuallyWalking:pos.room==='street'&&(patrol?patrol.moving:cover?coverRoute>0:verified?!!trip&&commuteRatio>=0:moving&&(!!route||sidewalk(map,from.at,to.at).total>0)),
  ...(gathering&&!cover&&k<=5&&{venue:gathering.name}),
  publicShop:end===addressBook.shop,
  workplace:end===addressBook.office,
  ...(patrol&&{patrol:true})
 }:null;
 return {...p,...pos,...(speech&&{speech}),...(patrol&&{patrol:patrol.evidence}),
  ...(outing&&{outing}),...(checkingPhone&&{checkingPhone:true}),
  recent:n?.recent,activity:label,hobby:patrol||gathering||checkingPhone?null:n?.pastime?.until>now&&n.pastime.room===pos.room?n.pastime.index:pastime(p,k,note,now,cover||n?.familyVisit&&k===5),destination:end.name,door:end.at,entrance:end.room,remaining:phase.remaining,
  color:p.color??uniforms[p.firm%12]??palette[mod(p.seed,6)],hair:p.hair??mod(p.seed,5),
  hat:p.hat??(p.index!=null?[1,7,8,9,10].includes(p.firm%12):p.seed%7===0),nurse:p.firm%12===4,
  worker:p.index!=null,foundItem:n?.foundItem,bag:k>=4&&k<=6,
  groceries:!cover&&k>=3&&k<=6&&n?.receipt?.sector===6&&now>=n.receipt.at&&now-n.receipt.at<300*second,
  commuting:!cover&&!waiting&&k===0&&p.job!=null,
  intent:patrol?'civic_visit':intentFromActivity(waiting?'准备出门':activity,p.student?(k===0||k===4?'commute_school':k>=6?'return_home':'dwell'):k===0?'commute_work':k>=6?'return_home':'dwell'),
  phase:patrol?label:waiting?'准备出门':activity,origin:patrol?patrol.origin.name:from.name,home:addressBook.home.name,workplace:addressBook.office.name,
  progress:patrol?patrol.progress:moving?phase.f:1,role:p.student?'student':p.job,
  greeting:patrol?'我在做日常街面巡查。 · '+label:cover?'刚接到临时交接，我要赶去'+end.name+'帮忙。':(waiting?'我还没出门。':moving?'我正要去'+to.name+'。':'我在'+to.name+'。')+' · '+(waiting?'准备出门':activity),
  reply:gathering&&k===5&&!cover?meeting.line||'约好在这里碰面，我先等一会儿。':
   k===5&&n?.familyVisit&&now>=n.familyVisit.at&&now-n.familyVisit.at<120*second?n.familyVisit.story:
   n?.receipt&&now>=n.receipt.at&&now-n.receipt.at<300*second?'刚去过'+n.receipt.place+'，花了 '+n.receipt.price+' 元。':inactive?'单位暂停营业，我在找新工作。':p.old?'我住在银杏路小院。干完活，常去中学门前接家里人。':'我在'+addressBook.office.name+'工作，住在'+addressBook.home.name+'。'};
}
// Answer only the person currently close enough to hear the question. Use
// the same fresh route sample as their visible daily movement. Do not turn
// private household/clinic destinations into public names or map pointers.
export function nearbyRoutineReply(map,p,now,companies,changes,observer){
 if(!p?.id||p.visitor||p.peer||!Number.isFinite(now)||!observer||
    ![observer.x,observer.y].every(Number.isFinite)||typeof observer.room!=='string')return null;
 const resident=identity(p.id);
 if(!resident)return null;
 const q=locate(map,resident,now,companies,changes,true,true);
 if(!q?.speech||q.room!==observer.room||![q.x,q.y].every(Number.isFinite))return null;
 const d=Math.hypot(q.x-observer.x,q.y-observer.y);
 if(d>95)return null;
 const steps=Math.max(1,Math.ceil(d/5));
 for(let i=0;i<=steps;i++)
  if(blocker(q.room,observer.x+(q.x-observer.x)*i/steps,observer.y+(q.y-observer.y)*i/steps,map))return null;
 const {publicShop,workplace,actuallyWalking,delayed,patrol}=q.speech;
 if(delayed)return '我现在先在这儿待一会儿。';
 if(patrol)return '我在做日常街面巡查。';
 if(q.speech.venue)return actuallyWalking?'我正要去'+q.speech.venue+'赴约。':q.reply;
 const doorId=q.entrance.split(':')[0],lot=map.venues?.get(doorId);
 // The core supermarket is a permanent legacy storefront. Everything else
 // needs its actual lot. No generic curb or NPC name is a public destination.
 const name=publicShop&&q.entrance==='shop:1'?'喜乐超市':
  lot?.name&&(publicShop&&lot.use==='retail'||workplace&&['office','retail','civic','education'].includes(lot.use))?lot.name:null;
 if(actuallyWalking)return name?'我正要去'+name+'。':publicShop?'我出去买些吃的。':workplace?'我正要去上班。':'我正要去办点私事。';
 if(publicShop&&q.room===q.entrance&&name&&q.room!=='street')return '我正在'+name+'买东西。';
 if(workplace&&q.room===q.entrance&&name&&q.room!=='street')return '我正在'+name+'忙。';
 return '我现在不赶路，先在这儿待一会儿。';
}

export function roomTile(map,room){
 if(room==='shop:1')return map.at(coreX,coreY);
 const key=room.split(':')[0],lot=map.venues.get(key);
 if(!lot)return;
 const pos=blockCoords(Math.floor(lot.id/4));
 if(pos)return tileAt(map,pos.i,pos.j);
}
function neighborhood(map,tiles,size){
 const cap=Math.min(size,sceneResidentCap);
 const key=tiles.map(t=>t?.key).join(',')+'@'+cap;
 const scenes=memo(map).scenes;
 if(scenes.has(key))return scenes.get(key);
 const ids=new Set(),visible=new Set(),cities=new Set();
 for(const tile of tiles){
  if(!tile)continue;
  visible.add(tile.key);
  if(!tile.key)for(let k=0;k<9;k++)ids.add('ginkgo-'+k);
  const i=column(tile.x),j=row(tile.y);
  for(const u of [i-1,i])if(areaAt(u,j))for(const k of sceneResidentSlots(u,j,cap))ids.add('local-'+u+'-'+j+'-'+k);
  for(const [city,sites] of layouts.entries())if(sites.some(([a,b])=>Math.abs(i-a)<=2&&Math.abs(j-b)<=1))cities.add(city);
 }
 for(const city of cities)for(let k=0;k<60;k++)ids.add('civic-'+(city*60+k));
 return bounded(scenes,key,{visible,people:[...ids].map(identity).filter(Boolean)},32);
}
export function routineScene(map,tiles,room,companies,now,changes={},size=populationPerBlock){
 const {visible,people}=neighborhood(map,tiles,size);
 const out=[];
 for(const p of people){
  if(room==='street'&&!p.old){
   const phase=routinePhase(p,now,delayAt(changes[p.id],now));
   const f=companies[p.firm],n=f?.crew?.[p.slot];
   if(phase.index%2&&phase.index!==3&&!(phase.index===5&&n?.plan?.meeting)&&n?.coverStart==null&&!patrolWorker(p,f,n,phase))continue;
  }
  // Expanded slots are model residents with actual frontage anchors, not
  // registered new households. Do not conjure a house on a vacant plot.
  if(p.index==null&&p.i!=null&&p.slot>=LEGACY_BLOCK_POPULATION){
   const tile=tileAt(map,p.i,p.j);
   if(!tile?.lots?.some(l=>l.use==='residential'&&!l.closed&&!l.site&&tile.stops?.[l.plotId]))continue;
  }
  const q=locate(map,p,now,companies,changes,false,true);
  if(q&&q.room===room&&(room!=='street'||visible.has(map.at(q.x,q.y)?.key))){
   if(p.index==null&&p.i!=null&&p.slot>=LEGACY_BLOCK_POPULATION){
    if(room==='street'&&(blocker(room,q.x,q.y,map,true)||pedestrianRoadPlace(map.at(q.x,q.y),q.x,q.y)==='road'))continue;
    Object.assign(q,{activitySource:'legacy-settlement-model-v1',formalPresence:false,actualDuty:false,modelOnly:true});
   }
   out.push(q)
  }
 }
 return out;
}
export function scheduled(id){
 return id.startsWith('local-')||id.startsWith('civic-')&&id!=='civic-32'&&Number(id.slice(6))<fixedWorkers;
}

export function fillScene(map,tiles,room,companies,now,changes,people,rate){

 const local=routineScene(map,tiles,room,companies,now,changes);
 if(national&&Number.isFinite(now)&&(rate===1.5||rate===50)){
  const areas=new Set(tiles.map(t=>t?.place?.area).filter(Boolean));
  for(const area of areas){
   // Only materialize scheduled shoppers near their own block.
   if(!tiles.some(t=>t&&[area.i,area.i+1].includes(column(t.x))&&row(t.y)===area.j))continue;
   for(const k of sceneOccasionalSlots(area)){
    const p=identity('occasional-'+area.i+'-'+area.j+'-'+k);
    if(!p||!occasionalSchedule(p,now).active)continue;
    const q=occasionalLocate(map,p,now,rate);
    if(!q||q.room!==room||room==='street'&&(!tiles.some(t=>t&&t.key===map.at(q.x,q.y)?.key)||pedestrianRoadPlace(map.at(q.x,q.y),q.x,q.y)==='road'))continue;
    Object.assign(q,{activitySource:'legacy-settlement-model-v1',formalPresence:false,actualDuty:false,modelOnly:true});
    const taken=({x,y})=>blocker(room,x,y,map)||local.some(n=>Math.hypot(n.x-x,n.y-y)<12)||
      people.some(n=>Math.hypot(n.x-x,n.y-y)<12);
    if(taken(q)){
     if(room==='street')continue;
     let alternate;
     for(let d=1;d<21;d++){
      const spot=insideStop({seed:p.seed+d},{room});
      if(!taken(spot)){alternate=spot;break}
     }
     if(!alternate)continue;
     Object.assign(q,alternate);
    }
    local.push(q);
   }
  }
 }
 const original=people.filter(n=>!scheduled(n.id));
 // Existing server roster is independently observed. If the richer route
 // cannot be reconstructed on this view, keep only its lawful frontage
 // projection instead of silently deleting the entire observed worker.
 // This does not prove their current address, duty or actual position.
 if(room==='street'){
  const ids=new Set([...original,...local].map(n=>n.id)),buckets=new Map();
  const key=(x,y)=>Math.floor(x/16)+','+Math.floor(y/16),mark=n=>{const k=key(n.x,n.y),p=buckets.get(k)||[];p.push(n);buckets.set(k,p)};
  for(const p of original)mark(p);for(const p of local)mark(p);
  const overlaps=n=>{const x=Math.floor(n.x/16),y=Math.floor(n.y/16);for(let a=x-1;a<=x+1;a++)for(let b=y-1;b<=y+1;b++)if(buckets.get(a+','+b)?.some(p=>Math.hypot(p.x-n.x,p.y-n.y)<13))return true;return false};
  for(const n of people){
   if(!n.worker||!scheduled(n.id)||ids.has(n.id)||!Number.isInteger(n.firm))continue;
   const f=companies[n.firm],q=f?.crew?.find(q=>q.id===n.id&&q.name===n.name);
   if(!q||!f.open||f.sealed||q.detained||q.resting||!['出门通勤','购买晚餐'].includes(q.activity))continue;
   const tile=map.at(n.x,n.y);
   if(!tiles.some(t=>t?.key===tile?.key)||!Number.isFinite(n.x)||!Number.isFinite(n.y)||blocker(room,n.x,n.y,map,true)||pedestrianRoadPlace(tile,n.x,n.y)==='road')continue;
   if(overlaps(n))continue;
   local.push({...n,activity:q.activity,intent:q.activity==='购买晚餐'?'shop':'commute_work',activitySource:'legacy-roster-visual-projection-v1',formalPresence:false,actualDuty:false,origin:null,destination:null,home:null,workplace:null,step:0});ids.add(n.id);mark(n)
  }
  for(const tile of tiles)if(tile){
   const candidates=[];passers(tile,now,changes||{},delayAt,candidates);
   for(const n of candidates){
    if(n.modelOnly&&(ids.has(n.id)||overlaps(n)))continue;
    local.push(n);ids.add(n.id);mark(n)
   }
  }
 }
 return original.concat(local).map(n=>{
  if(n.intent)return n;
  const trace=inspectActivity(n,now);
  return trace?{...n,intent:trace.intent,phase:n.phase??n.activity??trace.phase,origin:n.origin??null,
   progress:n.progress??trace.progress,home:n.home??null,workplace:n.workplace??null,role:n.role??n.job}:n;
 });
}
export function inspectNpc(map,id,now,companies=[],changes={}){
 const person=identity(id);
 if(!person)return null;
 return inspectActivity(locate(map,person,now,companies,changes),now);
}

// Local residents live in households of three (four in the last group).
// Pick an actual resident who follows the same clock. Never synthesize a
// name that cannot be met. The original courtyard cast are neighbors.
export function householdContact(person){
 if(!person||person.visitor)return;
 const {slot}=person;
 if(person.old)return identity('ginkgo-'+(slot+1)%9);
 if(person.index!=null)return identity('civic-'+(person.firm*5+nextOfKin(slot)));
 if(person.i==null)return;
 if(person.occasional)return identity('local-'+person.i+'-'+person.j+'-0');
 const count=blockResidentCount(person.i,person.j);
 if(slot>=LEGACY_BLOCK_POPULATION){
  const next=LEGACY_BLOCK_POPULATION+(slot-LEGACY_BLOCK_POPULATION+1)%Math.max(1,count-LEGACY_BLOCK_POPULATION);
  return identity('local-'+person.i+'-'+person.j+'-'+(next===slot?(slot+1<count?slot+1:LEGACY_BLOCK_POPULATION):next));
 }
 const base=Math.min(15,3*Math.floor(slot/3));
 const next=base+(slot-base+1)%(base===15?4:3);
 return identity('local-'+person.i+'-'+person.j+'-'+next)
}
const letters=[
 ['家里的老相册找到了，今晚一起挑照片吧。','还好没扔！我带相机去翻拍。',2],
 ['门口那盆花开了，来看看吧。','我带点花土过来，顺便帮忙换盆。',5],
 ['咱们上回那盘棋还摆着呢。','正好想到一步好棋，今晚接着下。',6],
 ['合唱团明天排练，谱子放在桌上了。','收到，我先练一段节奏。',7],
 ['之前借的书读完了，等你来拿。','我正想看结尾，谢谢你跑一趟。',4]
];
export function householdNote(person,now){
 const to=householdContact(person);
 if(!to)return;
 const date=Math.floor((now+28800000)/day);
 const [line,answer,hobby]=letters[mod(person.seed+date,letters.length)];
 return {from:person.id,by:person.name,to:to.id,name:to.name,line,answer,hobby,date}
}
export function errandChoice(me,person,now){
 const q=me?.letter;
 if(q)return q.to===person.id?{op:'deliver',label:'转告'+q.by+'的口信'}:q.from===person.id?{op:'withdraw',label:'说明没法带话'}:null;
 const note=householdNote(person,now),bond=me?.streetBonds?.[person.id];
 if(!note||bond?.letterDay===note.date||bond?.trust<0)return;
 return {op:'promise',label:'帮忙给'+note.name+'带话',line:note.line}
}
