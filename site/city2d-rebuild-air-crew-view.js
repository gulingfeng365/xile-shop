import {metre as m} from './city2d-grid.js';
import {airfieldFrame,runway,runwayEnds} from './city2d-rebuild-air-airfield.js';
import {jetSeat} from './city2d-rebuild-air-plane.js';
import {drawJet} from './city2d-rebuild-air-jet-art.js';
import {ink,ivory,pine,jade,gold,orange,storm,mist,clamp,box,dot,line,poly,arc,type,fade,pilotFigure} from './city2d-rebuild-air-art.js';

function apronTiles(c,site,gate,scale){
  const half=site.lengthM/2,r=runway.widthM/2;
  const slab=(color,x,y,w,h)=>box(c,color,x,y,w,h);
  slab('#a9b2a6',-half-36,-20,site.lengthM+72,79);
  const [left,right]=[Math.max(-half,gate.x-65),Math.min(half,gate.x+65)];
  for(let x=Math.floor(left/4)*4;x<right;x+=4){
    line(c,'#869994',.045,x,0,x,56);
    for(let y=26;y<56;y+=4)line(c,'#8a9e98',.055,x,y,x+4,y);
  }
  slab('#535f64',-half,-r,site.lengthM,r*2);
  for(const sign of [-1,1])slab('#f6efe0',-half,sign*(r-.85),site.lengthM,.18);
  for(let x=Math.floor(left/14)*14;x<right;x+=14)slab('#fff5d8',x,-.18,7,.36);
  slab('#65777a',-half+12,16,site.lengthM-24,12);
  slab(gold,-half+14,21.93,site.lengthM-28,.14);
  slab('#536b68',-half+16,47.5,site.lengthM-32,11.5);
  slab('#d7dcc3',-half+16,48.5,site.lengthM-32,10.5);
  for(const d of site.doors){
    if(d.x<left-15||d.x>right+15)continue;
    const x=d.x;
    slab('#bfc2af',x-11,30,22,17);
    slab(d===gate?'#618782':'#7f9790',x-10,31,20,15);
    for(const sign of [-1,1]){
      const y=sign<0?30.45:46.55;
      line(c,ivory,.11,x-8,y,x+8,y);
      line(c,ivory,.12,x+10.5*sign,33,x+10.5*sign,44);
    }
    line(c,gold,.15,x-18,40,x+18,40);
    line(c,gold,.14,x-6.1,38,x-6.1,42);
    for(let i=0;i<7;i++)slab(i%2?ink:gold,x-10+i*.44,46,.44,.4);
    for(let i=0;i<7;i++)slab(i%2?ink:gold,x+7+i*.44,46,.44,.4);
    for(let i=0;i<8;i++)slab('#e6edce',x-3,43.2+i*.68,1.5,.32);
    slab('#326660',x-6.3,48,8.1,3.2);
    type(c,'G '+d.code,x-2.25,49.55,1.65,ivory,'center',6);
    for(const sign of [-1,1])for(const row of [36,43]){
      const u=x+8.3*sign;
      dot(c,'#16393c60',u+.1,row+.15,.24);
      dot(c,orange,u,row,.19);dot(c,ivory,u,row,.105);
    }
    if(d===gate){
      const rect=(k,x,y,w,h)=>box(c,k,x,y,w,h,.14);
      for(const u of [x+4.8,x+7.45]){
        rect('#163d454a',u+.14,45.17,2.1,1.1);
        rect(ink,u,45,2.1,1.1);rect(ivory,u+.07,45.07,1.95,.96);
        for(let i=0;i<3;i++)rect(['#527080','#b27754','#d6b052'][i],u+.15+i*.61,45.2,.52,.7);
      }
      type(c,d.service,x,32.7,.95,mist,'center',8);
      type(c,'停机位',x,34.25,.65,ivory,'center',6);
    }
  }
}
export function drawApron(c,{w,h,site,gate,plane,position,frame}){
  const [px,py]=airfieldFrame(site,plane.point);
  const [u,v]=airfieldFrame(site,position?.point??gate.gate);
  const scale=clamp(Math.min(w/28,h/23),3,29);
  const aimX=position?gate.x:clamp(px,-site.lengthM/2+5,site.lengthM/2-5);
  const aimY=position?42:py;
  const centerX=w/2-aimX*scale,centerY=h/2-aimY*scale;
  const heading=Math.atan2(Math.sin(plane.heading)*site.side,Math.cos(plane.heading)*site.sign);
  box(c,fade(c,0,0,w,h,'#9cb689','#517573'),0,0,w,h);
  c.save();c.translate(centerX,centerY);c.scale(scale,scale);
  apronTiles(c,site,gate,scale);
  c.restore();
  if(position){
    const x=centerX+u*scale,y=centerY+v*scale;
    dot(c,'#1b534d77',x,y,scale*.64,scale*.26);
    arc(c,gold,2,x,y,scale*.7);
    const step=frame.pose.remainingMs?frame.nowMs*.011:0;
    pilotFigure(c,frame,x,y,Math.max(.5,scale/21),step);
  }
  drawJet(c,{x:centerX+px*scale,y:centerY+py*scale,heading,scale:scale/m,service:gate.service,
    shadow:Math.max(3,scale*.33)});
}

