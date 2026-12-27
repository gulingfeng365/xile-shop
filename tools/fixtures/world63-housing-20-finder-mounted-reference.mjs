// Isolated reference: load from the 67 actual packed public assets and the recorded proof; do not run against production.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {region,simulate,width,originY} from './city2d-region.js';
import {expand} from './city2d-roam.js';
import {districtInfillSites} from './city2d-district-infill-manifest.js';
import {districtAtKm} from './city2d-district-infill-geography.js';
import {project} from './city2d-nation.js';
import {seats} from './city2d-nation-data.js';
import {cityNames} from './city2d-cities.js';
import {blocker} from './city2d-geometry.js';
import {pedestrianRoadPlace,onRoad,pedestrianWalkingPenalty} from './city2d-streets.js';
import {findFootPath} from './city2d-journey-guide.js';
import {searchDestinations,resolveSafeDestination} from './city2d-destination-search.js';
import {verifiedExpansionDestinations} from './expansion-finder-helper.js';
import oldProof from './expansion-proof.json' with {type:'json'};
const map=expand(region(simulate(0)),0,()=>{}),walkable=(u,v)=>!blocker('street',u,v,map,true);
const args={owner:true,national:true,sites:districtInfillSites,seats,cityNames,width,originY,getMap:()=>map,walkable,pedestrianRoadPlace,onRoad};
const pointOk=(p,d)=>{const t=map.at(...p),kind=pedestrianRoadPlace(t,...p);return !!t&&!t.lake&&!t.water&&!t.network?.tunnel&&districtAtKm(project(...p))===d&&(kind===null||kind==='zebra')&&!blocker('street',...p,map,true)};
const edge=(a,b,d)=>{const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/3));for(let i=0;i<=n;i++)if(!pointOk([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n],d))return false;return true};
test('actual mounted browser graph: each expansion is searchable, resolves its actual same public door, and has a real pedestrian path',()=>{
 assert.equal(districtInfillSites.length,253);
 const entries=verifiedExpansionDestinations(args);assert.equal(entries.length,20);
 const existing={key:'legacy-existing',name:'喜乐西站',near:[0,0],detail:'原目录',point:()=>[0,0]};
 assert.deepEqual(searchDestinations([existing,...entries],'喜乐西站',[0,0]),[existing]);
 assert.equal(verifiedExpansionDestinations({...args,sites:districtInfillSites.slice(0,233)}).length,0);
 assert.equal(verifiedExpansionDestinations({...args,owner:false}).length,0);
 let routes=0,doors=0;const captions=[];
 for(const s of oldProof.sites){
  const {i,j,name,district}=s.spec;
  const e=entries.find(q=>q.key==='physical-infill:'+i+':'+j);assert.ok(e);assert.ok(e.detail.includes('不登记住房')&&e.detail.includes('不代表设施营业'));
  assert.equal(searchDestinations([existing,...entries],name,e.near)[0],e);
  assert.equal(searchDestinations([existing,...entries],name.replace(' · 扩建片区',''),e.near)[0],e);
  const civic=s.lots.find(l=>l.use==='civic'),tile=map.at(...e.near),home=tile.lots[1],start=home.verifiedApproach,point=e.point();
  assert.ok(point,'actual civic door absent in '+name);assert.deepEqual(point,civic.door);assert.deepEqual(resolveSafeDestination(e.name,point,walkable,{approximate:false})?.point,point);
  assert.equal(tile.lots[0].plotId,civic.plotId);assert.ok(pointOk(start,district)&&pointOk(point,district));
  const raw=findFootPath(start,point,{width:map.w,cell:16,maxNodes:12000,passable:(x,y)=>pointOk([x,y],district),edgePassable:(x,y,u,v)=>edge([x,y],[u,v],district),costAt:(x,y)=>pedestrianWalkingPenalty(map.at(x,y),x,y)});
  assert.ok(raw,'no walk path at '+name);const p=[start,...raw,point];assert.ok(p.slice(1).every((q,index)=>edge(p[index],q,district)));
  routes++;doors++;captions.push({name,meters:p.slice(1).reduce((n,q,i)=>n+Math.hypot(q[0]-p[i][0],q[1]-p[i][1])/24,0)});
 }
 assert.deepEqual([routes,doors],[20,20]);console.log(JSON.stringify({sites:entries.length,oldAnchors:233,actualPaths:routes,actualDoors:doors,sample:captions[0],formalRegistrations:0}));
});
test('stale or changed physical door, lost authority, and unavailable foot all reject without fallback',()=>{
 const e=verifiedExpansionDestinations(args)[0],t=map.at(...e.near),lot=t.lots[0];assert.ok(e.point());
 lot.closed=true;assert.equal(e.point(),null);delete lot.closed;
 const token=t.districtSettlement;t.districtSettlement={...token,rightsAssigned:true};assert.equal(e.point(),null);t.districtSettlement=token;
 const unavailable=verifiedExpansionDestinations({...args,walkable:()=>false})[0];assert.equal(unavailable.point(),null);
 const replaced=verifiedExpansionDestinations({...args,getMap:()=>({at:(x,y)=>map.at(x,y),venues:new Map()})})[0];assert.equal(replaced.point(),null);
 assert.ok(e.point());
});
