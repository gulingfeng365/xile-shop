import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {expand,districts} from '../site/city2d-roam.js';
import {longWalkingConnection} from '../site/city2d-traffic-clock.js';
import {findFootPath} from '../site/city2d-journey-guide.js';
import {createPathBudget} from '../site/city2d-path-budget.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const target=[7844220,8347161],point={x:target[0],y:target[1]};
const walkable=(x,y)=>!blocker('street',x,y,world,true);
function clear(x,y,u,v){
 const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)*2));
 for(let i=1;i<=n;i++)if(!walkable(x+(u-x)*i/n,y+(v-y)*i/n))return false;
 return true;
}
const starts=[...world.tiles.values()].flatMap(t=>Object.values(t.stops??{}))
 .filter(([x,y])=>Math.hypot(x-point.x,y-point.y)<1250&&walkable(x,y)&&!clear(x,y,...target));

test('University Road sign has a clear approach despite its pole blocking the closest grid node',()=>{
 assert.deepEqual(world.at(...target).stops.stop1.slice(0,2),target);
 assert.ok(walkable(...target)&&walkable(7844208,8347152));
 assert.equal(clear(7844208,8347152,...target),false);
 assert.equal(starts.length,16);
 for(const cell of [24,48]){
  const path=findFootPath(streetStops.home,target,{width:world.w,cell,maxNodes:900,passable:walkable,edgePassable:clear});
  assert.ok(path.length&&clear(...path.at(-1),...target));
 }
});
for(const [x,y,name] of starts)test('verified final walk from '+name+' '+x+','+y,()=>{
 const proof=longWalkingConnection({x,y},point,{width:world.w,walkable,budget:createPathBudget({sliceMs:1000})});
 assert.ok(proof);
 let prev=[x,y],total=0;
 for(const q of proof.points){
  assert.ok(clear(...prev,...q));
  total+=Math.hypot(q[0]-prev[0],q[1]-prev[1]);prev=q;
 }
 assert.deepEqual(prev,target);
 assert.ok(Math.abs(total-proof.distance)<1e-6);
});
test('no substitute for a sealed, missing or over-budget endpoint',()=>{
 const from={x:streetStops.home[0],y:streetStops.home[1]};
 for(const radius of [0,2]){
  const restricted=(x,y)=>walkable(x,y)&&Math.hypot(x-point.x,y-point.y)>radius;
  assert.equal(longWalkingConnection(from,point,{width:world.w,walkable:restricted}),null);
 }
 assert.equal(longWalkingConnection(from,point,{width:world.w,walkable,spend:()=>false}),null);
 const isolated=(x,y)=>walkable(x,y)&&(!(Math.hypot(x-point.x,y-point.y)<10)||x===point.x&&y===point.y);
 assert.equal(longWalkingConnection(from,point,{width:world.w,walkable:isolated}),null);
});

test('bounded search verifies chosen edges while skipping unused open-frontier sweeps',()=>{
 let calls=0;
 for(const [x,y] of starts){
  const proof=longWalkingConnection({x,y},point,{width:world.w,
   walkable:(u,v)=>{calls++;return walkable(u,v)},budget:createPathBudget({sliceMs:1000,maxProbes:7000})});
  assert.ok(proof);
 }
 // R233 spent 22,206 static terrain reads on these same 16 verified walks.
 assert.ok(calls<=18000,'terrain reads: '+calls);
});

test('a blocked lazy edge never claims the destination or excludes a valid alternate parent',()=>{
 const search=(blocked,options={})=>findFootPath([0,10],[20,10],{
  width:30,cell:10,lazySweep:true,maxNodes:100,
  passable:(x,y)=>x>=0&&x<=20&&y>=0&&y<=20,
  edgePassable:(x,y,u,v)=>!blocked(x,y,u,v),...options
 });
 const barrier=(x,y,u,v)=>y===10&&v===10&&x===10&&u===20;
 const around=search(barrier);
 assert.deepEqual(around.at(-1),[20,10]);
 assert.ok(around.length>=5);
 for(let i=1;i<around.length;i++)assert.equal(barrier(...around[i-1],...around[i]),false);
 assert.deepEqual(search((x,y,u,v)=>u===20&&v===10),[]);
 assert.deepEqual(search(()=>false,{maxNodes:1}),[]);
 assert.deepEqual(search(()=>false,{deadline:-1}),[]);
});

import {readFileSync} from 'node:fs';
import {rail,express} from '../site/city2d-corridors.js';
import {arterialHalf} from '../site/city2d-network.js';
import {pedestrianVehicleBlocked,roadVehicleFootprint} from '../site/city2d-traffic.js';

