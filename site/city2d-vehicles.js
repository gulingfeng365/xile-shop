import {beamFootprint} from './city2d-vehicle-lights.js';
import {upright as stand,groundPitch,heightFactor} from './city2d-projection.js';
import {catalog,busBodies} from './city2d-catalog.js';
import {publishedVehiclePlate} from './city2d-depot-title.js';
import {equipment} from './city2d-coachwork.js';
import {vehicleIllustration,drawArmoredBody} from './city2d-rebuild-armor-art.js';
// Orthographic coachwork. Length, track and height live in separate axes.
// Only the ground plane yaws. Z remains vertical at every heading.
const tau=Math.PI*2,ink='#263e3c',rubber='#292f32',ivory='#fff4d1';
export const models={
 // half-length, half-width, waist, crown, rear/front axles, cabin base,
 // roof limits, wheel radius
 compact:[34,17,17,32,-21,21,-29,16,-22,5,7.1],
 sedan:[43,18,18,33,-26,27,-30,22,-17,8,7.7],
 suv:[44,20,22,41,-28,28,-39,24,-34,11,9.2],
 wagon:[46,19,19,35,-30,28,-42,21,-36,7,8],
 van:[48,20,21,44,-31,31,-45,37,-40,24,8.2],
 truck:[54,20,20,40,-34,33,1,45,6,32,9]
};
for(const [key,s] of Object.entries(catalog))models[key]=s.model;
const tones=new Map();
function tint(hex,f){
 const key=hex+f;
 if(!tones.has(key)){
  const value=parseInt(hex.slice(1),16);
  const out=[16,8,0].map((shift,i)=>{
   const n=value>>shift&255;
   return Math.round(n+(f>=0?[255,248,220][i]-n:n-[22,34,42][i])*f)
  });
  tones.set(key,'rgb('+out.join(',')+')')
 }
 return tones.get(key)
}
// Every body uses the same 16 exact camera bases. Apply the residual yaw
// in local coordinates so motion between key views never snaps to a sprite.
const stepYaw=tau/16;
const bearings=Array.from({length:16},(_,slot)=>{
 const basis=v=>Math.abs(v)<1e-12?0:v;
 return {slot,ca:basis(Math.cos(slot*stepYaw)),sa:basis(Math.sin(slot*stepYaw))}
});
export function vehiclePose(yaw,orbit=0){
 const angle=yaw+orbit,index=Math.round(angle/stepYaw),offset=angle-index*stepYaw;
 const basis=bearings[(index%16+16)%16];
 if(Math.abs(offset)<1e-12)return basis;
 const c=Math.cos(offset),s=Math.sin(offset);
 return {slot:basis.slot,ca:basis.ca*c-basis.sa*s,sa:basis.sa*c+basis.ca*s}
}
function shell(ctx,x,y,a,pitch=.54,section=null){
 const {ca,sa}=vehiclePose(a,ctx.orbit),rise=heightFactor(ctx.orbit?groundPitch:pitch);

 ctx.save();ctx.translate(x,y);stand(ctx);ctx.lineJoin='round';ctx.lineCap='round';
 // The street grid is already in ground coordinates. Rotate the long axis
 // exactly with its lane, retaining the original foreshortening across it.
 function P(u,v,z){
  if(section){v*=section.width;z*=section.height}
  if(ctx.orbit)return [u*ca-v*sa,(u*sa+v*ca)*groundPitch-z*rise];
  return [u*ca-v*sa,(u*sa+v*ca)*pitch-z*rise]
 }
 function path(points){
  ctx.beginPath();
  for(const pt of points)ctx.lineTo(...P(...pt));
  ctx.closePath()
 }
 function face(points,fill,edge=ink,width=.85){
  path(points);ctx.fillStyle=fill;ctx.fill();
  if(edge&&width){ctx.lineWidth=width;ctx.strokeStyle=edge;ctx.stroke()}
 }
 function stroke(points,color=ink,width=1){
  ctx.beginPath();for(const pt of points)ctx.lineTo(...P(...pt));
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
 }
 function ring(lo,hi,w,z,b=3){
  return [[lo+b,-w,z],[hi-b,-w,z],[hi,-w+b,z],[hi,w-b,z],
   [hi-b,w,z],[lo+b,w,z],[lo,w-b,z],[lo,-w+b,z]]
 }
 function band(bot,top,color,edge=ink,weight=.75){
  for(let i=0;i<8;i++){
   const j=(i+1)%8;
   const p=P(...bot[i]),q=P(...bot[j]),r=P(...top[j]);
   if((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])<=0)continue;
   const k=Array.isArray(color)?color[i]:color;
   face([bot[i],bot[j],top[j],top[i]],k,edge,weight)
  }
 }
 function box(lo,hi,w,z,h,paint,light,bevel=2){
  const base=ring(lo,hi,w,z,bevel),roof=ring(lo,hi,w,z+h,bevel);
  band(base,roof,paint);face(roof,light||paint)
 }
 function shade(lo,hi,w){
  ctx.save();ctx.translate(5,4);
  face(ring(lo-2,hi+2,w+2,0,9),'#50392332',null);
  ctx.translate(-3,-2);face(ring(lo,hi,w,0,7),'#382d2849',null);
  ctx.restore()
 }
 function wheel(u,v,r,turn,spin,near){
  const d=Math.sign(v),s=Math.sin(turn),c=Math.cos(turn);
  // Projection is affine. The tyre silhouette is the convex hull of the
  // inner and outer ellipses. Draw its two tangent arcs in a single path,
  // keeping the spokes live and avoiding 18 tiny filled faces per wheel.
  const depth=near?2.1:-2.1;
  const [x,y]=P(u-depth*d*s,v+depth*d*c,r);
  const [ox,oy]=P(u+depth*d*s,v-depth*d*c,r);
  const dx=ox-x,dy=oy-y;
  const ax=r*(c*ca-s*sa),ay=r*(c*sa+s*ca)*(ctx.orbit?groundPitch:pitch),by=-r*rise;
  const k=.5522847498307936;
  function half(cx,cy,a,b,h,j){
   ctx.bezierCurveTo(cx+a+k*h,cy+b+k*j,cx+h+k*a,cy+j+k*b,cx+h,cy+j);
   ctx.bezierCurveTo(cx+h-k*a,cy+j-k*b,cx-a+k*h,cy-b+k*j,cx-a,cy-b)
  }
  function paint(color,edge){
   ctx.closePath();ctx.fillStyle=color;ctx.fill();
   ctx.strokeStyle=edge;ctx.lineWidth=.6;ctx.stroke()
  }
  function disc(scale,color,edge){
   const a=ax*scale,b=ay*scale,j=by*scale;
   ctx.beginPath();ctx.moveTo(x+a,y+b);
   half(x,y,a,b,0,j);half(x,y,-a,-b,0,-j);paint(color,edge)
  }
  // Support along the normal to the axle displacement. Choose the half
  // ellipse facing away from the second hub, including edge-on wheels.
  const t=Math.atan2(-dx*by,ax*dy-ay*dx);
  const ct=Math.cos(t),st=Math.sin(t);
  const a=ax*ct,b=ay*ct+by*st;
  let h=-ax*st,j=-ay*st+by*ct;
  if(h*dx+j*dy>0){h=-h;j=-j}
  ctx.beginPath();ctx.moveTo(x+a,y+b);
  half(x,y,a,b,h,j);ctx.lineTo(ox-a,oy-b);half(ox,oy,-a,-b,-h,-j);
  paint(rubber,rubber);
  disc(1,rubber,'#1a2528');
  if(!near)return;
  disc(.64,'#c7c7b8','#4a5553');
  disc(.43,'#516061','#e9ddbe');
  ctx.beginPath();
  for(let n=0;n<5;n++){
   const angle=n*tau/5+spin,i=ax*Math.cos(angle),v=ay*Math.cos(angle)+by*Math.sin(angle);
   ctx.moveTo(x+.17*i,y+.17*v);ctx.lineTo(x+.53*i,y+.53*v)
  }
  ctx.strokeStyle='#e1ddc9';ctx.lineWidth=1.3;ctx.stroke();
  disc(.21,ivory,'#67726e')
 }
 // Camera-space depth uses the same axes and section corrections as P.
 function depth(u,v,z){
  if(section){v*=section.width;z*=section.height}
  return (u*sa+v*ca)*rise+z*(ctx.orbit?groundPitch:pitch)
 }
 return {P,depth,face,stroke,ring,band,box,shade,wheel,side:ca>=0?1:-1,end:sa>=0?1:-1,
  visibleSide:Math.abs(ca),visibleEnd:Math.abs(sa)}
}
// The same physical lens bounds are used by the body paint and the light
// emission. Keeping this in body coordinates prevents a second, displaced
// lamp pair from appearing when the road camera foreshortens a vehicle.
function carLampLens(w,h){
 // The bright lens fits in the existing outer lamp seat [8,w-3]. A
 // narrow microcar (half-width 15) previously had from===to===9, so
 // the visible light vanished while its cone still had a 3-unit mouth.
 const seatWidth=Math.max(0,w-11),inset=Math.min(1,seatWidth/4),from=8+inset;
 const to=Math.max(from,Math.min(w-3-inset,Math.max(w-6,from+Math.min(2.5,seatWidth/2)))),bottom=h-6,top=h-3;
 return {from,to,bottom,top,v:(from+to)/2,z:(bottom+top)/2}
}
function endLampStrip(glass){return {from:glass-6,to:glass-1,v:glass-3.5,z:15}}
function lights(ctx,p,x,w,h,front,brake,movement){
 const {face,stroke}=p;
 const rect=(l,r,b,t,k,e=ink)=>face([[x,l,b],[x,r,b],[x,r,t],[x,l,t]],k,e,.65);
 rect(-w+3,w-3,5,8,'#5c6864');
 rect(-7,7,8,h-2,front?'#243739':'#866653');
 for(let y=9;y<h-1;y+=2)stroke([[x,-6,y],[x,6,y]],'#98a49a',.7);
 rect(-4,4,6,9,ivory);
 for(const d of [-1,1]){
  const powered=movement.beam==='low'||movement.beam==='high';
  rect(d*8,d*(w-3),h-8,h-2,front?(movement.beam==='off'?'#ccc7ac':'#ffefab'):brake?'#ff432b':powered?'#ff4e39':'#b94033');
  const lens=carLampLens(w,h);
  rect(d*lens.from,d*lens.to,lens.bottom,lens.top,front?(powered||movement.beam===undefined?'#ffffeb':'#e5e0ca'):brake?'#ffbb5b':powered?'#ff987c':'#fd8451',null);
  if(!front&&movement.reversing){
   const [u,v]=p.P(x,d*(4+Math.min(7,w-3))/2,h-5);
   const glow=ctx.createRadialGradient(u,v,0,u,v,8);
   glow.addColorStop(0,'#ffffffe0');glow.addColorStop(1,'#eff8ff00');
   ctx.fillStyle=glow;ctx.fillRect(u-8,v-8,16,16);
   rect(d*4,d*Math.min(7,w-3),h-7,h-3,'#fff',null);
  }
  if((brake||powered)&&!front){
   const [u,v]=p.P(x,d*lens.v,lens.z);
   const reach=brake?10:7,glow=ctx.createRadialGradient(u,v,0,u,v,reach);
   glow.addColorStop(0,brake?'#ff661cb0':'#ff573c90');glow.addColorStop(1,'#fe503000');
   ctx.fillStyle=glow;ctx.fillRect(u-reach,v-reach,reach*2,reach*2)
  }
 }
}
function roofRails(p,lo,hi,w,z){
 for(const d of [-1,1]){
  const v=(w-6)*d;
  p.stroke([[lo,v,z],[lo+3,v,z+3],[hi-3,v,z+3],[hi,v,z]],ink,3);
  p.stroke([[lo+3,v,z+3],[hi-3,v,z+3]],'#e9ddb9',1.5)
 }
}
// An authenticated private car may present its assigned plate on the
// visible end cap. Legacy/local/ambient callers supply no plate at all.
export function paintVehiclePlate(ctx,p,end,l,w,h,value){
 const plate=publishedVehiclePlate(value);
 if(!plate||p.visibleEnd<.25)return false;
 const u=end*(l+.4),v=Math.min(12,w-5),z=h-7;
 p.face([[u,-v,z-3.3],[u,v,z-3.3],[u,v,z+3.3],[u,-v,z+3.3]],'#235998',null);
 const [x,y]=p.P(u,0,z),[a]=p.P(u,-v,z),[b]=p.P(u,v,z);
 const width=Math.abs(b-a)-1;
 if(width>=5){
  ctx.save();ctx.fillStyle='#fffdf5';ctx.font='bold 6px system-ui';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(plate,x,y,width);ctx.restore()
 }
 return true
}
export function automobile(ctx,x,y,angle,color,brake=false,style='sedan',movement={}){
 const [l,w,h,z,rear,front,a,b,lo,hi,r]=models[style]||models.sedan;
 const spec=catalog[style],axles=spec?.axles===3?[rear,rear+2*r+2,front]:[rear,front];
 const p=shell(ctx,x,y,angle,movement.pitch);
 const {face,stroke,ring,band,side,end,visibleSide,visibleEnd}=p;
 const armored=vehicleIllustration(style);
 if(armored){
  drawArmoredBody(p,armored,models[style],angle,color,brake,movement);
  if(movement.plate)paintVehiclePlate(ctx,p,end,l,w,h,movement.plate);
  ctx.restore();return;
 }
 const dark=tint(color,-.34),rim=tint(color,-.12),lit=tint(color,.24),shine=tint(color,.49);
 const finish=movement.livery||0;
 const contrast=finish%2?ivory:'#2c3439';
 const roof=finish>0&&finish<=2?contrast:lit;
 function stripes(start,end,width,height){
  if(finish<3||end-start<4)return;
  for(const d of [-1,1]){
   const a=d*width*.1,b=d*width*.33;
   face([[start,a,height],[end,a,height],[end,b,height],[start,b,height]],contrast,null)
  }
 }
 const spin=movement.spin||0,turn=movement.steer||0;
 p.shade(-l,l,w);
 for(const u of axles)p.wheel(u,-side*(w-2),r,u===front?turn:0,spin,false);
 const sill=ring(-l+2,l-2,w-1,5,4),lower=ring(-l,l,w,h-4,4),belt=ring(-l+1,l-1,w-1,h,5);
 band(sill,lower,[rim,dark,dark,rim,color,rim,dark,dark]);
 band(lower,belt,[lit,color,rim,color,lit,color,rim,color],rim,.5);
 face(belt,lit,ink,1);
 // Bonnet creases and rear deck
 for(const d of [-1,1]){
  stroke([[b+1,d*(w-6),h],[l-7,d*(w-8),h]],shine,1.35);
  stroke([[a-1,d*(w-6),h],[-l+6,d*(w-7),h]],rim,.8)
 }
 stripes(b+1,l-3,w,h);
 if(!spec?.platform&&style!=='truck')stripes(-l+3,a-1,w,h);
 if(visibleEnd>.04)lights(ctx,p,end*l,w,h,end>0,brake,movement);
 if(movement.plate)paintVehiclePlate(ctx,p,end,l,w,h,movement.plate);
 if(visibleSide>.06){
  const v=side*w,mid=(lo+hi)/2;
  stroke([[-l+4,v,7],[l-4,v,7]],dark,2.2);
  for(const u of [a+4,mid,b-4])stroke([[u,v,h-1],[u-1,v,7]],dark,.8);
  for(const u of [a+8,mid+4])stroke([[u,v,h-3],[u+4,v,h-3]],ivory,1.35);
  stroke([[-l+7,v,h-6],[l-7,v,h-6]],'#fff3cc55',1.2)
 }
 for(const u of axles){
  const v=side*w;
  if(visibleSide>.12){
   const arch=Array.from({length:13},(_,n)=>[u+(r+1)*Math.cos(n*Math.PI/12),v,r+(r+1)*Math.sin(n*Math.PI/12)]);
   stroke(arch,style==='suv'?ink:dark,style==='suv'?3.2:1.6)
  }
  p.wheel(u,v-.9*side,r,u===front?turn:0,spin,true)
 }
 if(spec&&end>0)equipment(p,spec,color,dark,lit,movement,true);
 // The tapered cabin is its own hull. Front and rear glass are sloping planes.
 const base=ring(a,b,w-2,h+.2,2),top=ring(lo,hi,w-5,z-1,2);
 band(base,top,['#366364',rim,'#466f75',rim,'#31585d',rim,'#40686b',rim],ink,1);
 function glass(i,t0,t1){
  const j=(i+1)%8;
  const at=(s,t)=>base[i].map((u,n)=>(u*(1-s)+base[j][n]*s)*(1-t)+(top[i][n]*(1-s)+top[j][n]*s)*t);
  const [A,B,C]=[p.P(...base[i]),p.P(...base[j]),p.P(...top[j])];
  if((B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0])<2)return;
  const corners=[at(t0,.1),at(t1,.1),at(t1,.9),at(t0,.9)];
  const g=ctx.createLinearGradient(...p.P(...corners[0]),...p.P(...corners[3]));
  g.addColorStop(0,'#33545a');g.addColorStop(.54,'#5e9998');g.addColorStop(1,'#bde4cf');
  face(corners,g,ink,.8);
  const width=t1-t0;
  face([at(t0+.12*width,.1),at(t0+.34*width,.1),at(t0+.57*width,.9),at(t0+.35*width,.9)],'#f5ffed46',null);
  stroke([at(t0,.86),at(t1,.86)],'#fbffe277',.65)
 }
 glass(2,.035,.965);glass(6,.05,.95);
 const panels=spec?spec.panels:style==='compact'||style==='truck'?1:style==='wagon'||style==='suv'?3:2;
 for(const i of [0,4])for(let k=0;k<panels;k++){
  if(style==='van'&&((i===0&&k===0)||(i===4&&k===1)))continue;
  glass(i,k/panels+.023,(k+1)/panels-.023)
 }
 const crown=ring(lo+1,hi-1,w-5.6,z+1,3);
 band(top,crown,rim,ink,.6);face(crown,roof,ink,.9);
 stripes(lo+2,hi-2,w,z+1.05);
 stroke([[lo+4,-w+8,z+1],[hi-4,-w+8,z+1]],shine,1.6);
 if(spec){
  if(end<0)equipment(p,spec,color,dark,lit,movement,true);
  equipment(p,spec,color,dark,lit,movement,false)
 }
 if(style==='truck'){
  const base=ring(-l+2,-2,w-1,h,2),lip=ring(-l+2,-2,w-1,h+7,2);
  band(base,lip,dark);face(lip,color);
  face(ring(-l+5,-5,w-4,h+7.1,1),'#645645');
  for(let i=0;i<5;i++)stroke([[-46,i*6-12,h+7.2],[-9,i*6-12,h+7.2]],'#987b56',2);
  for(let i=0;i<2;i++){
   const u=-45+i*19;
   p.box(u,u+16,12,h+7,14,'#be743d','#ffca75');
   stroke([[u+8,-12,h+21],[u+8,12,h+21]],'#ffe6b1',3);
   stroke([[u+8,side*12,h+21],[u+8,side*12,h+7]],'#925739',2)
  }
 }
 if(style==='van'){
  const a=side*(w-2),b=side*(w-5);
  face([[-42,a,h],[-5,a,h],[-5,b,z-1],[-39,b,z-1]],color,ink);
  stroke([[-34,a,h+5],[-13,a,h+5]],ivory,2);
  stroke([[-30,b,h+12],[-10,b,h+12]],'#ffca67',3)
 }
 if(style==='wagon')face(ring(-17,hi-3,w-9,z+1.1,2),'#477273',ink,.8);
 if(style==='wagon'||style==='suv')roofRails(p,lo+3,hi-3,w,z+1);
 if((style==='suv'||spec?.kit==='spare')&&end<0&&visibleEnd>.3){
  const tyre=rad=>Array.from({length:18},(_,n)=>[-l-1,rad*Math.cos(n*tau/18),19+rad*Math.sin(n*tau/18)]);
  face(tyre(8),rubber);face(tyre(5),rim);face(tyre(2),ivory)
 }
 if(movement.steer&&Math.abs(movement.steer)>.12&&Math.floor(movement.time/300)%2){
  const s=Math.sign(movement.steer);
  for(const u of [l-4,4-l]){
   const [X,Y]=p.P(u,(w-4)*s,h-3);
   ctx.beginPath();ctx.arc(X,Y,3.2,0,tau);ctx.fillStyle='#ffcf36';ctx.fill()
  }
 }
 for(const s of [side]){
  const v=s*(w+1);
  stroke([[b-6,(w-3)*s,h+2],[b-5,v,h+3]],ink,1.8);
  face([[b-9,v,h+1],[b-4,v,h+1],[b-3,v,h+5],[b-8,v,h+5]],color,ink,.85)
 }
 ctx.restore()
}

