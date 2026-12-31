// A passenger's eye is fixed to the selected seat. Rotate the measured
// aircraft into the scene for terrain, then use cabin coordinates for the
// wing and nacelle. A and B seats have different sides and sight lines.
import {metre as m} from './city2d-grid.js';
import {jet,jetSeat} from './city2d-rebuild-air-plane.js';
import {airfieldPoint,runway} from './city2d-rebuild-air-airfield.js';
import {airGap} from './city2d-rebuild-air-geometry.js';
import {terrainCell} from './city2d-rebuild-air-space.js';
import {ivory,gold,pine,type,dot,box,clamp,fade,poly} from './city2d-rebuild-air-art.js';

const pi=Math.PI;
function optics(plane,id,w,h){
  const [u,v]=jetSeat(id).point,side=Math.sign(v);
  const eye=[u,v,jet.floor+24];
  const yaw=Math.atan2(87*side,-57-u),pitch=-.155;
  const a=Math.cos(yaw),b=Math.sin(yaw),s=Math.sin(pitch),c=Math.cos(pitch);
  const sn=Math.sin(plane.heading),cs=Math.cos(plane.heading);
  const ct=Math.cos(plane.pitch),st=Math.sin(plane.pitch);
  const cb=Math.cos(plane.bank),sb=Math.sin(plane.bank);
  const optical=Math.max(.64*w,.76*h);
  const look=([x,y,z])=>{
    const l=x-eye[0],r=y-eye[1],up=z-eye[2];
    const forward=l*a+r*b;
    return [-l*b+r*a,s*forward-c*up,forward*c+up*s];
  };
  const project=([x,y,depth])=>[w/2+x*optical/depth,h*.49+y*optical/depth];
  const frame=(p,z)=>{
    const x=p[0]-plane.point[0],y=p[1]-plane.point[1],height=(z-plane.elevationM)*m;
    const f=cs*x+sn*y,r=cs*y-sn*x,h=ct*height-st*f;
    return [ct*f+st*height,cb*r-sb*h,sb*r+cb*h];
  };
  // Ground azimuth along the optical axis. Used only for the sampled
  // horizon, which never supplies an elevation to flight dispatch.
  const right=c*b*cb+s*sb,forward=c*a*ct-(s*cb-c*b*sb)*st;
  const angle=plane.heading+Math.atan2(right,forward);
  return {look,project,frame,angle,side,eye};
}
function picture(c,w,h,plane,id,field){
  const {look,project,frame,angle,side,eye}=optics(plane,id,w,h);
  const shape=(color,points,outline=false)=>{
    const body=points.map(look),visible=[];
    const near=.45;
    for(let i=0;i<body.length;i++){
      const p=body.at(i-1),q=body[i];
      if((p[2]>=near)!==(q[2]>=near)){
        const f=(near-p[2])/(q[2]-p[2]);
        visible.push(project(p.map((n,k)=>n+(q[k]-n)*f)));
      }
      if(q[2]>=near)visible.push(project(q));
    }
    if(visible.length<3)return;
    poly(c,color,...visible.flat());
    if(outline){c.strokeStyle=outline;c.lineWidth=.7;c.stroke()}
  };
  box(c,fade(c,0,0,0,h*.6,'#397fb2','#96c9d8','#f2e0bd'),0,0,w,h);
  const offset=((plane.heading+pi)/(2*pi)+.5)%1;
  const lightX=w*(.12+.7*offset);
  dot(c,'#fff7c43a',lightX,h*.155,h*.14);
  dot(c,'#fff6ce77',lightX,h*.155,h*.09);
  dot(c,'#fff7da',lightX,h*.155,h*.05);
  // Overlapping strips from the actual elevation grid, back to front.
  for(const [range,color] of [[70000,'#b1c8bc'],[35000,'#96b8a9'],[18000,'#779f8c'],
    [8500,'#65927a'],[4100,'#598a71'],[1900,'#538566']]){
    const ridge=[];
    for(let i=-17;i<=17;i++){
      const theta=angle+.064*i;
      const p=[plane.point[0]+range*m*Math.cos(theta),plane.point[1]+range*m*Math.sin(theta)];
      const q=look(frame(p,terrainCell(p)));
      if(q[2]>.5)ridge.push(project(q));
    }
    ridge.sort((a,b)=>a[0]-b[0]);
    if(ridge.length>2)poly(c,color,-w,2*h,...ridge.flat(),w*2,h*2);
  }
  if(airGap(plane.point,field.center)<10000){
    const pt=(u,v,z=0)=>frame(airfieldPoint(field,u,v),field.deckM+z);
    const band=(k,u,v,du,dv,z=0)=>shape(k,
      [pt(u,v,z),pt(u+du,v,z),pt(u+du,v+dv,z),pt(u,v+dv,z)]);
    const edge=field.lengthM/2;
    band('#aeb39e',-edge-36,-20,field.lengthM+72,79);
    band('#666d71',-edge,-12,field.lengthM,24,.02);
    for(const sign of [-1,1])band(ivory,-edge,sign*11.6,field.lengthM,.21,.03);
    for(let x=-edge+5;x<edge-5;x+=25)band('#f4f1dc',x,-.18,10,.36,.03);
    band('#858d89',-edge+8,runway.taxiM-5,field.lengthM-16,10,.03);
    band(gold,-edge+9,runway.taxiM-.09,field.lengthM-18,.18,.04);
    for(const d of field.doors){
      band('#6c8e82',d.x-10,31,20,15,.02);
      band(gold,d.x-10,39.93,20,.14,.03);
      shape('#355f65',[pt(d.x-6,48),pt(d.x+6,48),pt(d.x+6,48,3),pt(d.x-6,48,3)]);
      shape('#99c7be',[pt(d.x-5.8,48,1),pt(d.x+5.8,48,1),pt(d.x+5.8,48,2.7),pt(d.x-5.8,48,2.7)]);
    }
  }
  const port=(x,y,z)=>[x,y*side,z];
  // Same chord, span and sweep as the apron view.
  const wing=(k,...points)=>shape(k,points.map(p=>port(...p)));
  wing('#274c55',[31,11,19],[-92,113,26],[-101,113,26],[-82,20,19]);
  wing(fade(c,0,h*.43,0,h,'#fdfbea','#bad3c9','#88a5ad'),[29,12,19.15],[-92,112,26],
    [-100,112,26],[-81,20,19.15]);
  wing('#8ba6a6',[-67,21,19.4],[-94,105,25.7],[-99,105,25.7],[-80,21,19.4]);
  wing('#496670',[-69,21,19.55],[-95,106,25.8],[-94,105,25.8],[-68,21,19.55]);
  wing('#8ba6a6',[-33,63,23],[-87,63,23],[-86,62.6,23],[-32,62.6,23]);
  wing(pine,[-90,109,25.8],[-95,118,36],[-101,118,36],[-100,109,25.8]);
  wing(gold,[-93,115,32.5],[-94,116,33.8],[-101,116,33.8],[-101,115,32.5]);
  const light=look(port(-93,114,31));
  if(light[2]>0){
    const [x,y]=project(light);dot(c,side>0?'#99ffdf':'#ff7063',x,y,2.5);
  }
  // The engine body shares the nacelle envelope. Only exposed sectors
  // are painted. The visible end depends on the passenger's row.
  const near=eye[0]>-7?15:-29,far=near===15?-29:15;
  const ring=(x,i,r=8.5)=>port(x,51+r*Math.cos(i*pi/12),16+r*Math.sin(i*pi/12));
  const tones=['#1b484f','#235b61','#307278','#50908e','#78b5ac','#94c6bb'];
  for(let i=0;i<24;i++){
    const a=(i+.5)*pi/12;
    if((Math.abs(eye[1])-51)*Math.cos(a)+(eye[2]-16)*Math.sin(a)<=0)continue;
    const k=tones[clamp(Math.round(2.6+2.3*Math.sin(a)),0,5)];
    shape(k,[ring(far,i),ring(near,i),ring(near,i+1),ring(far,i+1)],k);
    shape('#edbf55',[ring(2,i),ring(5,i),ring(5,i+1),ring(2,i+1)]);
  }
  if(eye[0]>15||eye[0]<-29){
    for(const [r,k] of [[8.5,'#c5ded3'],[7,'#18404a'],[2,'#6f9993']])
      shape(k,Array.from({length:24},(_,i)=>ring(near,i,r)));
  }
}
export function drawWindow(c,{w,h,plane,site,id}){
  const width=Math.min(w-12,h*1.86),height=Math.min(h-10,width*1.40);
  if(!(width>20&&height>20))return;
  const x=(w-width)/2,y=(h-height)/2;
  box(c,fade(c,0,0,w,h,'#1a4651','#416766','#0d303c'),0,0,w,h);
  const r=Math.min(width,height)*.23;
  for(const [n,k] of [[8,'#829f99'],[5,'#b8c8bb'],[2,'#29464e']])
    box(c,k,x-n,y-n,width+n*2,height+n*2,r+n);
  c.save();
  try{
    c.translate(x,y);
    c.beginPath();c.roundRect(0,0,width,height,r);c.clip();
    picture(c,width,height,plane,id,site);
    poly(c,'#e6fff019',0,height*.38,0,height*.22,width*.64,0,width*.85,0);
    box(c,'#12333fe8',width/2-65,9,130,23,10);
    type(c,jetSeat(id).label+' · '+(id%2?'左侧舷窗':'右侧舷窗'),width/2,20,11,ivory);
  }finally{c.restore()}
}