const streetSource=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function section(start,end){
 const i=streetSource.indexOf(start),j=streetSource.indexOf(end,i);
 assert.ok(i>=0&&j>i);
 return streetSource.slice(i,j);
}
const tunnelBody=new Function('world','arterialHalf','rail','express','roadVehicleFootprint',
 section('function inTunnel(','function clearRoad(')+section('function localRoadBody(','function drivenStreetStyle(')+'return localRoadBody;'
)({at:()=>({x:0,y:0,network:{tunnel:true}})},arterialHalf,rail,express,roadVehicleFootprint);
const occupied=new Function('roadBodies',section('const occupied=(i,j)=>roadBodies.some','const passable=(i,j)=>walkable')+'return occupied;');
const below=tunnelBody({x:420,y:rail.mid,angle:Math.PI/2,shape:'sedan'});
const above=tunnelBody({x:420,y:rail.mid,angle:0,shape:'sedan'});
for(const d of [-1,1])test('street walker crosses only the projected underground lane '+d,()=>{
 assert.equal(below.level,'underpass');
 assert.equal(above.level,'surface');
 const blocked=bodies=>pedestrianVehicleBlocked(bodies,420-80*d,rail.mid,420+80*d,rail.mid);
 assert.equal(blocked([below]),false);
 for(const same of [above,{...above,level:undefined}])assert.ok(blocked([below,same]));
});
test('point search respects surface occupancy directly over a tunnel',()=>{
 assert.equal(occupied([below])(420,rail.mid),false);
 assert.ok(occupied([below,above])(420,rail.mid));
 assert.ok(occupied([{...above,level:undefined}])(420,rail.mid));
});

import {destinationSurveyCells,nearbyDestinations,resolveSafeDestination} from '../site/city2d-destination-search.js';
function slowSurvey(cost,cancel=false){
 const cells=[],tasks=[],items=[];
 const shortcuts={isConnected:true,replaceChildren(){items.length=0},append:b=>items.push(b),get childElementCount(){return items.length}};
 const launch=new Function('destinationSurveyCells','nearbyDestinations','resolveSafeDestination','tasks','shortcuts','cost','cells',`
 let now=0,finderNearbyTicket=1;
 const cross=null,world={at:()=>({})},performance={now:()=>now},setTimeout=f=>tasks.push(f),UI_PATH_SLICE_MS=14,
  $=()=>({open:true}),silverService={services:()=>[]},destinationTile=(i,j)=>[i,j],
  tileDestinationEntries=cell=>{
   now+=cost;cells.push(cell.join(','));
   return [{name:'door'+cell,key:'real'+cell,near:cell,point:()=>cell}];
  },walkable=()=>true,document={createElement:()=>({})},button=name=>({name,dataset:{},append(){}}),
  destinationDistanceLabel=String,metresFor=n=>n;
 ${section('function publicAreaGround(','function openCivicRoute(')}
 ${section('function fillNearbyDestinationShortcuts(','function openDestinationFinder(')}
 fillNearbyDestinationShortcuts(shortcuts,1,false,{i:50,j:60},[50,60]);
 return ()=>finderNearbyTicket++;
 `)(destinationSurveyCells,nearbyDestinations,resolveSafeDestination,tasks,shortcuts,cost,cells);
 if(cancel)launch();
 for(let i=0;i<12&&tasks.length;i++)tasks.shift()();
 return {cells,items,pending:tasks.length};
}
for(const cost of [1,6,16])test('nearby doors finish once across '+cost+' ms tile slices',()=>{
 const {cells,items,pending}=slowSurvey(cost);
 assert.equal(pending,0);
 assert.equal(cells.length,9);
 assert.equal(new Set(cells).size,9);
 assert.equal(items.length,9);
 assert.equal(items[0].name,'door50,60');
});
test('a superseded nearby survey cannot publish stale destinations',()=>{
 const result=slowSurvey(16,true);
 assert.equal(result.items.length,0);assert.equal(result.cells.length,1);
});

