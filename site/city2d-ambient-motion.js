import {roadVehicleContact,stationaryRoadOverlap} from './city2d-traffic.js';

const angleBetween=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const radius=b=>b.halfLength+b.halfWidth;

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
 return (actors,now,{world,footprint,solid=[],isVisible=()=>false}={})=>{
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
    if(solid.some(b=>stationaryRoadOverlap(wantedBody,b))||
       [...unmoved.values()].some(b=>stationaryRoadOverlap(wantedBody,b))||
       committed.some(q=>passing(wantedBody,wantedBody,q.from,q.to)))continue;
    output.push(wanted);committed.push({from:wantedBody,to:wantedBody});
    nextFrame.set(key,{car:wanted,body:wantedBody,since:now,held:false});continue
   }
   const dx=wanted.x-current.x,dy=wanted.y-current.y,da=angleBetween(current.angle,wanted.angle);
   // No snap to a newly clipped queue or a far-away nominal position.
   const back=dx*entry.body.c+dy*entry.body.s;
   const ratio=Math.min(1,dt*260/Math.max(1e-7,Math.hypot(dx,dy)),dt*2.4/Math.max(1e-7,Math.abs(da)));
   const wantedStep=dt===0||back<-.01?0:ratio;
   const at=f=>{
    if(f===0)return current;
    if(f===1)return wanted;
    return {...wanted,x:current.x+f*dx,y:current.y+f*dy,angle:current.angle+f*da,
     spin:Number.isFinite(current.spin)&&Number.isFinite(wanted.spin)?current.spin+f*(wanted.spin-current.spin):wanted.spin}
   };
   let accepted=wantedStep,pose=at(accepted),body=footprint(pose)??entry.body;
   const obstacles=[...solid,...unmoved.values()];
   const clear=b=>!roadVehicleContact(obstacles,entry.body,b)&&
    !committed.some(q=>passing(entry.body,b,q.from,q.to));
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
   const held=accepted+1e-7<wantedStep||wantedStep===0&&dt>0&&Math.hypot(dx,dy)>.1;
   const car=held?{...pose,brake:true}:pose;
   output.push(car);committed.push({from:entry.body,to:body});
   nextFrame.set(key,{car,body,held:held||accepted<1,since:held?entry.since:now})
  }
  // A blocked, visible vehicle doesn't vanish just because its nominal
  // clock position left the pane. It remains occupied, stopped, and can
  // rejoin if its route sample becomes reachable again.
  for(const [key,body] of unmoved){
   const e=previous.get(key);
   if(e.held&&isVisible(e.car)){output.push(e.car);nextFrame.set(key,{...e,body})}
  }
  previous.clear();for(const [key,entry] of nextFrame)previous.set(key,entry);
  return output;
 };
}