// Raised roofs, multiple glass planes and separate bogies. Side windows and
// doors follow the chassis, so street traffic and timetable views share geometry.
// A common projection for route previews, street traffic, peers and drivers.
// Lengths are specified on the horizontal street, heights before projection.
export const transitSize={
 '高铁':[406,52,56],'航空':[300,226,97],
 ...busBodies, '有轨电车':[132,46,61],
 '地铁':[344,54,68], '城际':[398,56,71], '渡轮':[168,54,36]
};
export const tramSpacing=138,tramLength=tramSpacing*2+transitSize['有轨电车'][0];
// The articulated set and its bellows occupy one continuous ground footprint.
// At the end of a corridor only the part actually painted in the edge clip exists.
export function tramGroundBody(x,y,d,edge=null){
 if(![x,y,d].every(Number.isFinite))return null;
 const l=Math.max(x-tramLength/2,edge?.left??-Infinity);
 const r=Math.min(x+tramLength/2,edge?.right??Infinity);
 if(!(l<r))return null;
 return {x:(l+r)/2,y,c:d<0?-1:1,s:0,halfLength:(r-l)/2,
  halfWidth:transitSize['有轨电车'][1]/2,kind:'tram',level:'surface'};
}
// The shared route supplies its accessible curb and the boarding-door anchor.
// Project the anchor onto the corresponding real body side without changing
// its street point: a curb may be set back from the side of the chassis.
export function streetBusAccess(v,mode='公交'){
 if(!v?.bus||!v.stopped||!v.atStop||![v.x,v.y,v.angle,v.doorX,v.doorY].every(Number.isFinite))return null;
 const [length,width]=transitSize[mode]??transitSize['公交'],l=length/2,w=width/2;
 const c=Math.cos(v.angle),s=Math.sin(v.angle),dx=v.doorX-v.x,dy=v.doorY-v.y;
 const sideOffset=-dx*s+dy*c;
 if(Math.abs(sideOffset)<w-.5)return null;
 const u=dx*c+dy*s;
 if(Math.abs(u)>l-15)return null;
 const side=Math.sign(sideOffset);
 // Road buses and coaches keep a single passenger door on the vehicle-right
 // side of travel. Left/right follow heading, not the camera or screen.
 // Map y grows south, so (-sin, cos) is the heading-right axis and side===1.
 if((mode==='公交'||mode==='大巴')&&side!==1)return null;
 const curb=Number.isFinite(v.footX)&&Number.isFinite(v.footY)?[v.footX,v.footY]:
  Number.isFinite(v.curbX)&&Number.isFinite(v.curbY)?[v.curbX,v.curbY]:[v.doorX,v.doorY];
 const [curbX,curbY]=curb;
 if((-(curbX-v.x)*s+(curbY-v.y)*c)*side<w-.5)return null;
 return {u,side,curbX,curbY,thresholdX:v.x+u*c-side*w*s,thresholdY:v.y+u*s+side*w*c}
}
// Local +v is the vehicle-right face. Road coaches keep a single right door;
// rail, tram and metro keep passenger doors on both body sides.
export function transitPassengerDoorSides(mode='公交'){
 if(mode==='航空'||mode==='渡轮')return [];
 if(mode==='公交'||mode==='大巴')return [1];
 return [-1,1];
}
// Both physicalStopPose and the crosstown timetable place the right
// boarding threshold 36 units forward of the axle midpoint. Keep door IDs
// 0 and 7 stable, with two windows ahead of the passenger entrance.
// The same layout is used in motion, while stopped, and for NPC queries.
function streetPanels(mode){
 const step=(transitSize[mode][0]-21)/8;
 const front=36-(step-2)/2;
 const panels=[];
 for(const [n,i] of [0,1,2,3,4,7,5,6].entries()){
  const a=n===5?front:n===6?front+step:(n-4)*step;
  const end=n===4?front:n===5?front+step:(n-3)*step;
  const b=end-2;
  panels[i]=Object.freeze({i,a,b,u:(a+b)/2})
 }
 return Object.freeze(panels)
}
const cityPanels=streetPanels('公交'),coachPanels=streetPanels('大巴');
const roadPanels=mode=>mode==='公交'?cityPanels:mode==='大巴'?coachPanels:null;
export function transitDoorSlots(mode='公交'){
 const panels=roadPanels(mode);
 if(panels)return [panels[0],panels[7]];
 if(mode==='航空'||mode==='渡轮'||mode==='高铁')return [];
 const rail=['地铁','城际','有轨电车','普通铁路'].includes(mode),tram=mode==='有轨电车',highway=mode==='大巴';
 const roadCoach=mode==='公交'||mode==='大巴';
 const [length]=transitSize[mode]||transitSize['公交'];
 const count=tram?5:rail?14:8,slot=(length-21)/count,slots=[];
 for(let i=0;i<count;i++){
  const a=(i-count/2)*slot,b=a+slot-2;
  const door=tram?i===2:rail?i%4===0:roadCoach?(i===0||i===count-1):false;
  if(door)slots.push({i,a,b,u:(a+b)/2});
 }
 return slots;
}
export function nearestTransitDoorSlot(mode,u){
 const slots=transitDoorSlots(mode);
 if(!slots.length||!Number.isFinite(u))return null;
 return slots.reduce((best,slot)=>Math.abs(slot.u-u)<Math.abs(best.u-u)?slot:best);
}
export function transitDoorAccess(v,mode='公交',side=1){
 if(!transitPassengerDoorSides(mode).includes(side))return null;
 if(mode==='公交'||mode==='大巴'){
  const door=streetBusAccess(v,mode);
  return door&&door.side===side?door:null;
 }
 if(!v||![v.x,v.y,v.angle].every(Number.isFinite))return null;
 const size=transitSize[mode]??transitSize['地铁'],half=size[1]/2;
 const c=Math.cos(v.angle),s=Math.sin(v.angle),u=Number.isFinite(v.doorU)?v.doorU:0;
 if(Math.abs(u)>size[0]/2-15)return null;
 return {u,side,thresholdX:v.x+u*c-side*half*s,thresholdY:v.y+u*s+side*half*c,
  curbX:v.x+u*c-side*(half+10)*s,curbY:v.y+u*s+side*(half+10)*c};
}
export function transitVehicle(ctx,x,y,angle,mode,color,time=0,detail={}){
 if(mode==='高铁'||mode==='航空')return longDistance(ctx,x,y,angle,mode,color,detail.coach,detail.section);
 const rail=['地铁','城际','有轨电车'].includes(mode),boat=mode==='渡轮',highway=mode==='大巴';
 const p=shell(ctx,x,y,angle,.43);
 let redrawHull=null;
 const {ring,band,face,stroke,box,shade,side,end}=p;
 const [length,breadth,h]=transitSize[mode]||transitSize['公交'];
 const l=length/2,w=breadth/2;
 const tram=mode==='有轨电车';
 const dark=tint(color,-.38),hi=tint(color,.35),roof=tint(color,.76);
 const panel=(a,b,v,z,t,k,e=ink)=>face([[a,v,z],[b,v,z],[b,v,t],[a,v,t]],k,e,.8);
 if(boat){
  for(let i=0;i<6;i++){
   const u=-l+(time*.08+i*36)%170;
   stroke([[u,side*26,0],[u+6,side*30,0],[u+17,side*30,0]],'#fffad999',1.4)
  }
  const keel=ring(-l+7,l-13,w-7,0,13),deck=ring(-l,l,w,14,18);
  band(keel,deck,'#a75138');face(deck,'#ebb778');
  const railTop=ring(-l,l,w,18,18);
  band(deck,railTop,ivory);face(railTop,'#eecb8d');
  box(-56,56,18,18,23,ivory,roof);
  box(-34,38,14,41,15,color,ivory);
  panel(-29,32,side*14,45,53,'#85c6bf');
  for(let n=-26;n<32;n+=14)stroke([[n,side*14,45],[n,side*14,53]],ivory,2);
  stroke([[-33,0,56],[-33,0,77]],ink,2);
  face([[-32,0,77],[-57,0,70],[-32,0,64]],'#ed7744')
 }else{
  const drawHull=()=>{
   shade(-l,l,w);
   box(-l+5,l-5,w-2,6,10,ink,dark);
   const base=ring(-l,l,w,10,5),top=ring(-l+2,l-4,w-1,h,5);
   band(base,top,rail?ivory:color);
   face(top,roof);
   const crown=ring(-l+5,l-7,w-4,h+3,4);
   band(top,crown,hi);face(crown,rail?'#e4ddd0':roof);
   const style=mode==='公交'?detail.fleetStyle:0;
   if(style===1){
    box(-83,49,19,h+3,3,dark,'#cce8df',5);
    for(let u=-76;u<44;u+=12)stroke([[u,-15,h+6],[u,15,h+6]],'#739e99',2);
    panel(-l+4,l-5,side*w,20,27,'#e1fff7',null);
   }else if(style===2){
    for(const u of [-82,26]){
     box(u,u+56,17,h+3,3,dark,'#394e5c',4);
     for(let j=5;j<55;j+=8)stroke([[u+j,-13,h+6],[u+j,13,h+6]],'#8eabba',2);
    }
    panel(-l+4,l-5,side*w,20,29,'#143450',null);
   }else{
   for(const a of (l>140?[-l+26,-44,22,l-59]:[-47,5]))box(a,a+28,9,h+3,3,'#819790','#e3e5cb');
   for(let u=-44;u<=-24;u+=4)stroke([[u,-7,h+6],[u,7,h+6]],'#88998d',1.7);
   }
   panel(-l+4,l-5,side*w,13,19,rail?color:style===1?'#16a392':style===2?'#ff914d':'#ffdb8d',null);
   const wheelSpin=detail.stopped?detail.spin??0:Number.isFinite(detail.spin)?detail.spin:0;
   for(const a of rail?[16-l,32-l,l-32,l-16]:[27-l,l-31])p.wheel(a,side*(w-1),rail?7:9,0,wheelSpin,true);
   if(p.visibleEnd>.08){
    const u=end*l,glass=rail?15:w-6;
    face([[u,-glass,22],[u,glass,22],[u-4*end,glass-1,h-3],[u-4*end,1-glass,h-3]],'#396367',ink);
    stroke([[u-3*end,2-glass,h-7],[u-3*end,glass-2,h-7]],'#b4dbca',3);
    for(const s of [-1,1]){
    const k=end>0?(detail.lowBeam?'#fffff2':'#fff8cc'):(detail.brake?'#ff7652':detail.lowBeam?'#ff563f':'#f95a39');
    const lens=endLampStrip(glass);
    stroke([[u,s*lens.from,lens.z],[u,s*lens.to,lens.z]],k,detail.lowBeam||detail.brake?5:4)
   }
   }
  };
  drawHull();
  redrawHull=drawHull;
 }
 const streetDoor=detail.streetDoor;
 const roadCoach=mode==='公交'||mode==='大巴';
 const dualSide=['地铁','城际','有轨电车','普通铁路'].includes(mode);
 const doorSides=transitPassengerDoorSides(mode);
 const count=boat?6:tram?5:rail?14:8;
 const slot=boat?17:(length-21)/count;
 const panels=roadPanels(mode);
 const paintFace=faceSide=>{
  const openingAll=roadCoach&&streetDoor?.side===faceSide&&faceSide===1;
  for(let i=0;i<count;i++){
   const a=panels?.[i].a??(i-count/2)*slot,v=faceSide*(boat?18:w-.4),b=panels?.[i].b??a+slot-2;
   const doorSlot=!boat&&(tram?i===2:rail?i%4===0:roadCoach?(i===0||i===count-1):false);
   const door=doorSlot&&doorSides.includes(faceSide);
   if(door){
    const mid=(a+b)/2,opening=openingAll?1:detail.doors||0,open=opening*(b-a)*.43;
    panel(a,b,v,8,h-6,ink);
    panel(a+1,b-1,v,9,12,'#efbd68',null);
    if(opening)panel(a+2,b-2,v,12,h-8,'#1b322c',null);
    for(const d of [-1,1]){
     const u=(d<0?a:mid)+d*open,z=u+(b-a)/2;
     panel(u,z,v,9,h-6,rail?color:dark);
     panel(u+1.4,z-1.4,v,h-27,h-9,'#8dc4c1');
     stroke([[u+1,v,14],[z-1,v,14]],ivory,1.4)
    }
    continue
   }
   panel(a,b,v,h-(boat?14:27),h-3,'#294648');
   panel(a+1.5,b-1.5,v,h-(boat?12:25),h-5,'#86b9b4',null);
   if(i%2===0){
    const X=a+7;
    const disc=(z,r,k)=>face(Array.from({length:10},(_,j)=>[X+r*Math.cos(tau*j/10),v,z+r*Math.sin(tau*j/10)]),k,null);
    const eye=h-(boat?7:17);
    if(!boat)panel(a+2,b-2,v,h-25,h-20,['#427168','#ae5b3a','#46638a'][i%3],null);
    disc(eye,boat?4:6,'#5c4030');disc(eye-2,boat?3:4.6,'#f7bd88')
   }
   stroke([[a+3,v,h-11],[a+7,v,h-6]],'#fffdea99',1.6)
  }
 };
 if(boat)paintFace(side);
 else if(dualSide){paintFace(-side);paintFace(side)}
 else if(roadCoach){
  // Keep the right-hand passenger door on the body even when the camera
  // currently faces the doorless left flank. Paint that far face first,
  // then redraw the opaque hull so the far windows cannot sit on the roof
  // as a second deck.
  if(side!==1){
   paintFace(1);
   redrawHull?.();
   paintFace(-1);
  }else paintFace(1);
 }else paintFace(side);
 ctx.restore()
}

