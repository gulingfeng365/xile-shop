import {test} from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {flows,roadVehicleFootprint,ordinaryApproachGuard} from '../site/city2d-traffic.js';
import {laneMotion,bodyStopBeforeBar,corridorFlow,trackScene} from '../site/city2d-boulevard.js';
import {streetMotionMs} from '../site/city2d-grid.js';
import {avenues} from '../site/city2d-corridors.js';
import {junctionLights,signalPhase,layout,roadSignalGround} from '../site/city2d-streets.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {installation,instruction} from '../site/city2d-junction.js';
const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const site=world.at(3017*width,originY(11353));
const nodes=[
 [3016,11353],[3017,11353],[3018,11353],[3013,11353],
 [3013,11354],[3016,11354],[3018,11354],[3020,11354]
].map(([i,j])=>world.at(i*width,originY(j)));
const hullLead=(actor,axis,d)=>{
 const q=roadVehicleFootprint(actor);
 return (axis?actor.y:actor.x)+d*(axis?Math.abs(q.s)*q.halfLength+Math.abs(q.c)*q.halfWidth:
  Math.abs(q.c)*q.halfLength+Math.abs(q.s)*q.halfWidth);
};
test('original formula demonstrably enters on red; adjusted heavy hull waits east/west and on the shorter north/south pitch',()=>{
 const heavy={x:0,y:0,angle:0,shape:'v-steel'},model=roadVehicleFootprint(heavy),bar=128;
 for(const [axis,d,scale,centreDelta] of [[0,1,1,-31],[0,-1,1,-31],[1,1,720/840,0],[1,-1,720/840,0]]){
  const stopBound=bodyStopBeforeBar(heavy,bar,d*centreDelta,scale),target=centreDelta*d-bar;
  const lead=model.halfLength;
  let prior=null,green=0,red=0,legacyRed=0,oldPrior=null;
  for(let time=0;time<=20000;time+=5){
   const t=streetMotionMs(time)/1000+axis*5,light=signalPhase(time)[axis];
   const old=laneMotion(t,0,d).x*scale+lead,next=laneMotion(t,0,d,false,stopBound).x*scale+lead;
   if(oldPrior!==null&&oldPrior<target&&old>=target&&light===0)legacyRed++;
   if(prior!==null&&prior<target&&next>=target){if(light===2)green++;else red++}
   oldPrior=old;prior=next;
  }
  assert.equal(red,0,JSON.stringify([axis,d,red]));
  assert.ok(green>=1,JSON.stringify([axis,d,green]));
  if(d===1||axis===1)assert.ok(legacyRed>=1);
 }
});
test('actual curved streets and cardinal approach fronts stop at the patrol line on red',t=>{
 assert.ok(nodes.every(Boolean));
 const seen=new Map(),observed=new Set();const legit=[0,0,0,0],red=[0,0,0,0],ambiguous=[];
 for(let t=0;t<=40000;t+=20){
  for(const tile of nodes){
   const authority=installation(tile),light=instruction(authority,t*50).lights;
   assert.deepEqual(roadSignalGround(tile).bars,authority.bars);
   for(const v of flows(tile,t)){
    if(v.bus||!authority.signal)continue;
    const {axis,d}=v,u=axis?'y':'x',r=axis?'x':'y',front=hullLead(v,axis,d),k=authority.key+'|'+v.route,prev=seen.get(k);
    const line=authority[u]-authority.bars[axis]*d;
    const axisNumber=axis+(d<0?2:0);
    if(prev?.t===t-20&&(prev.front-line)*d<0&&(front-line)*d>=0&&
       Math.abs(v[r]-authority[r])<authority.widths[axis]+7&&
       Math.hypot(v.x-prev.v.x,v.y-prev.v.y)<50){
     observed.add(axisNumber);
     if(light[axis]===2)legit[axisNumber]++;else {
      red[axisNumber]++;
      if(ambiguous.length<8)ambiguous.push({t,dir:axisNumber,route:v.route,node:authority.key,light,front,line,v:[v.x,v.y]})
     }
    }
    seen.set(k,{t,front,v});
   }
  }
 }
 assert.equal(observed.size,4,JSON.stringify({observed:[...observed],legit,red}));
 assert.equal(red.reduce((a,b)=>a+b,0),0,JSON.stringify({legit,red,ambiguous}));
 t.diagnostic(JSON.stringify({legit,red}));
});
test('rotating the observer never swaps the lamp axis, and manual/all-red takes precedence',()=>{
 for(const orbit of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
  const colors=[];
  const c=new Proxy({orbit,fillStyle:null,arc(){colors.push(this.fillStyle)}},{get:(obj,k)=>k in obj?obj[k]:()=>{}});
  assert.equal(layout(site).signal,true);
  junctionLights(c,site,1000,[0,2]);
  assert.deepEqual(colors,[
   '#ff684d','#556157','#556157','#ff684d','#556157','#556157',
   '#556157','#556157','#7df3ad','#556157','#556157','#7df3ad'
  ]);
 }
 const authority=installation(site);
 const hold=instruction(authority,100000,[{key:authority.key,at:0,until:600000,mode:'南北放行'}]);
 assert.deepEqual(hold.lights,[0,2]);
 assert.deepEqual(instruction(authority,50000,[{key:authority.key,at:0,until:600000,mode:'南北放行'}]).lights,[0,0]);
});

