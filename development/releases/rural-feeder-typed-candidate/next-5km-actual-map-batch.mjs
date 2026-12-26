import {expand} from "./site/city2d-roam.js";
import {region,simulate,width,originY,column,row} from "./site/city2d-region.js";
import {villages,wards,areaAt,apartment} from "./site/city2d-atlas.js";
import {residentialUnits,residentialCapacity} from "./site/city2d-residential-units.js";
import {blocker} from "./site/city2d-geometry.js";
import {driveSurface} from "./site/city2d-drive-ground.js";
import {pedestrianRoadPlace} from "./site/city2d-streets.js";
import {districtAtKm} from "./development/society/world63-pop-district-place-survey.mjs";
import {project,roadTier,inland} from "./site/city2d-nation.js";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync} from "node:fs";
const design=JSON.parse(readFileSync("design/world/settlements.json")), kinds=new Map(design.map(x=>[x.id,x.kind])), polygons=JSON.parse(readFileSync("design/world/settlement-footprints.geojson")).features;
const groups=new Map();for(const f of polygons){const g=f.geometry,parts=g.type==="Polygon"?[g.coordinates]:g.coordinates,all=parts.flat(2),bb=[Math.min(...all.map(p=>p[0])),Math.min(...all.map(p=>p[1])),Math.max(...all.map(p=>p[0])),Math.max(...all.map(p=>p[1]))];const row={id:f.id,kind:kinds.get(f.id),parts,bb};const d=f.properties.districtId; if(!groups.has(d))groups.set(d,[]);groups.get(d).push(row)}
function inside(r,[x,y]){let v=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[j],[u,w]=r[i];if(a===u&&b===w)continue;if(Math.abs((x-a)*(w-b)-(y-b)*(u-a))<1e-9&&x>=Math.min(a,u)-1e-9&&x<=Math.max(a,u)+1e-9&&y>=Math.min(b,w)-1e-9&&y<=Math.max(b,w)+1e-9)return null;if((b>y)!==(w>y)&&x<(u-a)*(y-b)/(w-b)+a)v=!v}return v}
function classification(district,point){const found=[];for(const f of groups.get(district)??[]){const [a,b,u,v]=f.bb,[x,y]=point;if(x<a||y<b||x>u||y>v)continue;for(const p of f.parts){const outer=inside(p[0],point);if(outer===null)return {kind:"unclassified",reason:"boundary"};if(!outer)continue;const holes=p.slice(1).map(r=>inside(r,point));if(holes.includes(null))return {kind:"unclassified",reason:"boundary"};if(holes.includes(true))continue;found.push(f);break}}return found.length===1?{kind:found[0].kind,id:found[0].id}:{kind:"unclassified",reason:found.length?"overlap":"outside-footprint"}}
const rows=[],stats={};

