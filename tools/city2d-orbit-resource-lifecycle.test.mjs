import test from 'node:test';
import assert from 'node:assert/strict';
import {camera,streetscape} from '../site/city2d-orbit.js';
import {background,treeStamp,frontStamp,trees} from '../site/city2d-art.js';
import {region,simulate,width,originY,column,row} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {national} from '../site/city2d-grid.js';

// Canvas2D command double, not a claim about Chromium heap/GPU accounting.
// It retains source references on purpose to observe explicit backing release.
// Every draw consumes live positive dimensions; resizing a released source
// later cannot change the dimensions already used by a prior draw.
function probe(){
 const buffers=[],masks=[],crops=[];
 const make=()=>{
  const image={width:0,height:0},state={},draws=[];buffers.push(image);
  let lastSource=null;
  const ctx=new Proxy(state,{get(o,k){
   if(k in o)return o[k];
   return (...args)=>{
    if(k==='drawImage'){
     const [source,...rest]=args;
     assert.ok(source.width>0&&source.height>0,'attempt to draw a released source');
     if(rest.length===2){lastSource=source;if(rest[0]<0||rest[1]<0)crops.push({image,source})}
     draws.push([source.width,source.height,...rest])
    }
    if(k==='createRadialGradient'||k==='createLinearGradient')return {addColorStop(){}};
    if(k==='getTransform')return {a:1,b:0,c:0,d:1,e:0,f:0};
    if(k==='measureText')return {width:10};
   }
  },set(o,k,v){
   o[k]=v;
   if(k==='globalCompositeOperation'&&v==='destination-out')masks.push({image,source:lastSource});
   return true
  }});
  image.getContext=()=>ctx;image.draws=draws;return image
 };
 return {make,masks,crops,buffers}
}
test('long real atlas travel explicitly releases evicted occlusion sources, masks and cropped staging canvases',{skip:!national},t=>{
 const p=probe(),saved=globalThis.document;
 globalThis.document={createElement(tag){assert.equal(tag,'canvas');return p.make()}};
 t.after(()=>{globalThis.document=saved});
 const world=region(simulate(0));world.at(...streetStops.home).stops={...streetStops};expand(world,0,()=>{});
 const startI=column(7898820),startJ=row(8364449);
 let initial,lot;
 for(let j=startJ-2;j<=startJ+2&&!lot;j++)for(let i=startI-2;i<=startI+2&&!lot;i++){
  const candidate=world.at(i*width,originY(j));
  const tower=candidate?.lots?.find(l=>l.use&&l.tower);
  if(tower){initial=candidate;lot=tower}
 }
 assert.ok(lot,'actual atlas tower fixture missing');
 let fade=true;
 const renderer=streetscape({original:background(false),trees,treeStamp,frontStamp,fade:()=>fade});
 function render(tile,x,y,night=false,wide=false){
  const w=412,h=844,scale=h/560,a=2*Math.PI,cam=camera(a,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,true);
  const out=p.make();out.width=w;out.height=h;
  const actors=wide?[{x,y,focus:[[x,y]],draw(){}}]:[];
  const hits=renderer(out.getContext(),[tile],cam,x,y,night,w,h,actors,0);
  return {hits,draws:out.draws}
 }
 const x=initial.x+lot.u,y=initial.y+lot.v;
 const first=render(initial,x,y,false,true);
 assert.ok(first.hits.length>0);
 assert.ok(p.masks.length,'initial real tower did not exercise occlusion mask');
 const masked=p.masks.at(-1),before=masked.image.width*masked.image.height,sourceBefore=masked.source.width*masked.source.height;
 assert.ok(before>0&&sourceBefore>0);
 // Walk through subsequent generated blocks in the actual national atlas,
 // drawing each real occupied frontage. Disable fade as if the player
 // left the facade or switched the display preference.
 fade=false;
 let visits=0;
 for(let i=1;i<=128;i++){
  const tile=world.at((startI+i)*width,originY(startJ));
  const visible=tile?.lots?.find(q=>q.use);
  if(!visible)continue;
  render(tile,tile.x+visible.u,tile.y+visible.v,i%2===0);visits++;
 }
 assert.ok(visits>=40,'real travel traversed too few frontages');
 assert.ok(p.crops.length>40,'projection budget was not exercised');
 assert.equal(masked.source.width*masked.source.height,0,'evicted cutout source retains its old raster backing');
 assert.equal(masked.image.width*masked.image.height,0,'obsolete cutout mask retains its old raster backing');
 assert.ok(p.crops.every(({source})=>source.width*source.height===0),'uncropped scratch backing retained after its image was copied');
 fade=true;
 const revisited=render(initial,x,y,false,true);
 assert.deepEqual(revisited.hits,first.hits,'re-baking must preserve exact click faces');
 assert.deepEqual(revisited.draws,first.draws,'re-baking must preserve visible draw geometry');
 t.diagnostic('real facade visits='+visits+', obsolete mask pixels='+before+', source pixels='+sourceBefore);
});