// Warm twin cones share local ground coordinates with the lamps.
export function beams(c,x,y,angle,style='sedan',mode='low',pitch){
 const coach=Array.isArray(style),[length,width,h]=coach?style:models[style]||models.sedan;
 const beam=beamFootprint(mode,length,width);
 if(!beam)return;
 const {start,end,spread,far,opacity}=beam;
 const orbit=Number.isFinite(c.orbit)?c.orbit:0;
 const bodyPitch=orbit?groundPitch:(pitch??(coach ? .43 : .54));
 const roadPitch=orbit&&!c.flatOrbit?groundPitch:(pitch??1);
 const {ca,sa}=vehiclePose(angle,orbit),rise=heightFactor(bodyPitch);
 const lens=coach?endLampStrip(width-6):carLampLens(width,h);
 const mouth=Math.min(1.5,Math.max(0,(lens.to-lens.from)/2));
 if(!mouth)return;
 // A raised lens is projected by exactly the same axes as shell(). Map
 // its screen position back into the ground cone's coordinate system.
 // The near edge follows the painted lens; the far edge stays on the road,
 // with unchanged direction, spread and low/high beam reach.
 const source=v=>{
  const px=length*ca-v*sa,py=((length*sa+v*ca)*bodyPitch-lens.z*rise)/roadPitch;
  return [px*ca+py*sa,-px*sa+py*ca]
 };
 c.save();c.translate(x,y);
 if(orbit)stand(c);
 c.scale(1,roadPitch);c.rotate(angle+orbit);c.globalCompositeOperation='screen';
 const glow=c.createLinearGradient(start,0,end,0);
 glow.addColorStop(0,opacity);glow.addColorStop(.4,'#ffe8a073');glow.addColorStop(1,'#fce59800');
 c.fillStyle=glow;
 for(const d of [-1,1]){
  c.beginPath();c.moveTo(...source(d*lens.v-mouth));c.lineTo(end,d*far-spread);c.lineTo(end,d*far+spread);c.lineTo(...source(d*lens.v+mouth));c.fill()
 }
 c.restore()
}

