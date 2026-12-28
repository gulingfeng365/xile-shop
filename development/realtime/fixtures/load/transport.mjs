// One ordered stream per direction and connection. A lost segment costs
// a retransmission delay, never an out-of-order message on a WS stream.
// The buckets are for the isolated client and two-browser probes only.
export function transport({rtt,loss,jitter},random,counters,{schedule=setTimeout,cancel=clearTimeout}={}){
 if(![rtt,loss,jitter].every(Number.isFinite)||rtt<0||rtt>300||loss<0||loss>.03||
    jitter<0||jitter>Math.min(10,rtt)||typeof random!=='function')throw Error('link configuration');
 let arrival=0,closed=false;
 const waiting=[];
 function release(){
  while(!closed&&waiting[0]?.ready)waiting.shift().send();
 }
 function push(at,send){
  if(closed)return;
  const variation=jitter*(random()-.5);
  const retry=random()<loss;
  if(retry)counters.retransmit++;
  counters.attempts++;
  const due=arrival=Math.max(at+rtt/2+variation,arrival)+(retry?Math.max(rtt,100):0);
  const packet={ready:false,send};
  waiting.push(packet);
  packet.timer=schedule(()=>{packet.ready=true;release()},Math.max(0,Math.ceil(due-at)));
 }
 push.close=()=>{
  closed=true;
  for(const p of waiting)cancel(p.timer);
  waiting.length=0;
 };
 return push;
}
