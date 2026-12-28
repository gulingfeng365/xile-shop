import {bundle} from './miniflare.mjs';
import {decode,encode} from './packed.mjs';
import {activeRoom} from './terrain.mjs';
import {mapChannel} from './map-channel.mjs';
import {transport} from './load/transport.mjs';
import {unit} from './load/scenarios.mjs';
import {time} from './instrument.mjs';

export function walkTrial({wireTime=()=>0,network}={}){
 const counters={attempts:0,retransmit:0};
 let next=512;
 const link=network?()=>({
  up:transport(network,unit(next++),counters),
  down:transport(network,unit(next++),counters)
 }):null;
 const events=[[],[]];
 const a=mapChannel({
  wireTime,link,create:activeRoom,
  onGrant(r,c,p){
   if(c.actor.vehicle!==p.vehicle||c.actor.room!==p.room)return r.close(c,'access');
   r.confirm(c,{...p,x:c.actor.x,y:c.actor.y,vx:c.actor.vx,vy:c.actor.vy});
  },
  record(index,way,raw){
   const q=JSON.parse(raw);
   if(q.type==='input')events[index].push({way,at:time(),seq:q.seq,dx:q.dx,dy:q.dy});
   if(q.type==='delta'&&q.up.length)events[index].push({way,at:time(),x:q.up[0].x,y:q.up[0].y});
  },
  extra:`
import {walkingChannel} from './xlrt-walk.js';
const walkSamples=[];
let trialPace=160;
const walking=walkingChannel({room:roomKey,
 step(p,i,ms){
  const d=trialPace*ms/1000/Math.max(1,Math.hypot(i.dx,i.dy));
  let x=p.x,y=p.y;
  if(i.dx&&walkable(x+i.dx*d,y))x+=i.dx*d;
  if(i.dy&&walkable(x,y+i.dy*d))y+=i.dy*d;
  return {x,y};
 },
 onSample:(type,p)=>{if(walkSamples.length<5000)walkSamples.push({...p,type,at:performance.timeOrigin+p.at})}
});
window.__walk={walking,walkSamples,
 // Reuse the original unmodified manual collision function synchronously.
 // The test pose never survives a frame and cannot issue a presence write.
 sweep(u,v,steps){
  const start=[x,y,dir];const points=[];
  try{
   x=u;y=v;
   for(const [a,b] of steps){steer(a,b,true);points.push([x,y])}
  }finally{[x,y,dir]=start}
  return points;
 }
};
window.addEventListener('blur',()=>{walking.cancel();down.clear()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){walking.cancel();down.clear()}});
`,
  options:'point:walking.point,',
  onStart:'this.release?.();this.release=walking.attach(this.client);',
  modify(files){
   files['/xlrt-walk.js']=encode(bundle('../src/walking-channel.mjs'));
   let map=decode(files,'/city2d.js');
   const patch=(where,value)=>{
    if(map.split(where).length!==2)throw Error('map steering site changed');
    map=map.replace(where,()=>value);
   };
   const move='const noteStep=()=>{if(x!==px||y!==py){';
   patch(move,'if(window.__walk&&!car){trialPace=waterPace;window.__walk.walking.input(a,b,wants)}\n  '+move);
   patch('paintOffset({x,y},ownHit)','paintOffset(window.__walk?window.__walk.walking.draw({x,y}):{x,y},ownHit)');
   files['/city2d.js']=encode(map);
  }
 });
 const timer=setInterval(()=>{for(const room of a.areas.values())room.sim.tick(room)},10);
 return {...a,events,counters,end:()=>clearInterval(timer)};
}
