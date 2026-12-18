// CITY_NATIONAL=1 node --experimental-default-type=module tools/test-city2d-finder-intercity-mode.mjs
// Replays the actual Finder search selection and dispatch closures with map catalog data.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {region,simulate,originY,width} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
import {nearestSeat} from '../site/city2d-nation.js';
import {address} from '../site/city2d-jobs.js';
import {destinationAccess} from '../site/city2d-destination-search.js';

const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const slice=(a,b)=>{const i=map.indexOf(a),j=map.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return map.slice(i,j)};
const source=slice('function selectFormalDestination(', 'function openCivicRoute(')+
 slice(' const select=entry=>{',' let shownMatches=');
assert.match(map,/for\(const option of \[auto,walk,arrow,input\]\)\{option\.type='radio';option\.name='destinationMode'\}/);
assert.match(map,/label\.replaceChildren\(input,' 城际自驾'\)/);
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const x=7843803,y=8347570,local=world.at(7844099,8347480);
const postal=Object.values(local.stops).find(p=>p?.[2]==='石桥邮局');
assert.ok(postal);
const q=address(1,2),foreign=world.at(q.i*width,originY(q.j)).stops[q.id];
assert.ok(foreign,JSON.stringify(q));
assert.equal(nearestSeat(x,y),nearestSeat(postal[0],postal[1]));
assert.equal(nearestSeat(foreign[0],foreign[1]),1);
assert.notEqual(nearestSeat(x,y),1);
const makeEntry=(point,city)=>({name:point[2],point:()=>point,city,key:'door:fixture-catalog'});
const h=new Function('env',`
 const {x,y,world,nearestSeat,destinationAccess,blocker}=env;
 const state={start:[],auto:[],road:[],cancelled:0,active:'original-route'};
 const travel={open:true,close(){this.open=false}},intro={textContent:''};
 let selection='motorwayMode',lookupOnly=false,car=null;
 const cab=null,cycleRide=null,passage=null,silverRide=null,bridgeRide=null,coastRide=null,autoTrip={};
 const $=s=>s==='travel'?travel:s==='tripIntro'?intro:{checked:s===selection};
 const notice=[],tell=text=>notice.push(text);
 const blockIndoorFinderRoute=()=>lookupOnly;
 const guideWalkingDestination=(...args)=>{state.start.push(args);state.active='new-walk'};
 const offerAutomaticTrip=(...args)=>state.auto.push(args);
 const cancelAutoTrip=()=>{state.cancelled++;state.active='cancelled'};
 const transitGuide={cancel(){state.cancelled++}};
 const beginRoad=(city,resolve)=>state.road.push({city,destination:resolve()});
 const walkable=(u,v)=>!blocker('street',u,v,world,true);
 ${source}
 return {select,state,travel,intro,notice,
  choose:id=>{selection=id},close:()=>{travel.close()},lookupOnly:()=>{lookupOnly=true},
  openWhileDriving:()=>{car=true},direct:(name,point)=>selectFormalDestination(name,point)};
`);
const env={x,y,world,nearestSeat,destinationAccess,blocker};
const post=makeEntry(postal,nearestSeat(...postal.slice(0,2))),far=makeEntry(foreign,1);
const denied=h(env);
denied.select(post);
assert.equal(denied.travel.open,true,'keep Finder and original trip, do not silently switch to walking');
assert.equal(denied.state.active,'original-route');
assert.equal(denied.state.cancelled,0);
assert.deepEqual([denied.state.start,denied.state.auto,denied.state.road],[[],[],[]]);
assert.match(denied.intro.textContent,/在本市.*同城自动驾车.*只步行或公共交通/);
const closed=h(env);closed.close();closed.direct(post.name,post.point().slice(0,2));
assert.match(closed.notice.at(-1),/在本市/);assert.equal(closed.state.cancelled,0);
const walk=h(env);walk.choose('walkTrip');walk.select(post);
assert.deepEqual(walk.state.start,[[post.name,postal[0],postal[1]]]);
const pub=h(env);pub.choose('autoPublicTrip');pub.select(post);
assert.deepEqual(pub.state.auto,[[post.name,postal[0],postal[1]]]);
const cross=h(env);cross.select(far);
assert.equal(cross.travel.open,false);
assert.equal(cross.state.road.length,1);assert.equal(cross.state.road[0].city,1);
assert.deepEqual(cross.state.road[0].destination.point,
 destinationAccess(foreign,(u,v)=>!blocker('street',u,v,world,true),{approximate:true}).point);
assert.deepEqual(cross.state.start,[]);
const undisambiguated=h(env);undisambiguated.select({...far,city:null});
assert.match(undisambiguated.intro.textContent,/入口不能开始城际自驾/);
assert.deepEqual(undisambiguated.state.start,[]);
console.log(JSON.stringify({entry:postal[2],sameCityRejected:true,originalKept:true,walkingAndPublicAndCrossCityPreserved:true,formalBrowser:false}));
