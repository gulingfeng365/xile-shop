// CITY_NATIONAL=1 node --experimental-vm-modules tools/world63-pinch-navigation-boundary.test.mjs BASELINE_CITY2D_JS
// Original touch and canvas handlers with explicit synthetic input, not an Android gesture recording.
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
const run=(v,old,next)=>{
 const r=v("site/city2d-region.js"),world=v("site/city2d-roam.js").expand(r.region(r.simulate(0)),0,()=>{}),geo=v("site/city2d-geometry.js"),{camera,rotate}=v("site/city2d-orbit.js");
 const own=[7843240,8347160], [X,Y]=own, W=390,H=568;
 if(world.at(X,Y).key!==0||geo.blocker("street",X,Y,world,true))throw Error("wrong lawful map");
 const make=z=>{const scale=Math.max(Math.min(2.15,Math.max(W/840,H/560,.93))*z,W/1280,H/960);return camera(0,X,Y,W,H,scale,W/2-X*scale,H/2-Y*scale,true)};
 const rig=src=>{
   const first=src.slice(src.indexOf("const pointers=new Map();"),src.indexOf("function subway(tile){")),
    last=src.slice(src.indexOf("let parcelPress,pickingDestination="),src.indexOf("\naddEventListener('keydown',e=>",src.indexOf("let parcelPress,pickingDestination=")));
   if(!first.includes("function pinch(e)")||!last.includes("canvas.onclick=e=>{"))throw Error("actual handlers missing");
   return Function("world","rotate","inside","make","X","Y","W","H",`let zoom=1,now=0,cam=make(1);const routes=[],captures=[],nodes={},handlers={};
    const canvas={dataset:{},setPointerCapture:n=>captures.push(n),getBoundingClientRect:()=>({left:0,top:0}),addEventListener:(k,f)=>(handlers[k]??=[]).push(f)};
    const document={addEventListener(){}},performance={now:()=>now},$=id=>nodes[id]??={},flatTrainCabin=()=>false,hitFace=()=>undefined,
     paused=()=>false,indoor=()=>false,inStore=()=>false,armory={aiming:()=>false},near=()=>null,
     faces=[],street=world.at(X,Y).stops,pois=()=>street,crowd=[],path=[],bridgeRide=null,car=null,cab=null,silverRide=null,coastRide=null,passage=null;
    const plan=(...args)=>routes.push(args);${first}\n${last}
    const p=(event,pointerId,clientX=195,clientY=284)=>{now+=16;const e={type:event,pointerType:'touch',pointerId,isPrimary:pointerId===1,button:0,timeStamp:now,clientX,clientY};
      for(const f of handlers[event]??[])f(e);cam=make(zoom);};
    return {p,click:(pointerId=1)=>canvas.onclick({clientX:W/2,clientY:H/2,pointerId}),reset:()=>{nodes.zoomReset.onclick();cam=make(zoom);},
     read:()=>({routes:[...routes],zoom,now,blockTap,active:pointers.size}),wait:n=>{now+=n}};
   `)(world,rotate,geo.inside,make,X,Y,W,H);
 };
 const results=[];
 for(const [name,source,expect] of [["old",old,1],["new",next,1.38]]){
   const ui=rig(source);ui.p("pointerdown",1,20);ui.p("pointerdown",2,280);
   for(let x=281;x<=380;x++)ui.p("pointermove",2,x);
   ui.click(1);if(ui.read().routes.length||ui.read().zoom!==expect)throw Error("click/navigation during pinch");
   ui.p("pointerup",2,380);ui.p("pointerup",1,20);ui.click(1);
   if(ui.read().routes.length||ui.read().active||ui.read().blockTap-ui.read().now!==384)throw Error("release converted to navigation");
   ui.reset();
   if(ui.read().routes.length||ui.read().zoom!==1)throw Error("zoom button converted to navigation");
   ui.wait(401);ui.p("pointerdown",1);ui.p("pointerup",1);ui.click(1);
   const q=ui.read();
   if(q.routes.length!==1||q.routes[0][1]!==X||q.routes[0][2]!==Y)throw Error("ordinary next fresh tap lost or moved");
   const canceled=rig(source);canceled.p("pointerdown",1,20);canceled.p("pointerdown",2,280);
   canceled.p("pointermove",2,340);canceled.p("pointercancel",2,340);
   canceled.p("lostpointercapture",1,20);canceled.click();
   if(canceled.read().active||canceled.read().routes.length)throw Error("cancel converted to navigation");
   results.push({name,pinchZoom:expect,whileHeldRoutes:0,releaseRoutes:0,resetRoutes:0,cancelRoutes:0,freshTapRoutes:q.routes});
 }
 return results;
};
console.log(JSON.stringify(run(await loadArt(false),baseline,readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8')),null,2));
