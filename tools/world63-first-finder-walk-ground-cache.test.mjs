// node tools/world63-first-finder-walk-ground-cache.test.mjs PRIOR_CITY2D_JS [CANDIDATE_CITY2D_JS]
// One authored route, one original vehicle snapshot. Isolated wall-clock
// observation, not browser Performance, Android FPS or official acceptance.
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
const D={world,geometry,street,traffic,guide};
const template="(D,src,from,to,{bodies=[],selected='walk',hold=false,coast=false,trigger='finder'}={})=>{\n const {world,street,geometry,guide,traffic}=D,{findFootPath,nextFootSegment,outwardFootSegment,roadsideWalkingPath,journeyGuide}=guide;\n const {pedestrianRoadPlace,surveyedCurbExit}=street,{pedestrianVehicleBlocked}=traffic;\n let [x,y]=from,nav='',path=[],curbEgressPath=null,watching=false,bridgeApproach=null,waypoint=null,autoTrip=null,checks=0,initial=null,effects=[];\n const world63OwnerPlay=true,roadBodies=bodies,roadWalkers=[];\n const car=false,cab=false,cycleRide=false,passage=false,silverRide=false,bridgeRide=false,coastRide=false;\n const indoor=()=>false,coastService=coast,nearCoastFerry=()=>coast,silverRightSurvey={relevant:()=>false};\n const blockIndoorFinderRoute=()=>false,manualLakeFooting=()=>false,canPlanAtFeet=()=>!hold,footbridgeRoute=()=>null;\n const stop=()=>{path=[];nav=''};\n const clearInput=()=>{};\n const $=id=>({checked:id==='walkTrip'&&selected==='walk'||id==='autoPublicTrip'&&selected==='bus',close(){}});\n const offerAutomaticTrip=()=>effects.push('unchanged-public-trip');\n const walkable=(x,y)=>{checks++;return !geometry.blocker('street',x,y,world,true)};\n const refresh=()=>{};\n const route=(tx,ty,opts)=>findFootPath([x,y],[tx,ty],{...opts,width:world.w});\n PHYSICAL\n GUIDEFN\n PICK\n const opts={atPlatform:()=>false,canWalk:()=>!hold,currentPosition:()=>[x,y],walkActive:q=>q===path&&path.length>0,\n  continueWalk:startFootSegment,segmentEnded:q=>q===path&&path.length===0,stopWalk:stop,\n  setMarker:q=>waypoint=q,clearMarker:()=>waypoint=null,publish:row=>effects.push(row?.state??null),\n  FIRSTCB\n };\n const captured=opts.startWalk;\n opts.startWalk=point=>{initial=Object.keys(point);return captured(point)};\n const transitGuide=journeyGuide(opts);\n const t0=Date.now();\n const name='潮生商行';\n if(trigger==='finder')selectFormalDestination(name,to);\n else guideWalkingDestination(name,...to);\n return {path,checks,initial,effects,position:[x,y],elapsed:Date.now()-t0};\n}";
function segment(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>=i,a);return s.slice(i,j)}
function compile(p){
 const s=readFileSync(p,'utf8');
 return Function('return '+template
  .replace('PHYSICAL',()=>segment(s,'function startFootSegment(','\nfunction updateBridgeApproach'))
  .replace('GUIDEFN',()=>segment(s,s.includes('const firstFootGroundCachePoints=')?'const firstFootGroundCachePoints=':'function guideWalkingDestination(','\nconst walkingSheetOpen'))
  .replace('PICK',()=>segment(s,'function selectFormalDestination(','\nfunction resolveMapAccess'))
  .replace('FIRSTCB',()=>segment(s,' startWalk:point=>{','\n continueWalk:')))();
}
assert.ok(process.argv[2],'Supply actual 7a7e327 map JS before this supplemental patch');
const old=compile(process.argv[2]),next=compile(process.argv[3]??new URL('../site/city2d.js',import.meta.url));
const from=[8932345,7698576],to=[8931514,7700360];
assert.deepEqual(world.at(...from).stops['road-890897205'].slice(0,3),[...from,'潮生公馆']);
assert.deepEqual(world.at(...to).stops['road-891063835'].slice(0,3),[...to,'潮生商行']);
const samples=[];
let baseline;
for(let i=0;i<4;i++){
 const xs=(i%2?[next,old]:[old,next]).map(fn=>fn(D,null,from,to)),[a,b]=i%2?[xs[1],xs[0]]:xs;
 assert.deepEqual(a.path,b.path);
 assert.equal(b.path.length,201);
 assert.deepEqual(b.path.at(-1),[8931410,7699550]);
 assert.deepEqual(a.initial,['x','y']);
 assert.deepEqual(a.initial,b.initial);
 assert.deepEqual(b.position,from);
 assert.deepEqual(a.effects,b.effects);
 assert.deepEqual([a.checks,b.checks],[94850,24641]);
 samples.push([a.elapsed,b.elapsed]);baseline=a;
}
const tiles=new Map(baseline.path.map(p=>{const q=world.at(...p);return [q.key,q]}));
const existing=[...tiles.values()].flatMap(q=>traffic.flows(q,13520)).find(v=>v.route==='v10632/10694/-1'&&Math.abs(v.y-7699492.677807341)<.001);
assert.ok(existing);
const body=traffic.roadVehicleFootprint(existing);
const crosses=trace=>trace.some(([x,y],i,list)=>i&&traffic.pedestrianVehicleBlocked([body],...list[i-1],x,y));
assert.ok(crosses(baseline.path));
const [a,b]=[old,next].map(fn=>fn(D,null,from,to,{bodies:[body]}));
assert.deepEqual(a.path,b.path);
assert.equal(b.path.length,200);
assert.ok(!crosses(b.path));
for(const arg of [{selected:'bus'},{selected:'implicit'},{hold:true},{coast:true},{trigger:'other'}]){
 const [prior,after]=[old,next].map(run=>run(D,null,from,to,arg));
 assert.deepEqual({checks:prior.checks,path:prior.path,effects:prior.effects},{checks:after.checks,path:after.path,effects:after.effects});
 assert.deepEqual(after.position,from);
}
console.log(JSON.stringify({samples,firstNodes:201,checks:[94850,24641],blockedCar:existing.route,detourNodes:200,unchangedPath:true}));
