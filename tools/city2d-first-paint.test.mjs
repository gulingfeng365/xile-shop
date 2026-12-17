import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';
import {firstPaintPreparation} from '../site/city2d-first-paint.js';
import {camera,streetscape} from '../site/city2d-orbit.js';
import {background,blockArt,treeStamp,frontStamp} from '../site/city2d-art.js';
import {region,simulate,width,originY,column,row} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {streetReentryStatus,visualReturnMemory} from '../site/city2d-visual-return.js';
import {national} from '../site/city2d-grid.js';

// Real game draw code and geographic blocks. A command-recording Canvas
// checks output equivalence, not the GPU's first-paint cost on a phone.
function canvasProbe(){
 let made=0;
 function canvas(){
  made++;
  let hash=createHash('sha256'),version=0,prior=-1,digest='';
  const state={},image={width:0,height:0};
  const record=(key,args)=>{hash.update(JSON.stringify([key,args]));version++};
  const normal=v=>v?.stampDigest?[v.width,v.height,v.stampDigest()]:v;
  function paint(key,args){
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
 return {canvas,counter:()=>made}
}

test('the production first-frame and draw helpers use their owning animation timestamp with no global t',()=>{
 const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const cameraSource=src.slice(src.indexOf('function drawCamera('),src.indexOf('function streetTileArt('));
 const prepSource=src.slice(src.indexOf('function streetPaintPrepared('),src.indexOf('function draw(t){'));
 const sampleTimes=[],fullView=camera(2*Math.PI,7898820,8364449,412,800,1.5,-11848024,-12546273,true);
 let shouldFinish=false;
 // Execute the production functions, not just the scheduling helper.
 // No top-level binding named t exists in the document.
 const state={
  size:{w:412,h:800,d:1},world63OwnerPlay:true,indoor:()=>false,zoom:1,drivingLook:{sample(t){sampleTimes.push(t);return [0,0]}},
  car:false,roadTrip:false,drawingLandscape:false,yaw:0,perspective:false,heading:0,throttle:0,
  x:7898820,y:8364449,coreX:7842240,coreY:8346960,clamp:(a,b,c)=>Math.min(c,Math.max(a,b)),angle:()=>2*Math.PI,
  world:{w:16500000,h:16600000,top:0,busGroundRevision:()=>0},camera:()=>fullView,mapEntryPainted:false,
  stableStreetView:()=>true,society:{street:()=>null,tradeSnapshot:()=>({me:{}})},document:{hidden:false},lighting:()=>0,
  firstStreetPaint:{reset(){throw Error('verified fixture must prepare')},ready(w,key,work){
   assert.ok(w&&key&&typeof work==='function');return shouldFinish
  }}
 };
 const actual=runInNewContext(cameraSource+prepSource+';({drawCamera,streetPaintPrepared})',state);
 assert.equal(actual.streetPaintPrepared(1687),false);
 shouldFinish=true;assert.equal(actual.streetPaintPrepared(1710),true);
 assert.equal(actual.drawCamera(1730,null).view,fullView);
 assert.deepEqual(sampleTimes,[1687,1710,1730]);
 assert.match(src,/if\(!mapEntryPainted&&!streetPaintPrepared\(t\)\)/);
 assert.match(src,/view\}=drawCamera\(t,scene\)/)
});

test('sliced renderer work never marks ready early and discards obsolete work on a changed view or scene',()=>{
 const works=[],clock=(()=>{let t=0;return ()=>t+=10})();
 const gate=firstPaintPreparation(clock),scene={},replacement={};
 const prepare=key=>function*(){works.push(key+':ground');yield;works.push(key+':facade');yield;works.push(key+':all')};
 assert.equal(gate.ready(scene,'412px|north|sun|2',prepare('old')),false);
 assert.equal(gate.ready(scene,'412px|west|sun|2',prepare('new')),false);
 assert.equal(gate.ready(scene,'412px|west|sun|3',prepare('revised')),false);
 assert.equal(gate.ready(replacement,'412px|west|sun|3',prepare('different')),false);
 assert.equal(gate.ready(replacement,'412px|west|sun|3',()=>{throw Error('must reuse')}),false);
 assert.equal(gate.ready(replacement,'412px|west|sun|3',()=>{throw Error('must reuse')}),true);
 assert.deepEqual(works,['old:ground','new:ground','revised:ground','different:ground','different:facade','different:all']);
 gate.reset();
 assert.equal(gate.ready(replacement,'412px|west|sun|3',prepare('after-lock')),false)
});

test('official first map remains gated on returning account scope; another account cannot reuse the admitted pose',()=>{
 const pose={version:1,mode:'national-63',scene:'street',x:7898820,y:8364449},scope='a'.repeat(64);
 const mem=visualReturnMemory({storage:()=>({getItem:()=>JSON.stringify(pose)}),walkable:(x,y)=>x===pose.x&&y===pose.y});
 assert.equal(streetReentryStatus({painted:false,clockReady:true,pending:true,scope}), 'waiting');
 assert.equal(streetReentryStatus({painted:false,clockReady:true,pending:false,scope}), 'ready');
 assert.deepEqual(mem.observe(scope),{x:pose.x,y:pose.y});assert.equal(mem.observe(scope),null);
 mem.observe('b'.repeat(64));assert.equal(streetReentryStatus({painted:false,clockReady:true,pending:false,scope,locked:mem.locked()}),'identity-changed')
});

test('real 杏花北苑 terrain, buildings and hit polygons paint the same after bounded cache preparation', {skip:!national},t=>{
 const probe=canvasProbe(),save=globalThis.document;
 globalThis.document={createElement(tag){assert.equal(tag,'canvas');return probe.canvas()}};
 try{
  const world=region(simulate(0));
  world.at(...streetStops.home).stops={...streetStops};expand(world,0,()=>{});
  const x=7898820,y=8364449,w=412,h=800,scale=Math.min(2.15,Math.max(w/840,h/560,.93));
  const cam=camera(2*Math.PI,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,true);
  const tiles=area=>{
   const found=[];
   for(let j=row(area.top);j<=row(area.bottom);j++)for(let i=column(area.left);i<=column(area.right);i++)found.push(world.at(i*width,originY(j)));
   return found.filter(Boolean)
  };
  const actualVisible=tiles(cam),all=[...new Set([...actualVisible,...tiles(cam.skyline)])];
  assert.ok(actualVisible.some(q=>q.key));assert.ok(all.length>actualVisible.length);
  const original=background(false),opts={original,trees:[],treeStamp,frontStamp};
  function paint(draw,map){
   const out=probe.canvas(),ctx=out.getContext('2d');
   for(const block of actualVisible)ctx.drawImage(map.get(block.key)??blockArt(block,true),block.x,block.y,width,560+block.dy);
   const hits=draw(ctx,all,cam,x,y,false,w,h,[],0);
   assert.ok(hits.length>0);
   return {output:out.stampDigest(),hits}
  }
  const before=probe.counter(),plain=paint(streetscape(opts),new Map()),cold=probe.counter()-before;
  const warm=streetscape(opts),ground=new Map(),q=firstPaintPreparation();
  const prep=function*(){
   for(const block of actualVisible){ground.set(block.key,blockArt(block,true));yield}
   yield* warm.prepare(all,cam,x,y,false,w,h)
  };
  let slices=0;
  while(!q.ready(world,'actual-apricot',prep,{maxPieces:1})){slices++;assert.ok(slices<200)}
  const checkpoint=probe.counter(),prepared=paint(warm,ground),paintCost=probe.counter()-checkpoint;
  assert.deepEqual(prepared,plain,'paint command tree and every rendered hit polygon must match');
  assert.ok(slices>=actualVisible.length);assert.ok(paintCost<cold,'no first-frame new full ground/facade raster allocation');
  t.diagnostic(`real parcels despite viewport fringes: ${actualVisible.length} visible / ${all.length} considered, ${slices} prepared chunks, ${cold} → ${paintCost} new canvas allocations in final display (command harness, not browser ms)`);
 }finally{globalThis.document=save}
});
