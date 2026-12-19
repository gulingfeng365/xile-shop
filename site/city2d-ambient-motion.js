import {roadVehicleContact,stationaryRoadOverlap,verticalLaneInterpolator,followingVehicleEnvelope,rollWheelSpin} from './city2d-traffic.js';

const angleBetween=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const radius=b=>b.halfLength+b.halfWidth;
const near=(a,b,pad=0)=>Math.abs(a.x-b.x)<radius(a)+radius(b)+pad&&Math.abs(a.y-b.y)<radius(a)+radius(b)+pad;
const overlap=(a,b)=>near(a,b)&&stationaryRoadOverlap(a,b);
const padded=(mover,moverBody,other)=>followingVehicleEnvelope(mover,moverBody,other)??other;
const tooClose=(mover,moverBody,other)=>overlap(moverBody,padded(mover,moverBody,other));
const crossing=(a,b)=>Math.abs(a.c*b.c+a.s*b.s)<.59;

// Read the *published* moving bus poses, never amend their clock or dwell.
// Cache coarse future samples across render frames, retaining an exact current body.
export function createTransitPriority(horizon=3600,stepMs=180){
 let scope=null,memo=new Map();
 return (buses,phase,{world,sample,footprint,view}={})=>{
  if(world!==scope){scope=world;memo=new Map()}
  if(!Number.isFinite(phase)||typeof sample!=='function'||typeof footprint!=='function')return [];
  const groups=[],live=new Set();
  for(const bus of buses){
   if(!bus?.bus||!bus.route||live.has(bus.route)||view&&!view(bus))continue;
   live.add(bus.route);
   const first=footprint(bus);
   if(!first)continue;
   const key=Math.ceil(phase/stepMs)*stepMs,revision=bus.groundRevision??world?.busGroundRevision?.()??0;
   const prior=memo.get(bus.route),prev=prior?.revision===revision&&prior.vehicleId===bus.vehicleId?prior:null,samples=[];
   let last=first,lastTime=phase;
   for(let t=key+stepMs;t<=phase+horizon;t+=stepMs){
    let b=prev?.samples.get(t);
    if(!b){
     const q=sample(bus.route,t);
     if(!q?.bus||q.route!==bus.route||q.vehicleId!==bus.vehicleId)break;
     b=footprint(q)
    }
    if(!b||b.level!==first.level||Math.hypot(b.x-last.x,b.y-last.y)>(t-lastTime)*.64+2||
       Math.abs(Math.atan2(last.c*b.s-last.s*b.c,last.c*b.c+last.s*b.s))>.55)break;
    samples.push([t,b]);last=b;lastTime=t;
   }
   memo.set(bus.route,{vehicleId:bus.vehicleId,revision,samples:new Map(samples)});
   if(!samples.some(([,b])=>Math.hypot(b.x-first.x,b.y-first.y)>1))continue;
   const bodies=samples.map(([,b],i)=>{
    const prev=i?samples[i-1][1]:first;
    const dx=b.x-prev.x,dy=b.y-prev.y,dyaw=Math.abs(Math.atan2(prev.c*b.s-prev.s*b.c,prev.c*b.c+prev.s*b.s));
    // A padded envelope bridges each sampled interval without just testing pixel
    // endpoints or trusting a straight guessed route down another road.
    const along=Math.abs(dx*b.c+dy*b.s),across=Math.abs(dy*b.c-dx*b.s),turn=radius(b)*dyaw+2;
    return {...b,x:(b.x+prev.x)/2,y:(b.y+prev.y)/2,
     halfLength:b.halfLength+along/2+turn,halfWidth:b.halfWidth+across/2+turn}
   });
   if(bodies.length)groups.push(bodies);
  }
  for(const key of memo.keys())if(!live.has(key))memo.delete(key);
  return groups;
 };
}