import assert from 'node:assert/strict';
import {certifyRuralFeeder,candidateFeederHouse} from './site/city2d-rural-feeder.js';
import {ruralHousingProfiles} from './site/city2d-rural-housing.js';
import {ruralInteriorPlan} from './site/city2d-rural-interior.js';
import {ruralHousingSites} from './site/city2d-rural-housing-manifest.js';
import {ruralFeederSites} from './site/city2d-rural-feeder-manifest.js';
const m=expand(region(simulate(0)),0,()=>{}),links=JSON.parse(readFileSync('design/world/rural-links.json')),byDesign=new Map(design.map(q=>[q.id,q])),oldKeys=new Set([...ruralHousingSites.map(q=>q.key),...ruralFeederSites.map(q=>q.proof.path[0].key)]);
const sources=[];
for(const l of links){const a=byDesign.get(l.origin);if(!['village','hamlet','dispersed'].includes(a?.kind)||roadTier(...a.center)>=0)continue;let travelled=0,hit;for(let i=1;i<l.path.length&&travelled<5;i++){const p=l.path[i-1],q=l.path[i],dist=Math.hypot(p[0]-q[0],p[1]-q[1]),n=Math.ceil(dist/.02);for(let j=1;j<=n;j++){const r=[p[0]+(q[0]-p[0])*j/n,p[1]+(q[1]-p[1])*j/n],km=travelled+dist*j/n;if(km>5)break;if(roadTier(...r)===0){hit={point:r,km,path:[...l.path.slice(0,i),r]};break}}if(hit)break;travelled+=dist}if(hit&&hit.km>1)sources.push({a,link:l.id,...hit})}
sources.sort((a,b)=>a.km-b.km);assert.ok(sources.length>0); const totalPotential=sources.length;const from=Number(process.env.FROM||0),limit=Number(process.env.LIMIT||50);if(!Number.isSafeInteger(from)||from<0||!Number.isSafeInteger(limit)||limit<1||limit>250)throw Error('bounded batch');
const pointWithin=(p,s)=>districtAtKm(p)===s.district&&classification(s.district,p).id===s.source;
const found=[],profiles=new Map(),foundKinds=new Set(),seen=new Set();let tested=0,pathPass=0;
for(const q of sources.slice(from,from+limit)){
 const d=q.a,spec={source:d.id,kind:d.kind,district:d.districtId,name:d.name,link:q.link,path:q.path};
 tested++;const proof=certifyRuralFeeder(m,spec,pointWithin);if(!proof||oldKeys.has(proof.path[0].key)||seen.has(proof.path[0].key))continue;pathPass++;
 const original=m.at(...proof.path[0].point);const preferred=['compact','family','spacious'].sort((a,b)=>(profiles.get(a)??0)-(profiles.get(b)??0));
 let result=null,profile;for(const p of preferred){const candidate=candidateFeederHouse(m,{...spec,profile:p},proof,pointWithin);if(candidate){result=candidate;profile=p;break}}
 if(!result)continue;const {tile}=result;assert.ok(original.lots.every(l=>!l.use));assert.ok(original.roadTier!==0);assert.equal(tile.roadTier,0);
 assert.equal(tile.ruralHousingCandidate.rightsAssigned,false);assert.deepEqual(tile.streetLights,original.streetLights);assert.deepEqual(tile.network,original.network);
 for(const r of tile.ruralHousingCandidate.receipts){
  assert.equal(r.profile,profile);const p=ruralHousingProfiles[profile];assert.equal(r.footprintM2,p.w*p.depth/576);assert.equal(r.room,'101');assert.equal(r.storeys,p.levels);assert.equal(r.grossAreaM2,r.footprintM2*p.levels);assert.equal(r.oneHouseholdAllFloors,true);const l=tile.lots.find(q=>q.plotId===r.door),plans=l.ruralHouseholdFloors.map(f=>ruralInteriorPlan(l,f));assert.ok(plans.every(p=>p&&Object.values(p.stops).every(s=>p.canWalk(...s.slice(0,2)))));assert.equal(r.actualBedPlaces,plans.reduce((n,p)=>n+p.sleepingCapacity,0));assert.equal(r.actualRooms,plans.reduce((n,p)=>n+p.roomCount,0));assert.equal(l.ruralCapacityPendingInteriorVerification,false);
  assert.ok(pointWithin(project(...r.doorPoint),spec)&&pointWithin(project(...r.landing),spec));
 }
 assert.equal(candidateFeederHouse(m,{...spec,profile:'not-real'},proof,pointWithin),null);
 const forged={...proof,path:[...proof.path]};forged.path[0]={...forged.path[0],point:[forged.path[0].point[0]+1,forged.path[0].point[1]]};assert.equal(candidateFeederHouse(m,{...spec,profile},forged,pointWithin),null);
 assert.equal(certifyRuralFeeder(m,{...spec,kind:'main'},pointWithin),null);
 assert.equal(certifyRuralFeeder(m,spec,()=>false),null);
 found.push({spec:{...spec,profile},proof,receipts:tile.ruralHousingCandidate.receipts});profiles.set(profile,(profiles.get(profile)??0)+tile.ruralHousingCandidate.receipts.length);foundKinds.add(spec.kind);seen.add(proof.path[0].key);
}
const out={totalPotential,from,limit,tested,pathPass,found,profileCounts:Object.fromEntries(profiles),kindCounts:found.reduce((o,x)=>(o[x.spec.kind]=(o[x.spec.kind]??0)+x.receipts.length,o),{}),roadM:found.reduce((n,x)=>n+x.proof.roadM,0),homes:found.reduce((n,x)=>n+x.receipts.length,0),bedPlaces:found.flatMap(x=>x.receipts).reduce((n,r)=>n+r.actualBedPlaces,0),rooms:found.flatMap(x=>x.receipts).reduce((n,r)=>n+r.actualRooms,0),grossM2:found.flatMap(x=>x.receipts).reduce((n,r)=>n+r.grossAreaM2,0),formalWrites:0};
if(process.env.OUT)writeFileSync(process.env.OUT,JSON.stringify(out));console.log(JSON.stringify({...out,found:out.found.slice(0,1)}));assert.ok(tested<=limit);assert.ok(out.roadM>=0);assert.ok(found.length<=tested)
