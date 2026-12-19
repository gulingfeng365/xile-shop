import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate,width,column,row,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {camera,streetscape} from '../../site/city2d-orbit.js';
import {flows,roadVehicleFootprint,ordinaryApproachGuard,responseTraffic,junctionTraffic,createRoadClearance} from '../../site/city2d-traffic.js';
import {createAmbientMotion} from '../../site/city2d-ambient-motion.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const tile=world.at(7894190,8347204),id='h11593/9427/-1';
assert.equal(tile.key,241489994);
const stage=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const where=stage.indexOf('    const dx=v.x-x,dy=v.y-y,r=v.bus?155:106;');
const end=stage.indexOf('    if(!visualOnly)',where);
assert.ok(where>=0&&end>where);
const mainCull=new Function('cam','x','y','scale','w','h','v',
 'const cos=Math.cos(cam.a),sin=Math.sin(cam.a);'+stage.slice(where,end).replace('continue;', 'return false;')+'return true;');
const newSolver=()=>{
 const queues=junctionTraffic(),motion=createAmbientMotion(),clear=createRoadClearance();
 return (view,t)=>{
  const blocks=[];
  for(let j=row(Math.max(world.top,view.top));j<=row(view.bottom);j++)
   for(let i=column(Math.max(0,view.left));i<=column(view.right);i++){
    const tile=world.at(i*width,originY(j));if(tile)blocks.push(tile)
   }
  const obs=[],visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;
  const rules=new Map(),scheduled=responseTraffic(queues(blocks.flatMap(tile=>flows(tile,t)),rules,t,world),[],[]);
  return motion(clear(scheduled,obs,t,roadVehicleFootprint,null,world),t,{world,footprint:roadVehicleFootprint,
   isVisible:visible,canAdvance:ordinaryApproachGuard(rules)});
 };
};
const drawOrbit=streetscape({fade:()=>false,trees:[]});
const noop=()=>{};
const ctx={save:noop,translate:noop,rotate:noop,scale:noop,restore:noop};
function probe(viewport,solve,t){
 const {w,h,x,y,angle}=viewport,scale=Math.min(2.15,Math.max(w/840,h/560,.93));
 const cam=camera(angle,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,!angle);
 const current=solve(cam,t).find(v=>v.route===id);
 let painted=[];
 const record=current&&mainCull(cam,x,y,scale,w,h,current);
 if(record){
  const actor={x:current.x,y:current.y,draw:()=>painted.push(current.route)};
  if(angle)drawOrbit(ctx,[],cam,x,y,false,w,h,[actor],t);
  else actor.draw();
 }
 return {current,painted};
}
const portrait={w:320,h:1120,x:7894190,y:8347242,angle:0};
test('same active ordinary vehicle reaches both visible draw consumers before and after rotating',()=>{
 const solve=newSolver();
 let last=null;
 for(const [n,angle] of [0,Math.PI/2,Math.PI,0].entries()){
  const r=probe({...portrait,angle},solve,295741+n*25);
  assert.deepEqual(r.painted,[id]);assert.equal(r.current.bus,false);
  if(last){
   assert.equal(r.current.shape,last.shape);
   assert.ok(Math.hypot(r.current.x-last.x,r.current.y-last.y)<=6.50001);
  }
  last=r.current;
 }
});
test('leaving the narrow visual window and re-entering does not rename a sampled car',()=>{
 const solve=newSolver(),a=probe(portrait,solve,295741);
 const b=probe({...portrait,x:portrait.x-240},solve,295766);
 const c=probe(portrait,solve,295791);
 assert.deepEqual(a.painted,[id]);assert.deepEqual(b.painted,[]);assert.deepEqual(c.painted,[id]);
 assert.ok(b.current,'same vehicle remained in the sampled tiles while spatially culled');
 assert.equal(a.current.shape,b.current.shape);
 assert.equal(b.current.shape,c.current.shape);
 assert.ok(Math.hypot(c.current.x-a.current.x,c.current.y-a.current.y)<=13.00001);
});
