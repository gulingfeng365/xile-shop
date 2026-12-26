import {railRunProfile} from './city2d-rail-time.js';
import {placeBlock} from './city2d-grid.js';
import {covered as localCuts} from './city2d-rail-cover.js';
import {covered as nationalCuts} from './city2d-national-cover.js';
import {national as wide} from './city2d-grid.js';
const covered=wide?nationalCuts:localCuts;
import {makeAlignment} from './city2d-alignment.js';
import {rail,express,metro2Stops} from './city2d-corridors.js';
import {roadCenter} from './city2d-streets.js';
import {roads,flights,seats} from './city2d-nation-data.js';
import {national,kilometres} from './city2d-grid.js';
import {width,originY} from './city2d-region.js';
import {wards} from './city2d-atlas.js';
import {cityNames as towns,expansion,capitals} from './city2d-cities.js';

// Terminals use previously vacant plots. Their entrances, route planner and
// arrivals resolve through the same coordinates, including negative rows.
export const terminals=[
 ['喜乐西站',59,-1,1,'高铁',0],['云埠东站',432,173,1,'高铁',1],['松泽湖站',209,83,3,'高铁',2],
 ['喜乐银杏机场',67,-34,1,'航空',0],['云埠海湾机场',367,127,1,'航空',1],['松泽林溪机场',182,49,1,'航空',2]
].map(([name,i,j,slot,mode,city])=>({name,i:placeBlock(city,i,j)[0],j:placeBlock(city,i,j)[1],slot,mode,city}));
for(const city of expansion.slice(0,7)){
 const name=city.name.slice(0,-1);
 terminals.push({name:name+'北站',city:city.city,i:city.left+32,j:city.top-1,slot:1,mode:'高铁'},
  {name:name+'机场',city:city.city,i:city.left+35,j:city.top+61,slot:1,mode:'航空'})
}
const airCities=new Set(flights.flatMap(([a,b])=>[a,b]));
if(national)for(const q of expansion.slice(7)){
 if(airCities.has(q.city))terminals.push({name:q.name.slice(0,-1)+'机场',city:q.city,i:q.left+35,j:q.top+61,slot:1,mode:'航空'})
}
const byBlock=new Map(terminals.map(t=>[t.i+','+t.j,t]));
export const terminalAt=(i,j)=>byBlock.get(i+','+j);
const metro=new Map(wards.map(w=>[w.i+','+w.j,w]));
const hubs=capitals.map(q=>q.name);
for(const q of capitals)metro.set(q.i+','+q.j,q);
export const terminalFor=(city,mode)=>terminals.find(q=>q.city===city&&q.mode===mode);
const colors=['#447b93','#9d543a','#466d61'];
export const connections=[];
for(let city=0;city<towns.length;city++){
 const local=wards.filter(w=>w.city===city);
 const rail=terminalFor(city,'高铁'),airport=terminalFor(city,'航空');
 const connect=(name,path)=>connections.push({mode:'地铁',name,path,color:colors[city]??expansion[city-3].color,seconds:3,railCity:city,city});
 // Five east-west and six north-south services. All use actual ward entrances.
 for(let r=0;r<5;r++)connect(towns[city]+'横线 '+(r+1),local.filter(w=>Math.floor(w.n/6)===r).map(w=>w.name));
 for(let col=0;col<6;col++)connect(towns[city]+'纵线 '+(col+1),local.filter(w=>w.n%6===col).map(w=>w.name));
 // Through services follow each city's employment and residential axes.
 // Ward numbers run west to east in rows of six; transfers are physical.
 if(city>=10){
  if(airport)connect(towns[city]+'机场线',[airport.name,hubs[city]]);
  connect(towns[city]+'中心线',[local[13].name,hubs[city],local[15].name]);
  continue
 }
 const [label,via]=[
  ['文教线',[0,7,14,15,22,29]],['码头快线',[24,19,14,9,10,5]],['茶山线',[12,7,8,15,22,23]],
  ['双谷线',[1,7,13,20,21,16,10,4]],['两岸线',[24,18,13,8,9,16,23,29]],
  ['粮仓线',[6,13,14,15,16,23]],['剧院线',[26,19,13,8,9,16,22,27]],
  ['会展快线',[0,7,14,21,28,29]],['船坞线',[11,16,21,20,19,24]],['盐场线',[18,19,14,9,4,5]]
 ][city];
 connect(towns[city]+label,via.map(n=>local[n].name));
 const near=station=>local.slice().sort((a,b)=>Math.hypot(a.i-station.i,a.j-station.j)-Math.hypot(b.i-station.i,b.j-station.j))[0].name;
 connect(towns[city]+'机场快线',[airport.name,near(airport),hubs[city],rail.name]);
 const name=near(rail);
 connections.push({mode:'公交',name:rail.name+'接驳',color:'#34775d',seconds:3,city,path:[rail.name,name]});
}
for(const [mode,start,color,seconds] of [['高铁',0,'#25658b',null],['航空',3,'#2a8491',12]]){
 for(const [a,b] of [[0,2],[2,1],[0,1]])connections.push({mode,name:(mode==='高铁'?'G':'XL')+(100+a*10+b),
  path:[terminals[start+a].name,terminals[start+b].name],color,seconds})
}
for(const {city} of expansion.slice(0,7)){
 const rail=terminalFor(city,'高铁'),airport=terminalFor(city,'航空');
 for(const [mode,source,target] of [['高铁',rail,city===3?1:city-1],['航空',airport,0],['航空',airport,city%2?1:2]]){
  const air=mode==='航空';
  connections.push({mode,name:(air?'XL':'G')+(100+target*10+city),color:air?'#2a8491':'#25658b',seconds:air?12:null,city,
   path:[terminalFor(target,mode).name,source.name]})
 }
}
if(national){
 for(const [a,b,km,id] of roads)connections.push({mode:'大巴',city:a,name:'城际 '+id,color:'#975426',
  seconds:Math.ceil(km*3600/(80*50)),path:[hubs[a],hubs[b]]});
 for(const [a,b,km,id] of flights){
  const path=[a,b].map(city=>terminalFor(city,'航空').name);
  if(!connections.some(l=>l.mode==='航空'&&l.path.every(name=>path.includes(name))))
   connections.push({mode:'航空',city:a,name:'XL'+id.slice(1),color:'#2a8491',km,path})
 }
 for(const line of connections.filter(q=>q.mode==='航空')){
  const [[x,y],[u,v]]=line.path.map(name=>seats[terminals.find(t=>t.name===name).city].center);
  line.km??=Math.hypot(x-u,y-v);
  line.seconds=Math.ceil((600+line.km*3600/720)/50)
 }
}
// The timetable and renderer both consume cumulative running distance.
export const railAxes=connections.filter(t=>t.mode==='高铁').map(line=>{
 const [a,b]=line.path.map(name=>terminals.find(t=>t.name===name));
 const route=makeAlignment(line.name,a.name,a.i*width+420,originY(a.j)+320,b.i*width+420,originY(b.j)+320);
 line.km=kilometres(route.length);
 line.seconds=railRunProfile(line.km).seconds;
 return route
});
// One pilot ordinary service over existing shared tracks, not a duplicate physical alignment.
export const ordinaryRailGate=Object.freeze({x:420,y:305,radius:29});
const sharedLine=connections.find(line=>line.name==='G102'&&line.mode==='高铁');
export const ordinaryRail=national&&sharedLine?Object.freeze({
 mode:'普通铁路',name:'K102',path:Object.freeze(sharedLine.path.slice()),color:'#38674b',alignment:sharedLine.name,
 km:sharedLine.km,seconds:railRunProfile(sharedLine.km,true).seconds
}):null;
if(ordinaryRail)connections.push(ordinaryRail);
export const hasOrdinaryRail=name=>ordinaryRail?.path.includes(name)===true;
export function stationDoors(tile,i,j){
 const terminal=terminalAt(i,j);
 if(terminal){
  tile.terminal=terminal;
  tile.lots[terminal.slot].terminal=terminal.mode;
  const entrance=tile.stops['metro-'+tile.key];
  entrance[3]=terminal.mode==='航空'?'进入航站楼':hasOrdinaryRail(terminal.name)?'进入铁路候车厅':'进入高铁候车厅';
  return
 }
 const district=metro.get(i+','+j);
 if(!district)return;
 // Keep the city hall entrance and passenger exit on the north pavement,
 // clear of the police door and the westbound bus lane.
 const civic=national&&district.name===metro2Stops[1]&&!tile.avenue;
 const v=tile.avenue?228:tile.dy+(civic?192:228);
 const u=(civic?[562,741,680,640,106,156,204]:[640,680,562,741,106,156,204]).find(x=>!tile.boxes.some(([a,b,w,h])=>x>=a-10&&x<=a+w+10&&v>=b-10&&v<=b+h+10));
 if(u==null)throw new Error('Missing station forecourt '+district.name);
 const x=tile.x+u,y=tile.y+v;
 tile.subway=district;
 tile.stops['metro-'+tile.key]=[x,y,district.name+'地铁站','进站乘地铁',[x-42,y-37,84,35]]
}

