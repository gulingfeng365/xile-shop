// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-coast-land-entrance-walk.mjs
// R136-only geometry and source-call replay; no browser, real session, vehicle ride or charge.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {coastFerryStops,createCoastFerry,nearCoastFerry,coastFerryWater,coastSea,coastDeck,planCoastAutoTrip} from '../site/city2d-coast-ferry.js';
import {pedestrianRoadPlace,surveyedCurbExit} from '../site/city2d-streets.js';
import {destinationAccess,searchDestinations} from '../site/city2d-destination-search.js';
import {journeyGuide,nextFootSegment,findFootPath,roadsideWalkingPath,outwardFootSegment} from '../site/city2d-journey-guide.js';
import {pedestrianVehicleBlocked} from '../site/city2d-traffic.js';

const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const stop=coastFerryStops.find(s=>s.name==='晓港北湾海港码头'),land={x:stop.x,y:stop.landY};
assert.deepEqual([land.x,land.y],[13366560,1506728]);
const tile=world.at(land.x,land.y),rest=Object.values(tile.stops).find(s=>s[2]==='公路休息点');
const exactOrigin=[13366620,1506912];
assert.equal(tile.key,43600180);
assert.equal(world.at(...exactOrigin),tile);
const service=createCoastFerry(world);
assert(service?.result.ok,'the source module authors a pier and physical path in this geometry, not proof of service');
assert.equal(service.at(null),null,'no sampled clock, no inferred service');
assert.deepEqual(rest.slice(0,3),[13366380,1506609,'公路休息点']);
assert.equal(planCoastAutoTrip({service,scope:null,running:true,phase:null,modes:new Set(['渡轮']),from:{x:exactOrigin[0],y:exactOrigin[1]},to:land,walk:()=>0}),null);

let map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
// The formal release commit archives R135's two exact edits separately from
// the unbundled site source. Replay them if running from that checkout.
if(!map.includes('A public preview is not a commitment')){
 const doc=JSON.parse(readFileSync(new URL('../development/release/r135-walk-public-preview-escape.json',import.meta.url),'utf8'));
 for(const {old,next} of doc.assets.find(x=>x.path==='/city2d.js').edits){
  assert.equal(map.split(old).length,2);map=map.replace(old,next);
 }
}
assert.match(map,/A public preview is not a commitment/);
const piece=(a,b)=>{const i=map.indexOf(a),j=map.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return map.slice(i,j)};
const catalogue=piece(' if(coastScope()&&society?.live()===true)for(const s of coastFerryStops){',' const operating=');
const dispatch=piece('function selectFormalDestination(', 'function openCivicRoute(');
const choice=piece(' const select=entry=>{',' let shownMatches=');
const navigation=piece('function startFootSegment(','function updateBridgeApproach(')+piece('function guideWalkingDestination(','const walkingSheetOpen=');
const walk=piece('function walkable(','const pois='), arrive=map.match(/atPlatform:\s*([^\n]+),\n canWalk:/)[1];
const fn=Function('ctx',`
 const {world,coastFerryStops,destinationAccess,nearCoastFerry,coastFerryWater,coastSea,coastDeck,service,journeyGuide,
  findFootPath,nextFootSegment,roadsideWalkingPath,outwardFootSegment,pedestrianRoadPlace,surveyedCurbExit,blocker,
  pedestrianVehicleBlocked,origin,scope,live}=ctx;
 let [x,y]=origin,nav='',path=[],autoTrip=null,bridgeApproach=null;
 let states=[],modes=[],arrived=null,rows=[],options=[];
 const world63OwnerPlay=true,roadBodies=[],roadWalkers=[],refresh=()=>{},watching=false,indoor=()=>false,
  car=null,cab=null,cycleRide=null,passage=null,silverRide=null,bridgeRide=null,coastRide=null,manualLakeFooting=()=>false;
 const coastService=scope?service:null,coastScope=()=>scope;
 const society={live:()=>live},route=(u,v,more)=>findFootPath([x,y],[u,v],{width:world.w,...more});
 const canPlanAtFeet=()=>true,footbridgeRoute=()=>null,silverRightSurvey={relevant:()=>false};
 const blockIndoorFinderRoute=()=>false,stop=()=>{path=[];nav=''},clearInput=()=>{};
 const travel={open:true,close(){this.open=false}},count={textContent:''},intro={textContent:''};
 const $=name=>name==='travel'?travel:name==='tripIntro'?intro:{checked:false};
 const offerAutomaticTrip=()=>{throw Error('walking selection cannot dispatch a ferry')};
 const cancelAutoTrip=()=>{throw Error('ordinary walk cannot force a ride')};
 ${walk}
 ${navigation}
 const transitGuide=journeyGuide({
  atPlatform:${arrive},canWalk:()=>true,canDepart:()=>false,currentPosition:()=>[x,y],
  startWalk:startFootSegment,continueWalk:startFootSegment,segmentEnded:next=>path===next&&next?.length===0,
  walkActive:next=>path===next&&next.length>0,stopWalk:next=>{if(path===next)stop()},
  setMarker:m=>options.push(m),clearMarker:()=>{},publish:update=>{if(update)states.push(update);if(update?.state==='arrived')arrived=[x,y]}
 });
 ${catalogue}
 ${dispatch}
 ${choice}
 function follow(){
  const ground=[];
  for(let guard=0;guard<2000&&!arrived;guard++){
   let next=path.shift();
   if(!next){transitGuide.tick();if(!path.length&&!arrived)break;continue}
   const dx=next[0]-x,dy=next[1]-y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/2));
   for(let j=1;j<=n;j++){
    const u=x+dx*j/n,v=y+dy*j/n;
    if(!walkable(u,v)||coastSea(u,v))throw Error('Land-only route crossed water or obstruction '+[u,v]);
   }
   x=next[0];y=next[1];ground.push(next);transitGuide.tick();
  }
  return {ground,arrived,states,options,now:[x,y]}
 }
 return {rows,select,follow,walkable};
`);
const config={world,coastFerryStops,destinationAccess,nearCoastFerry,coastFerryWater,coastSea,coastDeck,service,journeyGuide,
 findFootPath,nextFootSegment,roadsideWalkingPath,outwardFootSegment,pedestrianRoadPlace,surveyedCurbExit,blocker,
 pedestrianVehicleBlocked,scope:'ordinary-isolated-pilot-member',live:true};
