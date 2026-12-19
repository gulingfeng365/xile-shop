// CITY_NATIONAL=1 node --experimental-vm-modules tools/world63-resize-backing-buffer.test.mjs BASELINE_CITY2D_JS
// Actual original resize/camera with a canvas setter probe, not a device recording.
import {readFileSync} from 'node:fs';
import {SourceTextModule} from 'node:vm';
import {posix as path} from 'node:path';
process.env.CITY_NATIONAL='1';
const baseline=readFileSync(process.argv[2],'utf8');
async function loadArt(oldArt){
 const seen=new Map();
 function resolve(name){
  if(seen.has(name))return seen.get(name);
  const source=oldArt&&name==='site/city2d-art.js'?baseline:readFileSync(new URL('../'+name,import.meta.url),'utf8');
  const m=new SourceTextModule(source,{identifier:name});
  seen.set(name,m);return m;
 }
 for(const path of ['site/city2d-orbit.js','site/city2d-roam.js']){
  const m=resolve(path);
  if(m.status==='unlinked')await m.link((specifier,requester)=>resolve(pathFor(requester.identifier,specifier)));
  if(m.status==='linked')await m.evaluate();
 }
 return name=>seen.get(name)?.namespace;
}
function pathFor(base,spec){const name=spec.split('?')[0];return name.startsWith('/')?'site'+name:path.normalize(path.join(path.dirname(base),name));}
const run=(load,old,next)=>{
 const r=load("site/city2d-region.js"),g=load("site/city2d-roam.js"),{blocker}=load("site/city2d-geometry.js"),{camera}=load("site/city2d-orbit.js");
 const world=g.expand(r.region(r.simulate(0)),0,()=>{}),point=[7843240,8347160];
 if(world.at(...point).key!==0||blocker("street",...point,world,true))throw Error("not the actual public street");
 const rig=s=>{
  const resize=s.match(/function resize\(\)\{[\s\S]*?(?=\nnew ResizeObserver\(resize\)\.observe\(canvas\);)/)?.[0];
  if(!resize)throw Error("existing resize wiring missing");
  return Function(`let rect={width:390,height:568},devicePixelRatio=1,size,lastPaint='';let pixels=[300,150],record=[];
   const canvas={getBoundingClientRect:()=>rect,get width(){return pixels[0]},set width(v){pixels[0]=Math.trunc(v);record.push(["width",pixels[0]])},
     get height(){return pixels[1]},set height(v){pixels[1]=Math.trunc(v);record.push(["height",pixels[1]])}};
   ${resize}
   return {invoke(w,h,d){rect={width:w,height:h};devicePixelRatio=d;lastPaint='scene-frame-valid';record=[];resize();return {size,pixels:[...pixels],lostBuffer:record.length>0,writes:record,invalidated:lastPaint===''}}};`)();
 };
 const A=rig(old),B=rig(next),same=(p,q)=>JSON.stringify(p)===JSON.stringify(q);
 const cases=[
  ["bootstrap CSS 390×568 at cap",[390,568,3],2,2],
  ["duplicate callback",[390,568,3],2,0],
  ["fractional shift without a backing dpx",[390.25,568.25,3],2,0],
  ["one dimension reallocates",[390.5,568.25,3],2,1],
  ["actual DPR reduction",[390.5,568.25,1],2,2],
  ["same new backing",[390.5,568.25,1],2,0]
 ];
 return cases.map(([label,args,n,m])=>{
  const a=A.invoke(...args),b=B.invoke(...args);
  if(a.writes.length!==n||b.writes.length!==m||!same(a.pixels,b.pixels)||!same(a.size,b.size)||!a.invalidated||!b.invalidated)throw Error(JSON.stringify({label,a,b}));
  const [x,y]=point,{w,h}=b.size,scale=Math.max(Math.min(2.15,Math.max(w/840,h/560,.93)),Math.max(w/1280,h/960));
  const cam=camera(Math.PI/2,x,y,w,h,scale,w/2-x*scale,h/2-y*scale);
  if(!same(cam.point(w/2,h/2),point))throw Error("public anchor shifted");
  return{label,worldCenter:point,oldResetCalls:n,newResetCalls:m,devicePixels:a.pixels,cssSize:[w,h],DPR:b.size.d,identicalCameraInputs:true,repaintStillDirty:true};
 });
};
console.log(JSON.stringify(run(await loadArt(false),baseline,readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8')),null,2));
