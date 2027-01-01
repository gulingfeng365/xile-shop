// Original airport interior in local coordinates. The public desk, metal
// counters and central entrance match the retained room collision layer.
import {ink,ivory,pine,jade,gold,storm,mist,box,line,dot,poly,type,fade,pilotFigure} from './city2d-rebuild-air-art.js';
import {drawJet} from './city2d-rebuild-air-jet-art.js';

function counter(c,x,label){
  box(c,'#264c4954',x+4,232,139,41,7);
  box(c,ink,x,225,137,38,7);
  box(c,'#628784',x+3,228,131,21,3);
  box(c,ivory,x+6,230,125,4,2);
  box(c,'#1a5957',x+6,235,125,23,4);
  type(c,label,x+68,246,14,ivory,'center',120);
  box(c,jade,x+16,259,105,2);
}
function barrier(c,x,w){
  box(c,'#395c5833',x+3,310,w,43,5);
  box(c,'#41645d',x,300,w,42,4);
  box(c,'#88a9a3',x,300,w,35,5);
  box(c,'#c6ded0',x+1,302,w-2,27,4);
  for(let i=x+5;i<x+w-20;i+=29){
    box(c,'#6c9897',i,304,23,22,1);
    poly(c,'#93c5bd',i,305,i+22,305,i+6,325,i,325);
  }
  for(const u of [x+2,x+w-18]){
    box(c,ink,u,300,16,41,5);box(c,'#75d8c2',u+3,302,10,28,3);
    box(c,jade,u+2,342,12,3);
  }
}
function hallFloor(c,site){
  box(c,'#183f46',16,135,808,397,9);
  box(c,'#d3d9c5',23,183,794,342);
  for(let x=28;x<810;x+=44)for(let y=200;y<524;y+=42){
    const shade=((x-28)/44+(y-200)/42)%2?'#e8e5d0':'#efeddc';
    box(c,shade,x,y,42,40,1.5);
  }
  box(c,'#47716d',23,504,794,31);
  for(let x=30;x<800;x+=56){
    box(c,'#95caca',x,147,52,41);
    poly(c,'#c2dad0',x+1,148,x+32,148,x+3,187,x+1,187);
    box(c,'#538883',x,180,52,8);
  }
  box(c,'#fbf2d6',24,190,792,6);
  box(c,'#1a514e',324,145,192,48,7);
  type(c,'航空服务台',420,166,20,ivory,'center',170);
  box(c,gold,346,185,148,3);
  counter(c,150,'换乘咨询');counter(c,535,'机组与客运');
  barrier(c,26,347);barrier(c,469,345);
  for(const x of [70,710]){
    box(c,'#547875',x,185,42,84,3);
    for(const y of [196,222,248]){
      dot(c,'#205c55',x+21,y,16);dot(c,'#71a376',x+17,y-3,10);dot(c,'#a5c07c',x+27,y,6);
    }
  }
  for(let x=90;x<768;x+=55){
    if(x>345&&x<495)continue;
    const side=x<420?-1:1;
    for(const y of [398,455]){
      line(c,'#b9c7b6',3,x,y,x+side*11,y);
      poly(c,'#b9c7b6',x+side*16,y,x+side*10,y-5,x+side*10,y+5);
    }
  }
  box(c,'#256d65',355,504,130,28,3);
  type(c,'街道出入口',420,518,14,ivory,'center',114);
  const dx=site.shaft[0]-site.point[0],dy=site.shaft[1]-site.point[1];
  const x=420+dx,y=499+dy;
  box(c,'#436667',x-29,y-29,58,58,5);
  box(c,'#d1d8c6',x-26,y-26,52,51,4);
  box(c,'#759694',x-22,y-21,44,39,3);
  for(let i=-1;i<=1;i++)box(c,'#a5c3b6',x+13*i-5,y-17,10,22);
  type(c,'捷运',x,y+13,11,ivory,'center',37);
}

