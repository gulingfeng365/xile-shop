import {Prediction,FootInput,RemoteTracks} from './interpolation.mjs';

// Call after the host's camera-to-world transform. Only draw() and point()
// return predicted coordinates. The movement clock, camera, interactions,
// door checks and formal contact path keep their original sources.
export function walkingChannel({step,room,now=()=>performance.now(),onSample=()=>{},tracks={}}){
 const interp=new RemoteTracks(tracks),local=new Prediction(step);
 let client=null;
 const controls=new FootInput((intent,at)=>{
  if(!client||client.state!=='live'||!local.pose||local.pose.room!==room())return false;
  if(local.pending.length>=local.maxPending){
   client.onError('overload');client.fallback('overload',true);return false;
  }
  const seq=client.send(intent);
  if(seq){
   local.input(seq,intent,at);onSample('input',{seq,...intent,at});
  }
  return seq;
 });
 function reset(){controls.reset();local.reset();interp.reset()}
 function attach(c){
  if(client)throw Error('already attached');
  client=c;
  const frame=c.onFrame,clear=c.onReset;
  c.onFrame=(q,view,at)=>{
   interp.update(q);
   if(q.type==='full')controls.reset();
   const stamp=Math.max(local.at,Math.min(at,q.at+c.offset));
   local.confirm({...q.self,room:room()},q.ack,stamp,{reset:q.type==='full'});
   onSample('ack',{ack:q.ack,at,stamp,x:q.self.x,y:q.self.y});
   frame(q,view,at);
  };
  c.onReset=reason=>{reset();clear(reason)};
  return ()=>{
   controls.cancel(now());c.onFrame=frame;c.onReset=clear;client=null;reset();
  };
 }
 return {attach,reset,local,controls,interp,
  input:(x,y,run)=>controls.sample(x,y,run,now()),
  cancel:()=>controls.cancel(now()),
  point:(p,c)=>interp.point(p,now()-c.offset),
  draw:base=>{
   if(!client||client.state!=='live'||room()!==local.pose?.room||local.pose.vehicle)return base;
   const p=local.point(now()+10);
   if(!p)return base;
   onSample('paint',{at:now(),x:p.x,y:p.y});return p;
  }
 };
}
