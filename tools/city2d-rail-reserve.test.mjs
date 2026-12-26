import assert from 'node:assert/strict';
import test from 'node:test';
import {railAxes,railProfile,coveredAt} from '../site/city2d-hubs.js';
import {pairs} from '../site/city2d-rail-land.js';
import {covered as local} from '../site/city2d-rail-cover.js';
import {covered as wide} from '../site/city2d-national-cover.js';
import {national} from '../site/city2d-grid.js';
import {surveyedCuts} from '../site/city2d-rail-survey.js';
const covered=national?{...wide,...surveyedCuts}:local;
import {blockCoords,pixelsPerKm as km} from '../site/city2d-grid.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';

test('Both tracks are continuous between planned portals with room for the full consist',()=>{
 const conflicts=[];
 let surface=0,bridge=0,approach=0,total=0;
 for(const r of railAxes){
  const cuts=covered[r.name];
  for(const [a,b] of cuts){
   for(const t of [a,b,(a+b)/2])assert.ok(coveredAt(r,t))
  }
  assert.equal(cuts[0][0],0);
  assert.equal(cuts.at(-1)[1],r.length);
  const spans=railProfile(r,[],0,r.length).surface;
  assert.ok(spans.length>0);
  for(const [a,b] of spans){
   assert.ok(b-a>=.5*km);
   assert.ok(!coveredAt(r,(a+b)/2));
   surface+=b-a
  }
  total+=r.length;
  for(const {start,end} of r.bridges){
   if(!spans.some(([a,b])=>a<=start-.48*km&&b>=end+.48*km))conflicts.push([r.name,start/km,end/km]);
   bridge+=end-start;approach+=.96*km
  }
 }
 assert.deepEqual(conflicts,[],'bridge approaches overlap covered track: '+JSON.stringify(conflicts));
 console.log('km',{total:total/km,covered:(total-surface)/km,bridge:bridge/km,approach:approach/km,ground:(surface-bridge-approach)/km})
});
test('Right of way exchanges preserve old IDs and uses including future construction',{skip:national&&'legacy parcel exchanges only run on the local map'},()=>{
 const mapping=new Map();
 for(const [a,b] of pairs){
  assert.ok(!mapping.has(a)&&!mapping.has(b));
  mapping.set(a,b);mapping.set(b,a)
 }
 for(const years of [0,12]){
  const current=expand(region(simulate(0)),years,()=>{});
  const original=expand(region(simulate(0)),years,()=>{},true);
  const find=(world,id)=>{
   const {i,j}=blockCoords(Math.floor(id/4));
   return world.at(i*width,originY(j))
  };
  let active=0;
  for(const [a,b] of mapping){
   const from=find(original,a),to=find(current,b);
   assert.ok(from.generic);
   const l=from.lots[a%4],other=to.lots[b%4];
   assert.equal(l.plotId,other.plotId);
   assert.equal(l.use,other.use);
   assert.equal(l.site,other.site);
   assert.equal(l.name,other.name);
   assert.equal(l.variant,other.variant);
   if(l.use){
    active++;
    assert.ok(to.stops[l.plotId]);
    assert.ok(Math.hypot(from.x+l.u-to.x-other.u,from.y+l.v-to.y-other.v)<100*24);
   }
  }
  console.log({years,active})
 }
});

test('A stopped saloon clears street furniture through every yaw at the harbour taper',()=>{
 const world=expand(region(simulate(0)),0,()=>{});
 const tile=world.at(301887,123369);
 const radius=Math.hypot(43,18)+8;
 for(const [x,y,w,h] of tile.boxes){
  const dx=Math.max(0,x-327,327-x-w),dy=Math.max(0,y-409,409-y-h);
  assert.ok(Math.hypot(dx,dy)>radius,[x,y,w,h])
 }
});
