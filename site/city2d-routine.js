import {coreX,coreY,national} from './city2d-grid.js';
import {localJob} from './city2d-cities.js';
import {visitor,visitorAt,passers} from './city2d-footfall.js';
import {pastime} from './city2d-leisure.js';
import {appearance,uniforms} from './city2d-crowd.js';
// Positions are sampled from world time. The server and renderer use the same
// address book and walking geometry; no tick or saved row per distant walker.
import {width,originY,column,row} from './city2d-region.js';
import {streetStops as coreStops,blocker} from './city2d-geometry.js';
import {address,industries,resident,layouts,fixedWorkers} from './city2d-jobs.js';
import {areaAt} from './city2d-atlas.js';
import {blockCoords} from './city2d-grid.js';
import {findFootPath} from './city2d-journey-guide.js';
import {pedestrianRoadPlace} from './city2d-streets.js';
import {campusPilot,campusPilotPose,campusPilotWindow,campusProximity} from './city2d-campus-pilot.js';
import {stations} from './city2d-corridors.js';

export const populationPerBlock=19;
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
// Pilot only the existing Songxi Garden station frontage. A resident's
// horizontal band depends on their stable slot, never who's in the viewport.
const gardenStation=stations.find(q=>q.city===2&&q.name==='松溪花园');
const lanePaths=new WeakMap();
function gardenLane(map,path,index,x,end,y,nowX,p){
 if(!gardenStation||!p||p.city!==2||p.index!=null||p.old||p.j!==gardenStation.j||
    Math.abs(p.i-gardenStation.i)>1||Math.abs(end-x)<36)return y;
 const delta=(p.slot%5)*7;
 if(!delta)return y;
 let cache=lanePaths.get(path);
 if(!cache){cache=new Map();lanePaths.set(path,cache)}
 const rev=map.busGroundRevision?.()??0,key=index+':'+delta+':'+rev;
 let runs=cache.get(key);
 if(!runs){
  const tile=tileAt(map,gardenStation.i,gardenStation.j);
  const bounds=tile.stops['metro-'+tile.key];
  const walkable=(u,v)=>map.at(u,v)===tile&&!blocker('street',u,v,map,true)&&
   pedestrianRoadPlace(tile,u,v)===null;
  runs=[];
  if(bounds&&tile.avenue?.station?.name===gardenStation.name){
   const side=y<tile.y+360?-1:1;
   const west=Math.max(Math.min(x,end),tile.x+22),east=Math.min(Math.max(x,end),tile.x+818);
   let start=null;
   // Prove the full strip between the old and shifted track. Every band
   // fades in and out, so no jump at doors, obstructions or a route corner.
   for(let u=west;u<=east;u+=2){
    let clear=true;
    for(let d=0;d<=delta&&clear;d+=1)clear=walkable(u,y+side*d);
    if(clear&&start===null)start=u;
    if((!clear||u+2>east)&&start!==null){
     const stop=clear?u:u-2;
     if(stop-start>=34)runs.push({start,stop,side});
     start=null
    }
   }
  }
  bounded(cache,key,runs,64)
 }
 for(const {start,stop,side} of runs)if(nowX>start&&nowX<stop){
  const q=Math.min(1,(nowX-start)/18,(stop-nowX)/18);
  return y+side*delta*q*q*(3-2*q)
 }
 return y
}
function walk(map,a,b,f,seed,verified=null,person=null){
 const path=verified??sidewalk(map,a,b);
 const {pts,lengths,total}=path;
 if(!total)return {x:a[0],y:a[1],step:0,dir:1};
 // Keep appointment and door times identical, but vary pace along a
 // shared route. Neighbors leaving a shift no longer march in lockstep.
 const d=total*(verified?f:f+Math.sin(Math.PI*f)*((seed%11)-5)*.011);
 let lo=1,hi=pts.length-1;
 while(lo<hi){const m=(lo+hi)>>1;if(lengths[m]<=d)lo=m+1;else hi=m}
 const [x,y]=pts[lo-1],dx=pts[lo][0]-x,dy=pts[lo][1]-y;
 const k=(d-lengths[lo-1])/(lengths[lo]-lengths[lo-1]||1);
 let u=x+dx*k,v=y+dy*k;
 if(!verified&&dy===0)v=gardenLane(map,path,lo,x,pts[lo][0],y,u,person);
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
 const local=/^local-(\d{1,5})-(-?\d{1,5})-(\d{1,2})$/.exec(id);
 if(local){
  const i=+local[1],j=+local[2],slot=+local[3],area=areaAt(i,j);
  if(slot>=populationPerBlock||!area||id!=='local-'+i+'-'+j+'-'+slot)return;
  const seed=i*4019+j*11+slot;
  return {id,i,j,slot,seed,city:area.city,...appearance(i,j,slot),
   job:localJob(area.city,slot)};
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
// Two already-authored Songze routes had U-turns across the same road.
// Carry the original room identities, not a new home allocation. The
// times are distinct existing shifts, independent of browser time.
const songzeProofs=new Map([
 [154,{on:23340,stage:6,from:'road-907051385:1',to:'road-907051381:1',zebraJoin:true}],
 [159,{on:25500,stage:6,from:'road-907051385:1',to:'road-907051381:1',zebraJoin:true}],
 [170,{on:27600,stage:0,from:'road-907134681:1',to:'district-2-10:1',zebraJoin:false}],
 [173,{on:30120,stage:0,from:'road-907134681:1',to:'district-2-10:1',zebraJoin:false}]
]);
const songzeProof=p=>national&&p.city===2?songzeProofs.get(p.index):null;
// Two existing Yunbu roles at two different operating premises. Homes
// are the already used map routine entry points; no ownership is assigned.
const yunbuEarlyShifts=new Map([
 [61,{on:27720,from:'road-890897202:1',work:'district-1-0:1'}],
 [78,{on:30120,from:'road-890813890:1',work:'district-1-3:1'}]
]);
const yunbuEarly=p=>national&&p.city===1?yunbuEarlyShifts.get(p.index):null;
// This bank's counter and insurance desks operate during the day. Two
// existing staff on the surveyed Tea Ridge walk start at different times.
// Keep the existing eight-hour work phase and all employment terms.
const songzeBankArrival=new Map([[135,30900],[138,32700]]); // 08:35 counter; 09:05 appointments
function bankArrival(p){return national&&p?.city===2&&p.firm===27?songzeBankArrival.get(p.index):undefined}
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
  // explicitly surveyed routes only, allow this join to the actual zebra;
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
// Surveyed along existing Yunbu footways and zebra crossings, relative to
// the original residential entrance. Ends on the original campus door.
// The old route crossed the same north-south road three times.
const yunbuCampusPoints=[[0,0],[162,-16],[180,-64],[180,-356],[160,-600],[150,-600],[152,-704],
 [202,-864],[374,-864],[394,-1032],[620,-1032],[620,-1368],[398,-1590],[394,-1590],[394,-1752],[480,-1760]];
function yunbuCampusWalk(map,p,from,to){
 if(!national||p.id!=='civic-88'||from.room!=='road-890980518:1'||to.room!=='district-1-5:1')return null;
 const [x,y]=from.at,end=yunbuCampusPoints.at(-1);
 if(to.at[0]!==x+end[0]||to.at[1]!==y+end[1])return null;
 const state=memo(map),col=column(x),last=state.yunbuCampus;
 const top=row(to.at[1]),bottom=row(y);
 if(bottom-top!==2||col!==column(to.at[0]))return null;
 const revision=map.busGroundRevision?.();
 if(last?.x===x&&last.y===y&&Number.isSafeInteger(revision)&&last.revision===revision)return last.route;
 const tiles=[tileAt(map,col,top),tileAt(map,col,top+1),tileAt(map,col,bottom)];
 if(tiles.some(t=>!t||t.lake||t.avenue))return null;
 if(last?.x===x&&last.y===y&&tiles.every((q,i)=>q===last.tiles[i]))return last.route;
 const local={top:map.top,h:map.h,w:map.w,at:(u,v)=>column(u)===col?tiles[row(v)-top]:null};
 const foot=(u,v)=>{
  const t=local.at(u,v);
  if(!t||blocker('street',u,v,local,true))return false;
  if(pedestrianRoadPlace(t,u,v)!=='road')return true;
  // This is solely the tiny join to a real painted crossing, not a new
  // unmarked crossing or permission to walk down a traffic lane.
  const a=Math.round(u*1e6)/1e6,b=Math.round(v*1e6)/1e6;
  for(let d=.5;d<=4.5;d+=.5)if(pedestrianRoadPlace(t,a+d,b)==='zebra'||pedestrianRoadPlace(t,a-d,b)==='zebra'||
   pedestrianRoadPlace(t,a,b+d)==='zebra'||pedestrianRoadPlace(t,a,b-d)==='zebra')return true;
  return false
 };
 const pts=yunbuCampusPoints.map(([u,v])=>[x+u,y+v]),lengths=[0];
 let result=null;
 const valid=pts.every((b,i)=>{
  if(!i)return foot(...b);
  const a=pts[i-1],d=distance(a,b),n=Math.max(1,Math.ceil(d*2));
  for(let k=1;k<=n;k++)if(!foot(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n))return false;
  lengths.push(lengths[i-1]+d);return true
 });
 if(valid)result={pts,lengths,total:lengths.at(-1)};
 state.yunbuCampus={x,y,tiles,revision,route:result};
 return result
}
// The original scene convention has 1728 fixed sampling units per day;
// worldMs already reflects the configured authority rate, including 1.5×.
export function routinePhase(p,now,delay=0){
 // Nine named residents used an eight-loop animation demo, in which they
 // bought dinner and returned home every three in-game hours. Country-wide
 // play follows the same authoritative day as all other residents instead.
 const dailyOld=p.old&&national,legacyOld=p.old&&!dailyOld;
 const arrival=cityCrew(p)?morningArrivals.get(p.index):bankArrival(p)??songzeProof(p)?.on??yunbuEarly(p)?.on;
 const start=arrival!=null?arrival/50-63-p.seed%13:
  dailyOld?7*72+(p.slot*13)%76:legacyOld?0:
  p.index!=null?mod(4-p.slot*4,24)*72:72*(p.slot<9?7+p.slot%3:[5,6,10,11,12,13,14,17,20,22][p.slot-9]);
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
const oldLegs=['去交班','等同事','去买饭','挑选面包','去见亲友','等家人','回家','在家门口'];
const oldDailyLegs=['出门通勤','在工作地点','下班买饭','选购晚餐','前往亲友家','在校门等家人','回家','在家门口'];
export function activityAt(p,k,n,inactive,cover,note,now){
 if(cover)return '代班';
 if(note?.until>now)return note.label;
 if(inactive&&k<2)return k?'求职登记':'去求职';
 if(k>=4&&k<=6){
  if(n?.plan?.visit==='home')return k===4?(n.plan.rain?'避雨回家':'提早回家'):'在家休息';
  if(k===5&&n?.familyVisit&&now>=n.familyVisit.at&&now-n.familyVisit.at<120*second)
   return n.familyVisit.met?'和家人聊天':'给家人留话';
  if(n?.plan?.visit==='clinic'&&k<6)return k===4?'前往医院':'复诊';
 }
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
export function locate(map,p,now,companies,changes={},forDialogue=false){
 if(p.visitor)return visitorAt(tileAt(map,p.i,p.j),p,now,changes[p.id],delayAt(changes[p.id],now));
 const f=companies[p.firm],n=f?.crew?.[p.slot];
 if(n?.detained||n?.resting)return;
 const addressBook=p.old?oldHomeRoute(map,p):p.index!=null?district(map,p.firm)[p.slot]:block(map,p.i,p.j);
 if(!addressBook?.home||!addressBook?.shop||!addressBook?.office)return;
 const note=changes[p.id],delay=delayAt(note,now);
 const phase=routinePhase(p,now,delay),k=phase.index;
 const inactive=f&&(!f.open||f.sealed);
 const cover=!inactive&&n?.coverStart!=null&&now>=n.coverStart&&now<n.coverUntil*14400000;
 if(k===7&&n?.campusSchool===campusPilot.school&&n?.index===p.index&&!(note?.end>now)&&!cover){
  const trip=campusPilotPose(map,p,addressBook.home,now);
  if(trip)return {...trip,worker:true,color:uniforms[p.firm%12],hair:p.seed%5,hat:false,remaining:0}
 }
 const stop=stage=>{
  const key=routeKeys[stage];
  if(key==='office'&&inactive)return addressBook.school;
  if(key==='visit'&&n?.plan)return addressBook[n.plan.visit]||addressBook.visit;
  return addressBook[key];
 };
 const from=stop(k),to=stop(k+1);
 const moving=from!==to&&(from.room!==to.room||distance(from.at,to.at)>0);
 const activity=activityAt(p,k,n,inactive,cover,note,now);
 const west=cityCrew(p)?westernCorridor.get(p.index):null;
 const rostered=cityCrew(p)&&!inactive&&!cover&&n?.index===p.index;
 const bank=bankArrival(p)!=null&&f?.open===true&&!inactive&&!cover&&n?.index===p.index&&
  addressBook.home.room==='road-906968048:1'&&addressBook.office.room==='district-2-3:1';
 if(rostered&&west&&Object.keys(west).some(key=>addressBook[key]?.room!==west[key]))return;
 const dinnerWalk=!!west||p.index===28;
 const homeWalk=p.index!==51;
 const corridor=rostered&&moving&&(k===0||k===2&&dinnerWalk||k===4&&to===addressBook.home&&homeWalk);
 const alternate=songzeProof(p);
 const songze=alternate?.stage===k&&moving&&!inactive&&!cover&&n?.index===p.index&&n?.id===p.id&&
  from.room===alternate.from&&to.room===alternate.to;
 const repaired=songze?protectedCommute(map,from.at,to.at,alternate.zebraJoin):null;
 // Never substitute an invented address when the existing resident's plan
 // changes (for example a real clinic visit). Only a valid surveyed leg
 // takes precedence over that resident's previous, unverified projection.
 const early=yunbuEarly(p);
 const earlySurvey=early&&k===0&&moving&&!cover&&f?.open===true&&!f.sealed&&!f.sites?.length&&
  n?.id===p.id&&n?.index===p.index&&from.room===early.from&&to.room===early.work?
  protectedCommute(map,from.at,to.at):null;
 const bankWalk=bank&&k===0&&moving;
 const verified=corridor||bankWalk||!!repaired||!!earlySurvey;
 const trip=earlySurvey??repaired??(corridor||bankWalk?protectedCommute(map,from.at,to.at,!!west||bank):null);
 // This route is explicitly surveyed. If current topology blocks it, don't
 // show the resident in the destination room for work / arrival anyway.
 if(rostered||bank&&k<=1){
  const ends=k<=1?[addressBook.home,addressBook.office]:
   k<=3&&dinnerWalk?[addressBook.office,addressBook.shop]:
   k>=4&&homeWalk&&n.plan?.visit==='home'?[addressBook.shop,addressBook.home]:null;
  if(ends&&ends[0].room!==ends[1].room&&!protectedCommute(map,ends[0].at,ends[1].at,!!west||bank))return;
 }
 const commuteRatio=trip?1-phase.remainingMs/(trip.total/commutePace*1000):null;
 const campus=k===0&&moving&&!cover&&!inactive&&n?.id===p.id&&n?.index===p.index?
  yunbuCampusWalk(map,p,from,to):null;
 let pos;
 if(verified&&(!trip||commuteRatio<0))pos={room:from.room,...insideStop(p,from)};
 else if(moving)pos={room:'street',...walk(map,from.at,to.at,trip?Math.min(1,commuteRatio):phase.f,p.seed,trip??campus,p)};
 else if(to.room==='street'){
  const spread=p.old&&national?0:1;
  pos={room:'street',x:to.at[0]+spread*(p.slot%3-1)*18,y:to.at[1]+spread*12,dir:1,step:0}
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
 if(note?.until>now)pos.step=0;
 const waiting=verified&&pos.room===from.room&&pos.step===0&&(!trip||commuteRatio<0);
 const end=cover?addressBook.office:waiting?from:to;
 const speech=forDialogue?{
  delayed:note?.until>now,
  actuallyWalking:pos.room==='street'&&(cover?coverRoute>0:verified?!!trip&&commuteRatio>=0:!!campus||moving&&sidewalk(map,from.at,to.at).total>0),
  publicShop:end===addressBook.shop,
  workplace:end===addressBook.office
 }:null;
 return {...p,...pos,...(speech&&{speech}),recent:n?.recent,activity:waiting&&(!note||note.until<=now)?'准备出门':activity,hobby:n?.pastime?.until>now&&n.pastime.room===pos.room?n.pastime.index:pastime(p,k,note,now,cover||n?.familyVisit&&k===5),destination:end.name,door:end.at,entrance:end.room,remaining:phase.remaining,
  color:p.color??uniforms[p.firm%12]??palette[mod(p.seed,6)],hair:p.hair??mod(p.seed,5),
  hat:p.hat??(p.index!=null?[1,7,8,9,10].includes(p.firm%12):p.seed%7===0),nurse:p.firm%12===4,
  worker:p.index!=null,foundItem:n?.foundItem,bag:k>=4&&k<=6,
  groceries:!cover&&k>=3&&k<=6&&n?.receipt?.sector===6&&now>=n.receipt.at&&now-n.receipt.at<300*second,
  commuting:!cover&&!waiting&&k===0&&p.job!=null,
  greeting:cover?'刚接到临时交接，我要赶去'+end.name+'帮忙。':(waiting?'我还没出门。':moving?'我正要去'+to.name+'。':'我在'+to.name+'。')+' · '+(waiting?'准备出门':activity),
  reply:k===5&&n?.familyVisit&&now>=n.familyVisit.at&&now-n.familyVisit.at<120*second?n.familyVisit.story:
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
 const q=locate(map,resident,now,companies,changes,true);
 if(!q?.speech||q.room!==observer.room||![q.x,q.y].every(Number.isFinite))return null;
 const d=Math.hypot(q.x-observer.x,q.y-observer.y);
 if(d>95)return null;
 const steps=Math.max(1,Math.ceil(d/5));
 for(let i=0;i<=steps;i++)
  if(blocker(q.room,observer.x+(q.x-observer.x)*i/steps,observer.y+(q.y-observer.y)*i/steps,map))return null;
 const {publicShop,workplace,actuallyWalking,delayed}=q.speech;
 if(delayed)return '我现在先在这儿待一会儿。';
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
 const key=tiles.map(t=>t?.key).join(',')+'@'+size;
 const scenes=memo(map).scenes;
 if(scenes.has(key))return scenes.get(key);
 const ids=new Set(),visible=new Set(),cities=new Set();
 for(const tile of tiles){
  if(!tile)continue;
  visible.add(tile.key);
  if(!tile.key)for(let k=0;k<9;k++)ids.add('ginkgo-'+k);
  if(campusProximity(tile))ids.add('civic-'+campusPilot.index);
  const i=column(tile.x),j=row(tile.y);
  for(const u of [i-1,i])if(areaAt(u,j))for(let k=0;k<size;k++)ids.add('local-'+u+'-'+j+'-'+k);
  for(const [city,sites] of layouts.entries())if(sites.some(([a,b])=>Math.abs(i-a)<=2&&Math.abs(j-b)<=1))cities.add(city);
 }
 for(const city of cities)for(let k=0;k<60;k++)ids.add('civic-'+(city*60+k));
 return bounded(scenes,key,{visible,people:[...ids].map(identity).filter(Boolean)},32);
}
export function routineScene(map,tiles,room,companies,now,changes={},size=populationPerBlock){
 const {visible,people}=neighborhood(map,tiles,size);
 const out=[];
 for(const p of people){
  if(room==='street'&&!p.old&&!(p.index===campusPilot.index&&campusPilotWindow(now))){
   const phase=routinePhase(p,now,delayAt(changes[p.id],now));
   if(phase.index%2&&phase.index!==3&&companies[p.firm]?.crew?.[p.slot]?.coverStart==null)continue;
  }
  const q=locate(map,p,now,companies,changes);
  if(q&&q.room===room&&(room!=='street'||visible.has(map.at(q.x,q.y)?.key)))out.push(q);
 }
 return out;
}
export function scheduled(id){
 return id.startsWith('local-')||id.startsWith('civic-')&&id!=='civic-32'&&Number(id.slice(6))<fixedWorkers;
}

export function fillScene(map,tiles,room,companies,now,changes,people){
 const local=routineScene(map,tiles,room,companies,now,changes);
 if(room==='street')for(const tile of tiles)if(tile)passers(tile,now,changes||{},delayAt,local);
 return people.filter(n=>!scheduled(n.id)).concat(local);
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
