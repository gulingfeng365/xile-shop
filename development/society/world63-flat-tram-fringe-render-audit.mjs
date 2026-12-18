// Explicit native Canvas audit; run with CITY_NATIONAL=1 and @napi-rs/canvas available.

import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {region,simulate,width,originY,column,row} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker,streetStops} from '../../site/city2d-geometry.js';
import {trackScene,bridgePoint} from '../../site/city2d-boulevard.js';
import {pedestrianVehicleBlocked} from '../../site/city2d-traffic.js';
import {camera} from '../../site/city2d-orbit.js';
import {railAxes} from '../../site/city2d-hubs.js';
import {stageFlatSurfaceTramFringe} from './world63-flat-tram-fringe-frame.mjs';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
assert.equal(process.env.CITY_NATIONAL,'1');
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const tile=world.at(7896840,8349339),standing=world.at(tile.x-width,tile.y),phase=26025,x=7896787.5,y=8349339;
assert.equal(tile.key,241552485);assert.equal(tile.avenue.bridge,true);
assert.equal(standing.avenue.bridge,false);
const w=320,h=1120,scale=Math.min(2.15,Math.max(w/840,h/560,.93))*1.55,ox=w/2-x*scale,oy=h/2-y*scale;
const cam=camera(0,x,y,w,h,scale,ox,oy,true);
const from=[x,y],to=[x+2.8,y+2.8];
assert.ok([0,.25,.5,.75,1].every(f=>bridgePoint(tile,f).x>cam.right),'actual pedestrian bridge stays outside this frame');
assert.ok(!blocker('street',...to,world,true,true));
let probes=0;
const read=(u,v)=>{probes++;return world.at(u,v)};
const coverFree=(a,b)=>![a,b].some(tile=>railAxes.some(r=>r.near(tile.x+420,tile.y+360,2100)));
function paint(){
 const canvas=createCanvas(w,h),ctx=canvas.getContext('2d');
 ctx.orbit=0;ctx.fillStyle='#597861';ctx.fillRect(0,0,w,h);
 ctx.setTransform(scale,0,0,scale,ox,oy);
 const normal=[],selected=[];
 for(let j=row(cam.top);j<=row(cam.bottom);j++)for(let k=column(cam.left);k<=column(cam.right);k++){
  const t=world.at(k*width,originY(j));selected.push(t?.key);
  if(t?.avenue?.tram)trackScene(ctx,t,phase,undefined,normal);
 }
 assert.ok(!selected.includes(tile.key)&&selected.includes(standing.key));
 return {ctx,normal,bitmap:()=>ctx.getImageData(0,0,w,h).data}
}
const stage=(ctx,extra={})=>stageFlatSurfaceTramFringe({read,standing,x,y,cam,phase,ctx,coverFree,...extra});
const paintNormal=(normal)=>{normal.sort((a,b)=>a.y-b.y);for(const a of normal)a.draw();return normal.flatMap(a=>a.tramBody?[a.tramBody]:[])};
test('exact same adjacent actor actually paints in the flat viewport before its hull can block an inward step',()=>{
 const prior=paint(),oldHulls=paintNormal(prior.normal),a=prior.bitmap();
 const live=paint();const before=probes;
 const pending=stage(live.ctx);assert.ok(pending&&probes===before+1);
 const bodies=pending.paintAndCommit(live.normal,{ctx:live.ctx,cam,phase});
 const b=live.bitmap();
 const added=live.normal.filter(q=>q.tramBody?.x>=tile.x&&q.tramBody?.c===1);
 assert.equal(added.length,1);
 assert.ok(bodies.some(body=>body===added[0].tramBody));
 let changed=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])changed++;
 assert.ok(changed>=250,'no invisible collision; real canvas has the added tram');
 assert.equal(pedestrianVehicleBlocked(oldHulls,...from,...to),false);
 assert.equal(pedestrianVehicleBlocked(bodies,...from,...to),true);
 assert.equal(pending.paintAndCommit(live.normal,{ctx:live.ctx,cam,phase}),null);
 console.log(JSON.stringify({tile:tile.key,paintedPixels:changed,normalHulls:oldHulls.length,pairedHulls:bodies.length}));
});
test('different view or phase, covered grade, and a normal actor already admitted never create an extra hull',()=>{
 const live=paint(),pending=stage(live.ctx);
 assert.equal(pending.paintAndCommit(live.normal,{ctx:live.ctx,cam,phase:phase+1}),null);
 assert.equal(pending.paintAndCommit(live.normal,{ctx:live.ctx,cam:{...cam},phase}),null);
 assert.ok(live.normal.every(a=>!a.tramBody||a.tramBody.x<tile.x));
 assert.equal(stage(live.ctx,{coverFree:()=>false}),null);
 assert.equal(stage(live.ctx,{read:()=>({...tile,network:{tunnel:true}})}),null);
 // This simulates the ordinary actor collector already admitting the same
 // tile; stage keeps the very same actual actor, not a second copy.
 const regular=[];trackScene(live.ctx,tile,phase,undefined,regular);
 const original=regular.find(a=>a.tramBody?.c===1);
 live.normal.push(...regular);
 const hulls=pending.paintAndCommit(live.normal,{ctx:live.ctx,cam,phase});
 assert.equal(hulls.filter(b=>b===original.tramBody).length,1);
 assert.equal(hulls.filter(b=>b.x===original.tramBody.x&&b.y===original.tramBody.y).length,1);
});
