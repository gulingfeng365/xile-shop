import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {registerHooks} from 'node:module';
import {camera,streetscape} from '../site/city2d-orbit.js';
import {frontStamp,treeStamp,trees,cityBackdrops,figure} from '../site/city2d-art.js';
import {region,simulate,width,originY,column,row} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {coreX,coreY} from '../site/city2d-grid.js';
import {outsideCrowd} from '../site/city2d-crowd.js';
import {drawTraffic,flows} from '../site/city2d-traffic.js';
import {orderScene} from '../site/city2d-projection.js';

const baseline='06fb6d12b1efd11e2a343b42649e0631859341cf'; // exact f95cab5 projection file
async function oldImplementation(){
 const source=execFileSync('git',['cat-file','blob',baseline]);
 const exact='data:text/javascript;base64,'+source.toString('base64');
 const oldOrbit=new URL('../site/city2d-orbit.js?baseline-depth',import.meta.url);
 const loader=registerHooks({resolve(spec,context,next){
  if(context.parentURL===oldOrbit.href&&spec==='./city2d-projection.js')return {url:exact,shortCircuit:true};
  return next(spec,context);
 }});
 try{return {orbit:(await import(oldOrbit.href)).streetscape,order:(await import(exact)).orderScene}}
 finally{loader.deregister()}
}

function canvas(){
 const hash=createHash('sha256'),state={};
 let cached=null;
 const b={width:0,height:0};
 const record=(name,args)=>{
  cached=null;
  hash.update(JSON.stringify([name,args.map(v=>v?.digest?[v.width,v.height,v.digest()]:v)]));
 };
 const context=new Proxy(state,{get(o,k){if(k in o)return o[k];return (...a)=>{
  record(k,a);
  if(/^create.*Gradient$/.test(k))return {addColorStop(...a){record('color',a)}};
  if(k==='getTransform')return {a:1,b:0,c:0,d:1,e:0,f:0};
  if(k==='measureText')return {width:10};
 }},set(o,k,v){record(k,[typeof v==='object'?'gradient-or-matrix':v]);o[k]=v;return true}});
 b.getContext=()=>context;b.digest=()=>cached??=hash.copy().digest('hex');
 return b;
}
function frameCounts(fn){
 const [sin,cos]=[Math.sin,Math.cos];let count=0;
 Math.sin=x=>{count++;return sin(x)};
 Math.cos=x=>{count++;return cos(x)};
 try{return {value:fn(),count}}finally{Math.sin=sin;Math.cos=cos}
}
function viewBlocks(world,cam){
 const out=new Set();
 for(const A of [cam,cam.skyline])for(let j=row(A.top);j<=row(A.bottom);j++)for(let i=column(A.left);i<=column(A.right);i++){
  const tile=world.at(i*width,originY(j));if(tile)out.add(tile)
 }
 return [...out]
}
test('two actual map walks keep all drawn commands and clickable outlines while sharing painter trig',async t=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const old=(await oldImplementation()).orbit;
 const save=globalThis.document;globalThis.document={createElement:tag=>{assert.equal(tag,'canvas');return canvas()}};
 try{
  const world=region(simulate(0));world.at(...streetStops.home).stops={...streetStops};
  expand(world,0,()=>{});
  const metrics={};
  for(const [name,x0,y0,a] of [['杏花',7898820,8364449,2*Math.PI],['银杏路',coreX+160,coreY+200,Math.PI/8]]){
   const back=cityBackdrops(),options={frontStamp,treeStamp,trees,original:back.street};
   const baseline=old(options),candidate=streetscape(options);
   let was=0,now=0,vehicles=0,people=0;
   for(let frame=0;frame<12;frame++){
    const x=x0+frame*2,y=y0+frame*3,w=428,h=900,s=h/560,time=5000+frame*32;
    const cam=camera(a,x,y,w,h,s,w/2-x*s,h/2-y*s,a===2*Math.PI),tiles=viewBlocks(world,cam);
    const poses=tiles.flatMap(t=>flows(t,time)).filter(v=>Math.hypot(v.x-x,v.y-y)<450);
    const crowd=outsideCrowd(world.at(x,y),time).filter(v=>Math.hypot(v.x-x,v.y-y)<390);
    vehicles+=poses.length;people+=crowd.length;
    function sample(render){
     const b=canvas(),ctx=b.getContext('2d');cam.apply(ctx);
     const actors=[{x,y,draw:()=>figure(ctx,x,y,'#675c97',frame/5)},
      ...poses.map(v=>({x:v.x,y:v.y,draw:()=>drawTraffic(ctx,[v],time)})),
      ...crowd.map(p=>({x:p.x,y:p.y,draw:()=>figure(ctx,p.x,p.y,'#4c855b',frame/6)}))];
     const hits=render(ctx,tiles,cam,x,y,false,w,h,actors,time);
     return [b.digest(),hits]
    }
    // Cold resources may share module caches, so compare operation counts on
    // already-drawn view, while preserving exact ABA geometry at frame zero.
    const r0=frameCounts(()=>sample(baseline)),r1=frameCounts(()=>sample(candidate));
    assert.deepEqual(r1.value,r0.value);
    if(frame){was+=r0.count;now+=r1.count}
   }
   assert.ok(was-now>=60,name);
   metrics[name]={before:was,after:now,vehicles,people};
  }
  t.diagnostic(JSON.stringify(metrics));
 }finally{globalThis.document=save}
});

test('exact painter order remains stable across long-vehicle strips, overlap ties and all sixteen angles',async()=>{
 const old=(await oldImplementation()).order;
 const scene=Array.from({length:49},(_,i)=>({
  id:i,depth:(i*123)%127,u:(i*29)%199,v:(i*19)%157,
  rx:i%5===0?45:8,ry:i%5===0?42:6,facade:i%5===0,long:i%17===1
 }));
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8,before=old(scene.slice(),a),after=orderScene(scene.slice(),a);
  assert.deepEqual(after.map(x=>x.id),before.map(x=>x.id));
 }
});