test('operating arterial lamps keep their lane ordering with camera rotation; the actual ordinary frontage never enters on an unlit approach',t=>{
 const avenue=avenues.find(q=>!q.tram),tile=world.at((avenue.left+6)*width,originY(avenue.j));
 assert.ok(tile?.avenue&&!tile.network?.tunnel);
 const node=installation(tile),old=new Map(),counts=[0,0],red=[0,0];
 for(let ms=0;ms<=30000;ms+=20)for(const car of corridorFlow(tile,ms)){
  const ahead=hullLead(car,0,car.d),line=node.x-node.bars[0]*car.d,prior=old.get(car.route);
  if(prior&&(prior-line)*car.d<0&&(ahead-line)*car.d>=0){
   const group=car.d>0?0:1;
   counts[group]++;
   if(instruction(node,ms*50).lights[0]!==2)red[group]++;
  }
  old.set(car.route,ahead)
 }
 assert.ok(counts[0]>0&&counts[1]>0,JSON.stringify({counts,red}));
 assert.deepEqual(red,[0,0]);
 for(const orbit of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
  const colors=[];
  const c=new Proxy({orbit,fillStyle:null,ellipse(){colors.push(this.fillStyle)}},{get:(obj,k)=>k in obj?obj[k]:()=>{}});
  trackScene(c,tile,1700,null,null,[0,2]);
  // Amenity art can issue other circles; select actual lamp emission colors.
  const lit=colors.filter(k=>k==='#f9603a'||k==='#74ed8e');
  assert.deepEqual(lit,['#f9603a','#f9603a','#74ed8e','#74ed8e']);
 }
 t.diagnostic(JSON.stringify({counts,red}));
});

test('full-frame catch-up is held after a light turns red; an already admitted car may finish crossing',()=>{
 const n=installation(site);
 const check=(phase,direction=0)=>ordinaryApproachGuard(new Map([[n.key,{node:n,lights:direction===0?[phase,0]:[0,phase]}]]));
 for(const [axis,d] of [[0,1],[0,-1],[1,1],[1,-1]]){
  const cross=axis?'y':'x',side=axis?'x':'y';
  const stop=n[cross]-n.bars[axis]*d;
  const lane=(entry)=>({[cross]:stop+d*entry,[side]:n[side]+d*(axis?-1:1)*36});
  const raw={...lane(-48),axis,d,route:axis?'v1/2/1':'h1/2/1',shape:'sedan',angle:[0,Math.PI/2,Math.PI,-Math.PI/2][axis+(d<0?2:0)]};
  const body=(k)=>roadVehicleFootprint({...raw,...lane(k)});
  assert.equal(check(2,axis)(raw,body(-48),body(-35)),true);
  assert.equal(check(0,axis)(raw,body(-48),body(-35)),false);
  assert.equal(check(1,axis)(raw,body(-48),body(-35)),false);
  assert.equal(check(0,axis)(raw,body(-35),body(-10)),true);
  assert.equal(check(0,axis)({...raw,bus:true},body(-48),body(-35)),axis===1,'horizontal bus traffic observes the stop line');
 }
});

test('actual delayed motion waits on red and resumes on green without discontinuity',()=>{
 const motion=createAmbientMotion(),n=installation(site);
 const line=n.x-n.bars[0],lane=(x)=>({x:line+x,y:n.y+36,axis:0,d:1,route:'h12/0/1',shape:'sedan',angle:0});
 const run=(at,x,light)=>motion([lane(x)],at,{world,footprint:roadVehicleFootprint,
  canAdvance:ordinaryApproachGuard(new Map([[n.key,{node:n,lights:[light,0]}]]))})[0];
 let pose=run(0,-85,0);
 for(let t=50;t<=1000;t+=50){
  pose=run(t,60,0);
  assert.ok(hullLead(pose,0,1)<=line-1+1e-6);
 }
 assert.ok(pose.brake);
 const before=pose.x;
 pose=run(1050,60,2);
 assert.ok(pose.x>before&&pose.x-before<=32.01);
 for(let t=1100;t<=2000&&hullLead(pose,0,1)<=line;t+=50){
  const previous=pose.x;pose=run(t,60,2);
  assert.ok(pose.x>=previous&&pose.x-previous<=32.01);
 }
 assert.ok(hullLead(pose,0,1)>line);
});
