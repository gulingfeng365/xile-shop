// Camera follows the actual access path, shaft, measured station and car.
// Tracks are drawn in metres in the line frame, with the current journey
// always running left to right, including the return direction.
import {metre as m} from './city2d-grid.js';
import {airGap} from './city2d-rebuild-air-geometry.js';
import {airfieldFrame} from './city2d-rebuild-air-airfield.js';
import {airGate} from './city2d-rebuild-air-airport.js';
import {airportExpress,expressAt} from './city2d-rebuild-air-express.js';
import {scheduledJet} from './city2d-rebuild-air-connection.js';
import {drawJet} from './city2d-rebuild-air-jet-art.js';
import {drawHall} from './city2d-rebuild-air-hall.js';
import {countdown} from './city2d-rebuild-air-board.js';
import {ink,ivory,gold,jade,pine,mist,storm,type,dot,box,clamp,fade,poly,line,arc,
  distanceText,pilotFigure} from './city2d-rebuild-air-art.js';

const signs={
  concourse:'航站楼换乘',lift:'乘电梯',platform:'步行换乘','wait-express':'等候捷运',
  'board-express':'上车',express:'机场捷运','leave-express':'下车',hall:'机坪步道'
};
export const transferTitle=p=>signs[p.phase]??'机场换乘';

function trainCoordinates(track,q,inbound){
  const dx=q.point[0]-track.from[0],dy=q.point[1]-track.from[1];
  const sn=Math.sin(track.heading),cs=Math.cos(track.heading);
  const u=(dx*cs+dy*sn)/m,v=(dy*cs-dx*sn)/m;
  return inbound?[track.distanceM-u,-v]:[u,v];
}
function train(c,track,x,y,angle,chosen){
  c.save();c.translate(x,y);c.rotate(angle);
  const l=track.length/2,v=track.width/2;
  box(c,'#0c2631',-l+.12,-v+.19,l*2,v*2,.55);
  box(c,ink,-l,-v,l*2,v*2,.55);
  box(c,chosen?'#f6f0cf':'#b7d3c6',-l+.08,-v+.08,l*2-.16,v*2-.16,.49);
  box(c,pine,-l+1,-v+.31,l*2-2,v*2-.62,.15);
  for(const sign of [-1,1]){
    box(c,'#164254',sign*l-(sign===1?.9:-.2),-v+.36,.7,v*2-.72,.26);
    box(c,jade,sign*l-(sign===1?.94:-.16),-v+.64,.17,v*2-1.28,.08);
    for(let i=-4;i<=4;i++){
      if(i===0)continue;
      const u=i<0?i-.23:i-.58;
      box(c,'#729895',u,sign*.61-.3,.76,.6,.13);
      box(c,'#c3d9c6',u+.09,sign*.61-.19,.48,.38,.12);
    }
    box(c,gold,-.8,sign*(v-.18)-.105,1.6,.21,.08);
  }
  c.restore();
}

function progress(c,w,h,track,loc,frame){
  const {pose:p}=frame,q=p.transfer;
  const f=clamp(loc[0]/track.distanceM,0,1),width=Math.min(w*.9,520),x=(w-width)/2;
  const edge=Math.min(64,width*.23);
  const y=h-(h<185?18:29),l=x+edge,r=x+width-edge;
  const small=w<445||h<185;
  const km=Math.max(0,track.railM*(1-f)),speed=Math.round(p.speedMps*3.6);
  box(c,'#0b2c37eb',x-4,y-14,width+8,28,9);
  type(c,q.reverse?'机坪':'航站楼',l-8,y,small?10:12,mist,'right',edge-10);
  type(c,q.reverse?'航站楼':'机坪',r+8,y,small?10:12,mist,'left',edge-10);
  line(c,'#567776',3,l,y,r,y);line(c,jade,3,l,y,l+(r-l)*f,y);
  for(const u of [l,r])dot(c,ivory,u,y,3);
  dot(c,gold,l+(r-l)*f,y,5);
  if(h<140)return;
  const suffix=p.phase==='wait-express'?'距发车 '+countdown(q.departMs-frame.nowMs):
    p.phase==='express'?speed+' 公里/时  ·  余 '+distanceText(km):transferTitle(p);
  const text='捷运 '+String(q.index+1).padStart(2,'0')+' 号  ·  '+suffix;
  const span=Math.min(w-12,small?220:274);
  box(c,'#0b2c37e8',(w-span)/2,6,span,25,8);
  type(c,text,w/2,18,small?10:12,ivory,'center',span-12);
}