// Three articulated low-floor sections, joined by flexible bellows. Use
// the same door offsets when drawing passengers boarding a stopped train.
export function tramSet(ctx,x,y,d,color,t,doors=0){
 ctx.save();ctx.translate(x,y);
 if(ctx.orbit){
  const a=ctx.orbit;
  for(const side of [-1,1]){
   ctx.save();ctx.translate(tramSpacing/2*side,0);stand(ctx);
   ctx.fillStyle='#455451';ctx.fillRect(-9,-61,18,61);
   for(let j=-6;j<=6;j+=3){ctx.fillStyle='#788584';ctx.fillRect(j,-60,1,58)}
   ctx.restore()
  }
  const step=Math.sin(a)<0?-tramSpacing:tramSpacing;
  for(const delta of [-step,0,step])transitVehicle(ctx,delta,0,d<0?Math.PI:0,'有轨电车',color,t,{doors,spin:t/100});
  stand(ctx);ctx.strokeStyle=ink;ctx.lineWidth=2.5;ctx.beginPath();
  ctx.moveTo(-10,-57);ctx.lineTo(4,-71);ctx.lineTo(-10,-84);ctx.stroke();
  ctx.fillStyle=ink;ctx.fillRect(-25,-85,30,3);ctx.restore();return
 }
 for(const side of [-1,1]){
  const u=tramSpacing/2*side;
  ctx.fillStyle='#46504c';ctx.fillRect(u-9,-62,18,61);
  for(let j=-6;j<=6;j+=3){
   ctx.fillStyle='#75817b';ctx.fillRect(u+j,-61,1.5,58)
  }
 }
 for(const delta of [-tramSpacing,0,tramSpacing]){
  transitVehicle(ctx,delta,0,d<0?Math.PI:0,'有轨电车',color,t,{doors,spin:t/100})
 }
 for(const sign of [-1,1]){
  const end=sign*(tramLength/2-2);
  ctx.fillStyle='#264842';ctx.fillRect(end-6,-53,12,23);
  ctx.fillStyle='#a5ccc4';ctx.fillRect(end-5,-51,10,12);
  ctx.fillStyle=sign===d?'#fff3be':'#c23b31';ctx.fillRect(end-4,-18,8,4)
 }
 ctx.strokeStyle=ink;ctx.lineWidth=2.5;ctx.lineJoin='round';
 ctx.beginPath();ctx.moveTo(-19,-60);ctx.lineTo(-3,-72);ctx.lineTo(-19,-84);ctx.stroke();
 ctx.fillStyle=ink;ctx.fillRect(-34,-85.5,30,3);ctx.restore()
}

