import {placeBlock} from './city2d-grid.js';
import {expansion} from './city2d-cities.js';
import {localLane} from './city2d-grid.js';
import {rail,express} from './city2d-corridors.js';
// Urban north–south collectors run from one edge of each planning area to
// the other. Their end tapers still meet a two-lane country road at x=420.
export const spines=[
 [[68,92,119],-30,'学林路 中央大道 文昌东路'],
 [[368,393,419],130,'西港路 船坞大道 临港路'],
 [[184,208,236],52,'茶山路 湖心大道 松泉路']
,...expansion.map(({left,top,prefix,columns})=>[columns.map(x=>left+x),top,prefix.split(' ').slice(0,columns.length).map(s=>s+'路').join(' ')])
].flatMap(([columns,top,names],city)=>columns.map((i,n)=>({i:city<3?placeBlock(city,i,top)[0]:i,top:city<3?placeBlock(city,i,top)[1]:top,city,name:names.split(' ')[n],index:n})));
spines.forEach((s,n)=>s.number=n+1);
const byColumn=new Map();
for(const s of spines){
 if(!byColumn.has(s.i))byColumn.set(s.i,[]);
 byColumn.get(s.i).push(s)
}
export function planRoads(i,j,place,avenue){
 const spine=byColumn.get(i)?.find(s=>j>=s.top&&j<s.top+60);
 if(spine&&j>=spine.top&&j<spine.top+60){
  if(place){place.promenade=false;place.bend=0}
  return {spine,edge:j===spine.top?-1:j===spine.top+59?1:0,tunnel:!!avenue&&!avenue.tram}
 }
 if(!place?.area||place.area.village||place.promenade||avenue)return;
 // Matched pairs of T junctions enclose a play street without marooning
 // cars at an unmarked dead end. Never cut through a canal or arterial.
 const {city}=place.area;
 const q=expansion[city-3];
 if(q){
  // Pedestrian blocks always start and end as a pair, with parallel
  // roads available on either side. Waterfront paths keep their bridges.
  const x=i-q.left,y=j-q.top;
  if(x<2||x>69||x%q.alley!==1)return;
  const step=(y+Math.floor(x/q.alley)*3)%q.period;
  if(step>1)return;
  const first=y-step;
  if(first<2||first>56||[q.tram,q.bypassRow,28].some(v=>v===first||v===first+1))return;
  if(q.style===1&&[first,first+1].some(v=>v%q.water===0))return;
  place.bend=0;
  return {closed:step===0?1:-1}
 }
 const top=spines[city*3].top;
 const dy=j-top;
 const k=(dy+i*3)%7;
 if(i%5===2&&(k===1||k===2)){
  const start=j-(k-1);
  if(start>top&&start+1<top+59&&city!==1&&city<3&&
     ![3,-10,78,94,0].some(y=>y===start||y===start+1)){
   place.bend=0;
   return {closed:k===1?1:-1}
  }
 }
}
export const arterialHalf=2*localLane,outerLane=localLane*1.5;
export function spineHalf(tile,v){
 const {edge}=tile.network;
 const f=edge?Math.min(1,Math.max(0,(edge<0?v:560+tile.dy-v)/180)):1;
 return localLane*(1+f*f*(3-2*f))
}
export function prepareRoad(tile,net){
 if(!net)return;
 tile.network=net;
 if(!net.spine)return;
 tile.area=net.spine.name+(tile.avenue?' × '+tile.avenue.road:'');
 // Do not keep collisions for trees removed from a widened median.
 tile.trees=tile.trees.filter(([u])=>Math.abs(u-420)>arterialHalf+20);
 tile.boxes=tile.boxes.filter(([u,v,w,h])=>!(w===22&&h===16&&Math.abs(u+11-420)<=arterialHalf+20));
 if(tile.place?.canal&&!tile.avenue){
  for(const box of tile.boxes)if(box[1]===0&&box[3]===91){
   if(!box[0])box[2]=259;
   else{box[0]=581;box[2]=259}
  }
 }
}
const stone='#ffedc9',pale='#f5e7c5',road='#6c7874',gold='#f6c663',green='#255b50';
function rect(c,x,y,w,h,k,r=0){
 c.fillStyle=k;
 if(!r){c.fillRect(x,y,w,h);return}
 c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
function line(c,x,y,u,v,k,w=1){
 c.strokeStyle=k;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function sign(c,x,y,name,number){
 rect(c,x-1,y-40,4,42,'#324f48');
 rect(c,x-54,y-57,108,30,stone,5);rect(c,x-52,y-55,104,26,green,4);
 rect(c,x-49,y-52,25,20,'#477d89',3);
 c.font='bold 12px system-ui';c.textAlign='center';c.textBaseline='middle';
 c.fillStyle=stone;c.fillText(number,x-36,y-41);c.fillText(name,x+10,y-41,58);c.fillText('↑',x+43,y-41)
}
function pocket(c,tile){
 const {closed:d}=tile.network,cy=tile.dy+280,end=d===1?560+tile.dy-cy:cy;
 c.save();c.translate(420,cy);c.scale(1,d);
 rect(c,-98,44,196,end-44,'#a7c66b');
 rect(c,-65,44,130,end-44,'#957653');rect(c,-62,44,124,end-44,'#ead39d');
 for(let y=52;y<end;y+=18)line(c,-61,y,61,y,'#a7835b50');
 for(let x=-54;x<60;x+=18)line(c,x,49,x,end,'#ae8d603d');
 rect(c,-104,43,208,5,stone);
 for(let x=-52;x<61;x+=21){
  rect(c,x-2,53,5,11,'#4b5a4d',2);rect(c,x-2,55,5,3,gold)
 }
 for(const x of [-48,48])for(let y=110;y<end-25;y+=96){
  rect(c,x-11,y-28,23,55,'#855437',3);rect(c,x-10,y-30,21,53,'#ce8a4e',3);
  for(let j=-19;j<=20;j+=8)rect(c,x-9,y+j,18,2,'#9c6943')
 }
 c.restore();
 sign(c,524,cy+d*71,'步行区','行')
}
export function roadDetails(c,tile){
 const net=tile.network;
 if(!net)return;
 if(net.closed){pocket(c,tile);return}
 const {spine,tunnel}=net;
 const end=560+tile.dy,cy=tile.avenue?rail.mid:tile.dy+280,half=tile.avenue?.tram?rail.half:tile.avenue?express.half:72;
 c.save();c.lineCap='butt';
 for(const d of [-1,1]){
  const length=d<0?cy-half:end-cy-half;
  c.save();c.translate(420,cy+d*half);c.scale(1,d);
  for(let v=0;v<length;v+=4){
   const w=spineHalf(tile,cy+d*(v+half));
   const h=Math.min(4,length-v);
   rect(c,-w-15,v,2*w+30,h,'#b29572');
   rect(c,-w-12,v,2*w+24,h,'#e2cda6');
   rect(c,-w-3,v,2*w+6,h,stone);rect(c,-w,v,2*w,h,road);
   for(const s of [-1,1]){
    rect(c,s*(w-4)-1,v,2,h,pale);
    if(v>69&&v%36<17&&w>115)rect(c,s*w*.5-1,v,2,h,'#ecdfbd');
    if(v>56)rect(c,s*2-1,v,2,h,gold)
   }
  }
  if(!tunnel){
   for(let k=-15;k<=15;k++)rect(c,k*9-3,21,6,23,pale);
   rect(c,4*d+(d<0?-136:0),53,136,3,pale);
   for(const lane of [36,outerLane]){
    const x=d*lane;
    line(c,x,104,x,79,pale,3);
    line(c,x,79,x-6,86,pale,3);line(c,x,79,x+6,86,pale,3)
   }
   if(length>230){
    rect(c,-6,114,12,length-135,stone,6);rect(c,-4,117,8,length-141,'#65914f',5);
    for(let v=124;v<length-30;v+=24)rect(c,-4,v,8,12,'#93ab55',4)
   }
  }else{
   for(const x of [-150,144]){
    rect(c,x,0,6,118,'#655841');
    for(let n=0;n<13;n+=2)rect(c,x,n*9,6,10,gold)
   }
   for(let y=0;y<96;y+=4)rect(c,-144,y,288,4,'rgba(37,46,53,'+(.64*(1-y/96))+')');
   rect(c,-155,0,310,13,'#615945');rect(c,-155,0,310,5,stone);
   for(const x of [-108,-36,36,108])rect(c,x-8,9,16,4,'#ffda79',2)
  }
  c.restore()
 }
 if(!tile.avenue){
  rect(c,276,cy-half,288,2*half,road);
  for(const s of [-1,1]){
   const x=420+s*168;
   for(let k=0;k<14;k++)rect(c,x-10,cy-68+k*10,20,6,stone);
   rect(c,x+s*19,cy+(s>0?-68:3),3,65,stone)
  }
 }else if(tunnel){
  // The express road spans the sunken north–south carriageway.
  rect(c,250,rail.mid-half,340,half*2,road);
  for(const s of [-1,1]){
   for(const y of [80,152])for(let x=252;x<583;x+=30)rect(c,x,rail.mid+y*s,16,2,stone);
   rect(c,250,rail.mid+s*(half-3),340,3,stone);
   for(let x=252;x<583;x+=12)rect(c,x,rail.mid+s*(half-3),3,4,'#7e755f')
  }
  connectors(c,net);
  rect(c,250,rail.mid-8,340,16,'#e6d5a6');rect(c,250,rail.mid-5,340,10,'#769856')
 }
 if(tile.place?.canal&&!tile.avenue){
  for(const x of [257,574])for(let y=0;y<98;y+=16){
   rect(c,x,y,9,15,'#774d36');rect(c,x,y,9,5,'#f3cf79')
  }
 }
 sign(c,tunnel?700:574,cy+half+(tunnel?21:66),tunnel?'直行下穿 ↗':spine.name,'S'+(spine.number));
 c.restore()
}

// Keep pedestrians and the original lake scenery on the surface. Road
// approaches descend at the boundary and cross at separate levels.
export function parkEntrances(c){
 for(const [x,y,angle] of [[0,440,0],[840,440,Math.PI],[420,0,Math.PI/2],[420,720,-Math.PI/2]]){
  c.save();c.translate(x,y);c.rotate(angle);
  rect(c,0,-60,81,120,'#988761');rect(c,0,-56,78,112,stone);
  rect(c,0,-46,76,92,road);
  for(let u=0;u<76;u+=4)rect(c,u,-46,4,92,'rgba(20,32,34,'+u/94+')');
  for(let u=4;u<70;u+=28)rect(c,u,-2,15,4,gold);
  for(const d of [-1,1]){
   for(let i=0;i<5;i++)rect(c,4+i*15,d*49-2,9,4,'#e3a43d');
   rect(c,66,d*25-8,4,16,'#ffdb85')
  }
  rect(c,75,-61,9,122,'#365145',3);rect(c,77,-58,4,116,'#d7bc89',2);
  c.restore()
 }
 sign(c,114,398,'湖底隧道','隧');sign(c,696,398,'湖底隧道','隧')
}

// A temporary section through the landscape shows just the occupied tunnel.
// The deck, lake and normal pedestrian routes remain visible from the surface.
export function tunnelView(c,tile,heading){
 const lake=tile.lake,vertical=!lake||Math.abs(Math.sin(heading))>.7;
 const length=lake?(vertical?584:704):2*express.half,half=lake?localLane:arterialHalf;
 c.save();
 c.translate(tile.x+420,tile.y+(lake?(vertical?360:440):rail.mid));
 if(vertical)c.rotate(Math.PI/2);
 c.translate(-length/2,0);
 const shade=c.createLinearGradient(0,-half-14,0,half+14);
 for(const [v,k] of [[0,'#302a2370'],[.04,'#27393c'],[.12,'#2c393a'],[.45,'#535f5e'],[.87,'#344342'],[.96,'#253236'],[1,'#352a2177']])shade.addColorStop(v,k);
 rect(c,0,-half-14,length,2*half+28,shade,5);
 for(const s of [-1,1]){
  rect(c,0,s*half-2,length,4,'#cac5a1');
  rect(c,0,s*half-1,length,2,'#e8d7a4');
  for(let u=0;u<length-14;u+=18)rect(c,u,s*(half+7)-3,9,6,'#9b7a4a');
  for(let u=17;u<length-12;u+=65){
   const glow=c.createRadialGradient(u,s*half,0,u,s*half,48);
   glow.addColorStop(0,'#ffc86984');glow.addColorStop(1,'#f3d39100');
   rect(c,u-48,s*half-48,96,96,glow);
   rect(c,u-8,s*(half+4)-3,16,6,'#ffe39f',2);
   rect(c,u-6,s*(half+4)-2,12,4,'#fffbee',2)
  }
  if(!lake)for(let x=5;x<length-15;x+=33)rect(c,x,s*localLane-1,16,2,'#fff5cf');
  for(let x=38;x<length-20;x+=120){
   const y=s*localLane/2;
   line(c,x-8*s,y,x+9*s,y,pale,2);
   for(const d of [-1,1])line(c,x+9*s,y,x+4*s,y+4*d,pale,2)
  }
  line(c,0,s*2,length,s*2,gold,2)
 }
 c.restore()
}

// Four outer right-turn connectors at each grade-separated junction.
// Coordinates are relative to the deck centre. The same circular centreline
// drives pavement, vehicle position, wheel lock and collision bounds.
export const rampRadius=net=>126+net.spine.number%4*4;
export function onRamp(tile,u,v){
 if(!tile.network?.tunnel)return false;
 const r=rampRadius(tile.network),x=r+outerLane-Math.abs(u-420),y=r+express.lanes[2]-Math.abs(v-rail.mid);
 return x>=0&&y>=0&&Math.abs(Math.hypot(x,y)-r)<=25
}
export function rampPlan(tile,x,y,a){
 if(!tile?.network?.tunnel)return;
 const u=x-tile.x-420,v=y-tile.y-rail.mid;
 const vertical=Math.abs(Math.sin(a))>.985,horizontal=Math.abs(Math.cos(a))>.985;
 if(!vertical&&!horizontal)return;
 const side=vertical?u:v;
 const d=Math.sign(vertical?Math.sin(a):Math.cos(a));
 const sx=-d,sy=vertical?-d:d;
 if(vertical?Math.abs(side)>arterialHalf:Math.abs(side)>express.half||side*d<8)return;
 const radius=rampRadius(tile.network);
 const lead=-(vertical?v:u)*d-(vertical?express.lanes[2]:outerLane)-radius;
 if(lead<46)return;
 const target=vertical?sx*outerLane:sy*express.lanes[2];
 if(Math.abs(target-side)>lead*.8)return;
 return {vertical,sx,sy,radius,lead,side,target,x:tile.x+420,y:tile.y+rail.mid,
         length:lead+radius*Math.PI/2}
}
export function rampPoint(plan,distance){
 const {vertical,sx,sy,radius:r,lead,side,target,x,y}=plan;
 if(distance<lead){
  const f=distance/lead,offset=side+(target-side)*f*f*(3-2*f);
  return vertical?[x+offset,y+sy*(r+express.lanes[2]+lead-distance)]:[x+sx*(r+outerLane+lead-distance),y+offset]
 }
 const t=vertical?(distance-lead)/r:Math.PI/2-(distance-lead)/r;
 return [x+sx*(outerLane+r-r*Math.cos(t)),y+sy*(express.lanes[2]+r-r*Math.sin(t))]
}
function connectors(c,net){
 const r=rampRadius(net);
 for(const sx of [-1,1])for(const sy of [-1,1]){
  c.save();c.translate(420+sx*(outerLane+r),rail.mid+sy*(express.lanes[2]+r));c.scale(-sx,-sy);
  const arc=(radius,width,color,start=0,end=Math.PI/2)=>{
   c.beginPath();c.arc(0,0,radius,start,end);
   c.strokeStyle=color;c.lineWidth=width;c.stroke()
  };
  c.lineCap='butt';
  arc(r,59,'#4b544c',.25,1.32);
  arc(r,55,'#e6d5b0',.22,1.35);
  arc(r,50,road);
  arc(r-22,2.4,pale,.09,1.48);
  arc(r+22,2.4,gold,.52,1.05);
  c.setLineDash([10,8]);
  arc(r+22,2,pale,0,.52);arc(r+22,2,pale,1.05,Math.PI/2);
  c.setLineDash([]);
  c.rotate(Math.PI/4);c.translate(r,0);c.scale(1,sx===sy?-1:1);
  line(c,0,-12,0,12,pale,3);
  for(const d of [-1,1])line(c,0,12,d*7,3,pale,3);
  c.restore()
 }
}
