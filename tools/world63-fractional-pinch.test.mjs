// CITY_NATIONAL=1 node --experimental-vm-modules tools/world63-fractional-pinch.test.mjs BASELINE_CITY2D_JS
// Replays the original handlers and camera with explicit 1px input. Not an Android gesture recording.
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
const run=(load,before,after)=>{
 const r=load("site/city2d-region.js"),grid=load("site/city2d-grid.js"),geo=load("site/city2d-geometry.js");
 const world=load("site/city2d-roam.js").expand(r.region(r.simulate(0)),0,()=>{});
 const {camera}=load("site/city2d-orbit.js");
 const pos=[7843240,8347160], door=[7843240,8347160], bounds=[390,568];
 if(world.at(...pos)?.key!==0||geo.blocker("street",...door,world,true))throw Error("not valid original public footpoint");
 function rig(s){
  const text=s.slice(s.indexOf("const pointers=new Map();"),s.indexOf("function subway(tile){"));
  if(!text.includes("function pinch(e)")||!text.includes("canvas.addEventListener('wheel'"))throw Error("production function missing");
  return Function(`let zoom=1,at=10;const controls=Object.create(null),handlers={},captures=[],canvas={dataset:{},setPointerCapture:id=>captures.push(id),addEventListener:(k,f)=>handlers[k]=f};const performance={now:()=>at},paused=()=>false,$=id=>controls[id]??=(Object.create(null));${text}
  return {p(type,pointerId,clientX,pointerType='touch', clientY=130){at+=16;handlers[type]({type,pointerId,clientX,clientY,pointerType});},set(id){controls[id].onclick();},read(){return {zoom,text:controls.zoomReset.textContent,blockTap,active:pointers.size,captures:[...captures]}}};`)();
 }
 const move=(ui,start,end)=>{const dir=Math.sign(end-start);for(let x=start+dir;dir*(end-x)>=0;x+=dir)ui.p("pointermove",2,x);};
 const step=(ui,start,end)=>{ui.p("pointerdown",1,20);ui.p("pointerdown",2,start);move(ui,start,end);return ui.read();};
 const A=rig(before),B=rig(after), result={};
 result.fine=[step(A,280,380),step(B,280,380)];
 if(result.fine[0].zoom!==1||result.fine[1].zoom!==1.38)throw Error("did not isolate lost movements");
 for(const ui of [A,B]){ui.p("pointerup",2,380);ui.p("pointerup",1,20);}
 result.release=[A.read(),B.read()];if(result.release.some(q=>q.active!==0||q.blockTap<=0))throw Error("tap guards changed");
 B.set("zoomReset");B.p("pointerdown",1,100);B.p("pointerdown",2,200);B.p("pointermove",2,280);
 if(B.read().zoom!==1.55)throw Error("max bound should remain");
 B.p("pointermove",2,260);if(B.read().zoom!==1.38)throw Error("zoom sticks after reversal");
 B.set("zoomReset");B.p("pointermove",2,244);if(B.read().zoom!==.9)throw Error("intervening original zoom reset not honored");
 B.p("pointercancel",2,244);B.p("pointercancel",1,100);
 B.set("zoomReset");B.p("pointerdown",1,100,"mouse");B.p("pointerdown",2,200,"mouse");B.p("pointermove",2,280,"mouse");
 if(B.read().zoom!==1||B.read().active!==0)throw Error("non-touch changed");
 for(const ui of [A,B]){
  ui.set("zoomOut");ui.set("zoomOut");ui.set("zoomOut");if(ui.read().zoom!==.68)throw Error("old button clamp changed");
  ui.set("zoomReset");if(ui.read().zoom!==1)throw Error("old reset changed");
 }
 function lens(zoom){
  const [x,y]=pos,[w,h]=bounds,scale=Math.max(Math.min(2.15,Math.max(w/840,h/560,.93))*zoom,Math.max(w/1280,h/960));
  const c=camera(Math.PI/2,x,y,w,h,scale,w/2-x*scale,h/2-y*scale);
  return {scale,screenCenter:c.point(w/2,h/2).map(Math.round),screenRight25:c.point(w/2+25,h/2).map(q=>Math.round(q*100)/100)};
 }
 result.camera=result.fine.map(q=>lens(q.zoom));
 if(result.camera.some(x=>x.screenCenter[0]!==door[0]||x.screenCenter[1]!==door[1]))throw Error("same world anchor did not stay central");
 return {result,pos,bounds};
};
console.log(JSON.stringify(run(await loadArt(false),baseline,readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8')),null,2));
