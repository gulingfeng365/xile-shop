// Server-only, closed registry. A segment is linear in the centre; rotation
// uses a circumscribed disk so intermediate corners cannot escape the box.
import {stationaryRoadOverlap} from '../../site/city2d-traffic.js';

function envelope(a,b){
 if(a.level!==b.level||a.halfLength!==b.halfLength||a.halfWidth!==b.halfWidth)return null;
 if(a.x===b.x&&a.y===b.y&&a.c===b.c&&a.s===b.s)return b;
 const turn=a.c!==b.c||a.s!==b.s;
 const radius=Math.hypot(b.halfLength,b.halfWidth);
 const dx=Math.abs(b.x-a.x)/2,dy=Math.abs(b.y-a.y)/2;
 const halfLength=dx+(turn?radius:Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth);
 const halfWidth=dy+(turn?radius:Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth);
 if(!(halfLength<=1024&&halfWidth<=1024))return null;
 return {x:a.x/2+b.x/2,y:a.y/2+b.y/2,c:1,s:0,halfLength,halfWidth,level:b.level};
}

// Keep endpoints for the next step. Only the collision view expands to
// include the interval. Never accumulate a previous sweep as a new pose.
function sceneInterval(previous,states,elapsed,scheduled=new Set()){
 const prior=new Map(previous.map(s=>[s.id,s]));
 const projected=[],physical=[];
 for(const s of states){
  const old=prior.get(s.id);
  if(s.kind==='seat'){
   if(old&&(old.seatId!==s.seatId||old.vehicleId!==s.vehicleId))return null;
   projected.push(s);
   continue;
  }
  if(!s.body&&!old?.body){projected.push(s);continue}
  const body=s.body&&old?.body?envelope(old.body,s.body):s.body??old.body;
  if(!body||body.halfLength>1024||body.halfWidth>1024)return null;
  if(old?.body&&s.body&&body!==s.body){
   if(s.kind==='closure')return null;
   // A long gap can only be swept when both poses were derived from
   // one immutable straight segment, including park-to-park observations.
   if(!scheduled.has(s.id)&&(elapsed>2000||(s.state==='parked'&&old.state==='parked')))return null;
  }
  // A removed barrier or a departing vehicle still occupied the start.
  const current={...(s.body?s:old),body};
  for(const other of physical){
   if(current.kind==='closure'&&other.kind==='closure')continue;
   if(stationaryRoadOverlap(body,other.body))return null;
  }
  physical.push(current);
  projected.push(current);
 }
 return projected;
}

// Additional isolated actors are enrolled once in the immutable manifest.
// Their clock is the same processed motion clock used by the surveyed fleet.
// No per-request poses, timers, or client supplied coordinates.
export function enrolledSceneStates(catalog,manifest,key,enabled){
 const entries=JSON.parse(manifest),n=catalog.roster.length;
 if(!Array.isArray(entries)||JSON.stringify(entries.slice(0,n))!==JSON.stringify(catalog.roster))return null;
 if(entries.length===n)return catalog.states;
 if(!enabled||entries.length>512)return null;
 const states=[...catalog.states];
 for(const entry of entries.slice(n)){
  const current=scheduledPose(entry,key,catalog.signature);
  if(!current)return null;
  states.push(current);
 }
 return states;
}

function scheduledPose(entry,key,signature){
  const {id,kind,segment}=entry,body={...entry.body};
  if(!['vehicle','person','closure'].includes(kind)||!entry.body||entry.epoch!==key.epoch||
     entry.groundSignature!==signature)return null;
  let state=kind==='vehicle'?'parked':'present';
  if(segment!==undefined){
   const {start,end,dx,dy}=segment;
   if(kind==='closure'||![start,end].every(Number.isSafeInteger)||start<0||end<=start||
      ![dx,dy].every(Number.isFinite)||Math.hypot(dx,dy)>720)return null;
   const t=Math.max(0,Math.min(1,(key.motionMs-start)/(end-start)));
   body.x+=dx*t;
   body.y+=dy*t;
   if(kind==='vehicle'&&t>0&&t<1)state='moving';
  }
  return {id,kind,state,body};
}

export function collisionView(roster,old,states,key,signature,owner){
 const scheduled=new Set();
 for(const entry of roster){
  if(!Object.hasOwn(entry,'segment'))continue;
  const matches=(list,k,ground)=>{
   const expected=scheduledPose(entry,k,ground);
   return expected&&JSON.stringify(expected)===JSON.stringify(list.find(s=>s.id===entry.id));
  };
  if(!matches(states,key,signature)||old&&!matches(old.states,old.key,old.groundSignature))return null;
  scheduled.add(entry.id);
 }
 const view=sceneInterval(old?.states??[],states,key.motionMs-(old?.key.motionMs??key.motionMs),scheduled);
 if(!view||!owner?.transit)return view;
 // The fleet/foot owner projects its own bodies separately. Test them here
 // before persistence, without duplicating a seated passenger on the road.
 const occupied=[...owner.transit];
 if(owner.seq!=null&&owner.lease==null){
  if(!Number.isFinite(owner.x)||!Number.isFinite(owner.y))return null;
  occupied.push({x:owner.x,y:owner.y,c:1,s:0,halfLength:8.25,halfWidth:8.25,level:'surface'});
 }
 if(view.some(s=>s.body&&occupied.some(b=>stationaryRoadOverlap(s.body,b))))return null;
 return view;
}
