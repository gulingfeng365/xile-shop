import test from 'node:test';
import {createRequire} from 'node:module';
import {treeStamp} from '../../site/city2d-art.js';
import assert from 'node:assert/strict';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {clearDriveHull,driveSurface} from '../../site/city2d-drive-ground.js';
import {models} from '../../site/city2d-vehicles.js';
import {fleet,fleetPlate} from '../../site/city2d-fleet.js';
import {kmh} from '../../site/city2d-grid.js';
import {drive,motorway,verifiedRoadMouth,paintRoad} from '../../site/city2d-highway.js';
import {readFileSync} from 'node:fs';
const controls=readFileSync(new URL('../../site/city2d-journey-guide.js',import.meta.url),'utf8');
const inputFn=controls.match(/export const streetMovementInput=([\s\S]*?\n\]);/)?.[1];
assert.ok(inputFn);
const streetMovementInput=new Function('return ('+inputFn+')')();

const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const title=activeDepotTitle({now:15000,me:{caravan:{city:0,model:0,plate:fleetPlate(0,41),purchased:12000,insuredUntil:50000}}},()=>true);
const [name,top,accel,,style]=fleet[title.model];
const x=7894119.913,y=8349506.093;
const route=()=>motorway(x,y,1,{surveyOnly:true});
const proto=route();
assert.equal(proto.steps[0].id,'T0087');
const mouthPos=proto.point(680,proto.side);
const clear=(from,to)=>{
 const n=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/4));
 for(let i=0;i<=n;i++){
  const u=from.x+(to.x-from.x)*i/n,v=from.y+(to.y-from.y)*i/n;
  if(driveSurface(world.at(u,v),u,v)!=='paved'||!clearDriveHull(world,models[style],u,v,to.heading))return false;
 }
 return true;
};
const mouth=verifiedRoadMouth(proto,{...mouthPos},clear);
assert.equal(mouth.state,'ready');assert.equal(mouth.at,680);
assert.equal(verifiedRoadMouth(proto,{...mouthPos,x:mouthPos.x-100},clear).state,'before-entry');

const turn=(a,b)=>Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)));

const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const start=src.indexOf('   const steer=clamp(inputX,-1,1),beforeSide=trip.side;');
const end=src.indexOf('   [x,y]=step.position;',start);
assert.ok(start>=0&&end>start&&src.includes('steer:roadTrip.visualSteer'));
const command=new Function('ctx',`
 const {trip,inputX,inputY,driveRoad,top,accel,braking=false,reverse=false,world63OwnerPlay=true,drivingRegistered=true}=ctx;
 const dt=1/60,clamp=(a,b,c)=>Math.min(c,Math.max(b,a));
 `+src.slice(start,end)+`
 return step;
`);
const baseline=(trip)=>drive(trip,1/60,true,.4,false,false,top,accel);
const pose=()=>Object.assign(route(),{at:1600,side:85,speed:top});
const {createCanvas}=createRequire(process.cwd()+'/_test.cjs')('@napi-rs/canvas');
globalThis.document={createElement:()=>createCanvas(2,2)};
function render(trip,angle,steer){
 const w=412,h=915,c=createCanvas(w,h).getContext('2d');
 const {style,color,plate}={style:'sedan',color:'#416c9c',plate:title.plate};
 paintRoad(c,trip,w,h,1,angle,1200,{style,color,plate,steer,spin:30,time:1200},treeStamp);
 return c.getImageData(0,0,w,h).data;
}
function compare(a,b){
 let n=0,outside=0,peak=0;
 for(let i=0;i<a.length;i+=4){
  const d=Math.max(...[0,1,2].map(j=>Math.abs(a[i+j]-b[i+j])));if(d<=3)continue;
  const x=(i/4)%412,y=Math.floor(i/4/412);
  n++;peak=Math.max(peak,d);
  if(Math.abs(x-206)>40||Math.abs(y-457.5)>42)outside++;
 }
 return {n,outside,peak};
}
test('the current T0087 wheel drawing gets accepted lane change without any road or body displacement change',t=>{
 const old=pose(),fixed=pose();
 for(let i=0;i<30;i++){
  const a=baseline(old),b=command({trip:fixed,inputX:.4,inputY:-.75,driveRoad:drive,top,accel});
  assert.deepEqual(a,b);
 }
 assert.ok(fixed.visualSteer>.09&&fixed.visualSteer<.11);
 assert.equal(old.side,fixed.side);
 assert.equal(old.speed,fixed.speed);
 for(const [label,orient] of [['side',0],['forward',Math.PI/2]]){
  const f=compare(render(fixed,orient,undefined),render(fixed,orient,fixed.visualSteer));
  assert.ok(f.n>=4&&f.outside===0,`${label}: ${JSON.stringify(f)}`);
  t.diagnostic(JSON.stringify({label,side:fixed.side,steer:fixed.visualSteer,...f}));
 }
});
test('stopped, shoulder-clamped and legacy pose do not create manual wheel deflection',()=>{
 const q=pose();q.speed=0;
 command({trip:q,inputX:.8,inputY:0,driveRoad:drive,top,accel});assert.equal(q.visualSteer,0);
 const edge=pose();edge.side=(edge.point(edge.at).edge.level>=3?3:2)*78-8;
 command({trip:edge,inputX:.8,inputY:-.75,driveRoad:drive,top,accel});assert.equal(edge.visualSteer,0);
 const demo=pose();command({trip:demo,inputX:.8,inputY:-.75,driveRoad:drive,top,accel,world63OwnerPlay:false});
 assert.equal(demo.visualSteer,undefined);
});