// Fuselage and streamliner use tapered cross-sections rather than flat cards.
// Paint far to near along the vehicle axis, then the visible details.
function longDistance(ctx,x,y,angle,mode,color,coach=false,section=null){
 const aircraft=mode==='航空';
 const p=shell(ctx,x,y,angle,.43,section),{face,stroke,side,end}=p;
 const stations=aircraft?
  [[-151,2,53,3],[-88,19,43,18],[88,19,43,18],[117,15,42,15],[138,8,39,9],[145,2,39,3]]:
  coach?[[-202,22,29,24],[-195,26,29,27],[195,26,29,27],[202,22,29,24]]:
  [[-202,22,29,24],[-195,26,29,27],[100,26,29,27],[126,25,28,25],[163,22,21,17],[197,12,15,10],[203,4,15,6]];
 const wing=d=>{
  face([[-32,0,40],[33,d*6,37],[-77,d*109,40],[-98,d*109,42]],'#dce4db');
  face([[-77,d*109,40],[-98,d*109,42],[-100,d*113,54],[-91,d*111,51]],color);
  face([[-139,0,49],[-102,0,48],[-144,d*42,50],[-155,d*42,51]],'#77969c');
  stroke([[-20,51*d,30],[8,51*d,30]],ink,17);
  stroke([[-20,51*d,32],[4,51*d,32]],color,13);
  stroke([[-17,51*d,37],[4,51*d,37]],'#93ced0',3)
 };
 if(aircraft)wing(-side);
 else{
  p.shade(-198,192,24);
  p.box(-192,155,21,3,10,ink,'#738385')
 }
 const cross=([u,w,z,h],j)=>[u,Math.cos(j*tau/16)*w,z+Math.sin(j*tau/16)*h];
 const faces=[];
 for(let i=1;i<stations.length;i++)for(let j=0;j<16;j++){
  const a=stations[i-1],b=stations[i];
  const pts=[cross(a,j),cross(b,j),cross(b,j+1),cross(a,j+1)];
  const paint=j===0||j===7?'#749997':j===1||j===6?'#bcd3d0':j<8?'#fffae5':j===8||j===15?color:'#91b1b4';
  const depth=pts.reduce((s,[u,v,z])=>s+p.depth(u,v,z),0);
  faces.push({pts,paint,depth})
 }
 faces.sort((a,b)=>a.depth-b.depth);
 for(const part of faces)face(part.pts,part.paint,part.paint,.55);
 // Trace only the projected silhouette, keeping cross-section seams invisible.
 const points=stations.flatMap(s=>Array.from({length:16},(_,i)=>p.P(...cross(s,i))));
 points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const edge=list=>{
  const hull=[];
  for(const q of list){
   while(hull.length>1){
    const a=hull[hull.length-2],b=hull[hull.length-1];
    if((b[0]-a[0])*(q[1]-a[1])>(b[1]-a[1])*(q[0]-a[0]))break;
    hull.pop()
   }
   hull.push(q)
  }
  return hull
 };
 const hull=[...edge(points),...edge(points.reverse())];
 ctx.beginPath();for(const pt of hull)ctx.lineTo(...pt);
 ctx.closePath();ctx.lineWidth=1.9;ctx.strokeStyle=ink;ctx.stroke();
 const h=aircraft?44:34,w=side*(aircraft?19:26);
 if(p.visibleSide>.05){
  if(!aircraft)stroke([[-193,w,h],[coach?193:106,w,h]],ink,15);
  for(let i=aircraft?-87:-187;i<(coach?175:88);i+=aircraft?10:21){
   const width=aircraft?5:15;
   face([[i,w,h-5],[i+width,w,h-5],[i+width,w,h+5],[i,w,h+5]],aircraft?'#346074':'#7bbabc');
   stroke([[i+1,w,h+2],[i+width-1,w,h+2]],'#c2ede6',1)
  }
 }
 if(aircraft){
  face([[-136,0,52],[-153,0,97],[-133,0,97],[-91,0,58]],color);
  stroke([[-145,0,84],[-122,0,81]],'#ffbd48',5);
  wing(side)
 }
 if(!aircraft){
  for(const faceSide of [-side,side]){
   const vw=faceSide*26;
   for(const u of coach?[-165,-40,90,165]:[-150,-40,70]){
    face([[u-10,vw,7],[u+10,vw,7],[u+10,vw,44],[u-10,vw,44]],color,ink,.8);
    face([[u-8,vw,11],[u+8,vw,11],[u+8,vw,40],[u-8,vw,40]],'#8dc4c1',null);
    face([[u-9,vw,7],[u+9,vw,7],[u+9,vw,12],[u-9,vw,12]],'#efbd68',null);
   }
  }
 }
 if(coach){
  for(const u of [-165,165])stroke([[u-20,0,57],[u+20,0,57]],'#a2b4b1',6)
 }else if(end>0||p.visibleSide>.5){
  const windshield=aircraft?[[96,-15,52],[96,15,52],[125,12,46],[125,-12,46]]:
    [[119,-18,51],[119,18,51],[158,18,36],[158,-18,36]];
  face(windshield,'#265262');
  stroke([windshield[0],windshield[1]],'#8ac6c8',2);
  if(!aircraft)for(const d of [-1,1])stroke([[170,20*d,22],[187,14*d,20]],'#ffd673',4)
 }
 ctx.restore()
}