function railway(c,{w,h,site,p,frame}){
  const track=airportExpress(site),q=p.transfer,reverse=q.reverse;
  const loc=trainCoordinates(track,p,reverse),[u,v]=loc;
  const s=clamp(Math.min(w/23,h/13),3,26),center=h*.49;
  const left=u-w/(2*s),right=u+w/(2*s);
  const moving=p.phase==='express'&&p.speedMps>8;
  const {radius:r,width}=track;
  c.save();c.translate(w/2-u*s,center-v*s);c.scale(s,s);
  const span=right-left+8;
  box(c,'#16333c',left-4,-r-54,span,2*r+108);
  for(let x=Math.floor((left-6)/12)*12;x<right+12;x+=12){
    box(c,'#22434b',x,-r-7,11.86,2*r+14);
    for(const sign of [-1,1]){
      box(c,'#466067',x+.12,sign*r-3,11.75,6);
      box(c,'#538379',x+.35,sign*r-3.85,2.7,.18);
      box(c,'#b4cfbb',x+.35,sign*r-3.82,2.6,.08);
      if(!moving)for(let j=0;j<12;j++)if(x+j>=0&&x+j<track.distanceM)
        box(c,'#395861',x+j+.02,sign*r-.91,.29,1.82);
    }
  }
  const t0=Math.max(0,left-4),t1=Math.min(track.distanceM,right+4);
  for(const stop of [0,track.distanceM]){
    if(Math.abs(stop-u)>w/(2*s)+r+4)continue;
    const first=stop===0?Math.PI/2:-Math.PI/2;
    arc(c,'#466067',6,stop,0,r,first,first+Math.PI);
    for(const t of [-.67,.67])arc(c,'#c4c8b7',.12,stop,0,r+t,first,first+Math.PI);
  }
  for(const sign of [-1,1]){
    for(const y of [-.67,.67]){
      box(c,'#1a3843',t0,sign*r+y-.12,t1-t0,.25);
      box(c,'#c4c8b7',t0,sign*r+y-.10,t1-t0,.11);
    }
    box(c,'#749690',t0,sign*r+2.2,t1-t0,.12);
  }
  for(const stop of [0,track.distanceM]){
    if(Math.abs(stop-u)>w/(2*s)+10)continue;
    const edge=r-width/2-.1;
    box(c,ink,stop-8,-edge,16,edge*2,.6);
    box(c,'#d8d6c5',stop-7.85,-edge+.12,15.7,edge*2-.24,.5);
    for(let i=-7;i<=7;i+=2)for(let j=-15;j<=15;j+=2)
      box(c,'#ece6d3',stop+i-.77,j-.9,1.84,1.82,.05);
    for(const side of [-1,1]){
      for(const n of [-7,-5,-3,1,3,5]){
        box(c,'#9baf99',stop+n,side*(edge-.38)-.2,1.78,.40,.08);
      }
      box(c,gold,stop-7.35,side*(edge-.69)-.07,14.7,.14);
      for(const y of [3.8,8.2,12.5]){
        const toward=stop===0?-1:1;
        line(c,pine,.1,stop-.3,side*y-toward*.14,stop,side*y+toward*.15,stop+.3,side*y-toward*.14);
      }
      for(const x of [-5.9,5.9]){
        box(c,'#658a82',stop+x-.28,side*6.7-2,.56,4,.12);
        for(let j=0;j<5;j++)box(c,'#386168',stop+x-.34,side*6.7-1.9+.8*j,.68,.59,.1);
      }
    }
    box(c,'#477675',stop-1.5,-1.5,3,3,.22);
    box(c,'#c8dcce',stop-1.32,-1.32,2.64,2.64,.11);
    for(let i=-1;i<=1;i++)box(c,'#6a918b',stop+i*.79-.35,-1,.7,2,.07);
  }
  for(const car of track.vehicles){
    const vehicle=expressAt(track,car.index,frame.nowMs);
    const [x,y]=trainCoordinates(track,vehicle,reverse);
    if(x<left-9||x>right+9||Math.abs(y-v)>h/(2*s)+5)continue;
    const angle=vehicle.heading-track.heading-(reverse?Math.PI:0);
    train(c,track,x,y,angle,car.index===q.index);
  }
  c.restore();
  const f=clamp(s/24,.52,1.25);
  arc(c,p.phase==='express'?gold:pine,2,w/2,center,s*.58);
  pilotFigure(c,frame,w/2,center,f,p.phase==='platform'?frame.nowMs*.012:0);
  progress(c,w,h,track,loc,frame);
}