import {wards,villages} from '../site/city2d-atlas.js';
import {capitals,wilds} from '../site/city2d-cities.js';
import {originY,width} from '../site/city2d-region.js';
import {pedestrianRoadPlace,onRoad} from '../site/city2d-streets.js';
import {destinationAccess} from '../site/city2d-destination-search.js';
const safeArea=new Function('world','pedestrianRoadPlace','onRoad',
 section('function publicAreaGround(','function resolveMapAccess(')+'return publicAreaGround;'
)(world,pedestrianRoadPlace,onRoad);
test('all named district, village and city anchors lead to a safe public approach',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const missed=[],catalog=[...wards,...villages,...capitals,...wilds];
 let repaired=0,max=0;
 for(const q of catalog){
  const tile=world.at(q.i*width,originY(q.j)),p=tile.stops[tile.key?'stop'+tile.key:'bus'];
  const a=destinationAccess(p,walkable,{approximate:true,safeArea});
  if(!a||!safeArea(...a.point)||!walkable(...a.point)){missed.push(q.name);continue}
  const gap=Math.hypot(a.point[0]-p[0],a.point[1]-p[1]);
  assert.equal(a.approximate,gap>0);
  max=Math.max(max,gap);repaired+=Number(a.approximate);
 }
 console.log({anchors:catalog.length,repaired,max,missing:missed.length,sample:missed.slice(0,3)});
 assert.equal(missed.length,0);
});
test('area fallback cannot invent a stop, use restricted terrain or move a boarding point',()=>{
 const options={approximate:true,safeArea:()=>false};
 assert.equal(destinationAccess(null,()=>true,options),null);
 assert.equal(destinationAccess([80,90],()=>true,options),null);
 assert.equal(destinationAccess([80,90],()=>false,{approximate:true,safeArea:()=>true}),null);
 assert.deepEqual(destinationAccess([80,90],()=>true,{approximate:false}),{point:[80,90],approximate:false});
});

import {schools} from '../site/city2d-schools.js';
import {landmarks} from '../site/city2d-institutions.js';
import {address,industries} from '../site/city2d-jobs.js';
import {cityNames} from '../site/city2d-cities.js';
test('registered public entrances stay within interaction reach after a normal walking finish',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const find=
  new Function('world','walkable','pedestrianRoadPlace','onRoad',
   section('function publicAreaGround(','function resolveMapAccess(')+section('function publicDoorPoint(','function tileDestinationEntries(')+'return publicDoorPoint;'
  )(world,walkable,pedestrianRoadPlace,onRoad);
 const sites=cityNames.flatMap((_,n)=>industries.map((_,i)=>address(n,i)));
 const entries=[...schools,...landmarks,...sites],failures=[];
 let adjusted=0,connections=0;
 for(const {i,j,id,name} of entries){
  const tile=world.at(i*width,originY(j)),door=tile.stops[id],point=find(tile,id);
  if(!point||!walkable(...point)||Math.hypot(point[0]-door[0],point[1]-door[1])>12){
   failures.push(name);continue;
  }
  const [u,v]=point;
  const anchor=tile.stops[tile.key?'stop'+tile.key:'bus'];
  const access=destinationAccess(anchor,walkable,{approximate:true,safeArea});
  assert.ok(access,id);
  for(const [a,b] of [[access.point,[u,v]],[[u,v],access.point]]){
   const proof=longWalkingConnection({x:a[0],y:a[1]},{x:b[0],y:b[1]},{width:world.w,walkable});
   assert.ok(proof,id+' missing connection');
   let prior=a;
   for(const p of proof.points){
    assert.ok(clear(...prior,...p),id+' blocked '+prior+' to '+p);
    prior=p;
   }
   assert.deepEqual(prior,b);
   connections++;
  }
  if(!walkable(...door)){
   adjusted++;
   assert.ok(safeArea(u,v));
   assert.equal(world.at(u,v),tile);
   const nearest=Object.keys(tile.stops).sort((a,b)=>{
    const dist=k=>Math.hypot(tile.stops[k][0]-u,tile.stops[k][1]-v);
    return dist(a)-dist(b);
   });
   assert.equal(nearest[0],id);
  }
 }
 console.log({doors:entries.length,connections,adjusted,missed:failures.length,examples:failures.slice(0,3)});
 assert.equal(failures.length,0);
 assert.equal(find({stops:{}},'missing'),undefined);
});