const exact=fn({...config,origin:exactOrigin});
const [entry]=searchDestinations(exact.rows,stop.name,exactOrigin);
assert.equal(entry.key,'coast:'+stop.name);
assert.deepEqual(entry.point(),[land.x,land.y]);
assert.ok(exact.walkable(land.x,land.y));assert.ok(coastSea(stop.x+64,stop.endY));
assert.equal(exact.walkable(stop.x+64,stop.endY),false);
exact.select(entry);const result=exact.follow();
assert.equal(result.options[0].mode,'步行');
assert.deepEqual([result.options[0].x,result.options[0].y],[land.x,land.y]);
assert.ok(result.ground.length>=2&&result.arrived,'a real path must reach the land marker, not just offer a listing');
assert.ok(Math.hypot(result.arrived[0]-land.x,result.arrived[1]-land.y)<16);
assert.ok(Math.hypot(result.arrived[0]-land.x,result.arrived[1]-stop.endY)>200);
for(const variant of [{scope:null},{live:false}]){
 const no=fn({...config,origin:exactOrigin,...variant});
 assert.deepEqual(searchDestinations(no.rows,stop.name,exactOrigin),[]);
}
const signedRest=fn({...config,origin:rest.slice(0,2)});
const r=searchDestinations(signedRest.rows,stop.name,rest.slice(0,2))[0];
signedRest.select(r);const alternative=signedRest.follow();
assert.ok(alternative.arrived,'the real neighboring named rest point should also connect');
console.log(JSON.stringify({stop:stop.name,tile:tile.key,from:exactOrigin,land,arrived:result.arrived,steps:result.ground.length,
 namedStart:rest.slice(0,3),namedStartReached:!!alternative.arrived,landOnly:true,liveFerryVerified:false,officialBrowser:false}));
