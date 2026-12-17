import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {camera,streetscape} from '../site/city2d-orbit.js';
import {region,simulate,width,originY,column,row} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {coreX,coreY,national} from '../site/city2d-grid.js';

function probe(){
 const list=[];
 function canvas(){
  const hash=createHash('sha256'),state={};
  let cached=null,calls=0;
  const b={width:0,height:0};
  const record=(name,args)=>{
   cached=null;calls++;
   hash.update(JSON.stringify([name,args.map(v=>v?.digest?[v.width,v.height,v.digest()]:v)]));
  };
  const context=new Proxy(state,{get(o,k){if(k in o)return o[k];return (...a)=>{
   record(k,a);
   if(/^create.*Gradient$/.test(k))return {addColorStop(...a){record('color',a)}};
   if(k==='getTransform')return {a:1,b:0,c:0,d:1,e:0,f:0};
   if(k==='measureText')return {width:10};
  }},set(o,k,v){record(k,[typeof v==='object'?'gradient-or-matrix':v]);o[k]=v;return true}});
  b.getContext=()=>context;b.digest=()=>cached??=hash.copy().digest('hex');b.count=()=>calls;
  list.push(b);return b;
 }
 return {canvas,list};
}

function blocksFor(world,cam){
 const tiles=[];
 for(let j=row(cam.top);j<=row(cam.bottom);j++)for(let i=column(cam.left);i<=column(cam.right);i++){
  const t=world.at(i*width,originY(j));if(t)tiles.push(t);
 }
 return tiles
}
function artWorld(){
 const w=region(simulate(0));w.at(...streetStops.home).stops={...streetStops};
 expand(w,0,()=>{});return w
}
async function render(useLazy,nonce,x,y,{includeStore=false,rotation=2*Math.PI}={}){
 const art=await import('../site/city2d-art.js?new-probe='+nonce);
 const before=globalThis.document,p=probe();globalThis.document={createElement:n=>{
  assert.equal(n,'canvas');return p.canvas()
 }};
 try{
  const world=artWorld(),w=412,h=800,scale=h/560,end=p.canvas(),target=end.getContext();
  const progress=()=>({count:p.list.length-1,pixels:p.list.slice(1).reduce((n,b)=>n+b.width*b.height,0),
   operations:p.list.slice(1).reduce((n,b)=>n+b.count(),0)});
  const back=useLazy?art.cityBackdrops():null;
  const street=useLazy?null:art.background(false),shop=useLazy?null:art.background(true);
  const startup=progress();
  const cam=camera(rotation,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,rotation===2*Math.PI);
  const tiles=blocksFor(world,cam);
  for(const t of tiles){
   const ground=t.key||rotation!==2*Math.PI?art.blockArt(t,true):(useLazy?back.street():street);
   target.drawImage(ground,t.x,t.y,width,560+t.dy);
  }
  const orbit=streetscape({treeStamp:art.treeStamp,frontStamp:art.frontStamp,trees:art.trees,
   original:useLazy?back.street:street});
  const hits=orbit(target,new Set([...tiles,...blocksFor(world,cam.skyline)]),cam,x,y,false,w,h,[],0);
  assert.ok(hits.length>0);
  const digest=end.digest(),paint=progress();
  let store;
  if(includeStore){
   const first=useLazy?back.store():shop,retry=useLazy?back.store():shop;
   assert.equal(first,retry);
   store=first.digest();
  }
  return {startup,paint,hits,digest,store};
 }finally{globalThis.document=before}
}

test('real saved Apricot first frame skips unused legacy canvases, preserving render commands and hit polygons',{skip:!national},async t=>{
 const current=await render(true,'apricot-lazy',7898820,8364449);
 const old=await render(false,'apricot-eager',7898820,8364449);
 assert.equal(old.startup.count,2);assert.equal(current.startup.count,0);
 assert.equal(old.paint.count-current.paint.count,2);
 assert.equal(old.paint.pixels-current.paint.pixels,2*1680*1120);
 assert.equal(old.paint.operations-current.paint.operations,old.startup.operations);
 assert.deepEqual(current.hits,old.hits);assert.equal(current.digest,old.digest);
 t.diagnostic(JSON.stringify({old:old.paint,new:current.paint,identicalHits:current.hits.length}));
});

test('real Silver Ginkgo view still draws its atlas, without drawing indoors before entering the supermarket',{skip:!national},async t=>{
 const current=await render(true,'ginkgo-lazy',coreX+160,coreY+200,{includeStore:true,rotation:Math.PI/8});
 const old=await render(false,'ginkgo-eager',coreX+160,coreY+200,{includeStore:true,rotation:Math.PI/8});
 assert.equal(old.paint.count-current.paint.count,1);
 assert.equal(old.paint.pixels-current.paint.pixels,1680*1120);
 assert.deepEqual(current.hits,old.hits);assert.equal(current.digest,old.digest);assert.equal(current.store,old.store);
 t.diagnostic(JSON.stringify({old:old.paint,new:current.paint,identicalHits:current.hits.length}));
});

test('published canvas entry calls original atlases only from actual scene draw locations',()=>{
 const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(src,/const back=cityBackdrops\(\)/);
 assert.match(src,/original:back\.street,/);
 assert.match(src,/ctx\.drawImage\(inStore\(\)\?back\.store\(\):roomArt/);
 assert.equal((src.match(/back\.store\(\)/g)||[]).length,1);
});
