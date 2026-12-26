import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
const [site,market,output]=process.argv.slice(2);const B=name=>import(pathToFileURL(resolve(site,name)));
const {region,simulate,originY}=await B('city2d-region.js'),{expand}=await B('city2d-roam.js'),{wards,apartment}=await B('city2d-atlas.js'),{dwellingFloors,residentialCapacity,residentialUnits}=await B('city2d-residential-units.js'),{onRoad,pedestrianRoadPlace}=await B('city2d-streets.js'),{blocker}=await B('city2d-geometry.js'),{project}=await B('city2d-nation.js'),{districtAtKm}=await B('city2d-district-infill-geography.js'),{districtInfillSites}=await B('city2d-district-infill-manifest.js');
const text=readFileSync(market,'utf8'),floors=text.match(/const floors='([14]+)';/)?.[1];
if(!floors||floors.length!==wards.length||wards.length!==1890)throw Error('exact formal listing floor catalogue required');
const map=expand(region(simulate(0)),0,()=>{}),rows=[],extra=[],seen=new Set(),start=performance.now();
const at=(i,j)=>map.at(i*840+420,originY(j)+220);
const clear=(x,y)=>!blocker('street',x,y,map,true)&&!onRoad(map.at(x,y),x,y)&&pedestrianRoadPlace(map.at(x,y),x,y)!=='road';
const roadApproach=(point)=>{
 if(!clear(...point))return {distanceM:null,path:null};
 for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]])for(let dist=0;dist<=240;dist+=3){
  const x=point[0]+dx*dist,y=point[1]+dy*dist;if(!clear(x,y))break;
  if(onRoad(map.at(x+dx*18,y+dy*18),x+dx*18,y+dy*18))return {distanceM:dist/24,path:[[...point],[x,y]]};
 }
 return {distanceM:null,path:null};
};
for(let unit=0;unit<wards.length;unit++){
 const a=apartment(unit),t=at(a.i,a.j),l=t?.lots?.find(l=>l.plotId===a.id),stop=t?.stops?.[a.id],floor=Number(floors[unit]),room=floor+'01',home=a.id+'#'+room;
 if(seen.has(a.id))throw Error('duplicate formal listing door');seen.add(a.id);
 const valid=!!(l&&l.use==='residential'&&stop),capacity=valid?residentialCapacity(l):0,units=valid?[...residentialUnits(l)]:[],listed=units.some(x=>x.home===home);
 const p=valid?stop.slice(0,2):null,district=districtAtKm(project(...(p??[a.i*840+420,originY(a.j)+220])));
 const approach=p?roadApproach(p):{distanceM:null,path:null};
 rows.push({unit,city:a.city,district,door:a.id,home,floor,room,actualBuilding:valid,actualListedRoom:listed,actualDoor:p,physicalLevels:l?.levels??l?.tower?.floors??null,physicalDwellingFloors:valid?dwellingFloors(l).length:0,physicalCatalogueRoomCapacity:capacity,roadShoulderDistanceM:approach.distanceM,walkToRoadShoulderVerified:approach.path!==null,formalMarketUnitPerBuilding:1});
}
for(const s of districtInfillSites)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
 const t=at(s.i+dx,s.j+dy);for(const l of t?.lots??[])if(l.use==='residential'&&l.districtSettlement===s.source){const p=t.stops[l.plotId]?.slice(0,2);extra.push({district:s.district,door:l.plotId,levels:l.levels,geometryRoomCapacity:residentialCapacity(l),registered:false,doorClear:!!p&&clear(...p)});}
}
const stat={formalMarketCatalogue:rows.length,actualBuildings:rows.filter(r=>r.actualBuilding).length,actualListedRooms:rows.filter(r=>r.actualListedRoom).length,physicalModelRoomCapacity:rows.reduce((n,r)=>n+r.physicalCatalogueRoomCapacity,0),physicalDwellingFloors:rows.reduce((n,r)=>n+r.physicalDwellingFloors,0),actualRoadShoulder:rows.filter(r=>r.walkToRoadShoulderVerified).length,unverifiedRoadShoulder:rows.filter(r=>!r.walkToRoadShoulderVerified).length,marketDistricts:new Set(rows.map(r=>r.district)).size,additionalMapModels:extra.length,additionalMapRegisteredCapacity:extra.reduce((n,r)=>n+r.geometryRoomCapacity,0),additionalDoorClear:extra.filter(r=>r.doorClear).length,formalOccupancyKnown:false,elapsedMs:Math.round(performance.now()-start),dataWrites:0};
const result={definition:'actual-world63-housing-map-and-market-catalogue-verification-v1',stat,rows,additionalMapModels:extra,marketSourceHash:createHash('sha256').update(text).digest('hex'),limits:'Physical catalogue rooms are not legal market listings or current vacancies. One specifically listed unit per atlas building. Added infill buildings have registered units zero. Straight shoulder approach failure is not proof inaccessible by another route.'};
writeFileSync(output,JSON.stringify(result));console.log(JSON.stringify(stat));
