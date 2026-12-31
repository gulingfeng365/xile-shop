// Orthographic external view and a north-up flight chart. The caller owns
// the canvas, clock, ratio, native controls and any fullscreen request.
import {metre} from './city2d-grid.js';
import {toFloor} from './city2d-rebuild-block.js';
import {airSite} from './city2d-rebuild-air-sites.js';
import {drawHelideck} from './city2d-rebuild-air-roof.js';
import {drawAirChart} from './city2d-rebuild-air-chart.js';
import {compass} from './city2d-rebuild-air-space.js';
import {box,line,arc,dot,fade,type,drawRotor,pilotFigure,
  ink,pine,jade,ivory,gold,storm,clamp,distanceText,timeText} from './city2d-rebuild-air-art.js';

const labels={
  door:'走向入口',lobby:'公共门厅',roof:'楼顶通道',lift:'专用电梯',desk:'通航调度',
  brief:'起飞前检查',board:'登机',cabin:'座舱准备',start:'启动发动机',ready:'可起飞',
  liftoff:'垂直起飞',brake:'制动',steady:'保持悬停',hold:'悬停',turn:'转向',
  translate:'微移',centre:'回到中心',lineUp:'对正',climb:'爬升',descend:'下降',
  course:'航向调整',depart:'爬升至航路',cruise:'巡航',final:'进近',
  landing:'着陆',touchdown:'已接地',stop:'关车',parked:'已停稳',alight:'离机',
  review:'训练记录',outside:'已到街道'
};
export const rotorStatus=p=>labels[p?.phase]??labels[p?.stage]??'通航';
const light='#e1e7ce',roofColor='#b4c6ac';

function drawLobby(c,w,h,site,p,frame){
  const [x,y]=toFloor(site,p.point),[u,v]=site.publicHall.at(-1);
  const [,depth]=site.publicHall[0],cx=u-26,clinic=!!site.reserve;
  const scale=Math.min(w/340,h/294,1.7);
  const camera=clamp(y,126,depth-34);
  box(c,fade(c,0,0,0,h,'#466b65','#719588'),0,0,w,h);
  c.save();c.translate(w/2-cx*scale,h/2-camera*scale);c.scale(scale,scale);
  const l=cx-w/scale/2,r=cx+w/scale/2;
  const cross=clinic?40:34,middle=(depth+24)/2;
  box(c,'#a7ae97',l,depth+24,r-l,150);
  for(let j=depth+30;j<depth+175;j+=28)line(c,'#486a6244',2,l,j,r,j);
  box(c,'#e8ddc0',l,6,r-l,depth+18);
  for(let i=l;i<r;i+=24)line(c,'#88634d23',1,i,6,i,depth+24);
  for(let j=6;j<depth+24;j+=24)line(c,'#88634d23',1,l,j,r,j);
  // Show only the public central hall and the lift. Close the remaining
  // service rooms rather than rendering clinical or private interiors.
  for(const [left,right] of [[l,cx-52],[cx+52,r]]){
    for(const [top,bottom] of [[6,middle-cross],[middle+cross,depth+24]]){
      box(c,'#254b4e',left,top,right-left,bottom-top);
      box(c,'#50786e',left+4,top+4,right-left-8,bottom-top-8);
      box(c,'#335952',left+6,top+5,right-left-12,4);
      for(let i=left+14;i<right-8;i+=18)line(c,'#b1d3b020',1,i,top+12,i,bottom-10);
    }
  }
  const aperture=43;
  for(const [a,b] of [[l,cx-aperture/2],[cx+aperture/2,r]]){
    box(c,ink,a,depth+12,b-a,12);
    box(c,'#8abbb2',a,depth+15,b-a,4);
  }
  box(c,pine,cx-23,depth+21,46,14);
  box(c,ink,u-20,v-62,40,46);box(c,'#89b7af',u-17,v-58,34,39);
  box(c,jade,u-1,v-58,2,39);
  box(c,'#466561',cx-46,6,48,clinic?144:168);
  for(let i=14;i<(clinic?150:174);i+=9)box(c,'#bbba9f',cx-44,i,44,6);
  const route=[...site.approach,site.cabin].map(q=>toFloor(site,q));
  c.lineJoin='round';
  line(c,'#3f918476',10,...route.flat());
  c.setLineDash([10,6]);line(c,pine,2,...route.flat());c.setLineDash([]);
  box(c,ink,u+29,v-42,100,30,8);
  type(c,'屋顶电梯',u+79,v-27,15,ivory,'center',78);
  const phase=p.speedMps?Math.sin(frame.nowMs*.012)*3:0;
  pilotFigure(c,frame,x,y,1.06,phase,Math.sign(Math.cos(p.heading)));
  c.restore();
}

