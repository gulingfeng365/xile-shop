import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('../site/city2d-traffic-clock.js',import.meta.url),'utf8');
const api=runInNewContext(src.replace(/^import .*;\n/gm,'').replaceAll('export ','')+';({planVerifiedPublicTrip,currentTripPlanner})',{
 budgetExpired:b=>!!b&&(typeof b.exhausted==='function'?b.exhausted():false),Map,Set,Math,Number,Object,Array,Infinity
});
const {planVerifiedPublicTrip:plan}=api;
const from={x:0,y:0},destination={x:4008,y:0},line={mode:'公交',route:'original-line',name:'原班次'},leg={from:'甲',to:'乙',line};
function fixture({exhaustOnBusWalk=true,proof=true,near=false,modes=new Set(['公交'])}={}){
 let exhausted=false,trace=[];
 const start={x:500,y:0},end=near?{x:4000,y:0}:{x:3500,y:100};
 const settings={from,destination,services:[leg],floorPoint:n=>n==='甲'?start:n==='乙'?end:null,modes,pathBudget:{exhausted:()=>exhausted},
  verifiedWalking(a,b){
   trace.push(['connector',a.x,a.y,b.x,b.y]);
   if(exhaustOnBusWalk){exhausted=true;return null}
   return Math.hypot(a.x-b.x,a.y-b.y)
  },
  verifiedLongWalking(a,b){
   trace.push(['long',a.x,a.y,b.x,b.y,exhausted]);
   if(exhausted||!proof)return null;
   return {distance:Math.hypot(a.x-b.x,a.y-b.y)+20,points:[[(a.x+b.x)/2,(a.y+b.y)/2],[b.x,b.y]]}
  }
 };
 return {settings,trace,expire(){exhausted=true}}
}
test('167m real direct walk proof survives later nearby-bus budget exhaustion',()=>{
 const f=fixture(),r=plan(f.settings);
 console.log('short-route budget trace:',JSON.stringify(f.trace),r.kind);
 assert.equal(r.kind,'walk');
 assert.equal(f.trace[0][0],'long');assert.equal(f.trace[0][1],from.x);assert.equal(f.trace[0][3],destination.x);
 assert.equal(f.trace.filter(x=>x[0]==='long'&&x[3]===destination.x).length,1);
});
test('an original direct bus already verified at the destination wins before the all-foot check',()=>{
 const f=fixture({near:true,exhaustOnBusWalk:false}),r=plan(f.settings);
 assert.equal(r.kind,'bus');assert.equal(r.line.route,line.route);assert.equal(f.trace.some(x=>x[0]==='long'),false);
});
test('a later original bus with shorter verified connectors can still beat the proved walk',()=>{
 const f=fixture({exhaustOnBusWalk:false}),r=plan(f.settings);
 assert.equal(r.kind,'bus');assert.equal(r.line.route,line.route);assert.ok(r.walkingDistance<4008);
});
test('never replace missing proof or a failed pedestrian connector with straight-line guessed walk',()=>{
 const f=fixture({proof:false}),r=plan(f.settings);
 assert.notEqual(r.kind,'walk');assert.ok(['pending','unavailable'].includes(r.kind));
});
test('fresh identical request does not reuse a previous invocation’s successful walking proof',()=>{
 const a=fixture();assert.equal(plan(a.settings).kind,'walk');
 const b=fixture({proof:false});assert.notEqual(plan(b.settings).kind,'walk');
});
test('walk-only continues to require real proof, without a public service scan',()=>{
 const f=fixture({modes:new Set(),exhaustOnBusWalk:false});assert.equal(plan(f.settings).kind,'walk');
 assert.equal(f.trace.some(x=>x[0]==='connector'),false);
 const b=fixture({modes:new Set(),proof:false,exhaustOnBusWalk:false});assert.equal(plan(b.settings).kind,'unavailable');
});

test('repeated short preview gets a fresh direct-first slice even when the earliest bus scan exhausts every ordinary slice',()=>{
 let proof=true;const traces=[];
 const planner=api.currentTripPlanner(()=>[from.x,from.y],()=>{
  const f=fixture({proof}),floor=f.settings.floorPoint;
  f.settings.floorPoint=n=>{f.trace.push(['floor',n]);f.expire();return floor(n)};
  traces.push(f.trace);return f.settings
 });
 const modes=new Set(['公交']);
 assert.equal(planner.sample(destination,modes).plan.kind,'pending');
 assert.equal(planner.sample(destination,modes).plan.kind,'walk');
 assert.equal(traces[1][0][0],'long');assert.equal(traces[1][0][5],false);
 // No prior proof, authority or route is reused when fresh terrain fails.
 proof=false;assert.notEqual(planner.sample(destination,modes).plan.kind,'walk');
 // A different destination starts the ordinary order, not a stale walk hint.
 proof=true;const newTarget={x:destination.x+10,y:0};
 assert.equal(planner.sample(newTarget,modes).plan.kind,'pending');
 assert.equal(traces[3][0][0],'floor');
});