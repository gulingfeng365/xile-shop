// CITY_NATIONAL=1 node tools/city2d-team3-workplace-doors.mjs [--g09] [--check] [--details] [--lifecycle]
// Run in an isolated copy. --g09 also compares the public workplace resolver.
// --check requires every open customer entrance to have a connected approach.
// On an older map without onLocalFootway, --radius-only checks ground only.
// --lifecycle adds the possible unfinished states of the other plot.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {national} from '../site/city2d-grid.js';
import {width,originY,region,simulate} from '../site/city2d-region.js';
import {builds,districtSites,developmentEntrance} from '../site/city2d-development.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import * as streets from '../site/city2d-streets.js';

assert.ok(national,'CITY_NATIONAL=1');
assert.equal(districtSites.length,252);
assert.deepEqual(builds.map(b=>b.use),['residential','retail','healthcare','education']);
const option=arg=>process.argv.includes('--'+arg);
const compare=option('g09')?await import('../development/society/world63-workplace-door.mjs'):null;
const pavement=!option('radius-only');
assert.ok(pavement||!option('check'),'--check requires the footway check');
if(pavement)assert.equal(typeof streets.onLocalFootway,'function','Use --radius-only on the original streets module');
const offset={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]};
const steps=Object.values(offset);
const tileAt=(world,q)=>world.at(q.i*width,originY(q.j));
const radius=29;
const distance=([x,y],[u,v])=>Math.hypot(u-x,v-y);
const circle=[];
for(let i=1-radius;i<radius;i++)for(let j=1-radius;j<radius;j++){
 if(i*i+j*j<radius*radius)circle.push([i,j]);
}
circle.sort(([x,y],[u,v])=>x*x+y*y-u*u-v*v);

// A point in the interaction circle must select this door. Do not rely on
// iteration order where two circles overlap. No vehicle lane or collision
// pixel is admitted. The map's walking check includes the player's radius.
function inspect(world,q,kind){
 const tile=tileAt(world,q),lot=tile.lots.find(l=>l.plotId===q.id);
 const door=tile.stops[q.id].slice(0,2),[x,y]=door;
 assert.equal(tile.key,q.key);
 assert.equal(lot.city,q.city);
 assert.equal(lot.use,builds[kind].use);
 assert.ok(!lot.site&&!lot.closed&&!lot.rebuilt);
 const [dx,dy]=offset[lot.facing];
 const wall=[tile.x+lot.u+dx*lot.w/2,tile.y+lot.v+(dy-1)*lot.footprint/2];
 assert.deepEqual(door,[wall[0]+30*dx,wall[1]+30*dy],q.id);
 const nearby=Object.entries(tile.stops).filter(([key,p])=>key!==q.id&&distance(p,door)<2*radius);
 const clear=(u,v)=>world.at(u,v)?.key===q.key&&streets.pedestrianRoadPlace(tile,u,v)!=='road'&&
  !blocker('street',u,v,world,true);
 const valid=p=>distance(p,door)<radius&&clear(...p)&&nearby.every(([,s])=>distance(s,p)>distance(door,p));
 const found=compare?.workplaceDoorApproach(world,q.id);
 if(found){
  assert.deepEqual(found.door,door,q.id);
  assert.ok(valid(found.point),q.id);
  assert.equal(found.id,q.id);
  assert.equal(found.facing,lot.facing);
  const [u,v]=found.point,[a,b]=found.approach;
  const length=distance(found.point,found.approach);
  assert.ok((a===u||b===v)&&length>=18&&length<=24,q.id);
  for(let n=0;n<=length;n++)assert.ok(clear(u+n*Math.sign(a-u),v+n*Math.sign(b-v)),q.id);
 }
 // Try the facade and the inner apron first. Exhaust every relative
 // integer point in the open disc before reporting a missing landing.
 let point=found?.point;
 if(!point){
  const inner=[x-18*dx,y-18*dy];
  if(valid(door))point=door;
  else if(valid(inner))point=inner;
  else for(const [i,j] of circle)if(valid([x+i,y+j])){point=[x+i,y+j];break}
 }
 const resolved=compare?!!found:null;
 const result={id:q.id,city:q.city,kind,facing:lot.facing,door,point:point??null,resolved};
 if(!point||!pavement)return result;
 // Trace the whole walk, including bends. Each pixel must stay on this
 // parcel block, off the driving lane, and clear of the adjacent walls.
 const target=(u,v)=>streets.onLocalFootway(tile,u,v);
 const ray=(u,v,a,b,limit)=>{
  for(let n=0;n<=limit;n++,u+=a,v+=b){
   if(!clear(u,v))break;
   if(target(u,v))return [u,v];
  }
 };
 for(const [a,b] of steps){
  const end=ray(...point,a,b,360);
  if(end)return {...result,path:[point,end]};
 }
 for(const [a,b] of steps){
  for(let n=1;n<=32;n++){
   const u=point[0]+a*n,v=point[1]+b*n;
   if(!clear(u,v))break;
   if(n%4!==0)continue;
   const end=ray(u,v,b,a,360)??ray(u,v,-b,-a,360);
   if(end)return {...result,path:[point,[u,v],end]};
  }
 }
 return {...result,path:null};
}

