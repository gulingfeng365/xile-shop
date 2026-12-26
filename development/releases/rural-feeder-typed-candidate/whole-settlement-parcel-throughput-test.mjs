import {expand} from "./.r600-packed/site/city2d-roam.js";
import {region,simulate,width,originY,column,row} from "./.r600-packed/site/city2d-region.js";
import {villages,wards,areaAt,apartment} from "./.r600-packed/site/city2d-atlas.js";
import {residentialUnits,residentialCapacity} from "./.r600-packed/site/city2d-residential-units.js";
import {blocker} from "./.r600-packed/site/city2d-geometry.js";
import {driveSurface} from "./.r600-packed/site/city2d-drive-ground.js";
import {pedestrianRoadPlace} from "./.r600-packed/site/city2d-streets.js";
import {districtAtKm} from "./development/society/world63-pop-district-place-survey.mjs";
import {project,roadTier,inland} from "./.r600-packed/site/city2d-nation.js";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync} from "node:fs";
const design=JSON.parse(readFileSync("design/world/settlements.json")), kinds=new Map(design.map(x=>[x.id,x.kind])), polygons=JSON.parse(readFileSync("design/world/settlement-footprints.geojson")).features;
const groups=new Map();for(const f of polygons){const g=f.geometry,parts=g.type==="Polygon"?[g.coordinates]:g.coordinates,all=parts.flat(2),bb=[Math.min(...all.map(p=>p[0])),Math.min(...all.map(p=>p[1])),Math.max(...all.map(p=>p[0])),Math.max(...all.map(p=>p[1]))];const row={id:f.id,kind:kinds.get(f.id),parts,bb};const d=f.properties.districtId; if(!groups.has(d))groups.set(d,[]);groups.get(d).push(row)}
function inside(r,[x,y]){let v=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[j],[u,w]=r[i];if(a===u&&b===w)continue;if(Math.abs((x-a)*(w-b)-(y-b)*(u-a))<1e-9&&x>=Math.min(a,u)-1e-9&&x<=Math.max(a,u)+1e-9&&y>=Math.min(b,w)-1e-9&&y<=Math.max(b,w)+1e-9)return null;if((b>y)!==(w>y)&&x<(u-a)*(y-b)/(w-b)+a)v=!v}return v}
function classification(district,point){const found=[];for(const f of groups.get(district)??[]){const [a,b,u,v]=f.bb,[x,y]=point;if(x<a||y<b||x>u||y>v)continue;for(const p of f.parts){const outer=inside(p[0],point);if(outer===null)return {kind:"unclassified",reason:"boundary"};if(!outer)continue;const holes=p.slice(1).map(r=>inside(r,point));if(holes.includes(null))return {kind:"unclassified",reason:"boundary"};if(holes.includes(true))continue;found.push(f);break}}return found.length===1?{kind:found[0].kind,id:found[0].id}:{kind:"unclassified",reason:found.length?"overlap":"outside-footprint"}}

import assert from 'node:assert/strict';
import {surveyRuralConnectedParcels} from './.r600-packed/site/city2d-rural-parcel-survey-test.js';
const a=JSON.parse(readFileSync('.r595-packed/next-5km-batch00.json')),b=JSON.parse(readFileSync('.r595-packed/next-5km-batch01.json')),sources=[...a.found,...b.found],by=new Map(design.map(x=>[x.id,x])),selected=[];
for(const k of ['village','hamlet','dispersed']){const rows=sources.filter(s=>s.spec.kind===k).sort((a,b)=>by.get(a.spec.source).areaKm2-by.get(b.spec.source).areaKm2);assert.ok(rows.length>=2);selected.push(rows[0],rows.at(-1))}
const m=expand(region(simulate(0)),0,()=>{}),within=(p,s)=>districtAtKm(p)===s.district&&classification(s.district,p).id===s.source,data=[],start=performance.now();let homes=new Set(),roadCells=0,beds=0,rooms=0;
for(const q of selected){const t0=performance.now(),r=surveyRuralConnectedParcels(m,q.spec,q.proof,within,{maxCells:1600});assert.ok(r,q.spec.source);for(const p of r.parcels)for(const h of p.receipts){assert.ok(!homes.has(h.home));homes.add(h.home);beds+=h.actualBedPlaces;rooms+=h.actualRooms;}
roadCells+=r.connectedCells;let row={source:q.spec.source,kind:q.spec.kind,designAreaKm2:by.get(q.spec.source).areaKm2,designModelUnits:by.get(q.spec.source).requiredUnits,connectedCells:r.connectedCells,parcelCells:r.parcelCells,roadRejects:r.roadRejects,emptyRejects:r.emptyRejects,truncated:r.truncated,homes:r.parcels.flatMap(p=>p.receipts).length,actualBeds:r.parcels.flatMap(p=>p.receipts).reduce((n,x)=>n+x.actualBedPlaces,0),actualRooms:r.parcels.flatMap(p=>p.receipts).reduce((n,x)=>n+x.actualRooms,0),ms:Math.round(performance.now()-t0)};data.push({summary:row,proof:r});console.log('ACTUAL PARCEL SURVEY',JSON.stringify(row))}
const out={actualMeasuredSettlements:data.length,verifiedRoadCells:roadCells,uniquePhysicalHomes:homes.size,beds,rooms,measuredMs:Math.round(performance.now()-start),approxMeasuredHomesPerHour:Math.round(homes.size/(performance.now()-start)*3600000),data,formalWrites:0,runtimeScope:'isolated actual map, not registered or mounted'};if(process.env.OUT)writeFileSync(process.env.OUT,JSON.stringify(out));console.log(JSON.stringify({...out,data:out.data.map(x=>x.summary)}));