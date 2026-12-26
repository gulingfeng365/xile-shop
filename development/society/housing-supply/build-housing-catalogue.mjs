import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
const [site,mapProof,planProof,out]=process.argv.slice(2);const read=p=>JSON.parse(readFileSync(p,'utf8')),sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const {cityNames}=await import(pathToFileURL(resolve(site,'city2d-cities.js'))),{seats}=await import(pathToFileURL(resolve(site,'city2d-nation-data.js')));
const map=read(mapProof),p=read(planProof),scope=p.admitted600k;
if(cityNames.length!==63||seats.length!==63||map.stat.formalMarketCatalogue!==1890||map.stat.actualListedRooms!==1890||map.stat.actualRoadShoulder!==1890||map.stat.physicalModelRoomCapacity!==30544||scope.stat.populationInScope!==600000||scope.stat.historicalHouseholds!==317487||scope.records.length!==296)throw Error('exact verified city/stock/planning prerequisites');
const index=id=>{const candidates=seats.map((s,i)=>[s.id,i]).filter(([s])=>id===s||id.startsWith(s+'-')).sort((a,b)=>b[0].length-a[0].length);if(!candidates.length)throw Error('unmapped district '+id);return candidates[0][1]};
const cities=cityNames.map((name,city)=>({city,name,seat:seats[city].id,listings:[],physicalModelRooms:0,physicalDwellingFloors:0,roadVerifiedListings:0,mapOnlyResidenceBuildings:0,planningPeople:0,planningHouseholds:0,planningDistricts:[]}));
for(const x of map.rows){
 if(!x.actualListedRoom||!x.walkToRoadShoulderVerified||index(x.district)!==x.city||!/^road-\d+$/.test(x.door))throw Error('formal listing/map district mismatch');
 const c=cities[x.city];c.listings.push([x.unit,Number(x.door.slice(5)),x.floor]);c.physicalModelRooms+=x.physicalCatalogueRoomCapacity;c.physicalDwellingFloors+=x.physicalDwellingFloors;c.roadVerifiedListings++;
}
for(const x of map.additionalMapModels){if(x.registered!==false||x.geometryRoomCapacity!==0)throw Error('infill not registered');cities[index(x.district)].mapOnlyResidenceBuildings++;}
for(const d of scope.records){const c=cities[index(d.district)];c.planningPeople+=d.people;c.planningHouseholds+=d.households;c.planningDistricts.push([d.district,d.people,d.households]);}
const sum=(k)=>cities.reduce((n,c)=>n+c[k],0);
if(cities.some(c=>c.listings.length!==30)||new Set(cities.flatMap(c=>c.listings.map(x=>x[0]))).size!==1890||sum('physicalModelRooms')!==30544||sum('physicalDwellingFloors')!==7636||sum('mapOnlyResidenceBuildings')!==2097||sum('planningPeople')!==600000||sum('planningHouseholds')!==317487||cities.reduce((n,c)=>n+c.planningDistricts.length,0)!==296)throw Error('city capacity and population conservation');
const q={definition:'world63-formal-housing-supply-catalogue-v1',mapBaseline:'R539 static audited map; does not include unactivated #705 or #721',mapProofSha:sha(mapProof),planProofSha:sha(planProof),planningRangeHash:'12f1c79176423a8874467a3c2aa4b134a796c443cf9e6902801dc36e01dbb116',planningAllocationHash:scope.selectionHash,scopePopulation:600000,scopeHistoricalHouseholds:317487,cities};
writeFileSync(out,JSON.stringify(q));console.log(JSON.stringify({cities:cities.length,listings:1890,physicalRooms:sum('physicalModelRooms'),mapOnlyHomes:sum('mapOnlyResidenceBuildings'),planningPeople:sum('planningPeople'),planningHouseholds:sum('planningHouseholds'),catalogueSha:sha(out)}));