function drawLift(c,w,h,site,p,frame){
  const levels=site.levels,bottom=Math.max(h-36,h*.70),upper=Math.min(h*.25,64);
  const step=(bottom-upper)/levels,ratio=clamp(p.altitudeM/site.deckM,0,1);
  const x=w/2,base=bottom-(bottom-upper)*ratio,size=Math.min(54,step*.85);
  box(c,fade(c,0,0,0,h,'#7dc6ca','#fff0bc'),0,0,w,h);
  for(const [a,b,r] of [[.13,.22,48],[.8,.32,21],[.9,.3,30],[.7,.18,27]]){
    dot(c,'#ffffe479',w*a,h*b,r,9);
  }
  const shell=Math.min(520,w*.85);
  box(c,ink,x-shell/2,upper-6,shell,h-upper+7);
  box(c,'#dce0c2',x-shell/2+4,upper,shell-8,h-upper+7);
  for(let i=1;i<=levels;i++){
    const y=upper+i*step;
    line(c,'#567570',3,x-shell/2,y,x+shell/2,y);
    for(const dx of [-1,1]){
      const span=(shell-120)/2;
      if(span<=12)continue;
      const u=dx===1?x+54:x-54-span;
      box(c,'#79a59e',u,y-step*.81,span,step*.64,3);
      box(c,'#375b5d',u+4,y-step*.71,span-8,step*.47,3);
      for(let j=0;j<span-5;j+=18)box(c,'#cad4b2',u+j,y-step*.81,3,step*.64);
    }
    type(c,String(levels-i+1)+'F',x+51,y-step*.5,Math.min(14,step*.48),ink,'left',43);
  }
  const shaft=84;
  box(c,storm,x-shaft/2,10,shaft,bottom-1,5);
  for(const d of [-1,1]){
    box(c,'#819897',x+d*(shaft/2-5),12,2,bottom-3);
    line(c,'#bfd2bc',2,x+d*14,6,x+d*14,base-size);
  }
  box(c,'#173034',x-32,base-size-3,64,size+4,4);
  box(c,'#70b9b2',x-29,base-size,58,size,3);
  box(c,'#bde4cc',x-26,base-size+2,52,Math.max(1,size-5),3);
  pilotFigure(c,frame,x,base-2,size/50);
  box(c,gold,x-36,base-1,72,3);
  const gauge=x-Math.min(w*.39,184);
  if(upper>60){box(c,ink,gauge-34,upper-23,68,29,9);type(c,'通航层',gauge,upper-9,13,ivory)}
  box(c,pine,gauge-34,bottom+4,68,25,8);type(c,'地面',gauge,bottom+16,12,ivory);
}