export const stationing=(r,x,y)=>r.project(x,y).at;
// An occupied cover interval cannot be reopened by local construction.
export function coveredAt(r,at){
 return at<=0||at>=r.length||!!covered[r.name]?.some(([a,b])=>a<=at&&at<=b)
}
export function railProfile(r,blocks,lo,hi,flat=false,survey=false){
 const cuts=survey?[]:[...(covered[r.name]||[])].map(span=>span.slice()),crossings=[];
 // Locate a road centreline on the curve by solving for its transverse
 // coordinate. Longitudinal overlaps go into the existing covered cut.
 function crossing(b,vertical,local){
  let t=local.at,p;
  const cy=b.y+(b.avenue?rail.mid:b.dy+280);
  for(let i=0;i<5;i++){
   p=r.at(t);
   const err=vertical?p.x-b.x-roadCenter(b,p.y-b.y):p.y-cy;
   if(Math.abs(err)<.5)break;
   t-=err/(vertical?p.dx:p.dy)
  }
  p=r.at(t);
  const u=p.x-b.x,v=p.y-b.y;
  if(vertical?v<0||v>=560+b.dy:u<0||u>=width)return;
  const half=vertical?(b.network?.spine?144:72):b.avenue?(b.avenue.tram?rail.half:express.half):72;
  const sin=Math.abs(vertical?p.dx:p.dy);
  const reach=(half+90)/Math.max(sin,.25);
  if(t+reach<lo||t-reach>hi||t+reach<0||t-reach>r.length)return;
  crossings.push({t,x:p.x,y:p.y,axis:p.axis,vertical,half,reach})
 }
 const span=(x,y,w,h)=>{
  const {at,cross,dx,dy}=r.project(x,y);
  const half=Math.abs(dy)*w+Math.abs(dx)*h;
  if(Math.abs(cross)>half+154)return;
  const reach=Math.abs(dx)*w+Math.abs(dy)*h+130;
  if(at+reach>=lo&&at-reach<=hi)cuts.push([at-reach,at+reach])
 };
 for(const b of blocks){
  // Avoid longitudinal running above streets. Transverse crossings use
  // a separate deck, with foundations outside the full carriageway.
  if(b.dy!=null){
   const local=r.project(b.x+420,b.y+360);
   const minor=!b.place&&!b.avenue&&!b.network;
   if(Math.abs(local.dx)<.32&&!minor)span(b.x+420,b.y+360,(b.network?.spine?164:125)+Math.abs(b.place?.bend||0),360);
   else if(Math.abs(local.dx)>=.18&&!b.place?.promenade)crossing(b,true,local);
   if(Math.abs(local.dy)<.32&&!minor)span(b.x+420,b.y+(b.avenue?rail.mid:b.dy+280),420,b.avenue?rail.half+20:90);
   else if(Math.abs(local.dy)>=.18)crossing(b,false,local)
  }
  for(const l of b.lots){
   if(!l.use&&!l.site)continue;
   // Include tower podiums, overhangs and the entire rear wall. The
   // original north-facing street art also bakes in the front elevation.
   const depth=Math.max(l.footprint||0,l.tower?170:164,flat?l.h+56:0);
   span(b.x+l.u,b.y+l.v-depth/2,l.w/2+24,depth/2+16)
  }
  if(b.subway){
   const [u,v]=b.stops['metro-'+b.key];span(u,v-28,60,48)
  }
 }
 const underground=[];
 for(const [a,b] of cuts.sort((a,b)=>a[0]-b[0])){
  const last=underground.at(-1);
  if(last&&a-last[1]<300)last[1]=Math.max(last[1],b);
  else underground.push([a,b])
 }
 const surface=[];
 let start=Math.max(lo,0),end=Math.min(hi,r.length);
 for(const [a,b] of underground){
  if(a>start&&start<end)surface.push([start,Math.min(a,end)]);
  start=Math.max(start,b)
 }
 if(start<end)surface.push([start,end]);
 const piers=[];
 for(const b of blocks){
  if(b.dy==null||b.avenue||b.network?.tunnel||b.lake||b.place?.canal)continue;
  const centre=stationing(r,b.x+420,b.y+360);
  for(let t=Math.ceil((centre-570)/360)*360;t<centre+570;t+=360){
   if(r.grade(t).type!=='bridge')continue;
   const p=r.at(t),u=p.x-b.x,v=p.y-b.y;
   if(u<48||u>width-48||v<48||v>560+b.dy-48)continue;
   if(Math.abs(u-roadCenter(b,v))<(b.network?.spine?150:125)||Math.abs(v-b.dy-280)<120)continue;
   if(!surface.some(([a,end])=>a+30<=t&&t+30<=end))continue;
   if(b.boxes?.some(([x,y,w,h])=>u>=x-38&&u<=x+w+38&&v>=y-38&&v<=y+h+38))continue;
   piers.push(t)
  }
 }
 const underpasses=crossings.filter(({t})=>surface.some(([a,b])=>a<=t&&t<b)
  &&r.grade(t).type!=='bridge');
 return {underground,surface,piers,underpasses}
}

