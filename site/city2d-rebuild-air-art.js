// Hand-drawn vector symbols for the owner flight scenes. Aircraft receive
// a scale in pixels per metre and a heading in the east/south world frame.
import {figure} from './city2d-art.js';
import {rotorcraft} from './city2d-rebuild-air-geometry.js';
export const tau=2*Math.PI;
export const ink='#153d43',pine='#155b59',jade='#89e2cd',ivory='#fff9e6',
  gold='#ffd267',orange='#da7134',storm='#102f37',mist='#c5e5d9';
export const clamp=(q,min,max)=>Math.min(max,Math.max(min,q));
export const font='"Noto Sans CJK SC","Microsoft YaHei",system-ui,sans-serif';
export const distanceText=m=>m<995?Math.round(m)+' 米':(m/1000).toFixed(m<10000?2:1)+' 公里';
export const timeText=ms=>{
  const n=Math.max(0,Math.ceil(ms/1000));
  return n<60?n+' 秒':Math.floor(n/60)+' 分 '+String(n%60).padStart(2,'0')+' 秒';
};
export function box(c,color,x,y,w,h,r=0){
  c.fillStyle=color;
  if(!r){c.fillRect(x,y,w,h);return}
  c.beginPath();c.roundRect(x,y,w,h,Math.min(r,w/2,h/2));c.fill();
}
export function dot(c,color,x,y,w,h=w){
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=color;c.fill();
}
export function poly(c,color,...v){
  c.beginPath();c.moveTo(v[0],v[1]);
  for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);
  c.closePath();c.fillStyle=color;c.fill();
}
export function line(c,color,width,...v){
  c.beginPath();c.moveTo(v[0],v[1]);
  for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
export function arc(c,color,width,x,y,r,a=0,b=tau){
  c.beginPath();c.arc(x,y,r,a,b);
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
export function type(c,text,x,y,size,color=ivory,align='center',width=1200,bold=true){
  if(!text||width<=1)return;
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;
  c.font=(bold?'bold ':'')+size+'px '+font;
  c.fillText(text,x,y,width);
}
export function fade(c,x1,y1,x2,y2,...colors){
  const g=c.createLinearGradient(x1,y1,x2,y2);
  colors.forEach((color,k)=>g.addColorStop(k/(colors.length-1),color));
  return g;
}
export function pilotFigure(c,look,x,y,scale,phase=0,dir=0){
  const keys=['orbit','flatOrbit'];
  const saved=keys.map(k=>[k,Object.hasOwn(c,k),c[k]]);
  c.save();
  try{
    c.orbit=0;c.flatOrbit=true;
    c.translate(x,y);c.scale(scale,scale);
    figure(c,0,0,look.shirt??'#cc683f',phase,false,dir,{avatar:look.avatar});
    poly(c,ink,0,-39,-8,-49,8,-49);
    poly(c,gold,0,-41,-5,-47,5,-47);
  }finally{
    for(const [k,own,v] of saved){if(own)c[k]=v;else delete c[k]}
    c.restore();
  }
}

function blades(c,rpm,angle){
  const r=rotorcraft.rotorM;
  c.save();c.rotate(angle);
  if(rpm>.15){
    c.globalAlpha*=rpm*.75;
    dot(c,'#f0fdf61a',0,0,r);arc(c,'#d7f7e797',.028,0,0,r-.015);
    for(let i=0;i<4;i++){
      arc(c,'#fff6ce99',.09,0,0,r-.13,-.72,.02);
      arc(c,'#1b373a38',.65,0,0,r-.58,-.5,.02);
      c.rotate(Math.PI/2);
    }
    c.globalAlpha*=.68;
  }
  for(let i=0;i<4;i++){
    c.rotate(Math.PI/2);
    poly(c,'#142e36',.18,-.05,.82,-.14,r-.07,-.12,r,.105,.9,.09,.18,.055);
    box(c,'#577176',.88,-.12,r-1.38,.055);
    box(c,ivory,r-.68,-.12,.14,.22);box(c,gold,r-.35,-.12,.26,.22);
    line(c,'#b4bba8',.045,.18,0,.78,-.04);
  }
  c.restore();
  dot(c,storm,0,0,.245);dot(c,'#98aca7',0,0,.175);dot(c,ink,0,0,.105);
}
function cabin(c,door,seated){
  const glass=fade(c,.7,-1.08,1.4,.95,'#163844','#548c95','#24515a');
  const orangeSkin=fade(c,0,-1.05,0,1.05,'#ffdd88','#fca94d','#d96933');
  const w=rotorcraft.cabinWidthM/2;
  c.lineJoin='round';
  // Skids and the tapered tail boom stay within the reserved 6.25 m sweep.
  for(const sign of [-1,1]){
    for(const x of [-.9,1.04])line(c,ink,.13,x,.75*sign,x-.2,1.23*sign);
    line(c,'#163239',.12,-1.65,sign*1.22,1.12,sign*1.22,1.45,sign*1.14);
    line(c,'#8a9991',.03,-1.54,sign*1.2,1.09,sign*1.2);
  }
  poly(c,ink,-2,-.41,-5.91,-.145,-6.09,.12,-2,.42);
  poly(c,orangeSkin,-1.85,-.34,-5.89,-.11,-5.91,.09,-1.85,.35);
  line(c,ivory,.075,-2.5,-.11,-5.3,-.04);
  for(let i=0;i<3;i++)box(c,ink,-5.43+.24*i,-.16,.12,.32);
  poly(c,ink,-4.09,-.18,-4.34,-1.02,-4.68,-1,-4.6,1,-4.34,1.02,-4.09,.19);
  poly(c,ivory,-4.2,-.2,-4.41,-.91,-4.57,-.9,-4.52,.91,-4.41,.91,-4.2,.2);
  dot(c,ink,-5.82,-.17,.36);
  dot(c,orange,-5.82,-.17,.3);dot(c,storm,-5.82,-.17,.2);
  dot(c,ivory,-5.82,-.17,.11);
  // Cabin shell, glazing, vents and the sliding starboard passenger door.
  box(c,storm,-2.18,-w,3.97,2*w,.82);
  dot(c,storm,1.27,0,1.16,w);
  box(c,orangeSkin,-2.11,-w+.06,3.88,2*w-.12,.78);
  dot(c,orangeSkin,1.27,0,1.08,w-.07);
  dot(c,ink,1.34,0,.92,.92);dot(c,glass,1.36,0,.85,.86);
  poly(c,'#bcfcff91',1.38,-.79,1.68,-.71,1.12,.8,.9,.68);
  line(c,storm,.07,1.12,0,2.25,0);
  for(const y of [-1,1]){
    const side=door&&y===1;
    box(c,side?storm:glass,-.83,y<0?-.94:.49,1.72,.45,.12);
    box(c,storm,-.09,y<0?-.95:.47,.1,.48);
    dot(c,y<0?'#fc5e50':'#85ffab',1.22,y*1.025,.08);
    if(side)box(c,ivory,-.87,.89,1.25,.085,.035);
  }
  if(seated)dot(c,'#ffc594',1.31,.41,.16);
  box(c,'#96422b',-2.3,-.55,1.42,1.1,.38);
  box(c,ivory,-2.31,-.48,1.4,.96,.34);
  for(let i=0;i<5;i++)box(c,ink,-2.12+i*.17,-.31,.08,.62,.04);
  box(c,orangeSkin,-1.14,-.61,2.22,1.22,.48);
  line(c,ivory,.09,-.82,-.48,.78,-.48);
  box(c,storm,-.62,-.29,1.25,.58,.22);
  dot(c,'#b1b4a3',-.56,0,.11);dot(c,'#b1b4a3',.56,0,.11);
}

export function drawRotor(c,{x,y,ppm,heading=0,rpm=0,door=false,seated=false,nowMs=0,shadow=0}){
  c.save();
  c.translate(x,y);
  if(shadow>0){
    c.save();c.translate(shadow,shadow*1.3);c.rotate(heading);c.scale(ppm,ppm);
    dot(c,'#102c3b4a',0,0,2.45,1.24);
    poly(c,'#172f393b',-1.7,-.54,-5.95,-.17,-5.95,.17,-1.7,.54);
    c.restore();
  }
  c.rotate(heading);c.scale(ppm,ppm);
  cabin(c,door,seated);
  // Strobe-free game animation, not a tachometer. Stationary rotors are
  // drawn solid and keep the blades away from the marked boarding direction.
  blades(c,rpm,.56+(rpm>0?nowMs*.009:0));
  c.restore();
}