function occupant(c,x,y,r,shirt){
  dot(c,'#05262f88',x+.1*r,y+.2*r,r*1.14,r*.84);
  dot(c,shirt,x,y,r*1.2,r*.77);
  dot(c,'#172e39',x,y,r*.71);
  dot(c,'#ecc397',x+r*.07,y+r*.12,r*.52);
  dot(c,'#254355',x,y-r*.13,r*.58);
  box(c,ivory,x-r*.58,y+r*.12,r*1.16,r*.18,r*.09);
}
export function drawCabin(c,{w,h,plane,position,attention,seat,site,gate,frame}){
  const vertical=h>w*1.06;
  const wide=vertical?h:w,narrow=vertical?w:h;
  const scale=Math.max(.35,Math.min(wide/217,narrow/113,5.4));
  const x=w/2,y=h/2,rotate=vertical?-Math.PI/2:0;
  box(c,fade(c,0,0,w,h,'#274957','#11353d','#184a4c'),0,0,w,h);
  for(let k=-9;k<=9;k++)line(c,'#e1f9d710',1,x+k*45,0,x+k*45-80,h);
  const origin=([u,v])=>vertical?[x+v*scale,y-u*scale]:[x+u*scale,y+v*scale];
  c.save();c.globalAlpha=.18;
  arc(c,'#76bfad',1,x,y,scale*67);arc(c,'#76bfad',1,x,y,scale*105);
  c.restore();
  drawJet(c,{x,y,heading:rotate,scale,shadow:5,cutaway:true,selected:seat,attention,
    doorSide:plane.phase==='parked'?-site.sign*site.side:0});
  // The view is oriented independently of the aircraft's actual world
  // heading. Only local seat and aisle coordinates determine occupancy.
  const [u,v]=origin(position?.local??jetSeat(seat).point);
  if(attention){
    const [a,b]=origin(jetSeat(attention).point);
    arc(c,orange,2,a,b,scale*7);arc(c,gold,1,a,b,scale*8);
  }
  const r=clamp(4*scale,4,21);
  arc(c,jade,2,u,v,r*1.45);
  occupant(c,u,v,r,frame.shirt??'#d67754');
  function tag(text,anchor,sign,shift=0,accent=false){
    const [a,b]=origin(anchor);
    const offset=(Math.min(narrow*.39,scale*37)+shift)*sign;
    const dx=vertical?offset:0,dy=vertical?0:offset;
    const x0=clamp(a+dx,31,w-31),y0=clamp(b+dy,11,h-11);
    const color=accent?gold:mist;
    line(c,'#c6eee095',1.2,a,b,x0,y0);dot(c,color,a,b,2.3);
    const width=Math.min(69,text.length*12+16,Math.max(28,Math.min(wide,narrow)*.23));
    box(c,storm,x0-width/2,y0-10,width,20,6);
    type(c,text,x0,y0,11,color,'center',width-8);
  }
  if(narrow>110&&wide>240){
    tag('乘务席',[-68,-17],-1,0,seat==='cabin');
    tag('驾驶舱',[79,-17],-1);
    tag('舱门',[54,17],1);
    const target=attention??(typeof seat==='number'?seat:null);
    if(target){
      const q=jetSeat(target);
      tag(q.label+' 座',[q.point[0],17],1,0,true);
    }else tag('客舱',[-14,17],1);
  }
}
