// Side elevations are a view of the sampled visit. They never allocate a
// vehicle, move a foot, change the clock or open an unscheduled door.
import {figure} from './city2d-art.js';
import {crown} from './city2d-avatar.js';
import {stationEntry} from './city2d-rebuild-link-visit.js';
import {clamp01} from './city2d-rebuild-link-motion.js';
import {busFleet} from './city2d-rebuild-link-bus.js';
import {connectionInfo,drawConnection} from './city2d-rebuild-link-connection.js';
import {drawSurfaceDisplay} from './city2d-rebuild-link-surface-view.js';
import {drawRailCrossing,drawRailDisplay} from './city2d-rebuild-link-rail-view.js';
import {drawLinkPlan,linkPlanSections} from './city2d-rebuild-link-plan.js';

const ink='#10373b',deep='#0b2e34',paper='#fffae9',mint='#8fe2c8',gold='#ffd071';
const face='"Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif';
const hues={hsr:'#126aab',rail:'#287653',tram:'#b34324',bus:'#14755f',rural:'#875026',ferry:'#1b839a',metro:'#136c8c',interchange:'#127984'};
const modes={rail:'铁路',hsr:'高铁',bus:'公交',tram:'电车',ferry:'渡轮'};
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/24;
const metres=d=>d>=1000?(d/1000).toFixed(2)+' 公里':Math.ceil(d)+' 米';
export function duration(ms){
  if(!Number.isFinite(ms))return '待核对';
  const s=Math.ceil(Math.max(0,ms)/1000);
  if(s<60)return s+' 秒';
  if(s>=3600)return Math.floor(s/3600)+' 小时 '+Math.floor(s/60)%60+' 分';
  return Math.floor(s/60)+' 分 '+String(s%60).padStart(2,'0')+' 秒';
}
export const stationTitle=s=>(s.source==='rural'?'乡村小巴':modes[s.kind])+' · '+s.name+(s.canStart?' · 在此':s.lowerM!=null?' · 直线 '+metres(s.lowerM):'');
const busRevision=r=>r.tramPriority==='clock'?'错峰':r.tramPriority==='road'?'绕行错峰':'绕行';
export const serviceTitle=l=>l.mode==='bus'?(l.source==='rural'?'乡村小巴 · ':'')+l.name+(l.shortTurn?' · 区间':l.retiming?' · '+busRevision(l.retiming):''):l.mode==='rail'?'普铁 '+l.service:
  l.mode==='hsr'?'高铁 '+l.service:l.service;

