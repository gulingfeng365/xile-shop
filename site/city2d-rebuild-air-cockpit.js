// World-space forward view. Project the measured strip, shoulders, centre
// marks and gate lead-ins through the actual crew member's pilot station.
// Aircraft attitude moves the horizon; the dashboard stays fixed.
import {metre as m} from './city2d-grid.js';
import {terrainCell,compass,offsetM} from './city2d-rebuild-air-space.js';
import {airfieldPoint,runway,runwayEnds} from './city2d-rebuild-air-airfield.js';
import {jetPoint,jetSeat} from './city2d-rebuild-air-plane.js';
import {ink,ivory,pine,jade,gold,orange,storm,clamp,box,dot,line,poly,arc,type,fade} from './city2d-rebuild-air-art.js';

const pi=Math.PI;
const metric=n=>String(Math.round(n));
export function drawFlightScene(c,{w,h,field,plane,role,view,overlay}){
  const a=view?.heading??plane.heading,sn=Math.sin(a),cs=Math.cos(a);
  const pitch=view?.pitch??plane.pitch,s=Math.sin(pitch),f=Math.cos(pitch);
  const seat=jetSeat(role)?.point??[79,0];
  const [x,y]=view?.point??jetPoint(plane,seat);
  const eye=view?.elevationM??plane.elevationM+2.03;
  const scale=view?.scale??Math.max(w*.76,h*.85);
  const origin=view?.origin??h*.38;
  const horizon=origin+scale*Math.tan(pitch);
  const world=([px,py],elevationM)=>{
    const dx=(px-x)/m,dy=(py-y)/m,dz=elevationM-eye;
    const along=cs*dx+sn*dy;
    return [cs*dy-sn*dx,s*along-f*dz,f*along+s*dz];
  };
  const depth=(u,v,z)=>world(airfieldPoint(field,u,v),field.deckM+z);
  const screen=([u,v,d])=>[u*scale/d,origin+v*scale/d];
  const paint=(color,points)=>{
    const body=points.map(([u,v,z=0])=>depth(u,v,z)),projected=[];
    const near=1.8;
    for(let i=0;i<body.length;i++){
      const p=body.at(i-1),q=body[i];
      if((p[2]>=near)!==(q[2]>=near)){
        const t=(near-p[2])/(q[2]-p[2]);
        projected.push(screen(p.map((n,j)=>n+(q[j]-n)*t)));
      }
      if(q[2]>=near)projected.push(screen(q));
    }
    if(projected.length<3)return;
    c.beginPath();c.moveTo(...projected[0]);
    for(let i=1;i<projected.length;i++)c.lineTo(...projected[i]);
    c.closePath();c.fillStyle=color;c.fill();
  };
  const mark=(color,u,v,du,dv,z=0)=>paint(color,[[u,v,z],[u+du,v,z],[u+du,v+dv,z],[u,v+dv,z]]);
  const lamp=(u,v,color)=>{
    const p=depth(u,v,.15);
    if(p[2]<2||p[2]>1100)return;
    const [l,t]=screen(p),r=clamp(scale*.075/p[2],.6,4);
    dot(c,color+'44',l,t,r*2.3);dot(c,color,l,t,r);
  };
  function sky(){
    const span=Math.hypot(w,h),low=clamp(horizon,-h*.45,1.4*h);
    box(c,fade(c,0,-h*.13,0,low+h*.1,'#3e89bd','#94cfde','#f6e6c7'),-span,-span,2*span,3*span);
    const sun=-Math.min(w*.31,scale*.48),sunY=horizon-.21*scale;
    dot(c,'#ffefad32',sun,sunY,scale*.108);
    dot(c,'#ffe5a98c',sun,sunY,scale*.067);dot(c,'#fff7cf',sun,sunY,scale*.044);
    for(let i=0;i<8;i++){
      const stride=w*.27,offset=(a*scale*.18+plane.distanceM*.003)%(stride*7);
      const px=-w*.85+((stride*i+offset+stride*14)%(stride*7));
      const py=horizon-scale*(.06+.06*(i%4));
      dot(c,'#f8f8e568',px,py,w*.070,w*.009);
      dot(c,'#ffffff60',px+w*.03,py-w*.005,w*.031,w*.011);
    }
    // Far and near ridge samples from the same national elevation grid.
    for(const [range,color] of [[36000,'#8cb6ad'],[15000,'#6b998b'],[7200,'#628d75']]){
      c.beginPath();c.moveTo(-span,2*h);
      for(let k=-24;k<=24;k++){
        const l=k*span/24,ray=a+Math.atan(l/scale);
        const location=offsetM([x,y],ray,range);
        const relief=terrainCell(location);
        const ahead=range*Math.cos(ray-a);
        const v=origin+scale*(s*ahead-f*(relief-eye))/Math.max(1,f*ahead+s*(relief-eye));
        c.lineTo(l,v);
      }
      c.lineTo(span,2*h);c.closePath();c.fillStyle=color;c.fill();
    }
    // A few broad land bands give motion cues without creating any
    // synthetic buildings, streets, stops or live ground participants.
    const z=terrainCell([x,y])-field.deckM;
    for(let j=-3;j<=3;j++)for(let k=-3;k<=3;k++){
      const tint=['#91aa7944','#ced28833','#43776944'][Math.abs(j*5+k)%3];
      mark(tint,925*j-462,690*k-345,918,686,z);
    }
  }
  function pavement(){
    const half=field.lengthM/2,strip=runway.widthM/2;
    const {start,end}=runwayEnds(field);
    mark('#949d84',-half-36,-20,field.lengthM+72,79);
    mark('#c5bd9f',-half+5,15.5,field.lengthM-10,43.5);
    mark('#737b76',start-17,16.5,end-start+34,11);
    for(const u of [start-17,end-5])mark('#737b76',u,0,22,23);
    mark('#f7c75d',start,21.86,end-start,.28);
    for(const gate of field.doors){
      mark('#a7ae9d',gate.x-13,29,26,19);
      mark('#e1c475',gate.x-.1,22,.2,18);
      mark('#f1f1d6',gate.x-8,36,16,.15);
      mark('#f1f1d6',gate.x-6,43,12,.15);
      mark('#8d6457',gate.x-16,48,32,1);
    }
    mark('#bbc6ab',-half,-15,field.lengthM,30);
    mark('#535f67',-half,-strip,field.lengthM,2*strip);
    mark('#687175',-half,-8,field.lengthM,16);
    for(const v of [-2.4,2.0])mark('#566064',-half,v,field.lengthM,.45);
    for(const side of [-1,1]){
      mark('#fffae6',-half,side*(strip-.7)-.18,field.lengthM,.36);
      for(let k=0;k<7;k++)mark('#fff6d7',side<0?-half+7:half-29,-9.5+k*3,22,1.32);
      for(const u of [-half+86,half-105])mark('#fef8e8',u,side*6.5-1.2,19,2.4);
      for(let u=-half;u<=half;u+=32)lamp(u,side*(strip+.35),'#ffe8a5');
    }
    for(let x=-half+37;x<half-44;x+=28)mark('#ffffeb',x,-.28,14,.56);
    for(let v=-10;v<=10;v+=2){
      lamp(-half,v,'#8ffbb8');lamp(half,v,'#ff7c61');
    }
    if(plane.airborne){
      const tint=clamp((plane.elevationM-field.deckM)/3000,0,.4);
      if(tint>0){c.save();c.globalAlpha=tint;box(c,'#a4d1e7',-w,-h,2*w,3*h);c.restore()}
    }
  }
  c.save();c.translate(w/2,h/2);c.rotate(-(view?.bank??plane.bank));c.translate(0,-h/2);
  sky();
  if(Math.hypot(x-field.center[0],y-field.center[1])<8500*m)pavement();
  overlay?.({world,screen,scale,origin});
  c.restore();
}