const nearBlocks=new WeakMap();
function surroundings(c,site,district){
  if(!district?.around)return;
  let entry=nearBlocks.get(district);
  if(entry?.site!==site){
    const [x,y]=site.center;
    entry={site,blocks:district.around([x-2200,y-2200,4400,4400])};
    nearBlocks.set(district,entry);
  }
  for(const block of entry.blocks){
    box(c,'#9cbb82',...block.envelope);
    for(const r of block.roads)box(c,'#657e78',...r);
    for(const r of block.walks)box(c,'#dbd4b1',...r);
    for(const [x,y,w,h] of block.crossings){
      if(w>h)for(let u=4;u<w;u+=13)box(c,'#e7e3c5',x+u,y,6,h);
      else for(let v=4;v<h;v+=13)box(c,'#e7e3c5',x,y+v,w,6);
    }
    for(const lot of block.lots){
      const [x,y,w,h]=lot.rect;
      box(c,'#183c3b49',x+9,y+16,w,h);
      box(c,ink,x,y,w,h);
      const civic=lot.spec.kind==='service';
      box(c,civic?light:'#c68057',x+4,y+4,w-8,h-8);
      box(c,civic?roofColor:'#d99d6b',x+12,y+12,w-24,h-24);
      if(!civic)line(c,'#9e5c46',6,x+w/2,y+8,x+w/2,y+h-8);
    }
  }
}
function drawDeck(c,w,h,site,p,frame){
  const {aircraft,aboard}=p;
  const active=aboard||p.stage==='alight'||p.stage==='board';
  const zoom=active?clamp((p.elevationM-site.topM)/68,0,1):0;
  const [x,y,W,H]=site.rect;
  const fit=Math.min((w-24)/W,(h-24)/H);
  const [dx,dy]=active?p.point.map((q,k)=>q-site.center[k]):[0,0];
  const pad=17*metre;
  const focus=active?Math.min(w/(pad+Math.abs(dx)),h/(pad+Math.abs(dy))):Math.max(.08,fit);
  const scale=focus/(1+zoom*3.4);
  const [u,v]=active?[site.center[0]+dx/2,site.center[1]+dy/2]:[x+W/2,y+H/2];
  const X=w/2-u*scale,Y=h/2-v*scale;
  box(c,'#9db788',0,0,w,h);
  c.save();c.translate(X,Y);c.scale(scale,scale);
  surroundings(c,site,frame.district);
  c.save();c.translate(x,y);drawHelideck(c,site);c.restore();
  c.restore();
  if(aircraft){
    const [a,b]=aircraft.point;
    const beyond=Math.max(0,aircraft.elevationM-site.topM);
    drawRotor(c,{...aircraft,x:X+a*scale,y:Y+b*scale,ppm:focus*metre,nowMs:frame.nowMs,seated:aboard,
      shadow:Math.min(40,(.15+beyond*.28)*scale*metre)});
  }
  if(!aboard){
    const [a,b]=p.point,px=X+a*scale,py=Y+b*scale;
    const phase=p.speedMps?Math.sin(frame.nowMs*.012)*3:0;
    pilotFigure(c,frame,px,py,clamp(scale,.55,1.32),phase,Math.sign(Math.cos(p.heading)));
  }
}

