// CITY_NATIONAL=1 node --experimental-vm-modules tools/world63-silver-west-walk-camera.test.mjs BASELINE_CITY2D_JS
// R136 real geometry, original gait/steer/camera, fixed frame timestamps. Not a browser run.
import {readFileSync} from 'node:fs';
import {SourceTextModule} from 'node:vm';
import {posix as path} from 'node:path';
process.env.CITY_NATIONAL='1';
const old=readFileSync(process.argv[2],'utf8'),next=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const modules=new Map();
function moduleAt(name){
 if(!modules.has(name))modules.set(name,new SourceTextModule(readFileSync(new URL('../'+name,import.meta.url),'utf8'),{identifier:name}));
 return modules.get(name);
}
for(const name of ['city2d-roam.js','city2d-orbit.js','city2d-journey-guide.js']){
 const module=moduleAt('site/'+name);
 if(module.status==='unlinked')await module.link((specifier,requester)=>{
  const clean=specifier.split('?')[0];
  return moduleAt(clean.startsWith('/')?'site'+clean:path.normalize(path.join(path.dirname(requester.identifier),clean)));
 });
 if(module.status==='linked')await module.evaluate();
}
const run=(v,old,next)=>{
 const assert=(value,message)=>{if(!value)throw Error(message)};
 const reg=v('site/city2d-region.js'),w=v('site/city2d-roam.js').expand(reg.region(reg.simulate(0)),0,()=>{});
 const g=v('site/city2d-grid.js'),geo=v('site/city2d-geometry.js'),surface=v('site/city2d-streets.js');
 const {camera,rotate}=v('site/city2d-orbit.js'),{footGait}=v('site/city2d-journey-guide.js');
 const coreX=g.coreX,coreY=g.coreY,y=8347312;
 assert(w.at(coreX-1,y).key===241489933&&w.at(coreX,y).key===0,'wrong west crossing');
 const clear=(x,y)=>!geo.blocker('street',x,y,w,true)&&surface.pedestrianRoadPlace(w.at(x,y),x,y)!=='road';
 assert(Array.from({length:33},(_,i)=>clear(coreX+i-16,y)).every(Boolean),'real walking line');
 const steerSource=old.slice(old.indexOf('function steer('),old.indexOf('function joinWalk('));
 assert(steerSource===next.slice(next.indexOf('function steer('),next.indexOf('function joinWalk(')),'unchanged movement and collision');
 const walk=Function('rotate','walkable','x','y','dx', "let dir=0;const world63OwnerPlay=true,canvas={dataset:{}},angle=()=>0,roadBodies=[],indoor=()=>false,coastService=null,world63ScopedPlay=false;\n"+steerSource+"\nsteer(dx,0);return [x,y,canvas.dataset.blockedByVehicle]")(rotate,clear,coreX-.2,y,.2);
 assert(Math.abs(walk[0]-coreX)<.0001&&walk[1]===y&&walk[2]==='false','real steer reaches core with no collision');
 const view=src=>{
  const a=src.indexOf('  const {w,h,d}=size,base='),b=src.indexOf('\n  faces=[];',a);
  return Function('camera','world','coreX','coreY','x','y','mode',
   "const t=0,size={w:390,h:568},zoom=1,yaw=mode.yaw??0,world63OwnerPlay=!mode.legacy,indoor=()=>!!mode.indoor,drivingLook={sample:()=>[0,0]},car=mode.car,cab=mode.cab,cycleRide=mode.cycle,passage=mode.passage,bridgeRide=mode.bridge,trainRide=mode.train,silverRide=mode.bus,coastRide=mode.coast,roadTrip=null,scene=null,drawingLandscape=false,perspective=mode.eye,heading=0,throttle=0,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),angle=()=>yaw*Math.PI/8,flatTrainCabin=()=>false,$=()=>({}),canvas={dataset:{}};let cam;\n"+
    src.slice(a,b)+"\nreturn {centre:cam.point(size.w/2,size.h/2),actorY:cam.sy,x,y,zoom,w:size.w,h:size.h};");
 };
 const a=view(old),b=view(next),actual=a1=>a(camera,w,coreX,coreY,...a1),patched=a1=>b(camera,w,coreX,coreY,...a1),measure=[];
 const xy=(x,mode={})=>[x,y,mode];
 for(const mode of [{car:true},{bus:true},{eye:true},{yaw:1},{legacy:true},{cycle:true},{bridge:true},{coast:true}])
  assert(JSON.stringify(actual(xy(coreX+.3,mode)))===JSON.stringify(patched(xy(coreX+.3,mode))),'outside scope changed');
 for(const x of [coreX-300,coreX+160,coreX+450,coreX+839,coreX+841])
  assert(JSON.stringify(actual(xy(x)))===JSON.stringify(patched(xy(x))),'established framing changed beyond west shoulder');
 const seconds=.016;
 for(const wantsRun of [false,true]){
  const gait=footGait({wantsRun,moving:true,outside:true,formal:true,seconds,stride:{walk:155,speed:325,canRun:true}});
  const delta=seconds*gait.pathPace;
  for(const sign of [1,-1]){
   const x0=coreX-sign*delta/2,x1=x0+sign*delta;
   const before=xy(x0),after=xy(x1);
   const old0=actual(before),old1=actual(after),one=patched(before),two=patched(after);
   const oldYPx=Math.abs(old1.actorY-old0.actorY),newYPx=Math.abs(two.actorY-one.actorY);
   assert(delta>0&&Math.abs(old1.x-old0.x)>0&&old1.x===two.x&&old1.y===two.y&&old1.w===two.w&&old1.h===two.h&&old1.zoom===two.zoom,'physics or fixed geometry changed');
   assert(oldYPx>60&&newYPx<1,'expected west-edge jump narrowed');
   measure.push({wantsRun,sign,seconds,physicalDelta:delta,oldYPx,newYPx,x0,x1});
  }
 }
 return {tile:[241489933,0],support:[coreX-16,y,coreX+16,y],viewport:[390,568],measure}
};
console.log(JSON.stringify(run(name=>modules.get(name)?.namespace,old,next),null,2));