let failed=0;
for(const year of [0,12]){
 const idle=expand(region(simulate(0)),year,()=>{});
 const records=createHash('sha256');
 for(const q of districtSites){
  const tile=tileAt(idle,q),lot=tile.lots.find(l=>l.plotId===q.id);
  const board=developmentEntrance(q.id);
  assert.equal(lot.site,q.phase);
  assert.deepEqual(tile.stops[q.id].slice(0,2),[board.x,board.y]);
  if(compare)assert.equal(compare.workplaceDoorApproach(idle,q.id),null);
  records.update(JSON.stringify([q.id,q.phase,board.x,board.y]));
 }
 const modes={};
 const rows=[];
 const pairings=[];
 for(const a of [1,2,3]){
  pairings.push([a,null],[null,a]);
  // Only the former factory (slot 3) goes through clearance and becomes
  // vacant. Both plots can be under construction while the other opens.
  if(option('lifecycle'))pairings.push([a,'clearing'],[a,'vacant'],[a,'building'],['building',a]);
 }
 for(const a of [0,1,2,3])for(const b of [0,1,2,3])if(a||b)pairings.push([a,b]);
 for(const pair of pairings){
  const get=q=>pair[q.slot-2];
  const world=expand(region(simulate(0)),year,()=>{});
  const record=kind=>Number.isInteger(kind)?{phase:'open',kind}:{phase:kind};
  world.syncSites(Object.fromEntries(districtSites.filter(q=>get(q)!=null).map(q=>[q.id,record(get(q))])));
  const state=pair.includes(null)?'single':pair.find(p=>typeof p==='string')??'paired';
  for(const q of districtSites){
   const kind=get(q);
   if(!Number.isInteger(kind)||kind===0){
    if(kind!==0){
     const tile=tileAt(world,q),board=developmentEntrance(q.id);
     assert.equal(tile.lots.find(l=>l.plotId===q.id).site,kind??q.phase);
     assert.deepEqual(tile.stops[q.id].slice(0,2),[board.x,board.y]);
    }
    if(compare)assert.equal(compare.workplaceDoorApproach(world,q.id),null);
    continue;
   }
   const r=inspect(world,q,kind);
   const count=modes[state+'-'+builds[kind].use]??={total:0,noPoint:0,noPath:0,disagreed:0};
   count.total++;
   if(!r.point)count.noPoint++;
   if(r.path===null)count.noPath++;
   if(compare&&r.resolved!==!!r.point)count.disagreed++;
   if(!r.point||r.path===null||compare&&!r.resolved){
    failed++;
    if(option('details'))console.log(JSON.stringify({year,pair,...r}));
   }
   rows.push([pair,r]);
  }
 }
 assert.equal(rows.length,option('lifecycle')?5292:3780);
 const totals={single:252,paired:1008,building:252,vacant:126,clearing:126};
 for(const [name,r] of Object.entries(modes))assert.equal(r.total,totals[name.split('-')[0]]);
 console.log(JSON.stringify({year,pavement,resolver:!!compare,boards:records.digest('hex'),modes,
  digest:createHash('sha256').update(JSON.stringify(rows)).digest('hex')}));
}
if(option('check'))assert.equal(failed,0,'not all customer doors have verified approaches');
