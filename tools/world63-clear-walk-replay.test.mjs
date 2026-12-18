// CITY_NATIONAL=1 node tools/world63-clear-walk-replay.test.mjs [published-r136-city2d.js]
// This is movement/camera replay. Timestamps, including any 496 ms gap,
// are controlled input; the test cannot diagnose what caused a real RAF gap.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const model=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const geo=await import('../site/city2d-geometry.js');
const guide=await import('../site/city2d-journey-guide.js');
const shore=await import('../site/city2d-streets.js');
const stamina=await import('../site/city2d-super-walk.js');
const {createWorldSceneClock}=await import('../site/city2d-world-calendar.js');
const orbit=await import('../site/city2d-orbit.js');
const {coreX,coreY}=await import('../site/city2d-grid.js');
const raw=readFileSync(process.argv[2]??new URL('../site/city2d.js',import.meta.url),'utf8');
const get=(a,b)=>{
 const i=raw.indexOf(a),end=raw.indexOf(b,i+a.length);
 assert.ok(i>=0&&end>i,a);return raw.slice(i,end);
};
const world=expand(model.region(model.simulate(0)),0,()=>{}),origin=[7894296,8348944];
const walk=(x,y)=>!geo.blocker('street',x,y,world,true);
const offLane=(x,y)=>walk(x,y)&&shore.pedestrianRoadPlace(world.at(x,y),x,y)!=='road';
const edge=(a,b,c,d)=>{const n=Math.max(1,Math.ceil(Math.hypot(c-a,d-b)/.25));for(let i=0;i<=n;i++)if(!offLane(a+(c-a)*i/n,b+(d-b)*i/n))return false;return true};
const deps={world,walkable:walk,...guide,...stamina,...orbit,coreX,coreY};
const frameClock=createWorldSceneClock(),epoch=Date.UTC(1995,0,1,9);
assert.ok(frameClock.observe({worldMs:epoch,protocol:'world63-dual-phase-v1',motionMs:0,paused:false,rate:1.5,revision:1},null,0));
assert.equal(frameClock.worldMs(528)-frameClock.worldMs(0),792);
const template="(deps,direction,run,sequence,pathSrc=[],angleVal=0,origin=[7894296,8348944])=>{\n const {world,walkable,footGait,sweepOwnerSteps,superWalkPaces,streetMovementInput,camera,rotate,coreX,coreY}=deps;\n let [x,y]=origin,phase=0,dir=0,last=0,cam,routeChanges=0,refreshes=0,marks=0,visiblePath=pathSrc,nav='',wasMoving=false,exerting=false,sprintedThisFrame=false,frameSprintSeconds=0,footPaceThisFrame=0;\n let heading=0,throttle=0;let path=pathSrc.slice(),stride=undefined,shoreAssist=null,curbEgressPath=null;\n const angle=()=>angleVal,clamp=(n,min,max)=>min>max?(min+max)/2:Math.max(min,Math.min(max,n));\n const route=()=>{\n  const source=path[0];return source?true:null;\n };\n const coastService=false,world63OwnerPlay=true,world63ScopedPlay=true,car=false,cab=false,cycleRide=false,bridgeRide=false,silverRide=false,coastRide=false,trainRide=false,roadTrip=false,passage=false,drawingLandscape=false;\n const local=()=>world.at(x,y).stops,indoor=()=>false,flatTrainCabin=()=>false,nearCoastFerry=()=>false; const officialHomeBuild=null,pois=local; NEAR\n const here=()=>'street',canvas={dataset:{location:'street'}},size={w:390,h:500,d:1},zoom=1,yaw=angleVal;\n const stick=direction,down=new Set(run?['ShiftLeft']:[]),watching=false,manualLakeFooting=()=>null,swimTraining=()=>false,lakePace=()=>1;\n const footRoutePaused=()=>false,walkingMarch=0,perspective=null,waterPace=0,waypoint=null;\n const society={ownerSuperWalkAllowed:()=>false},gear=null,roadBodies=[],roadWalkers=[];\n const blocker=(_room,u,v)=>!walkable(u,v),pedestrianVehicleBlocked=()=>false,document={hidden:false},running=run;\n const suppressPassByPrompt=()=>true;const refresh=()=>{refreshes++;canvas.dataset.location='street'},destinations=()=>routeChanges++,tell=()=>{};\n const stop=()=>{path=[];refresh()},setWaypoint=()=>{},worldViewport=null;\n const drivingLook={sample:()=>[0,0]},drivingLookTarget=()=>[0,0],$=()=>({});\n let t=0;\n function lens(){\n  const scene=null;\n  CAMERA\n }\n STEER\n UPDATE\n lens();const out=[];\n for(const dt of sequence){\n  t+=dt;\n  const sx=x,sy=y,pp=phase,nodes=path.length;let active=true,staggerUntil=0;\n  frameSprintSeconds=0;\n  FRAME\n  last=t;lens();const from=cam.point(0,0);\n  out.push({t,dt,x:x-sx,y:y-sy,phase:phase-pp,cam:from,nodesBefore:nodes,nodesAfter:path.length,refreshes,routeChanges,yaw:angleVal});\n }\n return out\n}";
const run=Function('return '+template.replace('STEER',get('function steer(a,b,manual=false)','\nlet walkingMarch='))
 .replace('UPDATE',get('function update(dt){','\nlet size,cam,lastTick'))
 .replace('NEAR',get('const near=()=>officialHomeBuild',';\n')+';')
 .replace('CAMERA',get('  const {w,h,d}=size,base=','\n  faces=[];'))
 .replace('FRAME',get('   const elapsed=Math.max(0,Math.min((t-last)/1000,.16))','\n  }')))();