function lift(c,{w,h,site,p,frame}){
  const desk=airGap(p.point,site.shaft)<.01;
  const top=desk?site.terminalM:site.deckM,bottom=desk?site.tunnel.startM:site.tunnel.endM;
  const up=desk?p.transfer.reverse:!p.transfer.reverse;
  const high=desk?'航站楼':'机坪',span=Math.min(w-20,510),x=(w-span)/2;
  const gap=clamp(w*.10,13,40),cabW=clamp(span*.39,60,176),cabH=clamp(h*.54,45,cabW*1.13);
  const left=x+gap,mid=h*.5,right=left+cabW;
  box(c,fade(c,0,0,w,h,'#173c45','#0c2f3a'),0,0,w,h);
  box(c,'#0b2633',left-10,0,cabW+20,h);
  for(const u of [left-7,left+5,right-8,right+3])box(c,'#678480',u,0,3,h);
  const metres=cabH/2.8;
  for(let n=-4;n<=4;n++){
    const y=mid+(p.elevationM-Math.round(p.elevationM/3)*3+n*3)*metres;
    box(c,'#547975',left-13,y,cabW+26,6);
  }
  const y=mid-cabH/2;
  box(c,'#90b3a3',left,y,cabW,cabH,6);
  box(c,'#203f48',left+4,y+4,cabW-8,cabH-8,5);
  box(c,fade(c,0,y,0,y+cabH,'#c0d6c7','#528782'),left+8,y+8,cabW-16,cabH-16,3);
  box(c,'#e4ead8',left+cabW*.18,y+8,cabW*.64,4,2);
  for(let i=1;i<4;i++)line(c,'#5c7f7f',1,left+i*cabW/4,y+14,left+i*cabW/4,y+cabH-10);
  box(c,gold,left+8,y+cabH-12,cabW-16,4);
  pilotFigure(c,frame,left+cabW*.5,mid+cabH*.30,clamp(cabH/58,.6,2.1));
  const rail=right+gap,low=h-16;
  const f=clamp((top-p.elevationM)/(top-bottom),0,1);
  line(c,'#537a74',4,rail,16,rail,low);
  for(const py of [16,low])dot(c,jade,rail,py,4);
  dot(c,gold,rail,16+(low-16)*f,6.5);
  const tx=rail+15,len=Math.max(8,x+span-tx);
  type(c,high,tx,16,11,mist,'left',len);
  type(c,'捷运站台',tx,low,11,mist,'left',len);
  if(h>80)type(c,(up?'↑ ':'↓ ')+Math.round(p.speedMps*10)/10+' 米/秒',tx,mid-9,w<460?12:17,gold,'left',len);
  if(h>115)type(c,'距 '+(up?high:'站台')+' '+Math.round(Math.abs(p.elevationM-(up?top:bottom)))+' 米',
    tx,mid+14,w<460?10:13,ivory,'left',len);
}

