// Run: node tools/world63-walk-continuation-ground-cache.test.mjs OLD_CITY2D_JS [CANDIDATE_CITY2D_JS]
// Exact same city geometry and journey controller. This measures synchronous
// continuation work in isolation, not browser frame time or Android FPS.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const region=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const geometry=await import('../site/city2d-geometry.js');
const street=await import('../site/city2d-streets.js');
const traffic=await import('../site/city2d-traffic.js');
const guide=await import('../site/city2d-journey-guide.js');
const world=expand(region.region(region.simulate(0)),0,()=>{});
const deps={world,geometry,street,traffic,guide};
const skeleton="(D,from,to,{variant='journey',bodies=[],mode='步行',coast=false}={})=>{const {world,street,geometry,guide,traffic}=D;\nconst {roadsideWalkingPath,outwardFootSegment,nextFootSegment,findFootPath,journeyGuide}=guide;\nconst {pedestrianRoadPlace,surveyedCurbExit}=street;\nlet [x,y]=from,nav,path,curbEgressPath,watching=false,world63OwnerPlay=true,roadBodies=bodies,roadWalkers=[];\nconst silverRightSurvey={relevant:()=>false};\nconst {pedestrianVehicleBlocked}=traffic;const indoor=()=>false,coastService=coast,nearCoastFerry=()=>coast;\nconst trials=[];let tested=0;\nconst walkable=(x,y)=>{tested++;return !geometry.blocker('street',x,y,world,true)};\nconst refresh=()=>{};\nfunction route(tx,ty,{maxNodes=Infinity,costAt=null,passable=walkable,cell=10,edgePassable=null}={}){\n const start=Date.now(),before=tested;\n const points=findFootPath([x,y],[tx,ty],{width:world.w,maxNodes,costAt,passable,cell,edgePassable});\n trials.push({tx,ty,cell,calls:tested-before,elapsed:Date.now()-start,n:points.length});return points;\n}\n__ORIGINAL_START_FOOT_SEGMENT__\nif(variant==='direct'){\nconst start=Date.now(),out=startFootSegment({x:to[0],y:to[1],mode,transit:true});return {out,trials,elapsed:Date.now()-start,tested};\n}\nconst point={x:to[0],y:to[1]},states=[];\nconst transitGuide=journeyGuide({\n atPlatform:()=>false,canWalk:()=>true,currentPosition:()=>[x,y],\n startWalk:startFootSegment,continueWalk:startFootSegment,\n walkActive:q=>path===q&&path.length>0,segmentEnded:q=>path===q&&path.length===0,\n stopWalk:()=>{path=[]},setMarker:()=>{},clearMarker:()=>{},publish:row=>states.push(row?.state)\n});\ntransitGuide.start({name:'潮生商行',point},'步行',point,{retryObstructions:true});\nconst first=path.slice(),before=first.at(-1);if(!before)throw Error('no first segment');\n[x,y]=before;\npath.length=0; // Previously swept exact first segment ends at real feet before the next RAF.\nconst initial=tested;trials.length=0;\nconst manual=false, start=Date.now();\n__ORIGINAL_RAF_TICK__\nconst elapsed=Date.now()-start;\nreturn {first,before,out:path,trials,elapsed,tested:tested-initial,states};}";
const candidate=process.argv[3]??new URL('../site/city2d.js',import.meta.url);
assert.ok(process.argv[2],'Supply the old map JS file as the first argument');
function compile(file){
 const s=readFileSync(file,'utf8');
 const head=s.indexOf('function startFootSegment('),tail=s.indexOf('\nfunction updateBridgeApproach',head);
 const tick=s.match(/^ updateBridgeApproach\(manual\);\n (transitGuide\?\.tick\(\{manual\}\);)/m);
 assert.ok(head>=0&&tail>head&&tick);
 return Function('return ('+skeleton.replace('__ORIGINAL_START_FOOT_SEGMENT__',s.slice(head,tail)).replace('__ORIGINAL_RAF_TICK__',tick[1])+')')();
}
const old=compile(process.argv[2]),next=compile(candidate);
const origin=[8930223,7698588],via=[8931020,7699680],goal=[8931514,7700360];
const knownStops=(p)=>Object.values(world.at(...p).stops).map(([x,y,name])=>[x,y,name]);
assert.ok(knownStops(origin).some(([x,y,name])=>x===origin[0]&&y===origin[1]&&name==='潮生调度站'));
assert.ok(knownStops(goal).some(([x,y,name])=>x===goal[0]&&y===goal[1]&&name==='潮生商行'));
const samples=[];
for(let i=0;i<4;i++){
 const [a,b]=(i%2?[next,old]:[old,next]).map(fn=>fn(deps,origin,goal));
 const [prior,after]=i%2?[b,a]:[a,b];
 assert.deepEqual(prior.before,via);
 assert.deepEqual(after.first,prior.first);
 assert.deepEqual(after.out,prior.out);
 assert.deepEqual(after.states,prior.states);
 assert.deepEqual(prior.states,['walking']);
 assert.deepEqual([prior.tested,after.tested],[51851,25277]);
 samples.push([prior.elapsed,after.elapsed]);
}
for(const edge of [{coast:true},{mode:'公交'}]){
 const args={variant:'direct',...edge};
 const [a,b]=[old,next].map(f=>f(deps,via,goal,args));
 assert.deepEqual(a.out,b.out);
 assert.equal(a.tested,b.tested);
}
// Use an ordinary car's real northbound lane pose on this route. There is no
// production actor mutation: the fixture inserts the existing footprint.
const tile=world.at(8931325,7700235),turn=world.at(tile.x+400,tile.y+810);
const existing=[...traffic.flows(tile,640),...traffic.flows(turn,640)].find(v=>v.route==='v10632/10694/-1'&&Math.abs(v.y-7700402.963728124)<.001);
assert.ok(existing);
const body=traffic.roadVehicleFootprint(existing);
const unsafe=seq=>seq.some(([x,y],i)=>i&&traffic.pedestrianVehicleBlocked([body],...seq[i-1],x,y));
const unoccupied=old(deps,via,goal,{variant:'direct'}).out;
assert.ok(unsafe(unoccupied));
const args={variant:'direct',bodies:[body]}, a=old(deps,via,goal,args),b=next(deps,via,goal,args);
assert.deepEqual(b.out,a.out);
assert.ok(b.out.length&&!unsafe(b.out));
console.log(JSON.stringify({via,nodes:[190,126],groundChecks:[51851,25277],samePath:true,dynamicCollisionChange:false,samples}));