// Keep roots and crowns clear of open track. Do not clear plantings over
// tunnels. Apply once per generated block, including after plot changes.
export function railPlantings(tile){
 for(const r of railAxes){
  if(!r.near(tile.x+420,tile.y+360,780))continue;
  const at=stationing(r,tile.x+420,tile.y+360);
  if(at< -800||at>r.length+800)continue;
  const {surface}=railProfile(r,[tile],at-800,at+800);
  if(!surface.length)continue;
  const clear=(u,v,margin)=>{
   const p=r.project(tile.x+u,tile.y+v);
   return Math.abs(p.cross)>154+margin||!surface.some(([a,b])=>p.at>=a-margin&&p.at<=b+margin)
  };
  if(wide&&!tile.lake)(tile.footwayRail??=[]).push(clear);
  const removed=wide?new Set():null;
  tile.trees=tile.trees.filter(([u,v])=>{
   if(clear(u,v,42))return true;
   if(removed)removed.add((u-11)+'/'+(v-12));
   return false
  });
  if(removed?.size&&tile.key)tile.boxes=tile.boxes.filter(([u,v,w,h])=>
   !(w===22&&h===16&&removed.has(u+'/'+v)));
  if(!tile.key||tile.avenue||tile.lake)continue;
  // A bench or lamp must not survive as an invisible collision on the track.
  tile.boxes=tile.boxes.filter(([u,v,w,h])=>{
   if(w===22&&h===16)return clear(u+11,v+12,42);
   const kind=w===60&&h===13?'bench':w===9&&h===20?'lamp':null;
   if(!kind||clear(u+w/2,v+h/2,Math.hypot(w,h)/2))return true;
   (tile.omitted??={})[kind]=true;
   return false
  });
  const stop=tile.stops['stop'+tile.key];
  if(!stop)continue;
  const oldX=stop[0]-tile.x,oldY=stop[1]-tile.y;
  if(clear(oldX+6,oldY-41.5,44)&&clear(oldX,oldY,14))continue;
  const pole=tile.boxes.find(([u,v,w,h])=>w===48&&h===43&&u===oldX-18&&v===oldY-63);
  if(!pole)continue;
  // Keep the route ID. Prefer the same kerb, with the opposite side
  // available where the railway runs along the entire northern footway.
  const cy=tile.dy+280;
  const sites=[];
  for(const v of [cy-110,cy+115])for(const u of [55,165,245,308,538,600,697,780]){
   if(!clear(u+6,v-21.5,44)||!clear(u,v+20,14)||Math.abs(u-420)<(tile.network?.spine?180:110))continue;
   if(tile.boxes.some(box=>{
    const [x,y,w,h]=box;
    return box!==pole&&u+33>x&&u-21<x+w&&v+32>y&&v-46<y+h
   }))continue;
   sites.push({u,v,d:Math.hypot(u-oldX,v+20-oldY)})
  }
  const site=sites.sort((a,b)=>a.d-b.d)[0];
  if(site){
   pole[0]=site.u-18;pole[1]=site.v-43;
   stop[0]=tile.x+site.u;stop[1]=tile.y+site.v+20;
   stop[4]=[tile.x+pole[0],tile.y+pole[1],48,43]
  }else{
   // The stop remains accessible from the route list in a covered road.
   tile.boxes=tile.boxes.filter(box=>box!==pole);
   (tile.omitted??={}).pole=true
  }
 }
}
