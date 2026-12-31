import test from 'node:test';
import assert from 'node:assert/strict';
import {createStreetNetwork,streetId} from '../../../site/city2d-rebuild-streets.js';
import {streetRect,layoutBlock,contains,walkLine,streetX,streetY} from '../../../site/city2d-rebuild-block.js';
import {blockClear,floorClear,terrainClear} from '../../../site/city2d-rebuild-physics.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {pedestrianRoadPlace} from '../../../site/city2d-streets.js';
import {express,rail} from '../../../site/city2d-corridors.js';
import {metre,coreJ} from '../../../site/city2d-grid.js';

const i=325,j=coreJ-1;
const design=id=>({id,spec:{frontage:264,depth:240}});
const block={...layoutBlock(streetRect(i,j,2,2),false,[design('a'),design('b')],[design('c'),design('d')]),
  i,j,nx:2,ny:2};
const [a,b,c]=block.lots;
const network=options=>createStreetNetwork({at:(...p)=>contains(block.envelope,...p)?block:null,around:()=>[block],...options});
const span=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])/metre;

test('two-sided access, through sidewalks, T junctions and solid interiors share measured coordinates',()=>{
  const net=network(),north=net.segment(i,j,0),west=net.segment(i,j,1);
  assert.equal(north.lengthM,35);
  assert.equal(west.lengthM,560/24);
  assert.equal(north.id,streetId(i,j,0));
  assert.equal(north.lanes.length,2);
  assert.deepEqual(north.lanes.map(l=>l.width),[72,72]);
  assert.deepEqual(north.lanes.map(l=>l.points[0][1]-streetY(j)),[36,-36]);
  assert.equal(north.sidewalks.length,2);
  assert.equal(north.crossings.length,1);
  assert.equal(net.segment(i+1,j,1),null);
  assert.equal(net.segment(i,j+1,0),null);
  assert.equal(net.segment(-1,j,0),null);
  assert.deepEqual(net.walk(a.point,a.point),{mode:'walk',points:[a.point],streets:[],distanceM:0});
  assert.equal(net.walk(a.threshold,a.threshold),null);
  const sameSide=net.walk(a.point,b.point);
  assert.equal(sameSide.distanceM,(Math.abs(a.point[0]-b.point[0])+2*(192-walkLine))/24);
  const around=net.walk(a.point,c.point);
  assert.ok(around.distanceM>span(a.point,c.point));
  assert.equal(around.distanceM,routeMetres(around.points));
  assert.equal(net.clear(a.point,c.point),false);
  for(const [k,p] of around.points.entries())if(k)assert.ok(net.clear(around.points[k-1],p));
  assert.equal(net.walk(a.point,c.point,{limit:1}),null);
  assert.equal(network({rules:()=>['closed']}).walk(a.point,c.point),null);
  const both=network({external:()=>true});
  const q=[a.sidewalk[0],streetY(j)-walkLine],p=a.sidewalk;
  const cross=both.walk(p,q);
  assert.ok(cross.distanceM>span(p,q));
  assert.equal(cross.points.some(([x])=>x===streetX(i)+walkLine),true);
  assert.equal(network({external:()=>true,rules:()=>['no-crossing']}).walk(p,q),null);
});

test('driving follows right-hand lanes and actual turn arcs, respecting closures and one-way streets',()=>{
  const net=network(),out=[i+2,j+2],start=[i,j],trip=net.drive(start,out);
  assert.equal(trip.streets.length,4);
  assert.equal(trip.distanceM,routeMetres(trip.points));
  assert.ok(trip.points.length>10);
  assert.ok(trip.distanceM>span(trip.points[0],trip.points.at(-1)));
  for(let k=1;k<trip.points.length;k++)assert.ok(net.clear(trip.points[k-1],trip.points[k],metre));
  assert.equal(network({rules:()=>['no-drive']}).drive(start,out),null);
  assert.equal(network({turnAllowed:(_,__,t)=>t==='straight'}).drive(start,out),null);
  const oneWay=network({rules:()=>['forward-only']});
  assert.ok(oneWay.drive(start,out));
  assert.equal(oneWay.drive(out,start),null);
  assert.equal(oneWay.segment(i,j,0).turns.some(t=>t.direction==='reverse'),false);
  assert.equal(net.drive(start,out,{limit:1}),null);
});

test('a full swept tick blocks walls, moving vehicles, water and a gap between two bridge decks',()=>{
  assert.equal(blockClear(block,a.point,c.point),false);
  const spec={frontage:500,depth:500},plan={walls:[[250,0,2,500]],fixtures:[{rect:[15,15,25,25]}]};
  assert.equal(floorClear(spec,plan,[20,200],[450,200]),false);
  assert.equal(floorClear(spec,plan,[20,200],[20,20]),false);
  assert.equal(floorClear(spec,plan,[20,200],[200,100]),true);
  const from=[0,100],to=[500,100],water=[{ellipse:[240,100,100,80]}];
  const left={rect:[100,75,155,50],open:true},right={rect:[245,75,140,50],open:true};
  assert.equal(terrainClear({water},from,to),false);
  assert.equal(terrainClear({water,bridges:[left,right]},from,to),false);
  assert.equal(terrainClear({water,bridges:[left,{...right,rect:[230,75,160,50]}]},from,to),true);
  assert.equal(terrainClear({water,bridges:[{rect:[0,20,600,190],open:true,level:2}]},from,to),false);
  assert.equal(terrainClear({vehicles:[{rect:[230,-100,50,20],angle:1.2,motion:[0,360]}]},from,to),false);
  assert.equal(terrainClear({vehicles:[{rect:[230,-100,50,20],angle:1.2,motion:[0,60]}]},from,to),true);
});

test('the far half of a painted boulevard zebra counts for both tram and express approaches',()=>{
  for(const tram of [false,true]){
    const tile={x:840,y:720,dy:160,avenue:{tram}};
    const half=(tram?rail:express).half;
    for(const sign of [1,-1]){
      assert.equal(pedestrianRoadPlace(tile,tile.x+420+sign*86,tile.y+rail.mid+half-12),'zebra');
      assert.notEqual(pedestrianRoadPlace(tile,tile.x+420+sign*86,tile.y+rail.mid+half+10),'zebra');
    }
  }
});