const N=Array(20).fill(16),result=[];
for(const sprint of [false,true])for(const angle of [0,Math.PI/2]){
 const samples=[[1,0],[-1,0],[0,1],[0,-1]].map(dir=>{
  const data=run(deps,dir,sprint,N,[],angle,origin);
  assert.equal(data.filter(p=>p.phase===0).length,0);
  let [x,y]=origin;
  for(const z of data){assert.ok(edge(x,y,x+z.x,y+z.y));x+=z.x;y+=z.y}
  return {motion:data.reduce((s,p)=>s+Math.hypot(p.x,p.y),0),phase:data.reduce((s,p)=>s+p.phase,0),
   maxCamera:data.slice(1).reduce((m,p,i)=>Math.max(m,Math.hypot(p.cam[0]-data[i].cam[0],p.cam[1]-data[i].cam[1])),0),
   floorUpdates:data.at(-1).refreshes};
 });
 assert.ok(samples.every(s=>Math.abs(s.motion-samples[0].motion)<1e-6));
 result.push({sprint,angle,samples});
}
const path=guide.findFootPath(origin,[origin[0]+52,origin[1]],{width:world.w,passable:offLane,edgePassable:edge,cell:10,maxNodes:3500});
const nodes=run(deps,[0,0],true,N,path,0,origin).filter(q=>q.nodesAfter<q.nodesBefore);
assert.ok(nodes.length>=2&&nodes.every(q=>q.phase>0));
for(const sprint of [false,true]){
 const normal=run(deps,[1,0],sprint,Array(33).fill(16)),gap=run(deps,[1,0],sprint,[16,16,496]);
 const motion=s=>s.reduce((s,p)=>s+p.x,0);
 assert.equal(normal.at(-1).t,gap.at(-1).t);
 assert.ok(Math.abs(motion(gap)/motion(normal)-192/528)<1e-6);
 result.push({sprint,frameGap:496,normal:motion(normal),gap:motion(gap),gapPhase:gap.at(-1).phase});
}
console.log(JSON.stringify({originalRoad:origin,result,nodes:nodes.map(q=>[q.t,q.nodesBefore,q.nodesAfter,q.phase])}));