function walkway(c,{w,h,site,p,frame}){
  const gate=airGate(site.id,p.transfer.service),[u,v]=airfieldFrame(site,p.point);
  const [sx,sy]=airfieldFrame(site,site.dock.point),s=clamp(Math.min(w/26,h/18),3,25);
  const left=u-w/(2*s),right=u+w/(2*s);
  const cy=clamp(51,v-h*.33/s,v+h*.33/s);
  const y=site.hallM;
  box(c,'#93ab95',0,0,w,h);
  c.save();c.translate(w/2-u*s,h/2-cy*s);c.scale(s,s);
  box(c,'#b4bcaf',left-2,20,right-left+4,39);
  box(c,'#717f79',left-2,47.5,right-left+4,11.5);
  box(c,'#e2e2cb',left-2,47.7,right-left+4,11.1);
  for(let i=Math.floor(left)-2;i<right+1;i+=2)
    for(let k=0;k<5;k++)box(c,'#efedd8',i,48+k*2.1,1.88,1.98);
  for(const g of site.doors){
    if(g.x<left-14||g.x>right+14)continue;
    const gx=g.x-2.25;
    box(c,'#648781',g.x-10,31,20,15);
    line(c,gold,.1,g.x-18,40,g.x+18,40);
    box(c,g===gate?pine:'#637f80',gx-3.6,47.3,7.2,2.5,.3);
    type(c,'G '+g.code,gx,48.5,1.28,g===gate?ivory:mist,'center',6);
    for(let i=0;i<7;i++)box(c,'#e9eddb',gx-.7,43+i*.56,1.4,.28);
  }
  const origin=airfieldFrame(site,gate.gate)[0];
  const lo=Math.min(sx,origin),hi=Math.max(sx,origin);
  const dir=(p.transfer.reverse?-1:1)*Math.sign(origin-sx);
  box(c,'#396860',lo,y-.85,hi-lo,1.7,.15);
  box(c,'#88a69b',lo,y-.61,hi-lo,1.22);
  for(let x=Math.max(lo,Math.floor(left/2)*2);x<Math.min(right,hi);x+=2){
    line(c,'#568379',.065,x,y-.61,x,y+.61);
    line(c,ivory,.1,x-.3*dir,y-.25,x,y,x-.3*dir,y+.25);
  }
  box(c,'#436c66',sx-1.3,sy-1.3,2.6,2.6,.24);
  box(c,'#bccfbc',sx-1.1,sy-1.1,2.2,2.2,.15);
  for(let i=-1;i<=1;i++)box(c,'#698880',sx+i*.62-.25,sy-.8,.5,1.6,.05);
  c.restore();
  const px=a=>w/2+(a-u)*s,py=b=>h/2+(b-cy)*s;
  if(frame.run&&(frame.commercial||frame.itinerary.stage==='aboard')){
    const plane=scheduledJet(frame.run.aircraftId,frame.nowMs);
    if(plane?.station===site.id){
      const [x,z]=airfieldFrame(site,plane.point);
      drawJet(c,{x:px(x),y:py(z),heading:Math.PI,scale:s/m,service:gate.service,shadow:4});
    }
  }
  const target=p.transfer.reverse?[sx,sy]:airfieldFrame(site,gate.gate);
  const range=Math.hypot(target[0]-u,target[1]-v);
  const text=(p.transfer.reverse?'捷运':'G'+gate.code)+'  ·  '+distanceText(range);
  const tag=clamp(px(target[0]),60,w-60);
  box(c,'#0e343eec',tag-54,8,108,24,7);
  type(c,text,tag,20,11,ivory,'center',99);
  const personY=py(v);
  arc(c,gold,2,w/2,personY,s*.63);
  pilotFigure(c,frame,w/2,personY,clamp(s/21,.5,1.2),frame.nowMs*.013);
}

export function drawTransfer(c,options){
  const {phase}=options.p;
  if(phase==='concourse')return drawHall(c,options);
  if(phase==='lift')return lift(c,options);
  if(phase==='hall')return walkway(c,options);
  return railway(c,options);
}