function overlay(c,w,h,p,site,frame){
  if(h<84||w<154)return;
  const compact=w<440||h<220;
  const face=rotorStatus(p);
  const own=p.aboard,seconds=p.remainingMs?' · '+timeText(p.remainingMs):'';
  let row=face+seconds;
  if(!compact)row=site.districtName+'　'+row;
  const label=Math.min(w-16,Math.max(94,row.length*(compact?11:13)+18));
  box(c,'#102f37ee',9,8,label,compact?24:30,9);
  type(c,row,9+label/2,compact?20:23,compact?12:14,ivory,'center',label-12);
  if(!own){
    if(p.phase==='lift'&&w-label>106){
      box(c,ink,w-93,8,84,compact?24:30,8);
      type(c,p.altitudeM.toFixed(1)+' m',w-51,compact?20:23,13,ivory);
    }
    return;
  }
  const position=p.aircraft??p;
  const clearance=p.stage!=='flight'||Number.isFinite(p.deckM);
  const value=clearance?(Math.max(0,p.deckM??0).toFixed(1)+' m'):Math.round(p.elevationM)+' m';
  const course=String(compass(position.heading)).padStart(3,'0')+'°';
  const speed=Math.round(3.6*p.speedMps)+' km/h';
  const values=[[clearance?'距坪':'标高',value],['地速',speed],['航向',course]];
  const air=p.aboard&&p.stage==='flight';
  if(air&&!compact)values.push(['升降率',(p.verticalMps>0?'+':'')+p.verticalMps.toFixed(1)+' m/s']);
  if(air&&p.distanceLeftM>1000&&!compact)values.push(['至终点',distanceText(p.distanceLeftM)]);
  const span=Math.min(w-20,(compact?85:112)*values.length),left=(w-span)/2,top=h-(compact?43:56);
  box(c,'#102f37f1',left,top,span,compact?37:48,11);
  for(let i=0;i<values.length;i++){
    const length=span/values.length,mid=left+length*(i+.5);
    if(i)line(c,'#78c6b743',1,left+length*i,top+5,left+length*i,top+(compact?32:42));
    type(c,values[i][0],mid,top+(compact?10:13),compact?10:11,jade);
    type(c,values[i][1],mid,top+(compact?25:31),compact?12:16,ivory,'center',length-9);
  }
  if(air&&p.from!==p.to&&h>160&&w-label>120){
    const from=airSite(p.from),to=airSite(p.to),x0=from.center[0],y0=from.center[1];
    const a=to.center[0]-x0,b=to.center[1]-y0;
    const progress=clamp(((p.point[0]-x0)*a+(p.point[1]-y0)*b)/(a*a+b*b),0,1);
    const width=Math.min(w-label-32,260),left=w-10-width,right=w-20;
    box(c,'#102f37ee',left,8,width,42,8);
    type(c,from.districtName+' → '+to.districtName,left+width/2,22,compact?10:13,ivory,'center',width-12);
    line(c,'#476b67',3,left+10,39,right,39);
    const marker=left+10+(width-20)*progress;
    line(c,jade,3,left+10,39,marker,39);dot(c,gold,marker,39,4);
    return;
  }
  const checks=frame.grade?.checks;
  if(checks?.length&&w-label>144&&h>150){
    const size=compact?16:20,start=w-10-checks.length*size;
    box(c,'#102f37ee',start-7,8,w-start-2,compact?24:30,8);
    for(const [i,q] of checks.entries()){
      const x=start+size*(i+.5),y=compact?20:23;
      dot(c,q.done?jade:'#446b68',x,y,size*.39);
      if(q.done)line(c,ink,1.8,x-3,y,x-1,y+2,x+4,y-3);
      else type(c,String(i+1),x,y,10,ivory);
    }
  }
}
export function drawRotorView(c,frame){
  const {pose:p,width,height}=frame;
  const site=airSite(p.above??p.siteId);
  if(!site||![width,height,frame.nowMs].every(Number.isFinite)||width<8||height<8)return false;
  const top=clamp(frame.topInset??0,0,height*.29),bottom=clamp(frame.bottomInset??0,0,height*.42);
  const w=width,h=height-top-bottom;
  c.save();
  try{
    c.lineJoin='round';c.lineCap='round';c.globalAlpha=1;c.setLineDash([]);
    box(c,storm,0,0,width,height);
    c.translate(0,top);c.beginPath();c.rect(0,0,w,h);c.clip();
    if(p.phase==='door'||p.phase==='lobby')drawLobby(c,w,h,site,p,frame);
    else if(p.phase==='lift')drawLift(c,w,h,site,p,frame);
    else if(p.stage==='flight'&&(!p.above||p.deckM>68)){
      const from=airSite(p.from),to=airSite(p.to);
      drawAirChart(c,{w,h,p:p.point,route:[from.center,to.center],fromName:from.name,toName:to.name});
      const r=Math.min(h,w)*.25;
      arc(c,'#f4f4d566',1,w/2,h/2,r);
      drawRotor(c,{x:w/2,y:h/2,heading:p.heading,ppm:clamp(r/9,3,19),rpm:1,nowMs:frame.nowMs,shadow:5});
    }else drawDeck(c,w,h,site,p,frame);
    overlay(c,w,h,p,site,frame);
    return true;
  }finally{c.restore()}
}
