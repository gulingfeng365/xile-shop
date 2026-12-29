import assert from 'node:assert/strict';
import test from 'node:test';
import {blockCoords} from '../../site/city2d-grid.js';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {reviewResidentialLot} from './xl-map-02-c-residential.mjs';
import {compareDoubleBankPlacement} from './xl-map-02-c-double-bank.mjs';
import {groupCompactBuildingCandidates} from './xl-map-02-c-candidate-archive.mjs';
import {buildCandidateInteriorNavigation,routeCandidateInterior,startCandidateJourney,advanceCandidateJourney} from './xl-map-02-c-candidate-navigation.mjs';
function actualBuilding(){
 const door='road-947021813',m=expand(region(simulate(0)),0,()=>{}),c=blockCoords(Math.floor(Number(door.slice(5))/4)),t=m.at(c.i*width+420,originY(c.j)+220);
 const review=reviewResidentialLot(t.lots.find(l=>l.plotId===door)),comparisons=review.floors.map(f=>compareDoubleBankPlacement(m,review,f.floor)).filter(Boolean);
 assert.equal(comparisons.length,2);
 return groupCompactBuildingCandidates(review,comparisons);
}
test('two actual source candidate floors: outside marker to exact 204 door, adjacent core and original door return',()=>{
 const building=actualBuilding(),g=buildCandidateInteriorNavigation(building),door=building.door;
 assert.equal(g.status,'candidate-graph-only');assert.equal(g.entryCandidateVerified,true);assert.deepEqual(g.verifiedCandidateFloors,[1,2]);
 assert.equal(g.nodes.filter(n=>n.kind==='private-room-door-only').length,8);
 const adjacent=g.edges.filter(e=>e.kind==='candidate-adjacent-floor-transition');assert.equal(adjacent.length,1);
 assert.equal(adjacent[0].fromFloor,1);assert.equal(adjacent[0].toFloor,2);assert.equal(adjacent[0].actualVerticalRouteVerified,false);
 const a={door,kind:'outside'},b={door,kind:'room-door',homeId:door+'#204'};
 const route=routeCandidateInterior(g,{from:a,to:b});
 assert.equal(route.status,'isolated-candidate-route-only');assert.equal(route.to,b.homeId);
 assert.ok(route.steps.some(s=>s.kind==='candidate-adjacent-floor-transition'));
 let journey=startCandidateJourney(g,{from:a,to:b}),samples=0;
 assert.equal(advanceCandidateJourney({...journey},{routeDigest:route.routeDigest,expectedCursor:0}).status,'blocked');
 assert.equal(advanceCandidateJourney(journey,{routeDigest:route.routeDigest,expectedCursor:2}).status,'blocked');
 while(!journey.complete){journey=advanceCandidateJourney(journey,{routeDigest:journey.route.routeDigest,expectedCursor:journey.cursor});
  const p=journey.lastStep.horizontalCandidateSamples;if(p){samples+=p.length;assert.ok(p.slice(1).every((v,i)=>Math.hypot(v[0]-p[i][0],v[1]-p[i][1])<=4.00001));}
 }
 assert.equal(journey.current,b.homeId);assert.ok(samples>0);assert.equal(journey.mayEnter,false);assert.equal(journey.formalArrivalVerified,false);
 let back=startCandidateJourney(g,{from:b,to:a});
 while(!back.complete)back=advanceCandidateJourney(back,{routeDigest:back.route.routeDigest,expectedCursor:back.cursor});
 assert.equal(back.current,door+':0:original-door');assert.deepEqual(back.lastStep.originalDoorPoint,[2553425.5,8183856]);assert.equal(back.formalRestoreAuthorized,false);
 assert.equal(routeCandidateInterior(g,{from:a,to:{door:'road-1',kind:'room-door',homeId:'road-1#204'}}).status,'blocked');
 assert.equal(routeCandidateInterior(g,{from:a,to:{door,kind:'room-door',homeId:door+'#205'}}).status,'blocked');
 const gap=structuredClone(building);gap.floors[1].floor=3;gap.floors[1].oldKeys=gap.floors[1].oldKeys.map(k=>k.replace('#2','#3'));gap.floors[1].worldGeometry.parts=gap.floors[1].worldGeometry.parts.map(p=>p.homeId?{...p,homeId:p.homeId.replace('#2','#3')}:p);
 const broken=buildCandidateInteriorNavigation(gap);
 assert.equal(broken.edges.filter(e=>e.kind==='candidate-adjacent-floor-transition').length,0);
 assert.equal(routeCandidateInterior(broken,{from:a,to:{door,kind:'room-door',homeId:door+'#304'}}).status,'blocked');
 const tampered=structuredClone(g);tampered.nodes[0].point[0]++;
 assert.equal(routeCandidateInterior(tampered,{from:a,to:b}).reason,'stale-or-mutated-graph');
 console.log({door,originalMarker:g.originalDoorPoint,rooms:8,adjacentCoreLinks:1,forwardSteps:route.steps.length,horizontalSamples:samples,returnSteps:back.cursor,formalArrivalVerified:false,rightsUnknown:true});
});
