// CPU and memory at a single hot point. Protocol serialization is included.
// No client parsing, kernel sockets, packet delay or D1. Not the S5 run.
import {Region} from '../src/region.mjs';
import {regionalView,countVisible} from '../src/interest.mjs';
import {regionKey} from '../src/access.mjs';
import {member,testMap,greet} from './connection.mjs';

export function plaza(n,cap=24,fast=true){
 let t=1000;
 const actors=Array.from({length:n},(_,i)=>member('local'+i,{x:2000+i%40*32,y:2000+Math.floor(i/40)*32,slot:i}));
 const view=regionalView({bounds:testMap,visible:()=>true,priority:(a,b)=>a.slot===(b.slot^1),
  maxDetail:cap,batched:fast});
 const room=new Region({bounds:testMap,key:regionKey(actors[0],testMap),current:()=>true,now:()=>t,wall:()=>1000,...view});
 const connect=performance.now();
 const clients=actors.map(p=>{
  const c=room.connect(p,{send(){},close(){}});
  if(!room.receive(c,JSON.stringify(greet)))throw Error('join');
  return c;
 });
 const joined=performance.now()-connect;
 const durations=[];
 let bytes=room.stats.bytes;
 function frame(){
  t+=100;
  for(const c of clients){
   c.seen=c.number;
   c.actor.x+=c.actor.slot%3?1:-1;
   c.actor.y+=c.actor.slot%3?-1:1;
  }
  const start=performance.now();
  room.broadcast();
  durations.push(performance.now()-start);
  for(const c of clients){
   if(c.closed||countVisible(c.views)!==n-1||c.views.get('local'+(c.actor.slot^1))?.tier!==0)throw Error('visibility');
  }
 }
 function result(){
  const x=durations.slice(2).sort((a,b)=>a-b),p=q=>+x[Math.ceil(q*x.length)-1].toFixed(2);
  const r={n,cap,fast,joined:Math.round(joined),frames:x.length,p50:p(.5),p95:p(.95),
   perFrame:Math.round((room.stats.bytes-bytes)/durations.length),rss:process.memoryUsage().rss};
  room.stop();return r;
 }
 return {frame,result};
}
if(import.meta.main){
 const [n,cap,fast,frames]=process.argv.slice(2).map(Number);
 const p=plaza(n,cap,!!fast);
 for(let i=0;i<frames+2;i++)p.frame();
 console.log(JSON.stringify(p.result()));
}
