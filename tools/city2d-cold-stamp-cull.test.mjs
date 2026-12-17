import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {camera,streetscape} from '../site/city2d-orbit.js';
import {background,treeStamp,frontStamp} from '../site/city2d-art.js';
import {region,simulate,width,originY,column,row} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {national} from '../site/city2d-grid.js';

// Record real Canvas calls, including actual allocated raster dimensions.
// Remove only facade draws whose destination is completely clipped, just as
// the visible renderer does. This is not a native-GPU benchmark.
function canvasProbe(){
 const buffers=[];
 function canvas(screen=null){
  let hash=createHash('sha256'),version=0,prior=-1,digest='';
  const state={},image={width:0,height:0};buffers.push(image);
  const record=(key,args)=>{hash.update(JSON.stringify([key,args]));version++};
  const normal=v=>v?.stampDigest?[v.width,v.height,v.stampDigest()]:v;
  function paint(key,args){
   if(screen&&key==='drawImage'&&args.length===9){
    const [, , , , ,x,y,w,h]=args;
    if(x>screen.right||x+w<screen.left||y>screen.bottom||y+h<screen.top)return;
   }
   record(key,args.map(normal));
   if(/^create.*Gradient$/.test(key))return {addColorStop(...xs){record('color',xs)}};
   if(key==='getTransform')return {a:1,b:0,c:0,d:1,e:0,f:0};
   if(key==='measureText')return {width:10};
  }
  const ctx=new Proxy(state,{get(o,k){if(k in o)return o[k];return (...xs)=>paint(k,xs)},
   set(o,k,v){o[k]=v;record(k,[typeof v==='object'?'gradient-or-matrix':v]);return true}});
  image.getContext=()=>ctx;
  image.stampDigest=()=>{if(prior!==version){digest=hash.copy().digest('hex');prior=version}return digest};
  return image
 }
 return {canvas,checkpoint:()=>buffers.length,allocated:from=>({count:buffers.length-from,pixels:buffers.slice(from).reduce((n,b)=>n+b.width*b.height,0)})}
}

function officialApricot(){
 const world=region(simulate(0));
 world.at(...streetStops.home).stops={...streetStops};
 expand(world,0,()=>{});return world
}
const bounds=(cam,w,h)=>({left:-cam.sx/cam.scale-2,right:(w-cam.sx)/cam.scale+2,top:-cam.sy/cam.scale-2,bottom:(h-cam.sy)/cam.scale+2});
const visibleFace=(e,p)=>{
 const x=e.points.map(q=>q[0]),y=e.points.map(q=>q[1]);
 return Math.max(...x)>=p.left&&Math.min(...x)<=p.right&&Math.max(...y)>=p.top&&Math.min(...y)<=p.bottom
};

test('real Apricot building buffers provably outside the camera are not baked, and widening restores the same visible parcels',{skip:!national},async t=>{
 const probe=canvasProbe(),save=globalThis.document;
 globalThis.document={createElement(tag){assert.equal(tag,'canvas');return probe.canvas()}};
 try{
  const world=officialApricot(),x=7898820,y=8364449,h=800,scale=h/560;
  const prevPath=process.env.XILE_RENDER_PREVIOUS;
  // An optional independent A/B uses the exact previous Git file and
  // relative game modules in the same worktree, never a mock renderer.
  const previous=prevPath?await import(pathToFileURL(prevPath).href):null;
  const opts={original:background(false),trees:[],treeStamp,frontStamp};
  function render(fn,w,a){
   const cam=camera(a,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,a===2*Math.PI),p=bounds(cam,w,h);
   const edge=cam.skyline,tiles=new Set();
   for(const q of [cam,edge])for(let j=row(q.top);j<=row(q.bottom);j++)
    for(let i=column(q.left);i<=column(q.right);i++){
     const tile=world.at(i*width,originY(j));if(tile)tiles.add(tile);
    }
   const out=probe.canvas(p),at=probe.checkpoint();
   const hits=fn(out.getContext(),tiles,cam,x,y,false,w,h,[],0);
   const visible=hits.filter(e=>visibleFace(e,p));
   assert.ok(visible.length>0);
   return {allHits:hits.length,visible,digest:out.stampDigest(),allocation:probe.allocated(at)}
  }
  const current=streetscape(opts),north=render(current,412,2*Math.PI);
  // Exact 863d361 cold renderer: 54 buffers and 23,581,466 pixels.
  // Leave leeway for normal stamp refactoring, but catch that offscreen work
  // returning at this known official pose without requiring the old module.
  assert.ok(north.allocation.count<=45&&north.allocation.pixels<20_000_000);
  const widened=render(current,824,2*Math.PI),turned=render(current,412,Math.PI/8);
  assert.ok(new Set(widened.visible.map(q=>q.id)).size>new Set(north.visible.map(q=>q.id)).size);
  const freshWider=render(streetscape(opts),824,2*Math.PI);
  assert.deepEqual(widened.visible,freshWider.visible);assert.equal(widened.digest,freshWider.digest);
  if(previous){
   const old=previous.streetscape(opts),oldNorth=render(old,412,2*Math.PI);
   const oldWide=render(old,824,2*Math.PI),oldTurn=render(old,412,Math.PI/8);
   for(const [now,before] of [[north,oldNorth],[widened,oldWide],[turned,oldTurn]]){
    assert.deepEqual(now.visible,before.visible);
    assert.equal(now.digest,before.digest,'all visible Canvas commands remain byte-identical');
   }
   assert.ok(north.allocation.count<oldNorth.allocation.count);
   assert.ok(north.allocation.pixels<oldNorth.allocation.pixels);
   t.diagnostic(`exact old vs candidate, cold north: ${JSON.stringify(oldNorth.allocation)} -> ${JSON.stringify(north.allocation)}, visible hit polygons ${north.visible.length}; wider and rotated commands+faces also identical`)
  }else{
   t.diagnostic(`real north: ${JSON.stringify(north.allocation)}, visible hit polygons ${north.visible.length}`)
  }
 }finally{globalThis.document=save}
});
