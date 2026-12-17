// Isolated deterministic scene only. No authority is inferred from a browser
// or a downstream planner. Requires the independently surveyed right-door donor.
import assert from 'node:assert/strict';
import {resolve,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {isolatedJunctionSlot} from '../site/city2d-junction-slot.js';
if(!process.argv[2]||!process.argv[3]||process.env.CITY_NATIONAL!=='1')
 throw Error('CITY_NATIONAL=1 node tools/replay-silver-junction-slots.mjs RIGHT_DOOR_DONOR_PRIVATE_DIR BUS_GUARD_DIR');
const root=pathToFileURL(resolve(process.argv[2],'site')+sep);
const load=f=>import(new URL(f,root));
const {guardPhysicalBusAdvance}=await import(pathToFileURL(resolve(process.argv[3],'site/city2d-bus-encounter.js')));
const {region,simulate}=await load('city2d-region.js'),{expand}=await load('city2d-roam.js');
const {streetStops}=await load('city2d-geometry.js'),{compileSilverRightBus,compiledPhysicalBusAt}=await load('city2d-physical-bus.js');
const {roadVehicleFootprint,stationaryRoadOverlap,flows,junctionTraffic,createRoadClearance,ordinaryApproachGuard}=await load('city2d-traffic.js');
const {installation,instruction}=await load('city2d-junction.js');
const {rail,express}=await load('city2d-corridors.js'),{arterialHalf}=await load('city2d-network.js');
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
function inTunnel(tile,u,v,angle){
 if(tile?.lake){const east=Math.abs(Math.cos(angle))>.7;
  return east?u-tile.x>68&&u-tile.x<772:v-tile.y>68&&v-tile.y<652}
 return !!tile?.network?.tunnel&&Math.abs(u-tile.x-420)<arterialHalf&&Math.abs(v-tile.y-rail.mid)<express.half&&Math.abs(Math.sin(angle))>.7
}
const fp=v=>({...roadVehicleFootprint(v),level:inTunnel(w.at(v.x,v.y),v.x,v.y,v.angle??0)?'underpass':'surface',route:v.route,kind:v.bus?'bus':'car'});
const route=compileSilverRightBus(w);assert.ok(route);
const at=phase=>compiledPhysicalBusAt(phase,route);
const turns=[];let previous=at(0);
for(let t=60;t<=route.cycleMs;t+=60){
 const b=at(t),yaw=Math.atan2(Math.sin(b.angle-previous.angle),Math.cos(b.angle-previous.angle));previous=b;
 if(b.stopped||Math.abs(yaw)<.002)continue;
 const node=installation(w.at(b.x,b.y)),prior=turns.at(-1);
 if(prior?.node.key===node.key&&t-prior.end<=120)prior.end=t;
 else turns.push({node,start:t,end:t})
}
assert.equal(turns.length,4);
const yawEpsilon=base=>Math.abs(Math.sin(base))>.7?1:0;
for(const z of turns){
 const protectedBodies=[];const start=z.start-120,end=z.end-120;
 const envelope=(t)=>{const q=fp(at(t));return {...q,halfLength:q.halfLength+8,halfWidth:q.halfWidth+8}};
 for(let t=start;t<=end;t+=50)protectedBodies.push(envelope(t));
 protectedBodies.push(envelope(end));
 const occupied=t=>protectedBodies.some(p=>stationaryRoadOverlap(fp(at(t)),p));
 let entry=z.start-60,exit=z.end+60;
 while(occupied(entry)&&entry>z.start-6000)entry-=60;
 while(occupied(exit)&&exit<z.end+6000)exit+=60;
 assert.ok(!occupied(entry)&&!occupied(exit),JSON.stringify({key:z.node.key,entry,exit,enter:occupied(entry),leave:occupied(exit)}));
 const approach=at(entry).angle,approachAxis=yawEpsilon(approach);
 const approachDir=Math.sign(approachAxis?Math.sin(approach):Math.cos(approach));
 Object.assign(z,{entry,exit,approachAxis,approachDir,entered:false,slot:isolatedJunctionSlot({node:z.node,protectedBodies,entry,exit})});
}
const dt=60,epoch='two-loop-world-isolated',id=route.key,bounds=route.legs.flatMap(leg=>leg.poses.filter((_,i)=>i%35===0))
 .flatMap(p=>[-1,0,1].flatMap(i=>[-1,0,1].map(j=>w.at(p.x+840*i,p.y+720*j))));
const tiles=[...new Set(bounds)].filter(Boolean),q=junctionTraffic(),f=createRoadClearance(),move=createAmbientMotion();
const events=[],arrivals=[],hits=[],reappeared=[],earlyGreenRedNose=[],delay={},blocked={};const departed=new Set();
let cursor=0,active=null,oldBodies=new Map(),priorStop=null,actorFrames=0,stall=0,stallMax=0,frames=0,
 occupantIngressViolations=0,unexplainedVisibleLoss=0,alreadyRedAtNose=false;
const front=(body,{approachAxis:axis,approachDir:d})=>axis?body.y+d*(Math.abs(body.s)*body.halfLength+Math.abs(body.c)*body.halfWidth):
 body.x+d*(Math.abs(body.c)*body.halfLength+Math.abs(body.s)*body.halfWidth);
const beyondBar=(body,z)=>{
 const axis=z.approachAxis,d=z.approachDir,bar=(axis?z.node.y:z.node.x)-(z.node.bars[axis]+1)*d;
 return (front(body,z)-bar)*d>=0;
};
for(let t=0;t<=450000;t+=dt){
 const stepNo=4*(1+t/dt),lap=Math.floor(cursor/route.cycleMs),local=cursor-lap*route.cycleMs;
 const b=at(cursor),body=fp(b),solid=[body],rules=new Map(),around=tiles.filter(n=>Math.abs(n.x+420-b.x)<1450&&Math.abs(n.y+360-b.y)<1310);
 for(const tile of around){const node=installation(tile),rule=node?.signal&&instruction(node,t*50,[],[]);if(rule)rules.set(tile,{...rule,node})}
 const next=turns.find(z=>z.entry>=local-.001);
 if(!active&&next&&local>=next.entry-.0001&&local<=next.entry+.0001){
  assert.ok(next.slot.reserve({epoch,vehicle:id,seq:stepNo,stationaryOutside:body}));
  active=next;active.entered=false;alreadyRedAtNose=false;assert.equal(beyondBar(body,active),false);events.push({phase:'requested-drain',vehicle:id,junction:active.node.key,t,cursor,stopPose:[body.x,body.y]})
 }
 const permit=ordinaryApproachGuard(rules),stage=active?.slot.snapshot().phase;
 const nominal=q(around.flatMap(tile=>flows(tile,t)),rules,t);
 const ordinary=move(f(nominal,solid,t,fp),t,{world:w,footprint:fp,solid,
  canAdvance:(v,a,c)=>permit(v,a,c)&&(!active||active.slot.ordinaryMayMove(a,c)),
  canSpawn:(_v,p)=>!active||active.slot.ordinaryMaySpawn(p),
  isVisible:v=>Math.abs(v.x-b.x)<1140&&Math.abs(v.y-b.y)<900});
 const actual=ordinary.map(fp),newBodies=new Map(actual.map(x=>[x.route,x]));
 actorFrames+=actual.length;
 for(const p of actual){
  if(!oldBodies.has(p.route)&&departed.has(p.route)&&reappeared.length<20)reappeared.push({t,id:p.route});
  if(stage==='admitted'&&active.slot.contains(p))occupantIngressViolations++;
 }
 const nominalIds=new Set(nominal.map(p=>p.route));
 for(const [k,old] of oldBodies)if(!newBodies.has(k)){
  departed.add(k);
  if(active&&nominalIds.has(k)&&Math.abs(old.x-b.x)<1140&&Math.abs(old.y-b.y)<900)unexplainedVisibleLoss++;
 }
 const inSlot=stage==='draining'?actual.filter(b=>active.slot.contains(b)):null;
 let grants=false;
 if(stage==='draining'){
  const lights=instruction(active.node,t*50,[],[]).lights;
  grants=active.slot.admits({epoch,vehicle:id,seq:stepNo+1,vehicles:actual,ingressGreen:lights[active.approachAxis]===2});
  if(grants)events.push({phase:'admitted-clear',vehicle:id,junction:active.node.key,t,cursor,
   ingressAxis:active.approachAxis,signal:lights[active.approachAxis],occupants:inSlot.length});
 }
 let proposal=dt;
 if(active?.slot.snapshot().phase==='draining')proposal=0;
 else if(!active&&next)proposal=Math.min(dt,Math.max(0,next.entry-local));
 if(proposal>0){
  if(active?.entered){
   // Only this same proved junction can clear after a green admission,
   // even if that signal changes during the (already occupied) maneuver.
   rules.delete(active.node.key);
  }
  const beforeBar=ordinaryApproachGuard(rules);
  const step=guardPhysicalBusAdvance({before:body,desired:fp(at(cursor+proposal)),traffic:actual.flatMap(to=>{
   if(Math.hypot(to.x-b.x,to.y-b.y)>380)return [];
   return [{from:oldBodies.get(to.route)??to,to}]
  }),elapsedMs:dt,poseAt:z=>fp(at(cursor+proposal*z)),
   allowSignal:(old,v)=>{
    if(active&&!active.entered&&!beyondBar(old,active)&&beyondBar(v,active)&&
       instruction(active.node,t*50,[],[]).lights[active.approachAxis]!==2){
      if(!alreadyRedAtNose)earlyGreenRedNose.push({t,cursor,junction:active.node.key,signal:'red',reason:'acknowledged-green-slot-not-actual-entry'});
      alreadyRedAtNose=true;return false
    }
    return [0,1].every(axis=>{
     if(Math.abs(axis?v.s:v.c)<.7)return true;
     return beforeBar({route:axis?'v0':'h0',bus:false,axis,d:(axis?v.s:v.c)>0?1:-1},old,v);
    })
   }});
  delay[step.state]=(delay[step.state]??0)+1;
  if(step.blockerRoute)blocked[step.blockerRoute]=(blocked[step.blockerRoute]??0)+1;
  if(step.acceptedFraction===0){stall++;stallMax=Math.max(stallMax,stall);}
  else stall=0;
  cursor+=step.acceptedFraction*proposal;
 }else{delay.draining=(delay.draining??0)+1;stall++;stallMax=Math.max(stallMax,stall);}
 const after=at(cursor),newBody=fp(after);
 if(active&&!active.entered&&beyondBar(newBody,active)){
  const green=instruction(active.node,t*50,[],[]).lights[active.approachAxis];
  assert.equal(green,2,'actual vehicle nose must cross during the observed green, not merely when it reserved');
  assert.equal(active.slot.confirmEntry({epoch,vehicle:id,seq:stepNo+2,beforeLine:!beyondBar(body,active),afterLine:!beyondBar(newBody,active),ingressGreen:green===2}),true);
  active.entered=true;
  events.push({phase:'nose-crossed-green',vehicle:id,junction:active.node.key,t,cursor,ingressAxis:active.approachAxis,signal:green});
 }
 if(active?.entered&&active.slot.release({epoch,vehicle:id,seq:stepNo+3,pathCursor:cursor-lap*route.cycleMs,actual:newBody})){
  events.push({phase:'released-after-tail',vehicle:id,junction:active.node.key,t,cursor,tailClear:true});active=null;
 }
 if(after.atStop&&after.atStop!==priorStop)arrivals.push({t,cursor,at:after.atStop});priorStop=after.atStop;
 for(const other of actual)if(stationaryRoadOverlap(newBody,other))hits.push({t,cursor,id:other.route,x:newBody.x,y:newBody.y});
 oldBodies=newBodies;frames++;
 if(cursor>=2*route.cycleMs)break;
}
console.log(JSON.stringify({frames,actualBusCursor:cursor,completed:cursor>=2*route.cycleMs,routeCycleMs:route.cycleMs,stallMs:stallMax*dt,
 actorFrames,overlaps:hits.length,firstHits:hits.slice(0,8),occupantIngressViolations,unexplainedVisibleLoss,earlyGreenRedNose,delay,blocked,reappeared,arrivals,events,
 slots:turns.map(q=>({entry:q.entry,from:q.start,to:q.end,exit:q.exit,intersection:q.node.key}))}));

assert.ok(cursor>=2*route.cycleMs,'two whole physically completed loops required');
assert.equal(hits.length,0);
assert.equal(occupantIngressViolations,0);
assert.ok(earlyGreenRedNose.length>0,'a real early reservation must encounter a red entry and remain on the approach');
assert.equal(unexplainedVisibleLoss,0,'the slot cannot remove an already-rendered ordinary actor');
for(const phase of ['admitted-clear','nose-crossed-green','released-after-tail'])
 assert.equal(events.filter(e=>e.phase===phase).length,8);
assert.deepEqual(arrivals.map(a=>a.at),['银杏路','大学路','银杏路','大学路','银杏路']);
