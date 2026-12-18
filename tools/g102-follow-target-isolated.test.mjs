import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {connections,railAxes} from '../site/city2d-hubs.js';
import {trainPosition} from '../site/city2d-alignment.js';
import {consist} from '../site/city2d-terminal.js';
import {railCameraControls,railMotionProtocol,railwayPassage,railwayElapsed} from '../site/city2d-rail-resume.js';
import {isG102CabinLeg} from '../site/city2d-g102-cabin.js';
import {isolatedG102FollowTarget} from '../development/rail/g102-follow-target-isolated.mjs';

const src=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const part=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return src.slice(i,j)};
const getDev=part(' const devFollow=', '\n const railHud=');
const ride=part('  if(railRide){\n   const alignment=', '  }else if(!flightHud&&transitSize[line.mode])');
const resume=part(' open.resumeRail=me=>{',' open.legacyRailChoice=');
const painter=part('  const paintRailPosition=()=>{','  reset(line.mode+');
const lift=new Function('deps',`
 const {world,isolatedG102Follow,railAxes,connections,trainPosition,consist,railCameraControls,
  railwayPassage,railwayElapsed,isG102CabinLeg,clock}=deps;
 const clockReady=()=>true,enforcePlatforms=true,game={dataset:{}},formalVehicles=true;
 const railHud={show(){}},restore={windowSide:()=>0,view(inside){
  if(inside)game.dataset.cabin='高铁';else delete game.dataset.cabin; this.onview?.(inside)
 }},panel={nodes:[],prepend(x){this.nodes=[x,...this.nodes.filter(v=>v!==x)]}},
 btn=(p,label,onclick)=>{const b={textContent:label,onclick,dataset:{},setAttribute(){}};p.nodes.push(b);return b};
 let trip=null,pendingFlight=null,ordinaryPending=false,turnRail,bearing=0,rendered;
 const open={},verifiedRail=new WeakMap(),stops=new Map();
 const track=view=>rendered=view;
 `+getDev+ `
 function ride({resumed}={}){
  const leg=trip[0],{line}=leg,verified=verifiedRail.get(leg),railTrip=verified.me.railJourney;
  let route,railRatio=null;const railRide=true,ordinary=false;
  `+painter+ride+`};
  railRatio=railwayElapsed(railTrip,clock())/(railTrip.arriveMotion-railTrip.departMotion);
  paintRailPosition();
 }
 `+resume+`
 return {open,render:()=>rendered,tail:()=>panel.nodes.find(x=>/^看车[头尾]$/.test(x.textContent))};
 `);

test('actual G102 看车尾 → native resumeRail restores only exact same exterior follow target in opt-in loopback',()=>{
 const line=connections.find(l=>l.name==='G102'&&l.mode==='高铁');
 const deps={railAxes,connections,trainPosition,consist,railCameraControls,railwayPassage,railwayElapsed,isG102CabinLeg};
 for(const [from,to] of [line.path,line.path.slice().reverse()]){
  let motion=12_000,type='navigate';
  const ride={id:'local-test-rail',cid:'local-cid',worldScope:'b'.repeat(64),line:line.name,from,to,
   generation:3,motionProtocol:railMotionProtocol,departMotion:10_000,arriveMotion:10_000+line.seconds*1000};
  const me={cid:ride.cid,generation:3,railJourney:ride,railHistory:[]};
  const original={readOnly:true,paused:false,visualReturnScope:'a'.repeat(64),worldScope:ride.worldScope,
   trafficClock:{protocol:railMotionProtocol,paused:false,motionMs:11_000},me};
  let snapshot=original;
  const values=new Map();
  const storage=()=>({getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)});
  const hook=isolatedG102FollowTarget({storage,authority:()=>snapshot,navigationType:()=>type});
  const make=(plugin=hook,hostname='127.0.0.1')=>lift({...deps,clock:()=>motion,isolatedG102Follow:plugin,
   world:{ownerDocument:{location:{hostname,protocol:'http:'}}}});
  const a=make();assert.ok(a.open.resumeRail(me));assert.equal(a.render().focus,0);
  const before=a.render();a.tail().onclick();
  assert.equal(a.tail().textContent,'看车头');
  assert.equal(a.render().focus,consist.cars-1);assert.equal(a.render().playerX,before.playerX);
  assert.notEqual(a.render().at,before.at);
  type='reload';motion+=700;
  const b=make();assert.ok(b.open.resumeRail(me));
  assert.equal(b.render().focus,consist.cars-1);
  assert.equal(b.render().direction,a.render().direction);
  assert.notEqual(b.render().at,a.render().at,'same coach continues along original track');
  const real=make(null);assert.ok(real.open.resumeRail(me));assert.equal(real.render().focus,0);
  const foreign=make(hook,'site.invalid');assert.ok(foreign.open.resumeRail(me));assert.equal(foreign.render().focus,0);
  for(const wrong of [
   {...original,visualReturnScope:'c'.repeat(64)},
   {...original,me:{...me,cid:'other-role'}},
   {...original,me:{...me,railHistory:[{id:ride.id,generation:ride.generation,to}]}},
   {...original,trafficClock:{...original.trafficClock,paused:true}}]){
   snapshot=wrong;const c=make();assert.ok(c.open.resumeRail(me));assert.equal(c.render().focus,0);
  }
  snapshot=original;motion=ride.arriveMotion;
  const ended=make();assert.ok(ended.open.resumeRail(me));assert.equal(ended.render().focus,0,'elapsed trip may render arrival waiting but its display preference must not restore');
  assert.equal(JSON.stringify(original.me),JSON.stringify(me));
 }
});