function horizonDial(c,x,y,r,plane){
  c.save();c.translate(x,y);
  dot(c,storm,0,0,r+4);dot(c,'#71989b',0,0,r+2);
  c.beginPath();c.arc(0,0,r,0,2*pi);c.clip();
  c.rotate(-plane.bank);
  const horizon=clamp(plane.pitch*2.6*r,-r,r);
  box(c,'#4698bc',-2*r,-2*r,4*r,4*r);
  box(c,'#b37b51',-2*r,horizon,4*r,2*r);
  line(c,ivory,1.15,-r,horizon,r,horizon);
  for(let k=-3;k<=3;k++){
    if(k===0)continue;
    const yy=horizon+k*r*.24,l=k%2?r*.15:r*.27;
    line(c,'#ffffffad',.8,-l,yy,l,yy);
  }
  c.restore();
  arc(c,'#a5d8cb',1,x,y,r,pi*1.17,pi*1.83);
  line(c,gold,2.5,x-r*.68,y,x-r*.25,y,x-r*.12,y+r*.14);
  line(c,gold,2.5,x+r*.68,y,x+r*.25,y,x+r*.12,y+r*.14);
  dot(c,ivory,x,y,1.7);
}

function dials(c,w,h,plane,field,trim){
  const narrow=w<510||h<270;
  const depth=clamp(Math.min(h*.25,w*.17),narrow?39:56,95),y=h-depth;
  const mx=w/2,r=depth*.34;
  const digits=narrow?13:clamp(depth*.27,16,24);
  const width=Math.min(w*.465,depth*3.6),pitch=width/4;
  const center=y+depth*.50;
  const heading=String(compass(plane.heading)).padStart(3,'0')+'°';
  const altitude=plane.elevationM-field.deckM;
  const frame=fade(c,0,y-9,0,h,'#556566','#18363e','#102931');
  poly(c,'#253b40',0,h,0,0,w*.029,0,w*.106,y,mx-width*.71,y-8,mx,y-15,
    mx+width*.71,y-8,w*.894,y,w*.971,0,w,0,w,h);
  poly(c,frame,0,h,0,y+5,w*.11,y-4,mx,y-17,w*.89,y-4,w,y+5,w,h);
  box(c,'#0d252e',mx-width,y,width*2,depth*.93,9);
  const fields=[['空速 m/s',String(Math.round(plane.speedMps))],['航向',heading],
    [altitude>900?'标高 m':'距场面 m',metric(altitude>900?plane.elevationM:altitude)],
    ['升降 m/s',(plane.verticalMps>0?'+':'')+(plane.verticalMps??0).toFixed(1)]];
  for(let i=0;i<4;i++){
    const x=mx+(i<2?-1:1)*(i===1||i===2?1:2.77)*pitch;
    const cell=pitch*1.48;
    box(c,'#163943',x-cell/2,center-depth*.36,cell,depth*.68,5);
    type(c,fields[i][0],x,center-depth*.18,narrow?9:12,mist,'center',cell-5);
    type(c,fields[i][1],x,center+depth*.08,digits,i===0?gold:ivory,'center',cell-5);
  }
  horizonDial(c,mx,center,r,plane);
  const side=clamp(depth*.3,11,22);
  if(w>480&&h>230){
    const x=mx-width+11;
    box(c,'#173436e6',x,y-32,side*4.1,22,5);
    for(let k=0;k<3;k++)dot(c,plane.gear>=.999?jade:plane.gear<=.001?'#64817c':gold,x+7+k*7,y-21,2.4);
    type(c,plane.gear>=.999?'放轮':plane.gear<=.001?'收轮':'过渡',x+29,y-21,10,ivory,'left',side*4-30);
    type(c,'RWY '+field.designator,mx+width-6,y-19,12,ivory,'right',95);
  }
  if(trim&&h>135){
    const a=plane.lateralM??trim.y,b=plane.highM??trim.z;
    const pad=Math.min(48,w*.105,(h-depth)*.25),cy=(h-depth)*.45;
    for(let i=-3;i<4;i++){
      dot(c,'#183f44af',mx+i*pad/3,cy,2);dot(c,'#183f44af',mx,cy+i*pad/3,2);
    }
    line(c,ivory,1.3,mx-pad,cy,mx+pad,cy);line(c,ivory,1.3,mx,cy-pad,mx,cy+pad);
    const marker=(u,v,color)=>{
      const x=mx+clamp(u/8,-1,1)*pad,y=cy-clamp(v/8,-1,1)*pad;
      line(c,ink,5,x-7,y,x+7,y);line(c,color,2.5,x-7,y,x+7,y);dot(c,ink,x,y,4.5);dot(c,color,x,y,3);
    };
    marker(a,b,gold);marker(trim.y+trim.steer,trim.z+trim.pitch,jade);
    type(c,'目标',mx,cy+pad+11,10,ivory);
  }
}

const mist='#a9d6cf';
export function drawCockpit(c,{w,h,field,plane,role,trim,overlay}){
  c.save();c.beginPath();c.rect(0,0,w,h);c.clip();
  drawFlightScene(c,{w,h,field,plane,role,overlay});
  dials(c,w,h,plane,field,trim);
  c.restore();
}
