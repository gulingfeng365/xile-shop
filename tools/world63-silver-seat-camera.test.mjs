// CITY_NATIONAL=1 node --experimental-vm-modules tools/world63-silver-seat-camera.test.mjs BASELINE_CITY2D_JS
// Real original street geometry and clock, synthetic packet receipt. No browser or official accounts.
import {readFileSync} from 'node:fs';
import {SourceTextModule} from 'node:vm';
import {posix as path} from 'node:path';
process.env.CITY_NATIONAL='1';
const original=readFileSync(process.argv[2],'utf8'),candidate=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const modules=new Map();
function moduleAt(name){
 if(!modules.has(name))modules.set(name,new SourceTextModule(readFileSync(new URL('../'+name,import.meta.url),'utf8'),{identifier:name}));
 return modules.get(name);
}
for(const name of ['city2d-roam.js','city2d-orbit.js','city2d-physical-bus.js','city2d-traffic-clock.js']){
 const module=moduleAt('site/'+name);
 if(module.status==='unlinked')await module.link((specifier,requester)=>{
  const clean=specifier.split('?')[0];
  return moduleAt(clean.startsWith('/')?'site'+clean:path.normalize(path.join(path.dirname(requester.identifier),clean)));
 });
 if(module.status==='linked')await module.evaluate();
}
const run=(v,old,next)=>{
 const assert=(value,message)=>{if(!value)throw Error(message)};
 const region=v('site/city2d-region.js'),physical=v('site/city2d-physical-bus.js');
 const world=v('site/city2d-roam.js').expand(region.region(region.simulate(0)),0,()=>{});
 const route=physical.compilePhysicalBus(world,physical.silverRightBus);
 assert(route?.stations.map(s=>s.name).join()==='银杏路,大学路','actual R136 route');
 const run=physical.silverRightRunAt,clock=v('site/city2d-traffic-clock.js').createTrafficClock();
 const packet=motionMs=>({worldMs:500000000+Math.floor(motionMs*1.5),paused:false,rate:1.5,protocol:'world63-dual-phase-v1',motionMs,revision:23});
 assert(clock.observe(packet(12400),700),'clock accepted');
 const helper=next.slice(next.indexOf('function silverSeatCameraPose('),next.indexOf('function updateSilverBus('));
 const [fn,update]=Function('silverRightRunAt',helper+';return [silverSeatCameraPose,updateSilverSeatCamera]')(run);
 const ride={silverStop:true,silverGeometry:route,key:route.key,to:'大学路',serviceRevision:'silver-right-berths-v1'};
 const frame=src=>{
  const a=src.indexOf('  const {w,h,d}=size,base='),b=src.indexOf('\n  faces=[];',a);
  return Function('camera','world','x','y','ride','scope','isHidden',
   "const t=0,size={w:390,h:568},zoom=1,yaw=0,world63OwnerPlay=true,silverRide=ride,coreX=7843080,coreY=8346960,document={hidden:isHidden},society={visualReturnScope:()=>scope,sessionRejected:()=>false},indoor=()=>false,drivingLook={sample:()=>[0,0]},car=false,roadTrip=null,scene=null,drawingLandscape=false,perspective=false,heading=0,throttle=0,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),angle=()=>0,flatTrainCabin=()=>false,$=()=>({}),canvas={dataset:{}};let cam;\n"+src.slice(a,b)+"\nreturn {cameraCenter:cam.point(size.w/2,size.h/2),x,y}");
 };
 const camera=v('site/city2d-orbit.js').camera,getOld=frame(old),getNew=frame(next),times=[1100,1116,1132,1148,1164,1180,1196],results=[];
 for(const at of times){
  if(at===1148)assert(clock.observe(packet(13182),at),'new sample accepted');
  const phase=clock.phase(at),visual=clock.visualPhase(at),bus=run(phase,route);
  update(ride,bus,phase,visual);const {cameraPose}=ride;
  const oldView=getOld(camera,world,bus.x,bus.y,null,'same',false);
  const newView=getNew(camera,world,bus.x,bus.y,{...ride,scope:'same',cameraPose},'same',false);
  assert(oldView.x===newView.x&&oldView.y===newView.y&&newView.x===bus.x&&newView.y===bus.y,'physical position must agree');
  assert(getNew(camera,world,bus.x,bus.y,{...ride,scope:'different',cameraPose},'same',false).cameraCenter[0]===oldView.cameraCenter[0],'different role');
  assert(getNew(camera,world,bus.x,bus.y,{...ride,scope:'same',waitingClock:true,cameraPose},'same',false).cameraCenter[0]===oldView.cameraCenter[0],'pending clock');
  assert(getNew(camera,world,bus.x,bus.y,{...ride,scope:'same',cameraPose},'same',true).cameraCenter[0]===oldView.cameraCenter[0],'hidden');
  assert(getNew(camera,world,bus.x,bus.y,null,'same',false).cameraCenter[0]===oldView.cameraCenter[0],'ordinary walker');
  results.push({at,phase,visual,physics:bus.x,old:oldView.cameraCenter[0],next:newView.cameraCenter[0]});
 }
 const [before,after]=results.slice(2,4), oldStep=after.old-before.old, newStep=after.next-before.next;
 assert(Math.abs(oldStep-63)<.001&&Math.abs(newStep-2.88)<.001,'16ms correction step');
 const phase=13230,bus=run(phase,route),terminal=run(1,route);
 assert(fn(ride,bus,phase,phase-401)===null&&fn(ride,bus,phase,phase+1)===null&&fn(ride,bus,phase,null)===null,'large, future, unavailable');
 assert(fn(ride,terminal,1,0)===null&&fn(ride,bus,phase,phase-100,()=>({...bus,stopped:true}))===null,'stop');
 assert(fn(ride,bus,phase,phase-100,()=>({...bus,cycle:bus.cycle+1}))===null,'different cycle');
 assert(fn(ride,bus,phase,phase-100,()=>({...bus,arrivalPhase:bus.arrivalPhase-100}))===null,'different leg');
 assert(fn(ride,bus,phase,phase-100,()=>({...bus,x:bus.x-73}))===null,'camera bound');
 assert(fn({...ride,serviceRevision:'other'},bus,phase,phase-100)===null,'geometry mismatch');
 update(ride,bus,phase,null); // authoritative foreground confirmation
 update(ride,run(phase+16,route),phase+16,phase-100);
 assert(!ride.cameraPose&&ride.cameraPhase===phase+16,'no camera rewind after confirmation');
 update(ride,run(phase+32,route),phase+32,phase-550);
 update(ride,run(phase+48,route),phase+48,phase-260);
 assert(!ride.cameraPose&&ride.cameraPhase===phase+48,'no camera rewind as over-bound drift shrinks');
 assert(next.includes('confirmedPhase===null&&society?.roadClockPaused()===false'),'paused or resume hard guard');
 const takeUpdate=s=>s.slice(s.indexOf('function updateSilverBus('),s.indexOf('\nfunction ',s.indexOf('function updateSilverBus(')+1));
 assert(takeUpdate(old)===takeUpdate(next).replace("  if(silverRide.silverStop)updateSilverSeatCamera(silverRide,bus,phase,\n   confirmedPhase===null&&society?.roadClockPaused()===false?society.roadVisualTime():null);\n",''),
  'arrival, scope guards, position, paint data and board unchanged');
 return {route:route.key,times:results,oldStep,newStep}
};
console.log(JSON.stringify(run(name=>modules.get(name)?.namespace,original,candidate),null,2));
