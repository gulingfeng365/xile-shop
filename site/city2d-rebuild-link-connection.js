// The rail destination chooser uses the surveyed running alignments. Only a
// timed, host-returned itinerary may populate the connection sheet.
import {connections,railAxes} from './city2d-hubs.js';

const ink='#11393d',paper='#fffbee',blue='#126aab',green='#287653';
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const sampled=new Map(),stations=new Map();
for(const axis of railAxes){
  const train=connections.find(l=>l.name===axis.name&&l.mode==='高铁');
  if(!train)continue;
  const path=Array.from({length:65},(_,i)=>axis.at(axis.length*i/64));
  sampled.set(axis.name,path);
  stations.set(train.path[0],path[0]);stations.set(train.path[1],path.at(-1));
}

export function connectionInfo(v,{duration,metres}){
  if(v.page==='railTarget')return {mode:'hsr',title:v.station.name+'  →  '+v.railTarget.name,
    sub:'铁路网 · 选择最终目的站',top:'按最早到达规划',cost:'分段购票',
    note:'查时刻不会订票。每次换乘都需出站，再从本站进站候车。'};
  const r=v.connection,p=v.plan,f=p.fare;
  const amount=f.payable?(f.free?'首程免付':'首程约 '+f.amount+' 币'):'首程票价待核';
  return {mode:'hsr',title:r.from+'  →  '+r.to,sub:'铁路 · '+r.legs.length+' 程 · '+
    (r.transfers?'换乘 '+r.transfers+' 次':'直达'),time:metres(r.metres),top:'预计 '+duration(r.durationMs),
    cost:amount,note:p.canStart?'按及时上下车估算。每程单独确认票价与车次，不预留下一程。':
      '从首站入口起算。到站后重新确认车次与票价。'};
}

function network(c,v,w,h,{rect,text,line,dot}){
  rect(c,0,0,w,h,'#e8f2e7');
  const values=Array.from(stations,([name,p])=>({name,...p}));
  if(!values.length)return;
  const xs=values.map(s=>s.x),ys=values.map(s=>s.y);
  const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
  const label=clamp(w*.201,48,154),pad=Math.min(h*.12,23);
  const scale=Math.min((w-2*label-32)/Math.max(1,r-l),(h-2*pad)/Math.max(1,b-t));
  const x=p=>w/2+(p.x-(l+r)/2)*scale,y=p=>h/2+(p.y-(t+b)/2)*scale;
  for(const path of sampled.values()){
    c.beginPath();c.moveTo(x(path[0]),y(path[0]));
    for(let i=1;i<path.length;i++)c.lineTo(x(path[i]),y(path[i]));
    c.lineWidth=2.3;c.strokeStyle='#368da2';c.lineJoin='round';c.stroke();
  }
  // Pack labels independently on either side of the track drawing. Keep
  // the station coordinates fixed when the two dense terminal clusters meet.
  const sorted=values.sort((a,b)=>a.x-b.x),half=Math.ceil(sorted.length/2);
  const step=Math.min((h-8)/half,clamp(h/6,16,42));
  const font=clamp(Math.min(w*.036,step*.49),7,18);
  for(const side of [-1,1]){
    const stops=(side===-1?sorted.slice(0,half):sorted.slice(half)).sort((a,b)=>a.y-b.y);
    let last=-step/2+4;
    for(const [i,s] of stops.entries()){
      const cx=side===-1?label*.5+5:w-label*.5-5;
      const cy=Math.max(last+step,Math.min(y(s),h-4-(stops.length-i-.5)*step));
      const selected=s.name===v.railTarget.name,origin=s.name===v.station.name;
      const color=selected?'#bd4821':origin?green:ink;
      last=cy;s.color=color;s.size=origin||selected?5:3;
      line(c,cx-side*label*.5,cy,x(s),y(s),selected||origin?color:'#7a9c99',selected||origin?1.7:.85);
      const name=(origin?'起 · ':selected?'终 · ':'')+s.name;
      rect(c,cx-label*.5,cy-step*.42,label,step*.84,selected||origin?color:'#ffffffdb',Math.min(step*.21,6));
      text(c,name,cx,cy,font,origin||selected?paper:ink,label-6,'center');
    }
  }
  for(const s of values.sort((a,b)=>a.size-b.size)){
    dot(c,x(s),y(s),s.size+1.3,paper);dot(c,x(s),y(s),s.size,s.color);
  }
}

function schedule(c,v,w,h,g){
  const {rect,text,line,dot,duration}=g;
  const {connection:r,railIndex:index}=v;
  const selected=r.legs[index];
  const header=clamp(h*.135,16,33),footer=clamp(h*.19,23,52);
  const available=h-header-footer,visible=Math.min(r.legs.length,Math.max(1,Math.floor(available/30)));
  const first=clamp(index-Math.floor(visible/2),0,r.legs.length-visible);
  const size=Math.min(available/visible,64),top=header+(available-size*visible)/2;
  const pad=clamp(w*.036,7,25),control=clamp(w*.16,36,106);
  const x=w*.236,d=w*.524,right=w-pad;
  const font=clamp(Math.min(size*.418,w*.036),8,17);
  rect(c,0,0,w,h,'#f3f6ec');rect(c,0,0,w,header,'#d4e6dc');
  const head=clamp(header*.465,8,13);
  text(c,'车次',pad+control*.5,header*.5,head,ink,control,'center');
  const range=visible===r.legs.length?'乘车区间':(first+1)+'–'+(first+visible)+' / '+r.legs.length+' 程';
  text(c,range,d,header*.5,head,ink,w*.37,'center');
  text(c,'到站用时',right,header*.5,head,ink,w*.206,'right');
  for(let j=0;j<visible;j++){
    const i=first+j,l=r.legs[i],cy=top+size*(j+.5),active=i===index;
    const color=l.mode==='rail'?green:blue;
    if(active)rect(c,0,cy-size/2,w,size,'#d9eff5');
    const height=clamp(size*.65,12,32);
    rect(c,pad,cy-height/2,control,height,color,4);
    text(c,l.service,pad+control*.5,cy,font,paper,control-5,'center');
    if(i)line(c,x,cy-size/2,x,cy,'#60938f',2);
    if(i<r.legs.length-1)line(c,x,cy,x,cy+size/2,'#60938f',2);
    dot(c,x,cy,active?5:3.6,color);
    if(active)dot(c,x,cy,2.2,paper);
    text(c,l.from+' → '+l.to,d,cy,font,ink,w*.478,'center');
    text(c,duration(l.arriveMs-r.departureMs),right,cy,font*.92,ink,w*.196,'right');
  }
  rect(c,0,h-footer,w,footer,'#246164');
  const detail='第 '+(index+1)+' 程  ·  步行及电梯 '+duration(selected.walkMs)+'  ·  候车与停站 '+
    duration(selected.waitMs+selected.doorMs)+'  ·  乘车 '+duration(selected.arriveMs-selected.departMs);
  text(c,detail,w/2,h-footer*.5,clamp(footer*.35,9,14),paper,w-2*pad,'center');
}

export function drawConnection(c,v,w,h,g){
  if(v.page==='railTarget')network(c,v,w,h,g);
  else schedule(c,v,w,h,g);
}