function rect(c,x,y,w,h,fill,r=0){
  if(!(w>0&&h>0))return;
  c.fillStyle=fill;
  if(!r){c.fillRect(x,y,w,h);return}
  c.beginPath();c.roundRect(x,y,w,h,Math.min(r,w/2,h/2));c.fill();
}
function poly(c,fill,...pts){
  c.fillStyle=fill;c.beginPath();
  c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  c.closePath();c.fill();
}
function line(c,x,y,u,v,color,size=1){
  c.strokeStyle=color;c.lineWidth=size;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function dot(c,x,y,r,color,h=r){
  c.beginPath();c.ellipse(x,y,r,h,0,0,Math.PI*2);c.fillStyle=color;c.fill();
}
function gradient(c,y,h,...colors){
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function text(c,msg,x,y,size,color,width,align='left',weight=700){
  if(!msg||width<1)return;
  c.font=weight+' '+size+'px '+face;c.textAlign=align;c.textBaseline='middle';
  c.fillStyle=color;c.fillText(String(msg),x,y,width);
}
function clipped(c,x,y,w,h,fn){
  c.save();c.translate(x,y);
  c.beginPath();c.rect(0,0,w,h);c.clip();
  try{fn(w,h)}finally{c.restore()}
}
function player(c,v,x,y,height,phase,dir){
  const avatar=v.appearance?.avatar;
  const scale=height/Math.max(crown(avatar),18);
  const prev={flat:c.flatOrbit,orbit:c.orbit},hasFlat=Object.hasOwn(c,'flatOrbit'),hasOrbit=Object.hasOwn(c,'orbit');
  dot(c,x,y+1,height*.24,'#15383a55',height*.045);
  c.save();
  try{
    c.translate(x,y);c.scale(scale,scale);c.flatOrbit=true;c.orbit=0;
    if(v.avatar)v.avatar(c,{x:0,y:0},phase,dir);
    else figure(c,0,0,v.appearance?.shirt??'#2468b6',phase,false,dir,{avatar});
  }finally{
    if(hasFlat)c.flatOrbit=prev.flat;else delete c.flatOrbit;
    if(hasOrbit)c.orbit=prev.orbit;else delete c.orbit;
    c.restore();
  }
  const cy=y-height-8;
  poly(c,ink,x-7,cy-6,x+7,cy-6,x,cy+3);
  poly(c,gold,x-5,cy-5,x+5,cy-5,x,cy+1);
}
function city(c,w,h,along=0){
  rect(c,0,0,w,h,gradient(c,0,h,'#9dd3e4','#fce8bf','#e8bd8c'));
  dot(c,w*.79,h*.26,Math.min(24,h*.11),'#fff5bc');
  for(let layer=0;layer<2;layer++){
    const pitch=layer?52:83,shift=(along*(layer?.32:.1))%pitch,offset=Math.floor(along*(layer?.32:.1)/pitch);
    for(let i=-2;i<w/pitch+2;i++){
      const k=(i+offset)%17,n=Math.abs((k*23+3)%13);
      const x=i*pitch-shift,top=h*(.27+layer*.18+n*.015);
      const color=layer?n%3===0?'#7d9fa0':n%3===1?'#8fada8':'#8da3a5':'#9ebfc0';
      rect(c,x,top,pitch-6,h,color);
      rect(c,x+4,top-4,pitch*.47,4,color);
      if(n>7)line(c,x+13,top-12,x+13,top,color,2);
      if(layer){
        for(let yy=top+8;yy<h;yy+=13)for(let j=0;j<4;j++)
          rect(c,x+5+j*10,yy,5,6,(n+j)%5===0?'#f9e0aa':'#bfd1c9');
      }
    }
  }
  for(let i=-1;i<w/74+2;i++){
    const x=i*74-along*.55%74,y=h*.78;
    rect(c,x-2,y,4,h*.22,'#63674f');
    dot(c,x,y,18,'#316d5d',22);dot(c,x+6,y-6,11,'#548b66',14);
  }
}

function feederIcon(c,x,y){
  dot(c,x,y,12,paper);dot(c,x,y,10,hues.rural);
  rect(c,x-6,y-7,12,12,paper,2);rect(c,x-5,y-5,10,5,hues.rural,1);
  for(const d of [-1,1]){
    dot(c,x+d*3.8,y+2,1.3,hues.rural);
    rect(c,x+d*4.2-1.2,y+4,2.4,3,paper,.6);
  }
}
function blueprint(c,v,w,h){
  const point=v.point,metro=v.interchange;
  const picked=v.page==='interchange'?{point:metro.leg.points.at(-1),name:metro.station,kind:'interchange'}:v.choice;
  const list=v.survey?.stations??[];
  const route=v.path?.leg?.points??(v.page==='interchange'?metro.leg.points:null);
  const targets=picked?[point,picked.point,...route??[]]:[point,...list.map(q=>q.point)];
  let l=Math.min(...targets.map(p=>p[0])),r=Math.max(...targets.map(p=>p[0]));
  let top=Math.min(...targets.map(p=>p[1])),bottom=Math.max(...targets.map(p=>p[1]));
  const sx=Math.max(24*125,r-l),sy=Math.max(24*80,bottom-top);
  const scale=Math.min((w-92)/sx,(h-54)/sy);
  const xy=p=>[w/2+(p[0]-(l+r)/2)*scale,h/2+(p[1]-(top+bottom)/2)*scale];
  rect(c,0,0,w,h,'#e8f1dd');
  const grid=10**Math.floor(Math.log10(135/(24*scale)))*24*scale;
  for(let i=0;i<w;i+=grid)line(c,i,0,i,h,'#d0decf');
  for(let j=0;j<h;j+=grid)line(c,0,j,w,j,'#d0decf');
  const [x,y]=xy(point);
  if(route){
    for(const [color,thick] of [['#fffef6',8],['#22786a',4]]){
      c.strokeStyle=color;c.lineWidth=thick;c.lineJoin='round';c.beginPath();c.moveTo(x,y);
      for(const p of route)c.lineTo(...xy(p));
      c.stroke();
    }
  }
  for(const row of list){
    if(row.siteId===picked?.siteId)continue;
    const [u,z]=xy(row.point);
    if(Math.hypot(x-u,y-z)<18)continue;
    if(row.source==='rural')feederIcon(c,u,z);
    else{dot(c,u,z,5,paper);dot(c,u,z,3,hues[row.kind])}
  }
  if(picked){
    const [u,z]=xy(picked.point),rural=picked.source==='rural',color=hues[rural?'rural':picked.kind];
    if(Math.hypot(u-x,z-y)>18){
      if(rural)feederIcon(c,u,z);
      else{dot(c,u,z,10,paper);dot(c,u,z,7,color)}
    }
    const width=clamp(picked.name.length*14+30,94,w*.5),cx=clamp(u,width/2+9,w-width/2-9);
    const cy=z>h*.47?z-32:z+32;
    rect(c,cx-width/2,cy-14,width,28,color,10);
    text(c,picked.name,cx,cy,13,paper,width-16,'center');
  }
  dot(c,x,y,20,'#1a796a24');dot(c,x,y,10,paper);dot(c,x,y,7,ink);
  const level=10**Math.floor(Math.log10(w*.22/scale/24)),bar=level*scale*24;
  rect(c,12,h-31,bar+40,23,'#f8fff2db',6);
  line(c,20,h-12,20+bar,h-12,ink,2);
  text(c,metres(level),20,h-23,10,ink,bar+26);
  text(c,'北 ↑',w-11,14,11,ink,45,'right');
  text(c,'● 当前位置',w-12,h-14,12,ink,w*.44,'right');
}

// Unfold a surveyed walk by horizontal length, keeping each lift shaft
// vertical. Time on a lift includes opening and closing at the landings.
function accessView(c,v,w,h){
  const {leg,visit}=v.model,p=v.pose;
  const forward=p.stage==='enter'||!!p.finishingLift,back=!!p.cancelled;
  const way=forward||back?stationEntry(leg,visit):leg.destination.access;
  const rise=Math.max(0,...way.nodes.map(n=>n[2]??0));
  const length=way.nodes.reduce((n,q,i)=>n+(i?gap(way.nodes[i-1],q):0),0);
  const margin=clamp(w*.08,24,78),unit=(w-margin*2)/Math.max(1,length);
  const base=h*.79,lift=rise?h*.38/rise:0;
  const personHeight=clamp(h*.25,23,54);
  const fraction=forward?p.progress:1-p.progress;
  const t=way.durationMs*clamp01(fraction);
  city(c,w,base);
  rect(c,0,base,w,h-base,'#e5d7b5');
  rect(c,0,base,w,8,'#9f9c84');
  const nodes=[];
  let d=0;
  for(const [i,q] of way.nodes.entries()){
    if(i)d+=gap(way.nodes[i-1],q);
    nodes.push([margin+d*unit,base-lift*(q[2]??0)]);
  }
  let px=margin;
  for(let i=0;i<way.spans.length;i++){
    const [x,y]=nodes[i],[u,z]=nodes[i+1],s=way.spans[i];
    const f=clamp01((t-s.start)/s.elapsed);
    px+=(u-x)*f;
    if(s.vertical){
      const a=Math.min(y,z),b=Math.max(y,z);
      rect(c,x-17,a-46,34,b-a+53,'#254c51',3);
      rect(c,x-14,a-40,28,b-a+38,'#5d878a');
      const cy=y+(z-y)*f;
      rect(c,x-13,cy-personHeight-4,26,personHeight+5,'#dac896');
      rect(c,x-10,cy-personHeight,20,personHeight,'#c6e5dd');
      line(c,x,cy-personHeight,x,cy,'#668283');
      for(const dx of [-16,16])line(c,x+dx,a-44,x+dx,b,'#92b6b6',2);
      continue;
    }
    if(y!==base||z!==base){
      line(c,x,y+3,u,z+3,ink,8);
      line(c,x,y,u,z,'#fff1c1',4);
      line(c,x,y-13,u,z-13,'#4a7171',2);
      for(let k=x;k<u;k+=16){
        const q=y+(z-y)*(k-x)/(u-x);
        line(c,k,q,k,q-13,'#537775',2);
      }
    }else{
      line(c,x,y-1,u,z-1,ink,4);
      for(let k=x+3;k<u;k+=14)rect(c,k,base+4,7,3,'#fff8dd');
    }
    if(u-x>120&&y===z&&y<base){
      for(const k of [x+(u-x)*.28,x+(u-x)*.72]){
        rect(c,k-4,y+5,8,base-y,'#576b66');
        line(c,k-18,y+6,k,y+28,'#576b66',3);line(c,k+18,y+6,k,y+28,'#576b66',3);
      }
    }
  }
  player(c,v,px,base-lift*p.heightM-2,personHeight,p.vertical?0:2*Math.sin(v.motion/150),forward?1:-1);
  const a=leg.mode==='tram'?'站牌':leg.mode==='bus'?'站点':'进站口';
  text(c,a,margin,h*.93,12,ink,w*.26,'center');
  text(c,'站台',w-margin,h*.93,12,ink,w*.26,'center');
  text(c,metres(way.distanceM)+' · 步行剖面',w/2,h*.93,12,ink,w*.46,'center');
}

function wheel(c,x,y,r,phase){
  dot(c,x,y,r,'#263137');dot(c,x,y,r*.62,'#749096');dot(c,x,y,r*.25,ink);
  for(let j=0;j<5;j++){
    const a=phase+j*Math.PI*2/5;
    dot(c,x+Math.cos(a)*r*.44,y+Math.sin(a)*r*.44,r*.09,paper);
  }
}
function body(c,{mode,color,doors,inside,title,phase}){
  const bus=mode==='bus',tram=mode==='tram',fast=mode==='hsr';
  const w=bus?264:tram?230:520,x=bus?-176:-w/2;
  const band=fast?'#0f5ea0':color;
  rect(c,x+5,-8,w-10,14,'#2c3b3c',4);
  const bogies=bus?[x+56,x+w-46]:[x+41,x+65,x+w-65,x+w-41];
  for(const n of bogies)wheel(c,n,0,bus?15:9,phase);
  rect(c,x,-99,w,91,gradient(c,-99,91,'#fffeef','#ece9d7','#b0bdb3'),bus?12:9);
  rect(c,x+10,-104,w-20,8,'#eef0dd',4);
  if(!bus){
    rect(c,x+48,-110,51,8,'#788d90',3);
    rect(c,x+w-103,-110,51,8,'#788d90',3);
    for(let i=0;i<5;i++)line(c,x+56+i*7,-108,x+56+i*7,-104,'#bcd0cc',2);
  }
  rect(c,x+2,-87,w-4,42,fast?'#163f5a':'#132e3a',5);
  const windows=inside?'#c8e0d1':gradient(c,-82,30,'#a5cad1','#437277');
  for(let n=x+9;n<x+w-24;n+=32){
    if(n<22&&n+27>-22)continue;
    rect(c,n,-82,26,31,windows,3);
    poly(c,'#fffdee4e',n+2,-80,n+8,-80,n+23,-55,n+17,-55);
  }
  rect(c,x,-40,w,14,band);
  rect(c,x,-23,w,6,band);
  if(bus){
    rect(c,x+w-33,-83,29,48,'#598388',5);
    rect(c,x+w-7,-34,6,12,'#ffeb99',2);
    rect(c,x+4,-34,5,11,'#da601f',2);
    rect(c,x+54,-111,83,10,'#77939b',4);
  }
  const flag=bus||tram?x+11:-123;
  rect(c,flag,-39,Math.min(103,-x-40),13,band,2);
  text(c,title,flag+4,-32.5,9,paper,Math.min(96,-x-45));
  rect(c,-21,-89,42,81,'#273d44',2);
  rect(c,-18,-86,36,76,'#203e40',2);
  rect(c,-16,-84,32,9,'#f8e6b8',2);
  rect(c,-16,-74,32,28,'#659b99',2);
  rect(c,-16,-43,32,21,'#395d5c',2);
  rect(c,-16,-23,32,11,'#aab7a7',2);
  line(c,-13,-82,-13,-20,gold,1.6);line(c,13,-82,13,-20,gold,1.6);
  rect(c,-17,-94,34,3,doors>.9?'#68c796':'#ffb343',1);
  if(inside){
    rect(c,-59,-85,118,77,'#d8e4cf',3);
    rect(c,-59,-18,118,10,'#849b96');
    rect(c,-48,-81,96,28,'#679499',3);
    for(const x of [-53,53]){
      line(c,x,-84,x,-10,'#ddb34f',3);
      line(c,x*.65,-84,x*.65,-73,ink,1.5);
      dot(c,x*.65,-70,4,'#ffda78');dot(c,x*.65,-70,2.4,'#60878a');
    }
    rect(c,-44,-43,25,22,band,4);rect(c,19,-43,25,22,band,4);
    rect(c,-47,-26,31,9,'#699190',3);rect(c,16,-26,31,9,'#699190',3);
  }else{
    for(const sign of [-1,1]){
      const x=(sign===1?0:-18)+sign*doors*18;
      rect(c,x,-87,18,76,band,2);
      rect(c,x+2,-80,14,32,'#406066',2);
      rect(c,x+4,-78,5,25,'#69979c',2);
      line(c,x+1,-15,x+17,-15,'#fae487',2);
    }
    rect(c,-19,-10,38,4,'#ffce6f');
  }
}
// One common door centre sits 1.5 metres ahead of each vehicle axle.
// Use the same physical body and passenger door as the curb inspection.
function minibus(c,{inside,doors,phase},leg){
  const model=busFleet(leg.fleet);
  const small=model.id==='v-taxibus',scale=1.37;
  const w=model.length*scale,h=model.height*scale;
  const x=-(model.length/2+36)*scale,front=x+w;
  const band=leg.source==='rural'?hues.rural:hues.bus;
  const shade=small?'#d6e8e4':'#f3e5bf';
  rect(c,x+5,-5,w-10,10,'#415158',4);
  for(const u of [x+20,front-16])wheel(c,u,0,11,phase);
  rect(c,x,-h,w,h-7,gradient(c,-h,h,paper,shade,'#b0beaf'),small?13:9);
  rect(c,x+15,-h-3,w*.42,5,'#677e80',2);
  rect(c,x+4,-h+8,w-8,h*.42,'#284654',3);
  for(let dx=x+8;dx<-36;dx+=22){
    rect(c,dx,-h+11,19,h*.36,'#698c91',2);
    poly(c,'#fffded4d',dx+2,-h+12,dx+7,-h+12,dx+16,-h*.54,dx+12,-h*.54);
  }
  rect(c,x,-h*.43,w,12,band);rect(c,x,-h*.43+13,w,3,'#de9f46');
  text(c,leg.name,x+9,-h*.43+6,9,paper,-x-32);
  rect(c,front-6,-h*.36,5,9,'#fdefa1',2);rect(c,x+2,-h*.36,4,9,'#d66243',1);
  if(inside){
    rect(c,-34,-h+3,Math.min(69,front+29),h-9,'#dbdec5',4);
    rect(c,-31,-h+10,31,h*.4,'#6b999a',2);
    rect(c,-28,-39,16,29,band,4);rect(c,-30,-20,26,8,'#608881',3);
    line(c,-7,-h+8,-7,-11,'#e6ad3f',2);
  }else{
    rect(c,-16,-h+5,31,h-10,'#223b45',3);
    rect(c,-13,-h+9,25,h-17,'#47727b',2);
    rect(c,-14-doors*28,-h+7,28,h-13,band,3);
    rect(c,-11-doors*28,-h+11,22,h*.36,'#6b9299',2);
    line(c,9-doors*28,-h*.5,9-doors*28,-h*.3,paper,1.5);
    rect(c,-15,-7,30,4,'#ffd870',1);
    if(doors>0){
      rect(c,-13,-3,26,11*doors,'#c4cbb7',1);
      rect(c,-13,-4+11*doors,26,2,gold);
    }
  }
}

function platform(c,v,w,h){
  const p=v.pose,l=v.model.leg,m=l.mode,car=p.vehicle,road=m==='bus',tram=m==='tram';
  const inside=p.stage==='ride',along=(car?.progress??0)*l.km*24000;
  const floor=h*.80,s=clamp(Math.min(h/179,w/318),.46,1.65);
  const color=hues[m];
  city(c,w,floor,inside?along*.18:0);
  for(let j=0;j<w/210+2;j++){
    const x=j*210-(inside?along*.7%210:0);
    line(c,x,0,x,floor,'#49676b',4);
    if(!road){line(c,x,floor*.36,x+21,floor*.08,'#53696c',2);line(c,x,floor*.08,x+26,floor*.08,ink,3)}
  }
  if(road){
    rect(c,0,floor-14*s,w,h-floor+14*s,'#535d60');
    for(let i=0;i<w+80;i+=80)rect(c,i-along%80,floor+8*s,42,2,'#ecdba2');
  }else{
    line(c,0,floor*.1,w,floor*.1,ink,1.5);
    line(c,0,floor*.17,w,floor*.17,ink,1);
    rect(c,0,floor-8*s,w,32*s,'#687272');
    for(let i=0;i<w+26;i+=26)rect(c,i-along%26,floor+4*s,9,10,'#514d43');
    rect(c,0,floor+8*s,w,4,'#303c3d');rect(c,0,floor+8*s,w,1.5,'#adbcb5');
  }
  if(!inside){
    rect(c,0,0,w,h*.08,'#214a4d');
    rect(c,0,h*.08,w,4,'#f3b353');
    for(let i=12;i<w;i+=118)rect(c,i,3,80,3,'#fff2cf',1);
  }
  const ground=floor+19*s;
  rect(c,0,ground,w,h-ground,'#ddd0ae');
  rect(c,0,ground,w,4,'#b9b69d');
  for(let i=0;i<w;i+=15)rect(c,i,ground+5,10,4,gold);
  if(car){
    c.save();c.translate(w*.5,floor);c.scale(s,s);
    const frame={mode:m,color,inside,doors:car.doors,title:serviceTitle(l),phase:along/14};
    if(!road){
      const d=tram?237:531;
      for(const sign of [-1,1]){
        c.save();c.translate(d*sign,0);body(c,{...frame,inside:false});c.restore();
        const x=d*sign/2;
        rect(c,x-5,-94,10,77,'#34484d',2);
        for(let j=0;j<4;j++)line(c,x-3+j*2,-90,x-3+j*2,-20,'#607276',1);
      }
      if(tram){
        line(c,-10,-108,21,-119,ink,3);line(c,21,-119,-2,-128,ink,3);
        line(c,-23,-128,22,-128,ink,2);
      }
    }
    if(road&&car.fleet&&car.fleet!=='v-city')minibus(c,frame,l);
    else body(c,frame);
    c.restore();
  }
  if(!inside&&!car){
    const center=w*.5;
    for(const side of [-1,1])rect(c,center+side*Math.min(w*.28,134)-2,h*.22,4,h*.57,'#526c68');
    const width=Math.min(w*.68,315);
    rect(c,center-width/2,h*.17,width,h*.24,ink,7);
    text(c,p.stage==='platform'?l.to:l.from,center,h*.27,clamp(h*.12,14,26),paper,width-14,'center');
    text(c,serviceTitle(l),center,h*.355,clamp(h*.058,10,16),mint,width-18,'center');
  }
  const fraction=inside?1:p.stage==='board'?p.progress:p.stage==='alight'?1-p.progress:0;
  player(c,v,w*.5+(1-fraction)*9*s,floor+(30-41*fraction)*s,52*s,
    ['board','alight'].includes(p.stage)?Math.sin(v.motion/88)*1.9:0,p.stage==='board'?-1:1);
}

function legacyDisplay(c,v,w,h){
  const p=v.pose,l=v.model.leg,a=v.model.visit.legacy;
  const effect=hues[l.mode]??'#187668';
  const x=w*.08,y=h*.12,u=w*.84,z=h*.76,r=clamp(w*.018,5,9);
  city(c,w,h);
  rect(c,x+2,y+5,u,z,'#0a292d33',12);
  rect(c,x,y,u,z,paper,12);
  rect(c,x,y,u,z*.26,effect,10);
  rect(c,x,y+z*.15,u,z*.11,effect);
  text(c,'原行程  /  '+serviceTitle(l),x+14,y+z*.13,clamp(z*.11,11,18),'#ffffff',u*.62);
  text(c,a.phase==='due'?'待确认':a.phase==='resume'?'待恢复':'途中',x+u-14,y+z*.13,
    clamp(z*.1,10,16),'#fff4b8',u*.28,'right');
  const start=x+u*.2,end=x+u*.8,railY=y+z*.47;
  line(c,start,railY,end,railY,'#aac3be',4);
  if(a.phase!=='resume'&&a.kind!=='calendar'){
    line(c,start,railY,start+(end-start)*p.progress,railY,effect,5);
    dot(c,start+(end-start)*p.progress,railY,r+2,gold);
  }
  for(const [pos,label] of [[start,l.from],[end,l.to]]){
    dot(c,pos,railY,r,effect);dot(c,pos,railY,r*.44,paper);
    text(c,label,pos,y+z*.68,clamp(z*.105,11,19),ink,u*.37,'center');
  }
  if(z>96)text(c,'原票继续有效 · 无需再次购票',w/2,y+z*.88,clamp(z*.08,10,14),'#356760',u*.9,'center');
}

function info(v){
  const p=v.pose;
  if(v.page==='railTarget'||v.page==='railPlan')return connectionInfo(v,{duration,metres});
  if(v.page==='visit'&&p){
    const l=v.model.leg,run=p.run;
    const seconds=p.stage==='wait'&&p.vehicle?.canBoard?run.boardUntilMs-v.motion:p.stageEndsMs-v.motion;
    const cost=v.receipt?(l.mode==='ferry'?'免费乘船凭证':'车票 '+v.receipt.amount+' 币'):v.fare?.payable?
      (v.fare.free?'本次免付':'票价 '+v.fare.amount+' 币'):'';
    const top=v.held?'等待重新同步':v.paused?'世界暂停':v.armed?(l.mode==='ferry'?'已确认本班登船':'已确认本班上车'):p.status;
    const note=p.legacy?(p.stage==='platform'||p.stage==='exit'?'出站后可在街面步行或换乘。':
      '由原服务核对本次到站记录，不会再次扣款。'):v.fare?.notice??(p.stage==='ride'?(l.mode==='ferry'?'按原船实际到港时刻核对下船':'错过开门时段仍会在预定站下车'):
      p.stage==='wait'?(l.mode==='ferry'?'仅在原船靠岸开放时登船':'仅在所选车次开门时验票'):'');
    return {mode:l.mode,title:l.from+'  →  '+l.to,sub:serviceTitle(l),top,cost,note,
      time:seconds>0?duration(seconds):'',progress:p.stage==='ride'||p.stage==='platform'?p.progress:null};
  }
  if(v.page==='oldWalk'){
    return {mode:'bus',title:'步行至'+v.choice.name,sub:'原公交目的站',top:metres(v.path.walkM),
      time:duration(v.path.durationMs),cost:'步行',note:'按现在的位置规划步行。旧记录仅用于查找站点。'};
  }
  if(v.page==='interchange'){
    const q=v.interchange;
    return {mode:'interchange',title:q.station,sub:q.line,top:'换乘地铁',time:duration(q.durationMs),
      cost:'含进站 '+metres(q.distanceM),
      note:'街面 '+metres(q.walkM)+' · 进站 '+metres(q.accessM)+' · 在站口选择线路进站。'};
  }
  if(v.plan){
    const a=v.plan,f=a.fare,chart=linkPlanSections(v.path?.route);
    return {mode:a.mode,title:a.from+'  →  '+a.to,sub:serviceTitle(a),top:a.disrupted?'电车临时停运':'乘车 '+duration(a.run.arriveMs-a.run.departMs),
      time:metres(a.km*1000),cost:f.payable?(f.free?'本次免付':'预计 '+f.amount+' 币'):'票务待核',
      note:(a.disrupted?f.notice:v.busy?'正在核对接驳路线':a.canStart&&v.connection?.transfers?'仅购买首程。请在'+a.to+'出站，再确认下一程。':
        a.canStart?'站口至站台 '+metres(a.accessM)+' · '+duration(a.accessMs):
        chart?.rides.length?'到站后确认实际车次。票价仅含本段，地铁另计。':
        v.path?'步行 '+metres(v.path.walkM)+' · 约 '+duration(v.path.durationMs):
        '尚未核实本站的接驳路径')};
  }
  if(v.station&&v.option){
    const s=v.station,a=v.option;
    return {mode:a.mode,title:s.name+'  →  '+a.to,sub:serviceTitle(a),top:'选择目的站',
      time:metres(a.km*1000),cost:a.stops?'乘坐 '+a.stops+' 站':'直达',
      note:a.shortTurn?'本班往返'+a.shortTurn.origin+'与'+a.shortTurn.terminal+'，只停靠所列站点。':
        a.retiming?busRevision(a.retiming)+'后班距 '+duration(a.retiming.periodMs)+'，原班距 '+duration(a.retiming.formerMs):
        a.mode==='rail'?'从普铁检票口进入，使用独立班次。':'查看真实进站路径、班次和应付票价。'};
  }
  const name=v.choice?.name;
  if(v.choice?.kind==='bus'&&v.choice.routeName){
    const s=v.choice,rural=s.source==='rural';
    return {mode:rural?'rural':'bus',title:name,
      sub:(rural?'乡村小巴':'公交')+' · '+s.routeName,top:s.canStart?'已到候车点':s.lowerM!=null?'直线 '+metres(s.lowerM):'候车点',
      time:s.headwayMs?'约 '+duration(s.headwayMs)+' 一班':'',cost:s.originalTrial?'原线试乘':busFleet(s.fleet)?.name,
      note:rural?'从原站口沿人行道前往实际停靠点，车辆停稳后再上车。':'选择目的站后可核对实际路线、票价和候车时间。'};
  }
  return {mode:v.choice?.kind,title:name??'公共交通',sub:name?'乘车站点':'选站与换乘',
    top:v.busy?'正在核对站点':v.page==='hold'?'行程待确认':'选择乘车站',
    time:v.survey?'附近 '+v.survey.stations.length+' 站':'',cost:v.choice?.canStart?'已到达站点':'',
    note:'附近按直线 800 米筛选，选择后核对实际步行和换乘。'};
}

function ferryDisplay(c,v,w,h){
 const {leg}=v.model,p=v.pose,r=p.run;
 const left=leg.direction===0?leg.origin:leg.destination,right=leg.direction===0?leg.destination:leg.origin;
 const top=Math.min(left.door[1],right.door[1])-90,bottom=Math.max(left.street[1],right.street[1])+60;
 const scale=Math.min((w-60)/Math.max(1,right.door[0]-left.door[0]),(h-60)/Math.max(1,bottom-top));
 const xy=q=>[w/2+(q[0]-(left.door[0]+right.door[0])/2)*scale,h/2+(q[1]-(top+bottom)/2)*scale];
 rect(c,0,0,w,h,'#79b5c7');
 // Only the two original surveyed piers and the vessel are drawn; this is
 // a schematic view over the authoritative physical time and point.
 for(const s of [left,right]){
  const a=xy(s.street),b=xy(s.platform);
  line(c,a[0],a[1],b[0],b[1],'#795b39',8);
  line(c,a[0],a[1],b[0],b[1],'#ead1a0',4);
  dot(c,a[0],a[1],5,'#1e5e72');
  text(c,s.name,s===left?9:w-9,h-14,12,ink,w*.45,s===left?'left':'right');
 }
 const ship=p.vehicle;
 if(ship){
  const [x,y]=xy(ship.point);
  c.save();c.translate(x,y);c.rotate(ship.heading);
  poly(c,'#225669',-22,-8,15,-8,25,0,15,8,-22,8);
  rect(c,-14,-5,21,10,paper,3);rect(c,-10,-3,7,6,'#80bfcd',1);
  c.restore();
 }
 const [x,y]=xy(p.point);dot(c,x,y,5,gold);dot(c,x,y,2,deep);
 text(c,p.status,w/2,15,13,ink,w*.80,'center');
 if(r)text(c,'原免费班次',w/2,Math.min(h-28,32),10,'#235669',w*.5,'center');
}

export function drawLinkView(c,v){
  const {width:w,height:h}=v;
  if(!(w>0&&h>0))return;
  c.save();
  try{
    const top=v.topInset??0,room=Math.max(88,h-top-(v.bottomInset??70));
    const small=w<530,pad=small?14:26;
    const header=clamp(room*.19,42,76),foot=clamp(room*.2,42,78);
    const bodyH=Math.max(0,room-header-foot);
    const a=info(v),color=hues[a.mode]??'#187668';
    rect(c,0,0,w,h,gradient(c,0,h,ink,deep));
    const titleW=w-pad*2-(a.time?Math.min(133,w*.29):0);
    const headFont=Math.min(header*.24,small?12:14),titleFont=Math.min(header*.345,small?18:23);
    const footFont=Math.min(foot*.345,small?15:18),noteFont=Math.min(foot*.245,small?11:13);
    text(c,a.sub,pad,top+header*.245,headFont,mint,titleW);
    text(c,a.title,pad,top+header*.685,titleFont,paper,titleW);
    text(c,a.time,w-pad,top+header*.55,small?14:19,gold,w*.3,'right');
    if(bodyH>72&&w>145)clipped(c,0,top+header,w,bodyH,(u,z)=>{
      if(v.page==='visit'&&v.pose){
        if(v.pose.mode==='ferry')ferryDisplay(c,v,u,z);
        else if(v.pose.stage==='legacy')legacyDisplay(c,v,u,z);
        else if(['enter','exit','outside'].includes(v.pose.stage)){
          if(!drawRailCrossing(c,v,u,z,{rect,line,text,poly,gradient,city,player,hues,metres}))accessView(c,v,u,z);
        }else{
          const board={rect,line,text,dot,metres,hues,duration};
          const inset=z>137&&u>227?(drawRailDisplay(c,v,u,z,board)||drawSurfaceDisplay(c,v,u,z,board)):0;
          clipped(c,0,inset,u,z-inset,(width,height)=>platform(c,v,width,height));
        }
      }else if(v.page==='railTarget'||v.page==='railPlan'){
        drawConnection(c,v,u,z,{rect,text,line,dot,duration});
      }else if(v.page==='plan'||v.page==='station'){
        drawLinkPlan(c,v,u,z,{rect,text,line,dot,clipped,serviceTitle,hues,busFleet});
      }else blueprint(c,v,u,z);
    });
    line(c,0,top+header,w,top+header,color,3);
    const y=top+room-foot;
    rect(c,0,y,w,foot,deep);
    if(Number.isFinite(a.progress))rect(c,0,y,w*clamp01(a.progress),4,mint);
    text(c,a.top,pad,y+foot*.31,footFont,paper,(w-2*pad)*(a.cost ? .62 : 1));
    text(c,a.cost,w-pad,y+foot*.31,footFont,gold,(w-2*pad)*.38,'right');
    text(c,a.note,pad,y+foot*.735,noteFont,'#b2d3cb',w-pad*2);
  }finally{c.restore()}
}
