import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {camera,streetscape,facadeAllocation} from '../site/city2d-orbit.js';
import {CULL_MARGIN,VIEW_PAD,viewportScreen,rectBeyond,spriteBeyond} from '../site/city2d-cull.js';
import {background,treeStamp,frontStamp,trees} from '../site/city2d-art.js';
import {region,simulate,width,originY,column,row} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {national,coreX,coreY} from '../site/city2d-grid.js';

function canvasProbe(){
 const buffers=[];
 function canvas(screen=null){
  let hash=createHash('sha256'),version=0,prior=-1,digest='',draws=0,offDraws=0,marginDraws=0;
  const state={},image={width:0,height:0};buffers.push(image);
  const record=(key,args)=>{hash.update(JSON.stringify([key,args]));version++};
  const normal=v=>v?.stampDigest?[v.width,v.height,v.stampDigest()]:v;
  function paint(key,args){
   if(screen&&key==='drawImage'&&args.length===9){
    draws++;
    const [, , , , ,x,y,w,h]=args;
    const raw={left:screen.left+CULL_MARGIN,right:screen.right-CULL_MARGIN,
     top:screen.top+CULL_MARGIN,bottom:screen.bottom-CULL_MARGIN};
    const outside=box=>x>box.right||x+w<box.left||y>box.bottom||y+h<box.top;
    if(outside(screen))offDraws++;
    else if(outside(raw))marginDraws++;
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
  image.draws=()=>draws;image.offDraws=()=>offDraws;image.marginDraws=()=>marginDraws;
  return image
 }
 return {canvas,checkpoint:()=>buffers.length,allocated:from=>({
  count:buffers.length-from,pixels:buffers.slice(from).reduce((n,b)=>n+b.width*b.height,0)
 })}
}

function officialWorld(){
 const world=region(simulate(0));
 world.at(...streetStops.home).stops={...streetStops};
 expand(world,0,()=>{});
 return world
}
function tilesFor(world,box){
 const tiles=new Set();
 for(let j=row(box.top);j<=row(box.bottom);j++)
  for(let i=column(box.left);i<=column(box.right);i++){
   const tile=world.at(i*width,originY(j));if(tile)tiles.add(tile);
  }
 return tiles
}
const visibleFace=(e,p)=>{
 const x=e.points.map(q=>q[0]),y=e.points.map(q=>q[1]);
 return Math.max(...x)>=p.left&&Math.min(...x)<=p.right&&Math.max(...y)>=p.top&&Math.min(...y)<=p.bottom
};
const rawScreen=(cam,w,h)=>({
 left:-cam.sx/cam.scale-VIEW_PAD,right:(w-cam.sx)/cam.scale+VIEW_PAD,
 top:-cam.sy/cam.scale-VIEW_PAD,bottom:(h-cam.sy)/cam.scale+VIEW_PAD
});

test('viewport margin keeps near-edge rectangles and only rejects work well outside',()=>{
 const cam=camera(2*Math.PI,0,0,412,800,800/560,206,400,true);
 const padded=viewportScreen(cam,412,800);
 const raw=rawScreen(cam,412,800);
 assert.equal(padded.left,raw.left-CULL_MARGIN);
 assert.equal(padded.right,raw.right+CULL_MARGIN);
 assert.ok(CULL_MARGIN>=48);

 const inside={left:20,top:20,width:40,height:40};
 assert.equal(rectBeyond(inside,0,0,padded),false);

 // One unit past the unpadded edge still sits inside the keep-band.
 const nearEdge={left:0,top:10,width:12,height:12};
 const nearI=raw.right+1;
 assert.equal(rectBeyond(nearEdge,nearI,0,padded),false);
 assert.equal(spriteBeyond(raw.left-1,0,0,0,8,8,padded),false);

 // Far outside the padded viewport is skipped.
 assert.equal(rectBeyond({left:10,top:10,width:20,height:20},raw.right+CULL_MARGIN+80,0,padded),true);
 assert.equal(rectBeyond({left:10,top:10,width:20,height:20},0,raw.bottom+CULL_MARGIN+80,padded),true);
 assert.equal(spriteBeyond(raw.left-CULL_MARGIN-90,0,10,10,20,20,padded),true);
});

test('facade allocation covers the uncropped raster so a roof is not culled from the door point',()=>{
 const tower={plotId:'tower',w:180,h:90,levels:12,footprint:122,tower:{floors:12,style:1,variant:0}};
 const alloc=facadeAllocation(tower);
 assert.ok(alloc.box.height>tower.h);
 assert.ok(alloc.box.width>tower.w);
 assert.ok(alloc.top>=alloc.box.top);
 const cam=camera(2*Math.PI,0,0,412,800,800/560,206,400,true);
 const screen=viewportScreen(cam,412,800);
 // Ground origin below the screen, roof still inside: allocation must stay.
 const j=screen.bottom+40;
 assert.equal(rectBeyond(alloc.box,0,j,screen),false);
});

test('real outdoor stamps keep every viewport and margin face, skip distant rasters, and preserve layout hits',{skip:!national},async t=>{
 const probe=canvasProbe(),save=globalThis.document;
 globalThis.document={createElement(tag){assert.equal(tag,'canvas');return probe.canvas()}};
 try{
  const world=officialWorld(),opts={original:background(false),trees,treeStamp,frontStamp};
  function render(x,y,w,h,a){
   const scale=h/560;
   const cam=camera(a,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,a===2*Math.PI);
   const padded=viewportScreen(cam,w,h),raw=rawScreen(cam,w,h);
   const tiles=new Set([...tilesFor(world,cam),...tilesFor(world,cam.skyline)]);
   const out=probe.canvas(padded),at=probe.checkpoint();
   const started=performance.now();
   const hits=streetscape(opts)(out.getContext(),tiles,cam,x,y,false,w,h,[],0);
   const ms=performance.now()-started;
   const visible=hits.filter(e=>visibleFace(e,raw));
   const margin=hits.filter(e=>visibleFace(e,padded));
   assert.ok(visible.length>0);
   return {hits,visible,margin,digest:out.stampDigest(),allocation:probe.allocated(at),
    draws:out.draws(),offDraws:out.offDraws(),marginDraws:out.marginDraws(),ms,tiles:tiles.size}
  }

  const north=render(7898820,8364449,412,800,2*Math.PI);
  const again=render(7898820,8364449,412,800,2*Math.PI);
  const widened=render(7898820,8364449,824,800,2*Math.PI);
  const turned=render(7898820,8364449,412,800,Math.PI/8);
  const ginkgo=render(coreX+160,coreY+200,412,915,2*Math.PI);
  const ginkgoTurn=render(coreX+160,coreY+200,390,844,Math.PI/8);

  // Ground truth: same camera, oversized canvas so the padded cull keeps
  // every stamp. Faces that still intersect the real viewport must match.
  function unculledVisible(x,y,w,h,a){
   const scale=h/560;
   const cam=camera(a,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,a===2*Math.PI);
   const raw=rawScreen(cam,w,h);
   const tiles=new Set([...tilesFor(world,cam),...tilesFor(world,cam.skyline)]);
   const out=probe.canvas();
   const hits=streetscape(opts)(out.getContext(),tiles,cam,x,y,false,w*4,h*4,[],0);
   return hits.filter(e=>visibleFace(e,raw))
  }
  assert.deepEqual(north.visible,unculledVisible(7898820,8364449,412,800,2*Math.PI));
  assert.deepEqual(turned.visible,unculledVisible(7898820,8364449,412,800,Math.PI/8));
  assert.deepEqual(ginkgo.visible,unculledVisible(coreX+160,coreY+200,412,915,2*Math.PI));

  // Documented cold Apricot baseline before this cull: 54 buffers / 23,581,466 px,
  // with most facade stamps landing fully outside the camera.
  assert.ok(north.allocation.count<54,`allocations ${north.allocation.count} should drop below 54`);
  assert.ok(north.allocation.pixels<20_000_000,`pixels ${north.allocation.pixels} should drop below 20e6`);
  assert.equal(north.offDraws,0,'no stamp may paint completely outside the padded viewport');
  assert.equal(widened.offDraws,0);assert.equal(turned.offDraws,0);
  assert.equal(ginkgo.offDraws,0);assert.equal(ginkgoTurn.offDraws,0);

  // Visible and near-edge faces stay; a fresh streetscape of the same pose matches.
  assert.deepEqual(north.visible,again.visible);
  assert.equal(north.digest,again.digest);
  assert.deepEqual(north.hits,again.hits);
  assert.ok(north.margin.length>=north.visible.length);

  const freshWider=render(7898820,8364449,824,800,2*Math.PI);
  assert.deepEqual(widened.visible,freshWider.visible);
  assert.equal(widened.digest,freshWider.digest);
  assert.ok(new Set(widened.visible.map(q=>q.id)).size>new Set(north.visible.map(q=>q.id)).size);

  for(const pose of [north,widened,turned,ginkgo,ginkgoTurn]){
   assert.ok(pose.visible.length>0);
   assert.ok(pose.margin.length>=pose.visible.length);
   assert.equal(pose.offDraws,0);
  }

  t.diagnostic(JSON.stringify({
   apricotNorth:{allocation:north.allocation,draws:north.draws,offDraws:north.offDraws,
    visibleHits:north.visible.length,marginHits:north.margin.length,ms:Math.round(north.ms)},
   apricotWide:{allocation:widened.allocation,visibleHits:widened.visible.length},
   apricotTurn:{allocation:turned.allocation,visibleHits:turned.visible.length,offDraws:turned.offDraws},
   ginkgoNorth:{allocation:ginkgo.allocation,visibleHits:ginkgo.visible.length,draws:ginkgo.draws},
   baseline:{count:54,pixels:23581466}
  }));
 }finally{globalThis.document=save}
});

test('orbit camera, facade picks and sixteen bearings stay unchanged',async()=>{
 const {wrap,radians,rotate,hitFace}=await import('../site/city2d-orbit.js');
 assert.equal(wrap(-1),15);
 assert.equal(new Set(Array.from({length:16},(_,n)=>radians(n))).size,16);
 const cam=camera(radians(4),160,200,1200,700,1.2,200-160*1.2,120-200*1.2);
 const [m,n]=cam.point(600,350),[dx,dy]=rotate(m-160,n-200,radians(4));
 assert.ok(Math.abs(dx*1.2+cam.sx-600)<1e-6);
 assert.ok(Math.abs(dy*cam.pitch*1.2+cam.sy-350)<1e-6);
 const faces=[{id:'rear',points:[[0,0],[50,0],[50,50],[0,50]]},
  {id:'near',points:[[20,-50],[45,0],[45,50],[20,10]]}];
 assert.equal(hitFace(faces,24,4),'near');
});
