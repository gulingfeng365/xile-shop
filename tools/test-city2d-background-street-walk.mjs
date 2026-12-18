// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-background-street-walk.mjs
// Official street geometry + controlled server/RAF clocks. No website use or writes.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {navigationFrameSlot,findFootPath,footGait} from '../site/city2d-journey-guide.js';
import {createBackgroundStreetWalk} from '../development/society/background-street-walk.mjs';

const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
// Replayed field coordinates from the ordinary QA route, not an account lookup.
const origin={x:7843803,y:8347570},observedArrival={x:7844099,y:8347480};
const approximate=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const tile=world.at(observedArrival.x,observedArrival.y);
const door=Object.entries(tile.stops).find(([,p])=>p?.[2]==='石桥邮局');
assert.ok(door,JSON.stringify(Object.values(tile.stops).map(p=>p.slice(0,3))));
const goal=door[0],destination={x:door[1][0],y:door[1][1]};
assert.ok(approximate(observedArrival,destination)<16);
const walkable=(x,y)=>!blocker('street',x,y,world,true);
const clear=(x,y,u,v)=>{
 const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/2));
 return Array.from({length:n+1},(_,i)=>walkable(x+(u-x)*i/n,y+(v-y)*i/n)).every(Boolean)
};
const path=findFootPath(Object.values(origin),Object.values(destination),
 {width:world.w,passable:walkable,edgePassable:clear,cell:6,maxNodes:6000});
assert.ok(path.length>1);
const nodes=[origin,...path.map(([x,y])=>({x,y})),destination];
assert.ok(nodes.slice(1).every((p,i)=>clear(nodes[i].x,nodes[i].y,p.x,p.y)));
const pace=footGait({formal:true,outside:true,moving:true,stride:{walk:155}}).walking;
assert.equal(pace,36);

// Use the actual browser step expression, not a guessed fallback cap.
const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const frameExpr=map.match(/const elapsed=Math\.max\(0,Math\.min\(\(t-last\)\/1000,\.16\)\)\*\(t<staggerUntil\?\.52:1\);\s*const count=Math\.ceil\(elapsed\/\.04\);/);
assert.ok(frameExpr);
const frameStep=new Function('t','last','staggerUntil',frameExpr[0]+'return {elapsed,count}');
assert.deepEqual(frameStep(820,20,0),{elapsed:.16,count:4},'ordinary late frame cap');
let wall=0,last=0,visual=0,queued=new Map(),issued=0;
const raf=navigationFrameSlot({request:cb=>{queued.set(++issued,cb);return issued},cancel:i=>queued.delete(i),
 advance:t=>{visual+=frameStep(t,last,0).elapsed*pace;last=t;raf.queue()},reset:()=>{last=wall}});
const feed=t=>{const key=[...queued.keys()][0],frame=queued.get(key);queued.delete(key);wall=t;frame(t)};
raf.queue();feed(20);const pre=visual;
wall=820;raf.resume();feed(836);
assert.ok(Math.abs(visual-pre-.576)<1e-8,'short freeze only visible next-frame motion, no fake background accrual');

function service(){
 let ms=0,scope='fixture-opaque',cid='fixture-person',generation=1,permit=true,available=true,evidence='clear',edges=[];
 const run=createBackgroundStreetWalk({readActor:()=>available?{scope,cid,generation,position:origin,canWalk:permit}:null,
  clock:()=>ms,planRoute:({actor,from,goalId})=>goalId===goal&&actor.scope===scope&&approximate(from,origin)===0?
   {goalId,destination,points:nodes}:null,observeEdge:e=>{
   assert.ok(e.toMs>=e.fromMs&&e.toMs-e.fromMs<=40+1e-8);
   assert.ok(approximate(e.from,e.to)<=pace*40/1000+1e-8);
   if(evidence!=='clear')return evidence;
   edges.push(e);
   return clear(e.from.x,e.from.y,e.to.x,e.to.y)?'clear':'blocked'
  },ordinaryPace:pace});
 return {run,edges,setTime:t=>{ms=t;return run.advance()},disable:()=>{available=false},enable:()=>{available=true},
  swap:()=>{generation++;cid='another-fixture'},evidence:s=>{evidence=s},deny:()=>{permit=false}};
}
const continuity=service();
assert.equal(continuity.run.start('unknown-goal'),false);
assert.ok(continuity.run.start(goal));
const step=continuity.setTime(40);assert.notDeepEqual(step.position,origin);
// Browser is frozen during this part; only the independent service pump runs.
for(let t=80;t<=840;t+=40)continuity.setTime(t);
const afterHidden=continuity.run.view();
assert.equal(afterHidden.state,'walking');assert.notDeepEqual(afterHidden.position,step.position);
const d=continuity.edges.filter(e=>e.fromMs>=40).reduce((sum,e)=>sum+approximate(e.from,e.to),0);
assert.ok(Math.abs(d-28.8)<1e-8,'only actually executed and observed service ticks count');
assert.equal(continuity.setTime(840).seq,afterHidden.seq,'duplicate timestamp cannot move');
continuity.evidence('blocked');
assert.equal(continuity.setTime(880).state,'blocked');
assert.deepEqual(continuity.run.view().position,afterHidden.position);
continuity.evidence('clear');
assert.notDeepEqual(continuity.setTime(920).position,afterHidden.position);
assert.equal(continuity.setTime(9920).state,'unobserved','missing worker time must not jump to the end');
const held=continuity.run.view();
continuity.evidence('unobserved');
assert.equal(continuity.setTime(9960).state,'unobserved');
assert.deepEqual(continuity.run.view().position,held.position);
continuity.evidence('clear');
let t=9960;
while(continuity.run.view().state!=='arrived'&&t<30000)continuity.setTime(t+=40);
assert.equal(continuity.run.view().state,'arrived');
assert.deepEqual(continuity.run.view().position,destination);
const stale=service();stale.run.start(goal);stale.setTime(40);stale.swap();
assert.equal(stale.setTime(80),null);assert.equal(stale.run.view(),null);
const missing=service();missing.run.start(goal);missing.setTime(40);const lastKnown=missing.run.view();
missing.disable();assert.equal(missing.setTime(80),null);missing.enable();
assert.deepEqual(missing.run.view().position,lastKnown.position);
const cancelled=service();cancelled.run.start(goal);assert.equal(cancelled.run.cancel(),true);
assert.deepEqual(cancelled.setTime(40).position,origin);
console.log(JSON.stringify({origin,destination,serviceWalkedDuringHiddenUnits:d,visibleResumeUnits:visual-pre,
 noPositionFromUnobservedTime:true,changedActorRejected:true,clock:'synthetic trusted service clock; actual map, no live proof'}));