import {searchDestinations} from '../site/city2d-destination-search.js';
test('city-qualified searches select registered areas before similarly named doors',()=>{
 const areas=[...wards,...villages];
 const catalogue=new Function('destinationAreas','cityNames','width','originY','districts',
 'const rows=[];'+section(' const place=(q,detail,aliases=', ' const door=(id,name,near,detail')+
 section(' for(const q of destinationAreas)place(', ' for(const [city,name] of cityNames.entries()')+'return rows;'
 )(areas,cityNames,width,originY,districts);
 const rows=catalogue.filter(item=>!Number.isInteger(item.legacyDistrictIndex));
 assert.equal(catalogue.length-rows.length,districts.length);
 assert.equal(rows.length,areas.length);
 const school={key:'school',name:'喜乐城·杏花旧坊小学'};
 assert.equal(searchDestinations([...rows,school],'喜乐城 杏花旧坊')[0]?.name,'杏花旧坊');
 for(const [index,area] of areas.entries()){
  const row=rows[index],city=cityNames[area.city];
  assert.ok(city);
  assert.equal(searchDestinations([row],city+' · '+area.name)[0],row);
  assert.equal(searchDestinations([row],area.name)[0],row);
  assert.equal(row.key,'area:'+area.i+':'+area.j);
 }
 assert.equal(searchDestinations(rows,'云埠市 杏花旧坊').length,0);
});
test('repeated finder updates recompute distance, aliases, eligibility and current row',()=>{
 const a={key:'a',name:'小路',aliases:['站台'],near:[2,3]},b={key:'b',name:'车场',aliases:['站台'],near:[80,3]};
 const find=(rows,query='站台',at=[2,3])=>searchDestinations(rows,query,at);
 assert.deepEqual(find([a,b]),[a,b]);
 assert.deepEqual(find([a,b],'站台',[80,3]),[b,a]);
 a.aliases[0]='商店';
 assert.deepEqual(find([a,b]),[b]);
 a.name='站台';
 assert.deepEqual(find([a,b]),[a,b]);
 assert.deepEqual(find([a,b],'商店'),[a]);
 a.aliases.length=0;
 assert.deepEqual(find([a,b],'商店'),[]);
 assert.deepEqual(find([b]),[b]);
 const replacement={...b,name:'当前站',aliases:[]};
 assert.deepEqual(find([replacement]),[]);
 assert.equal(find([replacement],'当前站')[0],replacement);
});

import {nextProvenWalkingChunk} from '../site/city2d-traffic-clock.js';
test('a second obstacle at Nanwan coach stop can rejoin beyond a blocked bend without crossing the bus',()=>{
 const tile=world.at(9392*width,originY(11581)),p=(u,v)=>[tile.x+u,tile.y+v];
 assert.ok(Object.values(tile.stops).some(q=>q[2]==='南湾客运站'));
 const from=p(320,480),points=[p(320,432),p(272,432),p(224,432),p(176,432),p(128,432)];
 const bus={x:tile.x+290,y:tile.y+432,c:1,s:0,halfLength:120,halfWidth:30,kind:'bus',level:'surface'};
 const car={...bus,x:tile.x+220,y:tile.y+475,halfLength:45,halfWidth:18,kind:'car'};
 const bodies=[bus,car];
 const passable=(x,y)=>walkable(x,y)&&bodies.every(b=>Math.abs(b.x-x)>b.halfLength+7||Math.abs(b.y-y)>b.halfWidth+7);
 const edgePassable=(a,b,u,v)=>clear(a,b,u,v)&&!pedestrianVehicleBlocked(bodies,a,b,u,v);
 const detour=to=>findFootPath(from,to,{width:world.w,passable,edgePassable,cell:10,maxNodes:1300});
 assert.ok(passable(...from)&&passable(...points.at(-1)));
 assert.ok(!edgePassable(...from,...points.at(-1)));
 const proof={points,cursor:0,rejoinGoal:1};
 const path=nextProvenWalkingChunk(proof,from,{passable,edgePassable,detour});
 assert.ok(path?.length);
 let previous=from;
 for(const q of path){assert.ok(edgePassable(...previous,...q));previous=q}
 assert.deepEqual(previous,points.at(-1));
 assert.equal(nextProvenWalkingChunk({points,cursor:0,rejoinGoal:1},from,{passable,edgePassable,detour,preserveWaypoints:true}),null);
 assert.equal(nextProvenWalkingChunk({points,cursor:0,rejoinGoal:1},from,{passable,edgePassable,detour:()=>null}),null);
});

import {destinationDistanceLabel} from '../site/city2d-destination-search.js';
import {metresFor} from '../site/city2d-grid.js';
test('namesake map doors show bearing and distance without changing the selected entrance',()=>{
 const show=new Function('destinationDistanceLabel','metresFor',
  section('function distinguishMapDoors(','function installDestinationSearch(')+'return distinguishMapDoors;'
 )(destinationDistanceLabel,metresFor);
 const q=(id,x,y)=>({key:'door:'+id,name:'枫林人家',detail:'地图地点',near:[x,y,'枫林人家'],point:()=>[x,y]});
 const rows=[q('a',240,0),q('b',0,-480),q('c',-240,240),q('d',0,0),{...q('e',48,0),name:'家门口'}];
 const shown=show(rows,[0,0]);
 assert.match(shown[0].detail,/东.*10 米/);
 assert.match(shown[1].detail,/北.*20 米/);
 assert.match(shown[2].detail,/西南/);
 assert.match(shown[3].detail,/当前位置/);
 assert.equal(shown[4],rows[4]);
 assert.deepEqual(shown.map(p=>p.key),rows.map(p=>p.key));
 assert.deepEqual(shown.map(p=>p.point()),rows.map(p=>p.point()));
 assert.ok(rows.every(p=>p.detail==='地图地点'));
 assert.deepEqual(show(rows,null),rows);
});