function passing(moverFrom,moverTo,otherFrom,otherTo){
 if(!moverFrom||!moverTo||!otherFrom||!otherTo||
    (moverTo.level!==undefined&&otherTo.level!==undefined&&moverTo.level!==otherTo.level))return false;
 const span=radius(moverFrom)+radius(otherFrom);
 if(Math.max(moverFrom.x,moverTo.x)<Math.min(otherFrom.x,otherTo.x)-span||
    Math.min(moverFrom.x,moverTo.x)>Math.max(otherFrom.x,otherTo.x)+span||
    Math.max(moverFrom.y,moverTo.y)<Math.min(otherFrom.y,otherTo.y)-span||
    Math.min(moverFrom.y,moverTo.y)>Math.max(otherFrom.y,otherTo.y)+span)return false;
 // Continuous relative movement; increase the other body's extent by the
 // maximum possible movement of its corners as it turns in this same step.
 const otherYaw=Math.atan2(otherFrom.c*otherTo.s-otherFrom.s*otherTo.c,otherFrom.c*otherTo.c+otherFrom.s*otherTo.s);
 const padding=radius(otherFrom)*Math.abs(otherYaw);
 const body={...otherFrom,halfLength:otherFrom.halfLength+padding,halfWidth:otherFrom.halfWidth+padding,level:otherTo.level};
 const relative={...moverTo,x:moverTo.x-(otherTo.x-otherFrom.x),y:moverTo.y-(otherTo.y-otherFrom.y)};
 if(stationaryRoadOverlap(moverTo,otherTo))return true;
 if(moverFrom.x===relative.x&&moverFrom.y===relative.y&&moverFrom.c===relative.c&&moverFrom.s===relative.s)
  return stationaryRoadOverlap(moverFrom,body);
 return !!roadVehicleContact([body],moverFrom,relative,{allowSeparatingTurn:true});
}

