import {metro2Name,metro2Stops,metro2Platform} from './city2d-corridors.js';
import {streetMotionMs} from './city2d-grid.js';
import {connections} from './city2d-hubs.js';
import {upright as stand,groundPitch,screenLift} from './city2d-projection.js';
import {streetCar} from './city2d-fleet.js';
import {express,pavement,section,railClock,railways,railY,rail} from './city2d-corridors.js';
import {transitVehicle,tramSet,tramLength,tramGroundBody,models} from './city2d-vehicles.js';
import {signalPhase,boulevardSideZebraY,roadSignalGround} from './city2d-streets.js';
const cream='#fff0c9',ink='#24463f',gold='#efb758';
function rect(c,x,y,w,h,color,r=0){
 c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
function line(c,x,y,u,v,color,width=1){
 c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function label(c,x,y,msg,color=cream,size=13){
 c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
 c.font='bold '+size+'px system-ui';c.fillText(msg,x,y)
}
function oval(c,x,y,w,h,color){
 c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill()
}
function stripe(c,road,v,width,color){
 c.beginPath();
 for(let u=0;u<=840;u+=10){
  const {mid,half}=section(road,u);
  c.lineTo(u,mid+v*half/(road.tram?rail.half:express.half))
 }
 c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function trackRects(x,y,width){
 const out=[];
 for(let n=x;n<x+width-3;n+=15.6)out.push({rect:[n,y-31,6,62],color:'#77664d'});
 for(const d of [-1,1]){
  out.push({rect:[x,y+d*18.12-2,width,5],color:'#48504a'});
  out.push({rect:[x,y+d*18.12-2,width,1.7],color:'#bcc3b5'})
 }
 return out;
}
function track(c,x,y,width){for(const q of trackRects(x,y,width))rect(c,...q.rect,q.color)}
// Single original ground paint source, not a rail/road rule. Preserve
// the original row order, exact sleeper pitch, rail strips and bed.
function makeTramGroundRows(){
 const rows=[{rect:[0,rail.mid-74,840,148],color:'#b8aa87'}];
 for(const u of [0,479]){
  rows.push({rect:[u,rail.mid-74,361,148],color:'#96b475'});
  for(const y of [rail.mid-76,rail.mid+73])rows.push({rect:[u,y,361,4],color:cream})
 }
 for(const y of [railY(-1),railY(1)])rows.push(...trackRects(0,y,840));
 return rows;
}
// The eye ground sees only the same existing native surface. Match
// the original 480-unit end clip exactly, without changing a track,
// physical footprint, water or routing.
const tramGroundRows=()=>tramGroundRowData;
const tramGroundRowData=makeTramGroundRows(),tramGroundCache=new WeakMap();
export function nativeTramTrackRects(tile){
 if(!tile?.key||tile.rebuild||!tile.avenue?.tram||tile.network?.tunnel||tile.water)return [];
 const edge=tile.avenue.edge||0,cached=tramGroundCache.get(tile);
 if(cached?.edge===edge&&cached.x===tile.x&&cached.y===tile.y)return cached.rows;
 const left=edge<0?360:0,right=edge?left+480:840,rows=[];
 for(const q of tramGroundRows()){
  const [u,v,w,h]=q.rect,a=Math.max(u,left),b=Math.min(u+w,right);
  if(a<b)rows.push({rect:[tile.x+a,tile.y+v,b-a,h],color:q.color})
 }
 tramGroundCache.set(tile,{edge,x:tile.x,y:tile.y,rows});return rows;
}
// The original station platform is an actual dry public non-carriageway
// surface. Use its exact overhead paint source for both views; this does
// not add another boarding point or change a foot/vehicle guard.
const originalTramPlatforms=[-1,1].flatMap(d=>{
 const y=rail.mid+d*rail.platform,rows=[
  {rect:[483,y-10,336,21],color:'#796945',radius:6},
  {rect:[481,y-12,336,20],color:'#e8d9af',radius:6},
  {line:[488,y-d*6,813,y-d*6],rect:[488,y-d*6-2,325,4],color:gold}
 ];
 for(let n=0;n<17;n++)rows.push({rect:[489+n*19,y-d*6-1,12,2],color:'#fff2a7'});
 return rows;
}),tramPlatformCache=new WeakMap();
export function nativeTramPlatformRects(tile){
 // Real original stations are interior nodes, never a clipped terminal
 // edge. Do not manufacture a platform on an edge/other ground layer.
 if(!tile?.key||tile.rebuild||!tile.avenue?.tram||!tile.avenue.station||
    tile.avenue.edge||tile.network?.tunnel||tile.water)return [];
 const cached=tramPlatformCache.get(tile);
 if(cached?.x===tile.x&&cached.y===tile.y)return cached.rows;
 const rows=originalTramPlatforms.map(q=>{
  const [x,y,w,h]=q.rect;return {rect:[tile.x+x,tile.y+y,w,h],color:q.color,radius:q.radius||0}
 });
 tramPlatformCache.set(tile,{x:tile.x,y:tile.y,rows});return rows;
}

export function boulevard(c,tile,flat=false){
 const {avenue:road}=tile,{tram,city,station,bridge}=road;
 const barShift=tram&&tile.network?.spine?roadSignalGround(tile).bars[0]-109:0;
 const halfRoad=tram?rail.half:express.half,extra=halfRoad-140;
 c.save();c.lineJoin='round';c.lineCap='butt';
 rect(c,0,0,840,720,['#adcb70','#a4c27d','#9cbc66'][city%3]);
 for(let i=0;i<1200;i++)oval(c,(i*2077)%840,(i*i*13+i*43)%720,2,1,i%2?'#86ac58':'#c5d777');
 for(const [w,k] of [[189,'#a49268'],[184,'#efe0b7'],[178,'#ded2ae'],[143,'#fff4d6'],[140,'#6e7a73']]){
  for(let u=0;u<840;u+=4){
   const {mid,half}=section(road,u);
   const depth=half+w-140;
   rect(c,u,mid-depth,4,depth*2,k)
  }
 }
 for(const d of [-1,1])for(let x=0;x<840;x+=22){
  const {mid,half}=section(road,x);
  line(c,x,mid+d*(half+4),x,mid+d*(half+42),'#bbac8d',1)
 }
 rect(c,331,0,178,720,'#eddab1');
 rect(c,348,0,144,720,'#697872');
 if(!road.edge)rect(c,0,rail.mid-halfRoad,840,2*halfRoad,'#6e7a73');
 else for(let u=0;u<840;u+=4){
  const {mid,half}=section(road,u);rect(c,u,mid-half,4,2*half,'#707b74')
 }
 for(const d of [-1,1]){
  stripe(c,road,d*(halfRoad-3),1.8,'#ede3b9');
  for(const v of tram?[(rail.inner+rail.outer)/2]:[80,152]){
   c.save();c.setLineDash([16,14]);stripe(c,road,d*v,2,'#f4e8c7');c.restore()
  }
  if(!road.edge){
   for(const lane of tram?[rail.inner,rail.outer]:express.lanes){
    const x=420-(140+barShift)*d,y=rail.mid+lane*d;
    line(c,x-d*11,y,x+d*9,y,cream,3);
    line(c,x+d*9,y,x+d*3,y-5,cream,2.7);line(c,x+d*9,y,x+d*3,y+5,cream,2.7)
   }
  }
 }
 rect(c,348,rail.mid-halfRoad,144,2*halfRoad,'#707b74');
 for(let y=0;y<720;y+=39)if(y<rail.mid-206-extra||y>rail.mid+192+extra)rect(c,418,y,4,20,'#efd58c');
 for(const d of [-1,1]){
  // Cross the full 144-unit side street, not just its centre 86 units.
  // Leave four units at each curb and keep the band outside the main lanes.
  const crossingY=boulevardSideZebraY(road,d);
  for(let n=0;n<14;n++)rect(c,352+n*10,crossingY-24,6,48,cream);
  rect(c,420+(d<0?-66:2),crossingY+d*30,64,3,cream);
  const x=420+d*(86+barShift);
  if(!bridge)for(let k=0;k<halfRoad/5;k++)rect(c,x-10,rail.mid-137-extra+k*10,20,5.5,'#f4edd2');
  rect(c,x+d*22,d<0?rail.mid+3:rail.mid-138-extra,3,135+extra,cream)
 }
 c.save();
 if(road.edge){
  c.beginPath();c.rect(road.edge<0?360:0,0,480,720);c.clip()
 }
 if(tram){
  for(const q of tramGroundRows())rect(c,...q.rect,q.color);
  if(station)for(const q of originalTramPlatforms){
   if(q.line)line(c,...q.line,q.color,4);else rect(c,...q.rect,q.color,q.radius||0)
  }
 }else{
  for(const x of [0,477]){
   rect(c,x,rail.mid-8,363,16,'#efdbad',6);rect(c,x,rail.mid-6,363,11,'#87964e',5);
   for(let n=12;n<356;n+=26)oval(c,n+x,rail.mid-2,12,6,n%3?'#517a4b':'#5d904d')
  }
 }
 c.restore();
 if(tram&&road.edge){
  for(const y of [railY(-1),railY(1)]){
   const x=road.edge<0?366:474;
   rect(c,x-4,y-13,9,26,ink);
   for(let i=-10;i<13;i+=8)rect(c,x-4,y+i,9,4,gold)
  }
 }
 if(!flat)amenities(c,tile);
 c.restore()
}
function upright(c,x,y){
 if(c.orbit){c.translate(x,y);stand(c);c.translate(-x,-y)}
}
function amenities(c,tile){
 const {city,station,tram}=tile.avenue;
 if(!tile.streetLights)for(const x of [28,345,487,810])for(const y of [pavement(tram,-1),pavement(tram,1)]){
  c.save();upright(c,x,y);
  line(c,x,y,x,y-49,ink,3);line(c,x,y-49,x+10,y-49,ink,3);
  rect(c,x+6,y-49,16,6,cream,2);rect(c,x+6,y-51,16,3,ink);c.restore()
 }
 c.save();c.translate(0,pavement(tram,-1)-232);
 c.save();c.translate(tile.stops['stop'+tile.key][0]-tile.x-308,0);upright(c,310,220);
 for(const x of [283,331])rect(c,x,180,5,40,ink);
 rect(c,276,175,68,24,ink,5);label(c,310,187,'公交站');
 rect(c,273,212,70,7,'#985332',3);rect(c,273,209,70,4,'#f5b255',2);
 c.restore();
 if(station){
  c.save();if(tile.network?.spine)c.translate(42,0);upright(c,560,223);
  rect(c,556,181,5,42,ink);rect(c,522,169,75,31,'#fff1c7',4);
  rect(c,524,171,71,27,railways[city*2].color,4);
  label(c,560,184,'T · 电车');c.restore();
  if(tile.stops['metro-'+tile.key]){
   rect(c,692,177,113,45,'#40574c',5);
   for(let i=0;i<6;i++)rect(c,700,190+i*5,97,3,'#b1af98');
   c.save();upright(c,748,223);
   for(const x of [691,800])rect(c,x,160,6,63,ink);
   rect(c,684,146,128,35,'#1c5651',6);
   rect(c,687,149,122,26,railways[city*2+1].color,5);
   label(c,748,162,'M  '+station.name,cream,13);c.restore()
  }
 }
 c.restore()
}
// Each lane reaches the stop bar on red, waits, and leaves on green.
// The endpoints and speed at the seam are independent of light timing.
// Positive result is the nominal-lane distance needed behind its reference
// centre. Use the full oriented-hull radius for a curved approach and keep
// two units off the surveyed bar itself.
export function bodyStopBeforeBar(vehicle,bar,centreOffset=0,scale=1){
 const [length,width]=models[vehicle.shape??vehicle.style]??models.sedan;
 return (bar-centreOffset+Math.hypot(length,width)+2)/scale
}
export function laneMotion(seconds,lane,dir,free=false,stopBefore=0){
 const cycle=Math.floor((seconds+5)/10),t=seconds-cycle*10;
 const reaction=.12+.19*lane+(dir<0?.14:0);
 const halt=-3.38+.21*lane,go=-2.5+reaction,cross=go+1.25;
 // A long coach on a short approach can have almost no braking space
 // inside this cycle. Limit the Hermite tangent to three times the
 // secant so the trajectory never overshoots and reverses at the bar.
 const stop=-Math.min(420,Math.max(159+8*lane,stopBefore));
 const entrySpeed=Math.min(84,3*(420+stop)/(halt+5));
 function segment(a,b,u,v,start,end){
  const f=(t-a)/(b-a),g=1-f;
  return u+(v-u)*f*f*(3-2*f)+(b-a)*f*g*(g*start-f*end)
 }
 const x=free?84*t:t<halt?segment(-5,halt,-420,stop,entrySpeed,0):t<go?stop:
  t<cross?segment(go,cross,stop,0,0,190):
  t<cross+1?segment(cross,cross+1,0,158,190,102):segment(cross+1,5,158,420,102,84);
 return {cycle,x,braking:!free&&t>=halt-.48&&t<go,stopped:!free&&t>=halt&&t<go}
}
export function corridorFlow(tile,t,vehicle){
 const q=tile.avenue,rows=[];
 for(const d of [-1,1])for(const [k,lane] of (q.tram?[rail.inner,rail.outer]:express.lanes).entries()){
  const free=!!tile.network?.tunnel;
  // The route slot is a coordinate along this entire corridor. A local
  // grade separation changes the crossing rule, not the route clock.
  // Multiplying just this tile by 2.4 made the same route exist in two
  // blocks and then jumped it backwards by more than a whole block.
  // The downstream physical solver retains its local velocity envelope.
  const seconds=streetMotionMs(t)/1000;
  const slot=q.n-d*Math.floor((seconds+5)/10);
  if((slot+4*k+d)%3===0)continue;
  const vehicleSpec=streetCar(slot*37+q.j*59+k*11+d,
    ((q.j*7+Math.floor(slot/4)+k+(d>0?3:0))%6+6)%6);
  const signal=free?null:roadSignalGround(tile);
  const motion=laneMotion(seconds,k,d,free,signal?bodyStopBeforeBar(vehicleSpec,signal.bars[0]):0);
  let u=420+motion.x*d;
  const height=x=>{
   const {mid,mix}=section(q,x);
   return mid+d*(36+(lane-36)*mix)
  };
  if(section(q,u).mix<.55&&k>0)continue;
  let brake=motion.braking;
  // Hold the following vehicle clear of a stopped player or parked car.
  if(vehicle&&Math.abs(height(u)+tile.y-vehicle.y)<29){
   const gap=(vehicle.x-tile.x-u)*d;
   if(gap>=0&&gap<128){u=vehicle.x-tile.x-128*d;brake=true}
   if(gap<0&&gap>-105)continue
  }
  const slope=(height(u+2)-height(u-2))/4;
  rows.push({route:'a'+q.j+'/'+slot+'/'+k+'/'+d,axis:0,d,lane:k,offset:lane,
   x:tile.x+u,y:tile.y+height(u),angle:(d===1?0:Math.PI)+Math.atan(slope),
   ...vehicleSpec,spin:u/8,brake})
 }
 return rows
}
export function trackScene(c,tile,t,direction,actors,lights){
 const road=tile.avenue;
 c.save();c.translate(tile.x,tile.y);
 if(c.orbit)amenities(c,tile);
 if(!tile.network?.tunnel)for(const [x,y,axis] of [[356,pavement(road.tram,-1),0],[486,pavement(road.tram,1),0],[356,pavement(road.tram,1),1],[486,pavement(road.tram,-1),1]]){
  c.save();if(tile.network?.spine)c.translate(Math.sign(x-420)*94,0);
  upright(c,x,y);rect(c,x-2,y-36,4,36,ink);rect(c,x-6,y-56,13,28,'#263d37',4);
  for(let n=0;n<3;n++)oval(c,x,y-50+n*8,3.2,3.2,(lights||signalPhase(t))[axis]===n?['#f9603a','#ffd358','#74ed8e'][n]:'#52625a')
  c.restore()
 }
 if(road.tram){
  if(road.edge){c.beginPath();c.rect(road.edge<0?360:0,0,480,720);c.clip()}
  const color=railways[road.city*2].color;
  for(const d of [-1,1]){
   if(direction===d)continue;
   const clock=railClock(t,d);
   const f=Math.min(1,Math.max(0,(clock.phase-4)/12));
   const travel=f*f*(3-2*f)*1260;
   for(const offset of [0]){
    const u=((631+(4-road.n)*840+travel*d)%1260+1260)%1260;
    if(u>=840)continue;
    const v=railY(d);
    const open=clock.waiting?Math.min(1,clock.phase*2,(4-clock.phase)*2):0;
    const doors=road.station&&Math.abs(u-631)<1?open:0;
    if(actors){
     const x=tile.x+u,y=tile.y+v;
     const left=tile.x+(road.edge<0?360:0);
     const edge=road.edge?{left,right:left+480}:null;
     const tramBody=tramGroundBody(x,y,d,edge);
     // Current public ordinary tram artwork only. No route, passenger,
     // identity, ticket, collision or alternate clock is copied here.
     const civilTramVisual=tramBody?{x,y,dir:d,color,doors,edge,body:tramBody,painted:false,gradeMasked:false}:null;
     actors.push({x,y,range:310,long:true,rx:tramLength/2,ry:23,tramBody,civilTramVisual,draw:()=>{
      c.save();
      if(road.edge){c.beginPath();c.rect(left,tile.y,480,720);c.clip()}
      tramSet(c,x,y,d,color,clock.waiting?0:t,doors);c.restore();
      if(civilTramVisual)civilTramVisual.painted=true
     }})
    }else tramSet(c,u,v,d,color,clock.waiting?0:t,doors)
   }
  }
  for(const x of [30,280,534,797]){
   c.save();upright(c,x,rail.mid);rect(c,x-2,rail.mid-93,4,93,'#45534b',1);line(c,x-8,rail.mid-93,x+8,rail.mid-93,ink,3);c.restore()
  }
  const [dx,dy]=screenLift(c.orbit||0,-84);
  for(const y of [railY(-1),railY(1)])line(c,dx,y+dy,840+dx,y+dy,'#264238a6',1.1)
 }
 c.restore()
}
export function bridgePoint(tile,f){
 const rise=pavement(tile.avenue.tram,1)-pavement(tile.avenue.tram,-1),span=2*160+rise,s=Math.max(0,Math.min(1,f))*span;
 const u=Math.min(160,s,span-s);
 return {x:tile.x+82+u,y:tile.y+pavement(tile.avenue.tram,-1)+Math.max(0,Math.min(rise,s-160)),lift:u*.4}
}
export function footbridge(c,tile){
 const {road,city,tram}=tile.avenue;
 const color=['#256858','#3b6982','#9e5941'][city%3];
 c.save();c.translate(tile.x,tile.y);
 const north=pavement(tram,-1),south=pavement(tram,1),span=south-north,mid=(north+south)/2;
 const feet=[north,rail.mid,south];
 if(c.orbit){
  const a=c.orbit;
  const raise=z=>{const [x,y]=screenLift(a,-z);c.translate(x,y)};
  rect(c,226,north-19,49,span+41,'#30261f44',5);
  for(const y of feet){
   c.save();upright(c,242,y);rect(c,231,y-65,23,65,'#906c4f',4);
   rect(c,233,y-65,14,65,'#d8ba88',4);c.restore()
  }
  for(const y of [north,south]){
   for(let j=0;j<20;j++){
    c.save();raise(j*3.2);const x=82+j*8;
    rect(c,x,y-15,10,31,'#93795c');rect(c,x,y-16,10,29,cream);
    rect(c,x,y-16,2,29,'#c19762');c.restore()
   }
   for(const d of [-1,1]){
    c.save();raise(15);line(c,82,y+d*15,242-64*Math.sin(a)/groundPitch,y+d*15-64*Math.cos(a)/groundPitch,color,4);c.restore()
   }
  }
  raise(64);rect(c,215,north-19,55,span+42,ink,4);rect(c,216,north-18,49,span+37,'#dab57b',4);
  rect(c,221,north-16,40,span+32,'#f4e1b8');
  for(let j=north-5;j<south+15;j+=13)line(c,221,j,261,j,'#d2b991',1.1);
  for(const x of [216,264]){
   for(let y=north-7;y<south+12;y+=17)line(c,x,y,x-17*Math.sin(a)/groundPitch,y-17*Math.cos(a)/groundPitch,color,2);
   c.save();raise(17);line(c,x,north-19,x,south+20,color,4);c.restore()
  }
  upright(c,242,mid);rect(c,200,mid-30,84,24,color,5);label(c,242,mid-18,road,cream,12);
  c.restore();return
 }
 rect(c,226,north-19,49,span+41,'#30261f44',5);
 for(const y of feet){
  rect(c,231,y-76,23,73,'#906c4f',4);
  rect(c,233,y-76,14,73,'#d8ba88',4);rect(c,224,y-9,36,10,'#7b745c',3)
 }
 rect(c,215,north-83,55,span+42,ink,4);rect(c,216,north-82,49,span+37,'#dab57b',4);
 rect(c,221,north-80,40,span+32,'#f4e1b8');
 for(let j=north-69;j<south-49;j+=13)line(c,221,j,261,j,'#d2b991',1.1);
 for(const y of [north,south]){
  for(let j=0;j<20;j++){
   const x=82+j*8,v=y-j*3.2;
   rect(c,x,v-14,9,31,'#93795c');rect(c,x,v-16,9,29,cream);
   rect(c,x,v-16,2,29,'#c19762')
  }
  for(const d of [-1,1]){
   for(let n=0;n<6;n++)line(c,83+n*28,y+d*15-n*11.2,83+n*28,y+d*15-n*11.2-15,color,2);
   line(c,82,y+d*15-15,242,y+d*15-79,color,4)
  }
 }
 for(const x of [216,264]){
  for(let y=north-65;y<south-54;y+=16)line(c,x,y,x,y-19,color,2);
  line(c,x,north-82,x,south-46,color,4);line(c,x+1,north-82,x+1,south-46,'#89bd9e',1.5)
 }
 rect(c,208,mid-102,20,91,color,4);
 c.translate(218,mid-57);c.rotate(-Math.PI/2);label(c,0,0,road,cream,12);c.restore()
}

export function subwayScene(c,station,t,ownerMetroTime){
 const {city,name}=station,pilot=ownerMetroTime!==undefined&&metro2Stops.includes(name)?(ownerMetroTime==null?{offset:2400,doors:0}:metro2Platform(name,ownerMetroTime*50)):null;
 const route=pilot?{name:metro2Name,color:'#ba5341'}:station.rail?railways[2*city+1]:connections.find(q=>q.mode==='地铁'&&q.path.includes(name))||railways[2*city+1];
 const clock=railClock(t);
 c.save();
 rect(c,0,0,840,560,'#243e3b');
 for(let x=0;x<840;x+=42)for(let y=75;y<555;y+=32)rect(c,x,y,41,31,'#e6d6b8');
 rect(c,0,0,840,72,route.color);
 rect(c,0,67,840,5,gold);
 label(c,420,34,'M　'+name+'　·　'+route.name,cream,23);
 rect(c,0,79,840,100,'#484943');
 track(c,0,142,840);
 for(let n=0;n<4;n++){
  const x=120+196*n;
  line(c,x,80,x,164,'#786d56',6);
  rect(c,x-67,81,131,6,'#fff7cf',3)
 }
 const f=clock.phase<4?0:clock.phase<10?1:-1;
 const delta=clock.phase<4?0:clock.phase<10?(clock.phase-4)/6:(16-clock.phase)/6;
 const offset=pilot?pilot.offset:delta*delta*1710*f;
 for(let i=-2;i<=2;i++)transitVehicle(c,offset+420+i*352,155,pilot?.direction===-1?Math.PI:0,'地铁',route.color,(pilot?pilot.doors:clock.waiting)?0:t,
  {doors:pilot?pilot.doors:clock.waiting?Math.min(1,clock.phase*2,(4-clock.phase)*2):0});
 for(let x=0;x<840;x+=14)rect(c,x,181,11,8,gold,1);
 rect(c,0,191,840,3,'#f9eece');
 for(const x of [70,710]){
  rect(c,x,252,56,27,'#3a4b433d',11);
  rect(c,x,110,41,158,'#746a58',5);rect(c,x+1,110,32,154,'#fff0cc',5);
  rect(c,x+1,147,40,21,route.color);rect(c,x+1,238,40,21,route.color)
 }
 for(const x of [150,535]){
  rect(c,x,250,137,20,'#61482a40',8);
  for(let i=0;i<3;i++){
   rect(c,x+i*44,234,40,24,route.color,5);
   rect(c,x+i*44,225,40,16,'#679689',5);
   rect(c,x+i*44+3,257,5,9,ink);rect(c,x+i*44+32,257,5,9,ink)
  }
 }
 for(const x of [0,488]){
  rect(c,x,333,352,8,ink,3);
  for(let j=0;j<9;j++)rect(c,x+j*42,306,5,32,'#6a9489',2);
  rect(c,x,300,352,8,route.color,2)
 }
 for(const x of [330,471]){
  rect(c,x,280,42,72,ink,7);rect(c,x+3,276,36,64,'#73928c',5);
  rect(c,x+7,300,27,18,'#173c34',3);label(c,x+20,309,'↑','#8ded9c',17)
 }
 rect(c,276,93,289,43,'#192d2b',6);
 if(pilot){
  const caption=pilot.doors>=.8?'列车已停稳 · 请上车':!pilot.state?'时钟同步中':
   pilot.state.docked&&pilot.state.from===name?'请在黄线内等候':'下一班列车 '+Math.ceil(pilot.next/50000)+' 秒';
  label(c,420,113,caption,pilot.doors>=.8?'#adf8b1':'#f4cc71',18)
 }else label(c,420,113,clock.waiting?'列车到站　·　请上车':'下一班列车　'+clock.next+' 秒',clock.waiting?'#adf8b1':'#f4cc71',18);
 rect(c,105,420,146,49,route.color,6);label(c,178,445,'站内换乘 →',cream,18);
 rect(c,330,500,180,52,ink,6);label(c,420,526,'出口  A　↑',cream,20);
 c.restore()
}
