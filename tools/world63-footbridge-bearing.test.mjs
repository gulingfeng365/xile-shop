// CITY_NATIONAL=1 node --experimental-vm-modules tools/world63-footbridge-bearing.test.mjs BASELINE_CITY2D_JS
// Two original public bridges, actual bridge motion, and the production compass handler.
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
 for(const path of ['site/city2d-roam.js','site/city2d-geometry.js','site/city2d-footbridge-nav.js','site/city2d-traffic-clock.js','site/city2d-waypoint.js','site/city2d-destination-search.js']){
  const m=resolve(path);
  if(m.status==='unlinked')await m.link((specifier,requester)=>resolve(pathFor(requester.identifier,specifier)));
  if(m.status==='linked')await m.evaluate();
 }
 return name=>seen.get(name)?.namespace;
}
function pathFor(base,spec){const name=spec.split('?')[0];return name.startsWith('/')?'site'+name:path.normalize(path.join(path.dirname(base),name));}
const run=(load,old,next)=>{
 const r=load("site/city2d-region.js"),w=load("site/city2d-roam.js").expand(r.region(r.simulate(0)),0,()=>{});
 const geo=load("site/city2d-geometry.js"),bridge=load("site/city2d-footbridge-nav.js"), {walkingConnectionDistance}=load("site/city2d-traffic-clock.js"),
 {bridgePoint}=load("site/city2d-boulevard.js"),{screenBearing,walkingSegmentBearing}=load("site/city2d-waypoint.js"),{metresFor}=load("site/city2d-grid.js"),
 {destinationDistanceLabel}=load("site/city2d-destination-search.js");
 const walkable=(x,y)=>!geo.blocker('street',x,y,w,true);
 const connection=(a,b)=>walkingConnectionDistance(a,b,{width:w.w,walkable});
 const setup=src=>{
  const code=src.match(/function compass\(\)\{[\s\S]*?(?=\nfunction toggleRace\(\))/)?.[0];if(!code)throw Error("missing production compass");
  return Function("x","y","yaw","waypoint","bridgeRide","screenBearing","walkingSegmentBearing","bridgePoint","metresFor","destinationDistanceLabel","world63OwnerPlay","path",`
    const angle=()=>yaw,perspective=null,nodes={bearing:{title:'',getAttribute(n){return this[n]},setAttribute(n,v){this[n]=v}},bearingCopy:{}};
    const $=id=>nodes[id],book={visited:[]},tell=()=>{},saveBook=()=>{},setWaypoint=()=>{};
    ${code}
    compass();return {label:nodes.bearingCopy.textContent, aria:nodes.bearing['aria-label'],hint:nodes.bearing.title};
  `);
 };
 const oldCue=setup(old),newCue=setup(next), rows=[];
 const nameDistance=o=>o.label.slice(2);
 const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 for(const [ax,ay,entryID,destID] of [[7894494,8349064,"skyN-241552482","road-966209930"],[8930676,7695464,"skyN-222640983","road-890563934"]]){
  const tile=w.at(ax,ay),from=tile.stops[entryID],to=tile.stops[destID],point=p=>({x:p[0],y:p[1]});
  const there=bridge.footbridgeRoute(tile,point(from),point(to),{walkable,connection}),back=bridge.footbridgeRoute(tile,point(to),point(from),{walkable,connection});
  if(!there||!back||!bridge.footbridgeEntryReady(there,there.entry,walkable,()=>false)||!bridge.footbridgeEntryReady(back,back.entry,walkable,()=>false))throw Error("must start from original pedestrian entrance");
  const at=(u,yaw,waypoint,ride,formal,path=[])=>[oldCue,newCue].map(q=>q(u.x,u.y,yaw,waypoint,ride,screenBearing,walkingSegmentBearing,bridgePoint,metresFor,destinationDistanceLabel,formal,path));
  const local={tile:tile.key,entry:from.slice(0,3),destination:to.slice(0,3),exit:[there.exit.x,there.exit.y],footLength:connection(there.exit,point(to)),changed:0,samples:[]};
  for(const [route,target] of [[there,to],[back,from]])for(const proportion of [.03,.5,.97]){
   const f=route.dir>0?proportion:1-proportion, u=bridgePoint(tile,f), step=bridge.advanceFootbridge(tile,f,route.dir,1/60,false,45);
   if(Math.hypot(u.x-target[0],u.y-target[1])<=22)continue;
   const waypoint={x:target[0],y:target[1],name:target[2],walking:true};
   for(const yaw of [0,Math.PI/2]){
    const ride={tile,marker:waypoint,automatic:true,f,dir:route.dir}, [a,b]=at(u,yaw,waypoint,ride,true);
    const cue=screenBearing(step.x-u.x,step.y-u.y,{yaw});
    if(b.label?.[0]!==cue.arrow||nameDistance(a)!==nameDistance(b)||!b.aria.includes("按当前路线向"))throw Error("cue did not follow real step");
    if(a.label[0]!==b.label[0])local.changed++;
    const reference=at(u,yaw,waypoint,null,true),manual=at(u,yaw,waypoint,{...ride,automatic:false},true),oldMarker=at(u,yaw,waypoint,{...ride,marker:{...waypoint}},true),preview=at(u,yaw,waypoint,ride,false);
    if([reference,manual,oldMarker,preview].some(([a,b])=>!same(a,b)))throw Error("non-owned bridge or old marker changed");
    const streetTransit=at(u,yaw,{...waypoint,transit:true,mode:'步行'},null,true,[[step.x,step.y]]);
    if(!same(...streetTransit))throw Error("ordinary walking arrow changed");
    local.samples.push({direction:route.dir,progress:f,yaw,lift:u.lift,original:a.label[0],candidate:b.label[0],keptLabel:nameDistance(a)});
   }
  }
  if(local.changed<4)throw Error("old defect not reproduced");
  rows.push(local);
 }
 return rows;
};
console.log(JSON.stringify(run(await loadArt(false),baseline,readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8')),null,2));
