import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccessMap,districtAccessInventory} from './xl-map-02-b-access.mjs';
import {scanDistrictWalkingGraphs,routeGraph} from './xl-map-02-b-route-graph.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm,metre} from '../../site/city2d-grid.js';
test('nationwide sample graph preserves exact doors and connects at least two proven seams where possible',t=>{
 const w=createAccessMap(),before=districtAccessInventory(w),rows=scanDistrictWalkingGraphs(w);
 assert.equal(rows.length,296);assert.equal(new Set(rows.map(r=>r.stateId)).size,12);assert.equal(new Set(rows.map(r=>r.cityId)).size,63);
 let proved=0,stations=0,alt=0,unproved=0;
 const district=p=>districtAtKm(p.map(v=>v/pixelsPerKm));
 for(const r of rows){
  const g=r.graph;
  const nodes=new Map(g.nodes.map(n=>[n.id,n]));
  assert.equal(nodes.size,g.nodes.length);assert.equal(g.formalArrival,false);assert.equal(g.operatingTransit,null);
  for(const n of nodes.values()){
   const tile=w.at(...n.point);
   assert.equal(tile.key,n.tileKey);assert.equal(district(n.point),n.districtId);
   assert.deepEqual(tile.stops[n.id].slice(0,2),n.point);
   assert(tile.lots.some(l=>l.plotId===n.id&&l.use));
  }
  for(const e of g.edges){
   assert(['static-local-door-edge','static-walking-seam'].includes(e.kind));
   assert(nodes.has(e.from)&&nodes.has(e.to));
   assert.deepEqual(e.path[0],nodes.get(e.from).point);
   assert.deepEqual(e.path.at(-1),nodes.get(e.to).point);
  }
  for(const a of g.alternativeReviews){
   assert(g.blocked.some(b=>b.from===a.original.from&&b.to===a.original.to));
   if(a.alternative){alt++;assert.equal(a.originalPairStillUnverified,true);assert.equal(a.alternative.unmarkedRoadSamples,0)}
  }
  for(const s of g.stationReferences){
   stations++;const tile=w.at(...s.point);
   // Site marker is not a new destination/boarding-authority node.
   assert.equal(s.boardingCurbVerified,null);assert.equal(s.operatingTransit,null);
   assert.equal(nodes.has(s.id),false);
   if(s.staticOffRoad){assert.equal(tile.key,s.tileKey);assert.equal(blocker('street',...s.point,w,true),undefined);assert.notEqual(pedestrianRoadPlace(tile,...s.point),'road')}
  }
  if(r.status==='unverified'){unproved++;assert.equal(r.route,null);continue}
  proved++;
  const route=r.route;assert(route.edgeKinds.filter(k=>k==='static-walking-seam').length>=2);
  assert.equal(route.formalArrival,false);assert.equal(route.operatingTransit,null);
  const first=nodes.get(route.nodeIds[0]),last=nodes.get(route.nodeIds.at(-1));
  assert.deepEqual(route.path[0],first.point);assert.deepEqual(route.path.at(-1),last.point);
  const seen=new Set(route.nodeIds.map(id=>nodes.get(id).tileKey));
  assert(seen.size>=3&&seen.has(g.centerTile));
  let distance=0;
  for(let i=1;i<route.path.length;i++){
   const a=route.path[i-1],b=route.path[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(d);distance+=d;
   for(let k=0;k<=n;k++){
    const p=a.map((v,j)=>v+(b[j]-v)*k/n),tile=w.at(...p);
    assert(seen.has(tile.key));assert.equal(blocker('street',...p,w,true),undefined);
    assert.notEqual(pedestrianRoadPlace(tile,...p),'road');
   }
  }
  assert(Math.abs(route.distanceMetres-distance/metre)<1e-9);
  const reverse=routeGraph(g,last.id,first.id);
  assert(reverse&&Math.abs(reverse.distanceMetres-route.distanceMetres)<1e-9);
 }
 assert.equal(proved+unproved,296);assert(proved>0&&unproved>0&&stations>0);
 assert.deepEqual(districtAccessInventory(w),before);
 t.diagnostic(`${proved} sample graphs prove two+ cross-block seams; ${unproved} unknown; ${alt} additional exact pairs; ${stations} map markers only`);
});
test('unknown/approval-required edges and forged station identifiers cannot route',()=>{
 const graph={nodes:[{id:'a'},{id:'b'}],edges:[{from:'a',to:'b',kind:'static-geometry-seam-road-approval-required',distanceMetres:1,path:[[0,0],[1,0]]}]};
 assert.equal(routeGraph(graph,'a','b'),null);
 assert.equal(routeGraph(graph,'a','station-fake'),null);
 const invalid={...graph,edges:[{...graph.edges[0],kind:'static-walking-seam',distanceMetres:-1}]};
 assert.equal(routeGraph(invalid,'a','b'),null);
});
