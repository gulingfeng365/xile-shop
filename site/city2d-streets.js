import {upright as stand} from './city2d-projection.js';
import {spineHalf,onRamp} from './city2d-network.js';
import {section,rail,laneOffset} from './city2d-corridors.js';
// Coordinates are shared with the traffic, pedestrian and navigation layers.
// Horizontal streets use right-hand traffic, 46-unit lanes. Stop bars always
// precede the zebra crossing on the approaching lane.
const asphalt='#747f77',ivory='#f9efd0',sand='#e8d4a9',yellow='#f8d584';
function line(c,x,y,u,v,k,d=1){
 c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=d;c.strokeStyle=k;c.stroke()
}
function rect(c,x,y,w,h,k,r=0){
 c.fillStyle=k;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
export function layout(block={}){
 const {dy=0,place}=block;
 const city=place?.area?.city??place?.city??0;
 const rural=!!block.rural&&!place;
 const walk=!!place?.promenade;
 const cx=420+(place?.bend||0),cy=280+dy;
 return {cx,cy,city,rural,walk,signal:!rural&&!walk&&!block.lake,stop:Math.min(240,cx-185),end:560+dy}
}
function turning(c,x,y,s,t){
 c.save();c.translate(x,y);c.scale(s,t);
 // A continuous curb return instead of a plus sign with square corners.
 c.beginPath();c.moveTo(49,46);c.lineTo(75,46);c.quadraticCurveTo(49,46,49,72);c.closePath();c.fillStyle=asphalt;c.fill();
 c.beginPath();c.moveTo(49,72);c.quadraticCurveTo(49,46,75,46);
 c.lineWidth=4;c.strokeStyle='#bba37c';c.stroke();c.lineWidth=2;c.strokeStyle=ivory;c.stroke();
 c.restore()
}
function studs(c,x,y,vertical){
 c.save();c.translate(x,y);if(vertical)c.rotate(Math.PI/2);
 rect(c,-12,0,24,7,'#f2bf59',1);
 for(let j=0;j<2;j++)for(let i=-10;i<12;i+=4)rect(c,i,1+j*3,1.6,1.6,'#b68137',.5);
 c.restore()
}
function arrow(c,x,y,a){
 c.save();c.translate(x,y);c.rotate(a);
 c.fillStyle='#f9f1d7cc';c.beginPath();
 for(const [u,v] of [[-12,-2],[3,-2],[1,-6],[14,0],[1,6],[3,2],[-12,2]])c.lineTo(u,v);
 c.closePath();c.fill();c.restore()
}
function drain(c,x,y){
 rect(c,x,y,15,5,'#4b5951',1);
 for(let i=2;i<15;i+=3)line(c,x+i,y+1,x+i,y+4,'#9b9a7c',1.3)
}
function platform(c,x,y){
 // Flag and shelter are on the north footway, curbside of westbound traffic.
 c.save();c.translate(x,y);
 rect(c,-58,-61,116,14,'#c6ac7e',3);rect(c,-58,-62,116,12,'#fae1a9',3);
 for(let i=-50;i<53;i+=10)rect(c,i,-58,6,3,'#c39a58',1);
 c.setLineDash([11,6]);
 line(c,-67,-43,67,-43,'#ffe2a2',2);
 c.setLineDash([]);
 for(const s of [-1,1])line(c,67*s,-43,76*s,-31,'#ffe2a2',2);
 c.restore()
}
export function streetSurface(c,block={}){
 const {city,cx,cy,rural,walk,stop,end}=layout(block);
 const bend=cx-420;
 c.save();c.lineCap='butt';c.lineJoin='round';
 function avenue(color,width){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(420,0);
  if(bend){for(let v=8;v<=end;v+=8)c.lineTo(roadCenter(block,v),v)}else c.lineTo(420,end);
  c.stroke()
 }
 if(!walk){
  if(block.place?.walkSide)for(const [k,w] of [['#7aa05d',172],['#efd296',151],['#ffedc0',123]])avenue(k,w);
  for(const [k,w] of [['#b49e79',111],[ivory,106],['#586b62',101],[asphalt,98]])avenue(k,w);
  c.save();c.setLineDash([19,17]);avenue(yellow,3);c.restore()
 }
 // Walkable paving behind both curbs. Each section terminates before the
 // junction, keeping pedestrian ramps clear even on curved streets.
 for(const [a,b] of [[0,cx-51],[cx+51,840]]){
  for(const side of [-1,1]){
   const y=cy+side*47,foot=side===-1?y-17:y;
   rect(c,a,foot,b-a,18,rural?'#e1ce9f':sand);
   for(let n=a+12;n<b;n+=24)line(c,n,foot,n,foot+17,'#ae91615c');
   line(c,a,y,b,y,'#a89171',6);line(c,a,y-side*2,b,y-side*2,ivory,3)
  }
 }
 rect(c,0,cy-45,840,90,asphalt);
 // Subtle twin worn strips, local patches and aggregate instead of flat fills.
 for(const d of [-1,1])for(const k of [-1,1])rect(c,0,cy+d*23+k*11-3,840,6,'#3b52480e');
 for(let n=0;n<390;n++){
  const x=(n*1997+cx*13)%840,y=(n*n*13+n*41)%89;
  rect(c,x,cy+y-44,1+n%3,.8,n%2?'#bfc4a52b':'#3c47392e')
 }
 for(let n=0;n<840;n+=42){
  if(!walk&&Math.abs(n+11-cx)<120)continue;
  if(walk&&Math.abs(n+11-cx)<48)continue;
  rect(c,n+8,cy-1.5,21,3,yellow,1)
 }
 if(!rural)platform(c,stop,cy);
 if(walk){
  // A continuous pedestrian mall meets the carriageway at a raised crossing.
  rect(c,cx-35,cy-45,70,90,'#b37951');
  for(let i=0;i<10;i++)rect(c,cx-27,cy-43+i*9,54,5,ivory,1);
  for(const s of [-1,1]){
   rect(c,cx+s*48-2,cy+(s<0?3:-43),4,40,ivory);
   studs(c,cx,cy+(s>0?48:-55),false)
  }
 }else{
  for(const s of [-1,1])for(const t of [-1,1])turning(c,cx,cy,s,t);
  for(const s of [-1,1]){
   // Approach-only stop lines. Southbound vehicles use the west half.
   const a=cx+s*83,b=cy+s*80;
   if(!rural){
    for(let k=0;k<9;k++){
     rect(c,a-12,cy-41+k*9.5,24,5.8,ivory,1);
     rect(c,cx-43+k*10,b-12,6.3,24,ivory,1)
    }
    studs(c,a,cy-56,false);studs(c,a,cy+48,false);
    studs(c,cx-52,b,true);studs(c,cx+59,b,true);
    arrow(c,cx+s*142,cy-s*22,s===1?Math.PI:0);
    if(!bend)arrow(c,cx+s*24,cy+s*135,-s*Math.PI/2);
    rect(c,cx-1.95,b-15,3.9,30,asphalt);
    line(c,cx+s*106,cy-s*2,cx+s*106,cy-s*42,ivory,3.5);
    line(c,cx+s*3,cy+s*101,cx+s*45,cy+s*101,ivory,3.5);
    drain(c,cx+s*119,cy-44);drain(c,cx+s*119,cy+39)
   }else{
    for(let n=0;n<5;n++){
     const x=cx+s*(8+n*8),y=cy+s*71;
     c.fillStyle=ivory;c.beginPath();c.moveTo(x-3,y);c.lineTo(x+3,y);c.lineTo(x,y+s*6);c.fill()
    }
   }
   const outside=cx+s*(rural?72:105);
   const roadEnd=cx+s*(rural?110:121);
   line(c,outside,cy,roadEnd,cy,yellow,2.8);
   for(const a of [-1,1]){
    const left=s===-1?0:cx+106,right=s===-1?cx-106:840;
    line(c,left,cy+a*43,right,cy+a*43,rural?'#e6dcb5':'#ced0ad',1.35)
   }
  }
 }
 if(!rural){
  for(const bay of parkingBays(block)){
   const a=bay.x-bay.length/2;
   rect(c,a,bay.y-14,bay.length,28,'#ada386',4);
   rect(c,a+1,bay.y-13,bay.length-2,26,'#858c7d',3);
   const u=bay.y+bay.dir*10;
   for(const z of [a+4,a+bay.length-4]){
    line(c,z,bay.y-bay.dir*11,z,u,ivory,2);
    line(c,z,u,z+(z<a+10?9:-9),u,ivory,2)
   }
   c.font='bold 14px system-ui';c.fillStyle='#f4efd3';c.textAlign='center';
   c.fillText('P',bay.x,bay.y+5)
  }
 }
 if(city===1&&block.place&&!walk){
  // Keep the railway flange and crossing boards above the street material.
  for(const y of [695,710]){rect(c,350,y,140,5,'#514e42');rect(c,350,y,140,2,'#958c78')}
 }
 c.restore()
}
export function signalPhase(t){
 const ms=((t+2500)%10000+10000)%10000;
 const phase=n=>n<4010?2:n<4750?1:0;
 return [phase(ms),phase((ms+5000)%10000)]
}
export function junctionLights(c,tile,t){
 const {cx,cy,signal}=layout(tile);
 if(!signal||tile.network?.closed)return;
 const phases=signalPhase(t);
 c.save();c.translate(tile.x+cx,tile.y+cy);
 for(const [x,y,axis] of [[-62,-59,0],[63,59,0],[-61,59,1],[62,-59,1]]){
  const u=x;
  c.save();if(tile.network?.spine)c.translate(Math.sign(u)*35,0);
  if(c.orbit){c.translate(x,y);stand(c);c.translate(-x,-y)}
  rect(c,x-2,y-25,4,26,'#39473e',1);rect(c,x-5,y-3,10,5,'#495146',2);
  rect(c,x-6,y-49,12,28,'#273b34',4);
  rect(c,x-7,y-50,14,4,'#4e6254',2);
  for(let j=0;j<3;j++){
   const on=phases[axis]===j;
   c.fillStyle=on?['#ff684d','#ffdc68','#7df3ad'][j]:'#556157';
   c.beginPath();c.arc(x,y-42+j*8,3.35,0,Math.PI*2);c.fill()
  }
  c.restore()
 }
 c.restore()
}

export function roadCenter(tile,v){
 const bend=tile.place?.bend||0;
 if(!bend)return 420;
 const q=Math.max(0,Math.min(1,v/(tile.dy+145),(560+tile.dy-v)/195));
 return 420+bend*q*q*(3-2*q)
}
// Bay coordinates drive striping, parking assistance and the driving envelope.
export function parkingBays(block){
 const {cx,cy,rural}=layout(block);
 if(rural||block.lake||block.avenue)return [];
 const slots=[];
 const right=Math.min(700,cx+178);
 for(const [u,v,length,dir] of [[right,cy+54,126,1],[right+132,cy+54,105,1],[cx+164,cy-54,122,-1]]){
  if(u+length>836)continue;
  // Keep front doors and kiosks usable. A dedicated bay must not overlap trees.
  if((block.boxes||[]).some(([a,b,w,h])=>u<a+w&&u+length>a&&v-10<b+h&&v+10>b))continue;
  slots.push({x:u+length/2,y:v,length,dir})
 }
 return slots
}
export function onRoad(tile,x,y){
 if(!tile)return false;
 const u=x-tile.x,v=y-tile.y,dy=v-tile.dy-280;
 if(tile.lake)return Math.abs(dy)<=45||Math.abs(u-420)<=49;
 if(onRamp(tile,u,v))return true;
 if(tile.network?.spine&&Math.abs(u-420)<spineHalf(tile,v))return true;
 if(tile.avenue){
  if(Math.abs(u-420)<=48)return true;
  const {mid,half,mix}=section(tile.avenue,u),side=Math.abs(v-mid);
  return side<half&&(side>(tile.avenue.tram?rail.clear:8)*mix)
 }
 if(Math.abs(dy)<46)return true;
 if(tile.network?.closed*dy>0)return false;
 if(!tile.place?.promenade&&Math.abs(u-roadCenter(tile,v))<=50)return true;
 if(Math.abs(dy)>77)return false;
 return parkingBays(tile).some(b=>Math.abs(u-b.x)<b.length/2+24&&Math.abs(v-b.y)<22)
}

// A straight steering input follows the current lane through its bends and
// tapers. Only apply the change of centreline, never snap a turning car.
export function throughLane(tile,u,d){
 if(!tile.avenue)return tile.dy+280+d*20;
 const {mid,mix}=section(tile.avenue,u);
 return mid+d*(laneOffset(tile.avenue.tram,mix))
}
export function followLane(tile,u,v,dx,dy){
 if(Math.abs(dx)<.001&&tile.place?.bend&&!tile.avenue&&Math.abs(u-roadCenter(tile,v))<52){
  dx+=roadCenter(tile,v+dy)-roadCenter(tile,v)
 }else if(Math.abs(dy)<.001&&tile.avenue?.edge){
  const side=Math.sign(v-section(tile.avenue,u).mid);
  dy+=throughLane(tile,u+dx,side)-throughLane(tile,u,side)
 }
 return [dx,dy]
}