test('immutable parcel bitmap promotion preserves raster dimensions and faces, bounds in-flight, closes evictions and handles rejections',{skip:!national},async t=>{
 const p=probe(),saved=globalThis.document,oldBitmap=globalThis.createImageBitmap;
 globalThis.document={createElement(){return p.make()}};
 const pending=[],closed=[];
 globalThis.createImageBitmap=source=>new Promise((resolve,reject)=>{
  const bitmap={width:source.width,height:source.height,close(){closed.push(this);this.width=this.height=0}};
  pending.push({source,bitmap,resolve:()=>resolve(bitmap),reject});
 });
 t.after(()=>{globalThis.document=saved;globalThis.createImageBitmap=oldBitmap});
 const world=region(simulate(0));world.at(...streetStops.home).stops={...streetStops};expand(world,0,()=>{});
 const startI=column(7898820),startJ=row(8364449);let initial,lot;
 for(let j=startJ-2;j<=startJ+2&&!lot;j++)for(let i=startI-2;i<=startI+2&&!lot;i++){
  const q=world.at(i*width,originY(j)),b=q?.lots?.find(l=>l.use&&l.tower);if(b){initial=q;lot=b}
 }
 assert.ok(lot);
 const renderer=streetscape({original:background(false),trees,treeStamp,frontStamp,fade:()=>false});
 const render=(tile,x,y,night=false)=>{const w=412,h=844,s=h/560,cam=camera(2*Math.PI,x,y,w,h,s,w/2-x*s,h/2-y*s,true),out=p.make();out.width=w;out.height=h;const hits=renderer(out.getContext(),[tile],cam,x,y,night,w,h,[],0);return {hits,draws:out.draws}};
 const x=initial.x+lot.u,y=initial.y+lot.v,first=render(initial,x,y);
 assert.ok(first.hits.length>0);assert.ok(pending.length>0&&pending.length<=2);
 const promote=pending[0],w=promote.source.width,h=promote.source.height;promote.resolve();
 if(pending[1])pending[1].reject(Error('unsupported'));
 await new Promise(r=>setImmediate(r));
 assert.equal(promote.source.width,0);assert.equal(promote.source.height,0);
 assert.deepEqual([promote.bitmap.width,promote.bitmap.height],[w,h]);
 assert.deepEqual(render(initial,x,y),first,'immutable snapshot cannot alter render geometry or hit polygons');
 const oldRequests=pending.length;
 // Hold later bitmap operations unresolved during real national atlas travel.
 for(let i=1;i<=128;i++){const tile=world.at((startI+i)*width,originY(startJ)),q=tile?.lots?.find(b=>b.use);if(q)render(tile,tile.x+q.u,tile.y+q.v,i%2===0)}
 assert.ok(pending.length-oldRequests<=2,'more than two concurrent conversions');
 assert.ok(closed.includes(promote.bitmap),'promoted bitmap not closed on projection LRU eviction');
 const stale=pending.filter(q=>q!==promote&&q.source.width===0&&!closed.includes(q.bitmap));
 assert.ok(stale.length,'expected stale pending or fallback source after LRU');
 for(const q of stale)q.resolve();await new Promise(r=>setImmediate(r));
 // Rejected promise may be in the stale list; any successfully resolving stale
 // conversion must close its bitmap immediately, not resurrect the entry.
 assert.ok(stale.some(q=>closed.includes(q.bitmap)),'late successful conversion leaked after eviction');
});