// Ordinary traffic's physical street pose, shared by rendering *and* the
// local pedestrian/car collision solver. A timetable/clock provides targets;
// no overlapping pose is published just because it appears in that sample.
// Never use a viewer-local pose for injury, ownership, fines, or a shared
// transit vehicle. Shared transit/remote players can only be obstacles here.
export function createAmbientMotion(){
 const previous=new Map();
 let lastTime=null,scope=null;
 return (actors,now,{world,footprint,solid=[],busPriority=[],canAdvance=()=>true,isVisible=()=>false}={})=>{
  if(world!==scope){previous.clear();lastTime=null;scope=world}
  if(!Number.isFinite(now)||typeof footprint!=='function')return [];
  const dt=lastTime===null?0:Math.max(0,Math.min(.20,(now-lastTime)/1000));
  lastTime=now;
  const pending=new Map(),output=[];
  for(const wanted of actors){
   if(!wanted.route){output.push(wanted);continue}
   if(!pending.has(wanted.route))pending.set(wanted.route,wanted)
  }
  const committed=[],unmoved=new Map();
  for(const [key,entry] of previous){
   if(!pending.has(key)&&!(entry.held&&isVisible(entry.car)))continue;
   unmoved.set(key,entry.body)
  }
  const sample=[...pending].sort(([a,va],[b,vb])=>{
   const A=previous.get(a),B=previous.get(b);
   return Number(!!B)-Number(!!A)||(A?.since??now)-(B?.since??now)||
    Number(!!va.brake)-Number(!!vb.brake)||(a<b?-1:a===b?0:1)
  });
  const nextFrame=new Map();
  for(const [key,wanted] of sample){
   const entry=previous.get(key),current=entry?.car;
   unmoved.delete(key);
   const wantedBody=footprint(wanted);
   if(!wantedBody)continue;
   if(!entry){
    // A not-yet-visible nominal actor may wait to spawn; a rendered actor
    // below is never moved backward or removed to make space.
    if(solid.some(b=>tooClose(wanted,wantedBody,b))||
       busPriority.some(group=>group.some(b=>crossing(wantedBody,b)&&overlap(wantedBody,b)))||
       [...unmoved.values()].some(b=>tooClose(wanted,wantedBody,b))||
       committed.some(q=>passing(wantedBody,wantedBody,q.from,padded(wanted,wantedBody,q.to))))continue;
    const spawned={...wanted,spin:Number.isFinite(wanted.spin)?wanted.spin:0};
    output.push(spawned);committed.push({from:wantedBody,to:wantedBody});
    nextFrame.set(key,{car:spawned,body:wantedBody,since:now,held:false});continue
   }
   const dx=wanted.x-current.x,dy=wanted.y-current.y,da=angleBetween(current.angle,wanted.angle);
   // No snap to a newly clipped queue or a far-away nominal position.
   const back=dx*entry.body.c+dy*entry.body.s;
   const nominal=Math.hypot(wanted.x-(entry.wx??current.x),wanted.y-(entry.wy??current.y))/Math.max(dt,1e-6);
   const cruise=entry.cruise?entry.cruise*.75+Math.min(220,nominal)*.25:Math.max(48,Math.min(220,nominal||130));
   const catchSpeed=Math.max(36,cruise*1.3);
   const ratio=Math.min(1,dt*catchSpeed/Math.max(1e-7,Math.hypot(dx,dy)),dt*2.4/Math.max(1e-7,Math.abs(da)));
   const wantedStep=dt===0||back<-.01?0:ratio;
   const lane=verticalLaneInterpolator(world,current,wanted);
   const at=f=>{
    if(f===0)return current;
    if(f===1)return wanted;
    return {...wanted,x:current.x+f*dx,y:current.y+f*dy,angle:current.angle+f*da,...lane?.(f)}
   };
   let accepted=wantedStep,pose=at(accepted),body=footprint(pose)??entry.body;
   const obstacles=[...solid,...unmoved.values()];
   // A driver already occupying the certified path must be able to clear
   // it, rather than being frozen in front of the approaching bus.
   const reserving=busPriority.map(group=>group.filter(b=>near(entry.body,b,55)&&crossing(entry.body,b)))
    .filter(group=>group.length&&!group.some(b=>overlap(entry.body,b)));
   const clear=b=>{
    const paddedObstacles=obstacles.map(o=>padded(b,b,o));
    return canAdvance(wanted,entry.body,b)&&!roadVehicleContact(paddedObstacles,entry.body,b)&&
     !reserving.some(group=>group.some(q=>passing(entry.body,b,q,q)))&&
     !committed.some(q=>passing(entry.body,b,q.from,padded(b,b,q.to)));
   };
   // Leave a little bumper gap on contact. Bounded search with no tunneling
   // and collision consumers use precisely this accepted pose this frame.
   if(accepted>0&&!clear(body)){
    let lo=0,hi=accepted;
    for(let k=0;k<7;k++){
     const mid=(lo+hi)/2,probe=footprint(at(mid));
     if(probe&&clear(probe))lo=mid;else hi=mid
    }
    accepted=lo;pose=at(accepted);body=footprint(pose)??entry.body;
   }
   const travel=Math.hypot(pose.x-current.x,pose.y-current.y);
   const held=accepted+1e-7<wantedStep||wantedStep===0&&dt>0&&Math.hypot(dx,dy)>.1||travel<1e-4&&(wanted.stopped||wanted.brake);
   const spin=rollWheelSpin(current.spin,current,pose);
   const stopped=!!wanted.stopped||held&&travel<1e-4;
   const car=held?{...pose,brake:true,spin,stopped}:{...pose,spin,stopped:!!wanted.stopped&&travel<1e-4};
   output.push(car);committed.push({from:entry.body,to:body});
   nextFrame.set(key,{car,body,held:held||accepted<1,since:held?entry.since:now,cruise,wx:wanted.x,wy:wanted.y})
  }
  // A blocked, visible vehicle doesn't vanish just because its nominal
  // clock position left the pane. It remains occupied, stopped, and can
  // rejoin if its route sample becomes reachable again.
  for(const [key,body] of unmoved){
   const e=previous.get(key);
   if(e.held&&isVisible(e.car)){output.push({...e.car,brake:true,stopped:true});nextFrame.set(key,{...e,car:{...e.car,brake:true,stopped:true},body})}
  }
  previous.clear();for(const [key,entry] of nextFrame)previous.set(key,entry);
  return output;
 };
}
