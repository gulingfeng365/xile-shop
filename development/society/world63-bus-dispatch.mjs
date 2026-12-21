// Private server simulation. One writer per world; observers can only read.
// A stopped service consumes elapsed motion time without banking it for later.
import {roadVehicleFootprint,roadVehicleContact,stationaryRoadOverlap,followingVehicleEnvelope} from '../../site/city2d-traffic.js';
import {instruction,overLine} from '../../site/city2d-junction.js';

const hull=v=>({...roadVehicleFootprint(v),kind:'bus',level:'surface',route:v.route});
const valid=b=>b&&[b.x,b.y,b.c,b.s,b.halfLength,b.halfWidth].every(Number.isFinite)&&
 b.halfLength>0&&b.halfWidth>0&&Math.abs(b.c*b.c+b.s*b.s-1)<1e-5;
function nose(b,at){
 return {x:b.x+b.c*b.halfLength,y:b.y+b.s*b.halfLength,at};
}
function zone(n){
 return {x:n.x,y:n.y,c:1,s:0,halfLength:n.bars[0],halfWidth:n.bars[1],level:'surface'};
}
// Reserve both ends and the space between consecutive host samples.
// Project into vehicle axes so parallel traffic does not block other lanes.
function sweptObstacle(previous,b,elapsed){
 if(!previous||previous.level!==b.level||previous.kind!==b.kind||
    previous.halfWidth!==b.halfWidth||previous.halfLength!==b.halfLength)return b;
 const dx=b.x-previous.x,dy=b.y-previous.y;
 if(Math.hypot(dx,dy)>elapsed*.64+2)return b; // replaced actor, not a continuous track
 const yaw=Math.abs(Math.atan2(previous.c*b.s-previous.s*b.c,previous.c*b.c+previous.s*b.s));
 const pad=Math.hypot(b.halfLength,b.halfWidth)*yaw;
 return {...b,x:b.x-dx/2,y:b.y-dy/2,
  halfLength:b.halfLength+Math.abs(dx*b.c+dy*b.s)/2+pad,
  halfWidth:b.halfWidth+Math.abs(dy*b.c-dx*b.s)/2+pad};
}
const snapshots=new WeakSet();
export function createDispatch({routes,initialMs,nodes,checkpoint}){
 if(!Number.isFinite(initialMs)||initialMs<0||!Array.isArray(nodes))throw Error('invalid dispatch');
 // Only a checkpoint issued by this host may restore a run.
 if(checkpoint&&(!snapshots.has(checkpoint)||checkpoint.at!==initialMs||
  checkpoint.fleet.length!==routes.length||checkpoint.nodes.length!==nodes.length||
  nodes.some((n,i)=>n!==checkpoint.nodes[i])))throw Error('invalid checkpoint');
 const fleet=new Map(),locks=new Map();
 let last=initialMs,tracks=new Map(checkpoint?.tracks);
 for(const sample of routes){
  const saved=checkpoint?.fleet.find(s=>s.sample===sample);
  if(checkpoint&&!saved)throw Error('service changed');
  const phase=saved?.phase??last,bus=sample(phase);
  if(!bus?.route||!bus.bus||!valid(hull(bus))||fleet.has(bus.route))throw Error('invalid service');
  if(saved&&(bus.route!==saved.bus.route||bus.vehicleId!==saved.bus.vehicleId||
   bus.groundRevision!==saved.bus.groundRevision||bus.x!==saved.bus.x||bus.y!==saved.bus.y))throw Error('route changed');
  fleet.set(bus.route,{sample,phase,bus,reason:saved?saved.reason:bus.atStop?'unverified':null});
 }
 if(checkpoint)for(const [k,v] of checkpoint.locks)locks.set(k,v);
 function snapshot(){
  const token=Object.freeze({at:last,fleet:Object.freeze([...fleet.values()].map(f=>Object.freeze({...f,bus:Object.freeze({...f.bus})}))),
   tracks:Object.freeze([...tracks].map(Object.freeze)),nodes:Object.freeze([...nodes]),locks:Object.freeze([...locks].map(Object.freeze))});
  snapshots.add(token);
  return token;
 }
 function read(key){
  const f=fleet.get(key);
  if(!f)return null;
  const {bus,phase,reason}=f;
  return Object.freeze({...bus,phase,observedMs:last,reason,brake:bus.brake||!!reason,
   stopped:bus.stopped||!!reason,boardable:!!(bus.atStop&&bus.stopped&&!reason)});
 }
 function advance({motionMs,bodies,orders=[],events=[]}){
  if(!(Number.isFinite(motionMs)&&motionMs>last&&motionMs-last<=250)||
   !Array.isArray(bodies)||!bodies.every(valid))return false;
  const next=new Map(),claims=new Map(locks),seen=new Map();
  for(const b of bodies){
   if(typeof b.route!=='string'||!b.route)continue;
   if(seen.has(b.route))return false;
   seen.set(b.route,Object.freeze({...b}));
  }
  const occupancy=bodies.map(b=>sweptObstacle(tracks.get(b.route),b,motionMs-last));
  for(const [key,f] of fleet){
   let {phase,bus}=f,reason=null;
   const fixed=occupancy.concat([...fleet].filter(([id])=>id!==key).flatMap(([id,v])=>
    [hull(v.bus),...(next.has(id)?next.get(id).sweep:[])]));
   const sweep=[];
   for(let at=last;at<motionMs;){
    const dt=Math.min(10,motionMs-at),q=f.sample(phase+dt);
    if(!q?.bus||q.route!==key||q.vehicleId!==bus.vehicleId||q.groundRevision!==bus.groundRevision)return false;
    const a=hull(bus),b=hull(q);
    if(!valid(b)||Math.hypot(b.x-a.x,b.y-a.y)>dt*.64+2)return false;
    // A stationary doorway can be clear even when the rear chassis
    // intersects a queue. An initial overlap is not a new contact.
    if((bus.atStop||q.atStop)&&fixed.some(o=>stationaryRoadOverlap(a,o)||stationaryRoadOverlap(b,o))){
     reason='traffic';break;
    }
    const blockers=fixed.map(o=>followingVehicleEnvelope(bus,a,o));
    if(roadVehicleContact(blockers,a,b)||blockers.some(o=>stationaryRoadOverlap(b,o)&&!stationaryRoadOverlap(a,o))){
     reason='traffic';break;
    }
    for(const n of nodes){
     if(!n.signal)continue;
     const box=zone(n),owner=claims.get(n.key);
     if(owner===key){
      if(!stationaryRoadOverlap(box,b)&&stationaryRoadOverlap(box,a))claims.delete(n.key);
      continue;
     }
     const line=overLine(n,nose(a,at),nose(b,at+dt));
     if(!line)continue;
     if(instruction(n,line.at*50,orders,events).lights[line.axis]!==2){reason='signal';break}
     if(owner||fixed.some(o=>stationaryRoadOverlap(box,o))){reason='occupied';break}
     claims.set(n.key,key);
    }
    if(reason)break;
    phase+=dt;at+=dt;bus=q;sweep.push(b);
   }
   next.set(key,{...f,phase,bus,reason,sweep});
  }
  for(const [key,{sweep,...f}] of next)fleet.set(key,f);
  locks.clear();for(const [k,v] of claims)locks.set(k,v);
  tracks=seen;last=motionMs;
  return true;
 }
 return Object.freeze({advance,read,snapshot,reservation:key=>locks.get(key)??null});
}
