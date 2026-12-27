import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {region,simulate,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {roadPreservedHousingSites,roadPreservedHousingTile} from '../../site/city2d-district-infill.js';
import {onRoad,pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {blocker} from '../../site/city2d-geometry.js';
import {residentialCapacity,residentialUnits} from '../../site/city2d-residential-units.js';
import {wards,apartment} from '../../site/city2d-atlas.js';
const baseline=process.env.BASELINE_SITE;
const B=(name)=>import(pathToFileURL(resolve(baseline,name)));
async function referenceMap(){
 // The survey mode retains roads and parcel geometry while omitting all unbuilt infill.
 if(!baseline)return expand(region(simulate(0)),0,()=>{},true);
 const {expand:baseExpand}=await B('city2d-roam.js');
 const {region:baseRegion,simulate:baseSimulate}=await B('city2d-region.js');
 return baseExpand(baseRegion(baseSimulate(0)),0,()=>{});
}
const center=(i,j)=>[i*840+420,originY(j)+220];
const roadShape=t=>[t.key,t.x,t.y,t.dy,t.rural,t.wilderness,t.zone,t.roadTier,t.network,t.fourLane,t.avenue,t.busCourt,t.landscape,typeof t.streetSection,t.roadWorks,t.scenery,t.streetLights];
const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
test('40 surveyed-road accessible low-rise districts, 160 actual map residences, untouched roads and zero registered rooms',async()=>{
 const base=await referenceMap(),map=expand(region(simulate(0)),0,()=>{});
 const sites=roadPreservedHousingSites(),ids=new Set(),rows=[],oldIds=new Set();let roadSamples=0,walkSamples=0,m2=0,levels=0;
 for(let i=0;i<wards.length;i++){const a=apartment(i);if(a?.id)oldIds.add(a.id)}
 for(const p of sites)for(let k=0;k<4;k++){
  const point=center(p.i+k%2,p.j+Math.floor(k/2)),before=base.at(...point),after=map.at(...point);
  assert.ok(after.roadPreservedHousing,JSON.stringify({district:p.district,k}));
  assert.deepEqual(roadShape(after),roadShape(before));assert.deepEqual(after.plotIds,before.plotIds);
  assert.equal(after.roadPreservedHousing.rightsAssigned,false);
  const built=after.lots.filter(l=>l.use);assert.equal(built.length,1);
  const [l]=built;assert.ok(!ids.has(l.plotId)&&!oldIds.has(l.plotId));ids.add(l.plotId);
  assert.equal(l.units,0);assert.equal(residentialCapacity(l),0);assert.equal([...residentialUnits(l)].length,0);
  const d=after.stops[l.plotId],a=d.slice(0,2),b=l.verifiedApproach;
  assert.equal(map.venues.get(l.plotId),l);assert.equal(map.at(...a),after);
  assert.ok(!blocker('street',...a,map,true));assert.ok(blocker('street',after.x+l.u,after.y+l.v-l.footprint/2,map,true));
  assert.ok(!onRoad(after,...a)&&!onRoad(after,...b));
  const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/2));
  for(let i=0;i<=n;i++){const q=a.map((v,j)=>v+(b[j]-v)*i/n);assert.ok(!blocker('street',...q,map,true));assert.notEqual(pedestrianRoadPlace(after,...q),'road');walkSamples++}
  const box=after.boxes.find(r=>r[0]===l.u-l.w/2-9&&r[1]===l.v-l.footprint);
  assert.ok(box);for(const tree of before.trees){const rect=[tree[0]-11,tree[1]-12,22,16];if(!overlap(rect,box))assert.ok(after.trees.some(t=>JSON.stringify(t)===JSON.stringify(tree)))}
  for(const [id,stop] of Object.entries(before.stops))assert.deepEqual(after.stops[id],stop);
  for(let x=0;x<840;x+=12)for(let y=0;y<560+before.dy;y+=12){
   const q=[before.x+x,before.y+y];assert.equal(onRoad(after,...q),onRoad(before,...q));assert.equal(pedestrianRoadPlace(after,...q),pedestrianRoadPlace(before,...q));roadSamples++;
  }
  m2+=l.w*l.footprint/576;levels+=l.levels;
  rows.push({district:p.district,plotId:l.plotId,entry:a,approach:b,levels:l.levels,widthM:l.w/24,depthM:l.footprint/24});
  // Fails closed for newly occupied parcels or non-target route geometry.
  const clash={...before,lots:before.lots.map((l,j)=>j?l:{...l,use:'retail'})};assert.equal(roadPreservedHousingTile(clash,p,k,base),null);
 }
 assert.equal(ids.size,160);assert.equal(new Set(rows.map(r=>r.district)).size,40);
 const first=rows[0],old=map.at(...first.entry);for(let i=0;i<300;i++)map.at(first.entry[0]+840*(i+1),first.entry[1]+720*2);
 const fresh=map.at(...first.entry);assert.notEqual(fresh,old);assert.deepEqual(fresh.stops[first.plotId],old.stops[first.plotId]);assert.equal(map.venues.get(first.plotId)?.units,0);
 const proof={buildings:ids.size,sites:sites.length,registeredUnits:0,oldDoorCatalogSize:oldIds.size,roadSamples,walkSamples,physicalFootprintM2:m2,physicalStoreys:levels,cacheRecreated:true,formalWrites:0,rows};
 const recorded=JSON.parse(readFileSync(new URL('world63-road-preserved-housing-proof-R538.json',import.meta.url),'utf8'));
 assert.deepEqual(proof,recorded);
 if(process.env.HOUSING_MAP_PROOF)writeFileSync(process.env.HOUSING_MAP_PROOF,JSON.stringify(proof));
 console.log(JSON.stringify({...proof,rows:undefined}));
});