export function drawHall(c,{w,h,site,p,frame}){
  const s=Math.min(w/495,h/420,1.75);
  box(c,fade(c,0,0,w,h,'#2b625f','#25625d','#12393b'),0,0,w,h);
  c.save();
  c.translate(w/2-420*s,h/2-337*s);c.scale(s,s);
  hallFloor(c,site);
  const x=420+p.point[0]-site.point[0],y=499+p.point[1]-site.point[1];
  const entering=p.stage==='entry',door=entering?220:499;
  if(p.phase==='concourse'){
    const world=site.concourse.map(([x,y])=>[420+x-site.point[0],499+y-site.point[1]]);
    const target=p.transfer.reverse?world[0]:world.at(-1);
    line(c,'#29646166',18,...world.flat());
    c.setLineDash([9,7]);line(c,ivory,3,...world.flat());c.setLineDash([]);
    dot(c,gold,...target,11);dot(c,ink,...target,6);
  }else{
    line(c,'#29646166',22,420,220,420,499);
    c.setLineDash([9,7]);line(c,ivory,3,420,y,420,door);c.setLineDash([]);
    for(const j of [273,371,429]){
      const u=entering?-1:1;
      line(c,pine,4,411,j-4*u,420,j+4*u,429,j-4*u);
    }
    dot(c,gold,420,door,11);dot(c,ink,420,door,6);
  }
  pilotFigure(c,frame,x,y,1.26,p.speedMps>0?frame.nowMs*.014:0,entering?-1:1);
  c.restore();
}

// Local training desk card. The aircraft drawing is a model identifying
// the simulator, never a live aircraft outside the city terminal.
export function drawDesk(c,{w,h,site,frame}){
  box(c,fade(c,0,0,w,h,'#214b54','#13363e','#133636'),0,0,w,h);
  const compact=w<490||h<210;
  const portrait=h>w*.90&&h>100;
  const width=Math.min(w-10,820),left=(w-width)/2;
  const head=compact?32:46,values=Object.values(frame.crew??{});
  const col=portrait?2:4,rows=Math.ceil(values.length/col);
  const row=Math.max(24,Math.min(compact?43:55,h/(rows+3)));
  const gap=compact?4:8,top=h-rows*row-6;
  const banner=top-head;
  for(let x=-4;x<12;x++)line(c,'#88c9c110',1,x*95,0,x*95-h*.35,h);
  for(let y=0;y<h;y+=38)line(c,'#88c9c10c',1,0,y,w,y);
  const size=compact?12:16;
  if(banner>56){
    const cx=left+width*(portrait ? .5 : .74),cy=portrait?top-banner*.35:head+banner*.5;
    const scale=Math.min(width*(portrait ? .76 : .54)/330,banner*(portrait ? .77 : 1.08)/230);
    line(c,'#96b5ad77',1,cx-scale*166,cy+scale*73,cx+scale*164,cy-scale*66);
    for(let k=0;k<3;k++){
      c.strokeStyle='#86bca838';c.lineWidth=1;
      c.beginPath();c.arc(cx,cy,(68+55*k)*scale,0,Math.PI*2);c.stroke();
    }
    drawJet(c,{x:cx,y:cy,scale,heading:-.35,shadow:5});
  }
  if(banner>18){
    const x=left+Math.min(22,width*.035);
    const band=portrait?width-24:width*.49;
    const y=portrait?head+10:head+banner*.33;
    type(c,frame.commercial?'出发与值勤':'机组训练中心',x,y,compact?17:24,ivory,'left',band);
    if(banner>70)type(c,site.name+' · 航站楼一层',x,y+(compact?22:31),size,mist,'left',band);
    if(banner>115&&!portrait)type(c,frame.commercial?'实班乘机  /  岗位训练':'原地模拟  /  分岗位考核',x,y+59,13,gold,'left',band);
  }
  if(h<36){
    type(c,'机组训练中心',w/2,h/2,11,ivory,'center',w-12);
    return;
  }
  for(const [i,role] of values.entries()){
    const x=left+gap/2+(width/col)*(i%col),y=top+row*Math.floor(i/col);
    const u=width/col-gap;
    box(c,role.qualified?'#286b60':'#35555b',x,y,u,row-gap,7);
    const status=role.qualified?(frame.commercial?'完勤 '+role.duties+' 班':'已通过'):role.role==='captain'&&!frame.crew['first-officer'].qualified?'副驾通过后开放':'可训练';
    const wide=u>125||portrait;
    type(c,role.label,x+u*.5,y+row*.29,compact?11:14,ivory,'center',u-8);
    type(c,status,x+u*.5,y+row*.65,compact?9:11,role.qualified?jade:gold,'center',u-6);
    if(wide)dot(c,role.qualified?jade:gold,x+10,y+row*.29,2.4);
  }
}
