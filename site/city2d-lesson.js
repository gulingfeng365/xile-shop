import {address} from './city2d-jobs.js';
import {profile} from './city2d-reactions.js';
// The class shares one clock and one pencil. Decisions use the same
// coordinates and time boundaries in the browser and the world worker.
export const seat=[193,248];
export const desks=[
 [298,197,'讲师'],[129,228,'邻座'],[616,228,'旁听生'],[200,417,'同学'],[696,417,'班长']
];
const names=[['李知行','周晴','沈方','唐小满','姜禾'],['顾安','陈初','方可','林青','孟然'],['严枫','何雨','蓝星','杨夏','莫远']];
export function classmates(city){
 return desks.map(([x,y,job],i)=>({id:'lesson-'+city+'-'+i,seat:i,x,y,job,name:names[city%3][i],
  color:['#265e57','#d69a49','#7b6089','#507398','#b76755'][i],hair:i,step:0,dir:0,
  greeting:i?'今天要画叶脉，你带笔了吗？':'今天我们观察银杏的叶脉。',
  reply:i?'坐到窗边吧，光线好。':'看叶柄，两条细脉会慢慢分开。'}))
}
const positions={floor:[162,242],kicked:[345,257],thrown:[419,491]};
// Window on the left of the university entrance, on the same pavement.
export function windowFoot(city){
 const {i,j}=address(city,5);
 return [i*840+([668,666,658][city]??640)-54,j*720+200]
}
export function lessonState(city,q,me,now,x,y,floor=2){
 const active=q&&now<q.end;
 const attending=!!active&&me.lesson?.city===city&&me.lesson.start===q.start&&!me.lesson.skipped&&!me.lesson.excused;
 const phase=!active?'idle':now<q.drop?'writing':q.phase;
 const outside=floor===0;
 const elapsed=(now-(q?.changed??q?.drop))/50000;
 const pos=outside?(phase==='window'&&elapsed>=.9?windowFoot(city):null):floor===2?positions[phase]:null;
 const near=!!pos&&(phase!=='thrown'||y>=458)&&Math.hypot(x-pos[0],y-pos[1])<=70;
 const canJoin=Math.hypot(x-seat[0],y-seat[1])<=65&&!attending&&
  !(active&&me.lesson?.city===city&&me.lesson.start===q.start);
 const options=[];
 if(floor===2&&canJoin)options.push('join');
 if(floor===2&&attending)options.push('skip','excuse');
 if(near)options.push('return');
 if(near&&phase==='floor')options.push('kick','throw','window');
 const response=q?.response;
 const mine=me.classIncident?.city===city&&me.classIncident.at===q?.changed;
 if(floor===2&&mine&&['confront','scold'].includes(response)&&elapsed<14)options.push('apologize');
 return {city,phase,pos,elapsed,outside,response,actorX:q?.actorX,actorY:q?.actorY,mine,attending,options,start:q?.start,near,remaining:active?Math.ceil((q.end-now)/50000):0}
}
export function drawPencil(c,q,t){
 const windowThrow=q.phase==='window'&&!q.outside&&q.elapsed<.75;
 const throwing=q.phase==='thrown'||windowThrow;
 if(!q.pos&&!throwing)return;
 const f=Math.min(1,Math.max(0,q.elapsed/.75));
 let [x,y]=windowThrow?[150,43]:q.pos;
 let lift=0,spin=0;
 if(throwing||q.phase==='kicked'){
  const d=throwing?f:f*(2-f);
  x=162+(x-162)*d;y=242+(y-242)*d;
  lift=Math.sin(f*Math.PI)*(windowThrow?44:throwing?92:8);
  spin=f*Math.PI*4
 }else if(q.phase==='floor'){
  const d=Math.min(1,f*1.75);x=131+31*d;y=213+29*d;
  lift=Math.abs(Math.sin(d*Math.PI*2))*13*(1-d)
 }
 c.save();c.fillStyle='#69432955';c.beginPath();c.ellipse(x,y+3,12,4,0,0,Math.PI*2);c.fill();
 c.translate(x,y-lift);c.rotate(spin-.42);
 c.fillStyle='#644b3180';c.fillRect(-13,1,27,5);
 c.fillStyle='#734025';c.fillRect(-13,-4,24,7);
 c.fillStyle='#ffbf36';c.fillRect(-12,-3,22,5);
 c.fillStyle='#ff8166';c.fillRect(-14,-3,5,5);
 c.fillStyle='#ffecd1';c.beginPath();c.moveTo(11,-4);c.lineTo(18,0);c.lineTo(11,3);c.fill();
 c.fillStyle='#302c22';c.fillRect(16,-1,3,2);c.restore();
 c.save();c.strokeStyle='#fff8c8';c.lineWidth=2;c.beginPath();
 c.ellipse(x,y,23+Math.sin(t/240)*2,11,0,0,Math.PI*2);c.stroke();c.restore()
}

// All observers use the same event time for the owner's motion and dialogue.
export function reactInClass(q,owner,t){
 const age=q.elapsed;
 const {temper,fitness}=profile(owner);
 owner.greeting=temper+' · 体魄 '+fitness+'。'+owner.greeting;
 if(q.phase==='idle'||q.phase==='writing')return;
 if(q.phase==='floor')return '呀，我的笔掉了！';
 if(q.phase==='returned')return age<4?'谢谢你帮我捡笔！':null;
 const first={window:'你怎么能把我的笔扔到楼下呢？',thrown:'你把笔扔到走廊干吗？',kicked:'怎么滚到过道了？'}[q.phase];
 if(age<3.6)return first;
 if(q.response==='calm')return age<12?'行吧，帮我找回来。':null;
 if(age>15)return;
 const progress=Math.min(1,(age-3.6)/1.5,Math.max(0,(15-age)/1.5));
 owner.wave=Math.sin(t/103);
 if(q.response==='scold'){
  owner.gesture='direct';
  return '你有病啊？拿我的东西撒什么气！'
 }
 if(q.response==='confront'){
  const dx=(q.actorX??seat[0])-owner.x,dy=(q.actorY??seat[1])-owner.y;
  const distance=Math.hypot(dx,dy);
  const advance=progress*Math.max(0,distance-27)/Math.max(1,distance);
  owner.x+=dx*advance;owner.y+=dy*advance;owner.gesture='back';
  owner.step=progress<1?Math.sin(t/70)*3:0;
  return '你再动我东西试试！'
 }
 owner.x+=progress*(q.phase==='kicked'?184:148);
 owner.y+=progress*30;
 owner.step=progress<1?Math.sin(t/70)*3:0;
 return q.phase==='window'?'我得下楼找笔了。':'我的笔呢？别踩到！'
}
