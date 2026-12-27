// Source-only exact route overlay composer. No production client or deployment.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
const hash=v=>createHash('sha256').update(v).digest('hex');
const fail=m=>{throw Error(m)};
const pins={
  "map": "87cd9f61e454921f0b628b728e390dd870db51a58bf553b6a66bea9fc55346b7",
  "html": "d5c413e417852911808efd0c85f2de8cf5723261c28f6f0c388169310b40f58d",
  "cross": "de2a05abc5e0362a05bd812af75e515e05f58e2612e6287bde37eb047129b3c8",
  "topology": "93db8505b003a77278fa1d7bdb348901b30840ea8f11d1bf3e6abfbb62042a94",
  "topologyLength": 9211,
  "dependencies": {
    "/city2d-grid.js": "cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e",
    "/city2d-city-bus-regional-gap.js": "e98ab09d85a24a30c98680e433cc9e5c3704d6ffd16b5aec895012cbd2ed3af0",
    "/city2d-apricot-lines.js": "b0b4425369f5fd65138883c1338370b05b89233a639abc10e7341eb9bd822cb4",
    "/city2d-apricot-short-bus.js": "390e27559e11a6ec860472cab97cc95f9e805b03e5e587b042a6b77fa1f9581a",
    "/city2d-regional-bus.js": "fa7f337c3fb0f18d4d85def2c40c209d7ef71ca5ffcd77059ef6b92fe2ec72df",
    "/city2d-northeast-civic-bus-specs.js": "8f96f1410288556463e7395cf830c760ba445fa5f823a9b51af59fd0a4f2df9a",
    "/city2d-city-bus-southwest.js": "5d1c837f1ab0aabef768b4c614812e024de99e40dc88164f6e590c7d133128e8",
    "/city2d-city-bus-south.js": "25d9dd758aea03de2912f8bf0ca6cf43cc7c9410c13d1debb269ff2dfac7998e",
    "/city2d-city-bus-west.js": "34d96ca1f885466bcde3a837b3d73a4192ac6a16e9337eb7db52e0fb7cfd116e",
    "/city2d-apricot-civic-bus.js": "7ee2b12b739bd9a4b2d0167036c88b109a2afd8a82614c8443035edf6bbcebfa",
    "/city2d-interlined-bus.js": "0204f98690842c1a1357d4a8543e56b1c1052af54d9925d0a119112359cdad4e",
    "/city2d-physical-bus.js": "b2f26be5b1f234b571262f97cd8e104be6f226a3f4ce1b9951c69ede3db41ec4",
    "/city2d-federal-bus.js": "6beece9c1124d1127db12da9aa6df00c12968a99268efc50d0250b0bc1bf45da",
    "/city2d-campus-federal-bus.js": "e0aae19b3e1847ba3e47d213a596c85ace157d20c7e39d4893d7a7c76fcdfd2a",
    "/city2d-xuelin-bus.js": "19849a3da79f20b2f33afd4ec15bbe51bed2d33313008b1b9f12ea8c01ab5af7",
    "/city2d-cities.js": "ce24498a40079708772395d79d0be664a1229033e20a5ac14d19a71049be1e6e",
    "/city2d-transit.js": "f2509c4a0900493871e7637f4f37f6e0a9e40ed751e5c75eb5cdc40775cc083e",
    "/city2d-region.js": "6dfc706caa897f5b9edd3881269f9f60415511575007fc70262d7f229e842174",
    "/city2d-crosstown-survey.js": "068132a0a1f302b4496e713985d4150cb5403a2bdb7cc1e90b19e3b82c5b1714",
    "/city2d-through-service.js": "ead7b6f5721dc0064135e790c7cfbb8e6fa5f133b761ed93d59a8f3bff9972fc"
  }
};
const mapHunks=[
  {
    "before": "   const entry=installSilverMetro2Entrance(world,transportStops.get('银杏路'),(u,v)=>walkable(u,v,0));",
    "after": "   const entry=installSilverMetro2Entrance(world,routeStop('银杏路'),(u,v)=>walkable(u,v,0));"
  },
  {
    "before": "    transportStops.get(l.hub)?.i===column(x)&&transportStops.get(l.hub)?.j===row(y));",
    "after": "    routeStop(l.hub)?.i===column(x)&&routeStop(l.hub)?.j===row(y));"
  },
  {
    "before": "   const line=cityBuses.numbers.get(original.city+'|'+original.number);",
    "after": "   const line=cityBusNumberEntry(original.city,original.number);"
  },
  {
    "before": "   const leg=line.legs[0],point=transitPlatformPoint(transportStops.get(line.hub),'公交');",
    "after": "   const leg=line.legs[0],point=transitPlatformPoint(routeStop(line.hub),'公交');"
  },
  {
    "before": "   const station=transportStops.get(leg.from),point=transitPlatformPoint(station,'公交');",
    "after": "   const station=routeStop(leg.from),point=transitPlatformPoint(station,'公交');"
  },
  {
    "before": "    const station=transportStops.get(bus.nextStop);",
    "after": "    const station=routeStop(bus.nextStop);"
  },
  {
    "before": "  const station=arrival&&transportStops.get(arrival.to);",
    "after": "  const station=arrival&&routeStop(arrival.to);"
  },
  {
    "before": "    autoTrip?.state==='metro-platform'&&!path.length&&arrivedAtTransitPlatform(transportStops.get(autoTrip.from),'地铁');",
    "after": "    autoTrip?.state==='metro-platform'&&!path.length&&arrivedAtTransitPlatform(routeStop(autoTrip.from),'地铁');"
  },
  {
    "before": "  saveBusQueue(()=>sessionStorage,visualScope,pose,waiting?autoTrip:null,waiting?busWait:null,waiting&&running,(a,b)=>sameRun(cityBuses,a,b));",
    "after": "  saveBusQueue(()=>sessionStorage,visualScope,pose,waiting?autoTrip:null,waiting?busWait:null,waiting&&running,(a,b)=>sameRun(scopedCityBusBook([a,b]),a,b));"
  },
  {
    "before": "  const point=transitPlatformPoint(transportStops.get(arrival.to),arrival.mode);",
    "after": "  const point=transitPlatformPoint(routeStop(arrival.to),arrival.mode);"
  },
  {
    "before": "      arrivedAtTransitPlatform(transportStops.get(wait.from),'地铁')){",
    "after": "      arrivedAtTransitPlatform(routeStop(wait.from),'地铁')){"
  },
  {
    "before": "  const queued=takeBusQueue(()=>sessionStorage,visualScope,pose,(a,b)=>sameRun(cityBuses,a,b));",
    "after": "  const queued=takeBusQueue(()=>sessionStorage,visualScope,pose,(a,b)=>sameRun(scopedCityBusBook([a,b]),a,b));"
  },
  {
    "before": " return cityBuses.byKey.get(line.route)?.name??line.label??line.name",
    "after": " return cityBusEntry(line.route)?.name??line.label??line.name"
  },
  {
    "before": " const entry=cityBuses.byKey.get(leg.line.route);",
    "after": " const entry=cityBusEntry(leg.line.route);"
  },
  {
    "before": " return cityBuses.numbers.get(city+'|'+m[2])",
    "after": " return cityBusNumberEntry(city,m[2])"
  },
  {
    "before": " return federalServices().map(q=>transportStops.get(q.from)).filter(q=>q?.busCurb)",
    "after": " return federalServices().map(q=>routeStop(q.from)).filter(q=>q?.busCurb)"
  },
  {
    "before": "   const station=transportStops.get(from);",
    "after": "   const station=routeStop(from);"
  },
  {
    "before": " for(const bus of renderedBuses.values())plate(bus,cityBuses.byKey.get(bus.route)?.name.replace(' ','')??busSignText(bus,lines),false);",
    "after": " for(const bus of renderedBuses.values())plate(bus,cityBusEntry(bus.route)?.name.replace(' ','')??busSignText(bus,lines),false);"
  },
  {
    "before": " for(const [name,p] of stops)plate(p,name+(busTerminals.has(name)?' · 公交场站':metroReserves.has(name)?' · 地铁预留':cityBuses.hubs.has(name)?' · 首末站':''),true);",
    "after": " for(const [name,p] of stops)plate(p,name+(busTerminals.has(name)?' · 公交场站':metroReserves.has(name)?' · 地铁预留':cityBusHub(name)?' · 首末站':''),true);"
  },
  {
    "before": "  if(!stopsHere.has(leg.from))stopsHere.set(leg.from,arrivedAtTransitPlatform(transportStops.get(leg.from),'公交'));",
    "after": "  if(!stopsHere.has(leg.from))stopsHere.set(leg.from,arrivedAtTransitPlatform(routeStop(leg.from),'公交'));"
  },
  {
    "before": " const platforms=silverBusStops.map(n=>transitPlatformPoint(transportStops.get(n),'公交'));",
    "after": " const platforms=silverBusStops.map(n=>transitPlatformPoint(routeStop(n),'公交'));"
  },
  {
    "before": "  arrivedAtTransitPlatform(transportStops.get(queue.from),'公交')&&",
    "after": "  arrivedAtTransitPlatform(routeStop(queue.from),'公交')&&"
  },
  {
    "before": "   const groundContinuation=continueCityBus(silverRide,phase,previousApricot.owns(silverRide.key)?cityBusBook(previousLines):cityBuses.byKey.has(silverRide.key)?cityBuses:oldBusBook,silverTraffic,",
    "after": "   const groundContinuation=continueCityBus(silverRide,phase,previousApricot.owns(silverRide.key)?cityBusBook(previousLines):cityBusEntry(silverRide.key)?scopedCityBusBook([silverRide.key]):oldBusBook,silverTraffic,"
  },
  {
    "before": "   const standing=world63OwnerPlay&&silverRide.key===apricotBus.key?apricotSixPlatform(silverRide.to):transitPlatformPoint(transportStops.get(silverRide.to),'公交');",
    "after": "   const standing=world63OwnerPlay&&silverRide.key===apricotBus.key?apricotSixPlatform(silverRide.to):transitPlatformPoint(routeStop(silverRide.to),'公交');"
  },
  {
    "before": " if(!arrivedAtTransitPlatform(transportStops.get(leg.from),'公交')){",
    "after": " if(!arrivedAtTransitPlatform(routeStop(leg.from),'公交')){"
  },
  {
    "before": "   const leg=numberedService(raw),entry=cityBuses.byKey.get(raw.line.route);",
    "after": "   const leg=numberedService(raw),entry=cityBusEntry(raw.line.route);"
  },
  {
    "before": "   const stop=transportStops.get(leg.from);",
    "after": "   const stop=routeStop(leg.from);"
  },
  {
    "before": "   if(entry?.legs.length>2&&arrivedAtTransitPlatform(transportStops.get(leg.from),'公交')){",
    "after": "   if(entry?.legs.length>2&&arrivedAtTransitPlatform(routeStop(leg.from),'公交')){"
  },
  {
    "before": "   const entry=cityBuses.byKey.get(line.route);",
    "after": "   const entry=cityBusEntry(line.route);"
  },
  {
    "before": "  if(!line||silverRide||!arrivedAtTransitPlatform(transportStops.get(leg.from),'公交'))return false;",
    "after": "  if(!line||silverRide||!arrivedAtTransitPlatform(routeStop(leg.from),'公交'))return false;"
  },
  {
    "before": "function needsCurbApproach(leg,curb=transitPlatformPoint(transportStops.get(leg.from),'公交')){",
    "after": "function needsCurbApproach(leg,curb=transitPlatformPoint(routeStop(leg.from),'公交')){"
  },
  {
    "before": " const p=transitPlatformPoint(transportStops.get(leg.from),'公交');",
    "after": " const p=transitPlatformPoint(routeStop(leg.from),'公交');"
  },
  {
    "before": "    floorPoint:n=>transitPlatformPoint(transportStops.get(n),'公交'),",
    "after": "    floorPoint:n=>transitPlatformPoint(routeStop(n),'公交'),"
  },
  {
    "before": "   currentScope,floorPoint:n=>transitPlatformPoint(transportStops.get(n),'公交')??metroStreetGate(n),walk:walkingStationDistance,",
    "after": "   currentScope,floorPoint:n=>transitPlatformPoint(routeStop(n),'公交')??metroStreetGate(n),walk:walkingStationDistance,"
  },
  {
    "before": "  const station=transportStops.get(autoTrip.leg.from);",
    "after": "  const station=routeStop(autoTrip.leg.from);"
  },
  {
    "before": " floorPoint:(n,mode)=>mode==='地铁'?metroStreetGate(n):transitPlatformPoint(transportStops.get(n),'公交'),",
    "after": " floorPoint:(n,mode)=>mode==='地铁'?metroStreetGate(n):transitPlatformPoint(routeStop(n),'公交'),"
  },
  {
    "before": " const g=transitPlatformPoint(transportStops.get(name),'地铁');",
    "after": " const g=transitPlatformPoint(routeStop(name),'地铁');"
  },
  {
    "before": "  const ready=arrivedAtTransitPlatform(transportStops.get(trip.from),'地铁');",
    "after": "  const ready=arrivedAtTransitPlatform(routeStop(trip.from),'地铁');"
  },
  {
    "before": "   const platform=transitPlatformPoint(transportStops.get(upcoming.from),'公交');",
    "after": "   const platform=transitPlatformPoint(routeStop(upcoming.from),'公交');"
  },
  {
    "before": " const through=cross&&modes?.has('公交')&&canPlanAtFeet()&&throughTrip(cityBuses,silverService.services(),{x,y},destination,",
    "after": " const through=cross&&modes?.has('公交')&&canPlanAtFeet()&&throughCityTrip(silverService.services(),{x,y},destination,"
  },
  {
    "before": "  name=>transportStops.get(name),s=>transitPlatformPoint(s,'公交'),walkingStationDistance);",
    "after": "  name=>routeStop(name),s=>transitPlatformPoint(s,'公交'),walkingStationDistance);"
  },
  {
    "before": " const platform=n=>transitPlatformPoint(transportStops.get(n),'公交');",
    "after": " const platform=n=>transitPlatformPoint(routeStop(n),'公交');"
  },
  {
    "before": "   const steps=rideGroups(cityBuses,plan.legs).map(l=>l.line.mode==='地铁'?'步行到 '+l.from+' → 进站并步行到站台 → 等实车停稳开门，乘 '+l.line.label+' → 在 '+l.to+' 下车 → 从 A 口走出':'步行到 '+l.from+' → 等实车停稳开门，乘 '+(typeof busNumber==='function'?busNumber(l.line):l.line.label)+' → 在 '+l.to+' 下车');",
    "after": "   const steps=rideGroups(scopedCityBusBook(plan.legs),plan.legs).map(l=>l.line.mode==='地铁'?'步行到 '+l.from+' → 进站并步行到站台 → 等实车停稳开门，乘 '+l.line.label+' → 在 '+l.to+' 下车 → 从 A 口走出':'步行到 '+l.from+' → 等实车停稳开门，乘 '+(typeof busNumber==='function'?busNumber(l.line):l.line.label)+' → 在 '+l.to+' 下车');"
  },
  {
    "before": "  const station=transportStops.get(plan.from);",
    "after": "  const station=routeStop(plan.from);"
  },
  {
    "before": " busPlatform:name=>transitPlatformPoint(transportStops.get(name),'公交'),",
    "after": " busPlatform:name=>transitPlatformPoint(routeStop(name),'公交'),"
  },
  {
    "before": " tramPlatform:name=>transitPlatformPoint(transportStops.get(name),'有轨电车'),",
    "after": " tramPlatform:name=>transitPlatformPoint(routeStop(name),'有轨电车'),"
  },
  {
    "before": "     const platform=transitPlatformPoint(transportStops.get(name),mode);",
    "after": "     const platform=transitPlatformPoint(routeStop(name),mode);"
  },
  {
    "before": "  const q=transportStops.get(id),p=q&&transitPlatformPoint(q,'公交');",
    "after": "  const q=routeStop(id),p=q&&transitPlatformPoint(q,'公交');"
  },
  {
    "before": " const directory=regionalDirectory(cityBuses.list,name=>{",
    "after": " const directory=regionalDirectory(cityBusDirectory(),name=>{"
  },
  {
    "before": "  const station=transportStops.get(id);",
    "after": "  const station=routeStop(id);"
  },
  {
    "before": "import {crosstown} from './city2d-crosstown.js?v=w63owner2-r345';",
    "after": "import {lazyCrosstown} from './city2d-crosstown.js?v=w63owner2-r345-compact-route-v1';"
  },
  {
    "before": "const cross=world63OwnerPlay&&national?crosstown(oldBusBook,transportStops):null;\nconst cityBuses=cross?.book??oldBusBook;",
    "after": "const cross=world63OwnerPlay&&national?lazyCrosstown(oldBusBook,transportStops):null;\nfunction cityBusEntry(key){return cross?cross.entry(key):oldBusBook.byKey.get(key)}\nfunction cityBusNumberEntry(city,number){return cross?cross.number(city,number):oldBusBook.numbers.get(city+'|'+number)}\nfunction cityBusHub(name){return cross?cross.hub(name):oldBusBook.hubs.has(name)}\nfunction routeStop(name){return transportStops.has(name)?transportStops.get(name):cross?.station(name)}\nfunction scopedCityBusBook(legs){\n const byKey=new Map(),seen=new Set();\n for(const item of legs){\n  const key=typeof item==='string'?item:item?.line?.route;\n  const entry=cityBusEntry(key);\n  if(entry&&!seen.has(entry)){seen.add(entry);for(const leg of entry.legs)byKey.set(leg.key,entry)}\n }\n return {byKey}\n}\nfunction throughCityTrip(services,...args){return throughTrip(scopedCityBusBook(services),services,...args)}\nfunction cityBusDirectory(){\n if(cross)return {cities:cross.cities,forCity:cross.forCity};\n const groups=new Map();\n for(const source of oldBusBook.list){\n  const city=source.stops[0].city;\n  if(!groups.has(city))groups.set(city,[]);\n  groups.get(city).push(source)\n }\n return {cities:[...groups.keys()],forCity:city=>groups.get(city)??[]}\n}"
  },
  {
    "before": "function regionalDirectory(specs,choose){",
    "after": "function regionalDirectory(provider,choose){"
  },
  {
    "before": " const groups=new Map();\n for(const s of specs){\n  const id=s.stops[0].city;\n  if(!groups.has(id))groups.set(id,[]);\n  groups.get(id).push(s);\n }\n for(const id of [...groups.keys()].sort((a,b)=>a-b)){",
    "after": " const cities=provider.cities;\n for(const id of cities.slice().sort((a,b)=>a-b)){"
  },
  {
    "before": "  const lines=groups.get(Number(city.value))??[],pages=Math.max(1,Math.ceil(lines.length/6));",
    "after": "  const lines=provider.forCity(Number(city.value)),pages=Math.max(1,Math.ceil(lines.length/6));"
  },
  {
    "before": "  city.value=String(groups.has(id)?id:groups.keys().next().value);",
    "after": "  city.value=String(cities.includes(id)?id:cities[0]);"
  }
];
const routeAppend="\n/** City-scoped materialization. The original full builder remains available\n * for parity and existing clients. Never use compact rows as route/ground\n * proof: every dynamic API delegates to the original materialized adapter.\n */\nexport function lazyCrosstown(old,stations){\n if(!(stations instanceof Map)||!Array.isArray(old?.list))throw TypeError('invalid crosstown inputs');\n const groups=new Map(),rows=new Map(),stems=new Map(),sources=new Map(),materialized=new Map();\n const retainedKeys=new Map(),retainedHubs=new Set();\n for(const source of old.list){\n  const {city,number}=source,id=city+'|'+number;\n  if(sources.has(id))throw Error('duplicate city bus number '+id);\n  sources.set(id,source);\n  if(!groups.has(city))groups.set(city,[]);\n  groups.get(city).push(source);\n  if(!city&&(number===5||number>=7&&number<=13)){\n   for(const leg of source.legs)retainedKeys.set(leg.key,source);\n   retainedHubs.add(source.hub);continue\n  }\n  const [j,first,deltas]=survey[id]??[];\n  if(!Number.isSafeInteger(j)||!Number.isSafeInteger(first)||typeof deltas!=='string')throw Error('missing crosstown survey '+id);\n  let last=first;for(const v of deltas)last+=v.charCodeAt(0)-84;\n  const stem=source.hub.replace(/站$/u,'');\n  if(!rows.has(j))rows.set(j,[]);\n  rows.get(j).push({city,number,first,last,deltas});\n  if(!stems.has(stem))stems.set(stem,new Set());\n  stems.get(stem).add(city)\n }\n function prepare(city){\n  if(!groups.has(city))return null;\n  if(!materialized.has(city)){\n   // Real, separate Maps. Commit only a completely validated original\n   // factory result, with no partial station mutation or fake Map facade.\n   const staged=new Map(stations),adapter=crosstown({list:groups.get(city)},staged);\n   for(const [name,stop] of staged)if(!stations.has(name))stations.set(name,stop);\n   materialized.set(city,adapter)\n  }\n  return materialized.get(city)\n }\n const number=(city,n)=>{const source=sources.get(city+'|'+n);\n  if(!source)return undefined;\n  return prepare(source.city)?.book.numbers.get(city+'|'+n)};\n function route(key){\n  if(typeof key!=='string')return null;\n  const match=/^ct329\\/(\\d+)\\|(\\d+)\\/-?1\\/\\d+$/.exec(key);\n  const source=match&&sources.get(match[1]+'|'+match[2]);\n  if(!source)return null;\n  const adapter=prepare(source.city);\n  return adapter?.owns(key)?adapter:null\n }\n const entry=key=>retainedKeys.get(key)??route(key)?.book.byKey.get(key);\n function lookup(name){\n  if(typeof name!=='string')return undefined;\n  const at=name.lastIndexOf('·');if(at<0)return undefined;\n  for(const city of stems.get(name.slice(0,at))??[]){\n   const found=prepare(city).lookup(name);if(found)return found\n  }\n }\n function station(name){\n  if(stations.has(name))return stations.get(name);\n  lookup(name);return stations.get(name)\n }\n function hub(name){\n  if(retainedHubs.has(name))return true;\n  const found=lookup(name);\n  return !!found&&prepare(found.city).book.hubs.has(name)\n }\n function fringe(i,j){\n  if(rows.has(j))return null;\n  for(const offset of [-1,1,-2,2])for(const row of rows.get(j+offset)??[]){\n   let col=row.first;\n   if(Math.abs(col-i)<=2)return {city:row.city,distance:Math.abs(offset)===1?.79:.92};\n   for(const v of row.deltas){\n    col+=v.charCodeAt(0)-84;\n    if(Math.abs(col-i)<=2)return {city:row.city,distance:Math.abs(offset)===1?.79:.92}\n   }\n  }\n  return null\n }\n function close(x,y,radius){\n  const out=[],j=Math.round((y-280)/720);\n  for(let a=j-radius;a<=j+radius;a++)for(const q of rows.get(a)??[]){\n   if(x>=(q.first-radius)*840&&x<=(q.last+1+radius)*840)out.push(number(q.city,q.number))\n  }\n  return out\n }\n const service=key=>route(key)?.service(key)??null;\n function services(x,y,selected){\n  const set=new Set(close(x,y,3));if(selected?.id)set.add(selected);\n  return [...set].flatMap(e=>e.legs.map(l=>service(l.key)))\n }\n function nearby(w,t,x,y){\n  const ordered=close(x,y,3),cities=new Set(ordered.map(e=>e.city)),poses=new Map(),out=[];\n  for(const city of cities)for(const bus of prepare(city).nearby(w,t,x,y)){\n   const key=bus.route.endsWith('#rest')?bus.route.slice(0,-5):bus.route;\n   poses.set(key,bus)\n  }\n  for(const e of ordered)for(const leg of e.legs){const b=poses.get(leg.key);if(b)out.push(b)}\n  return out\n }\n function boardingStops(x,y,planning=false){\n  if(!Number.isFinite(x)||!Number.isFinite(y))return [];\n  const limit=(planning?3000:1200)*metre,ordered=close(x,y,Math.ceil(limit/720)+1);\n  const rank=new Map(ordered.map((e,i)=>[e,i])),cities=new Set(ordered.map(e=>e.city)),out=[];\n  for(const city of cities)for(const item of prepare(city).boardingStops(x,y,planning)){\n   const e=prepare(city).lookup(item.station.name);\n   out.push({item,rank:rank.get(e),side:item.station.d===1?0:1})\n  }\n  return out.sort((a,b)=>a.item.distance-b.item.distance||a.rank-b.rank||a.side-b.side)\n   .slice(0,planning?undefined:4).map(q=>q.item)\n }\n return {cities:[...groups.keys()],forCity:city=>prepare(city)?.book.list??[],materializedCount:()=>materialized.size,\n  entry,number,hub,station,fringe,service,services,nearby,boardingStops,point,lookup,\n  owns:key=>!!route(key),at:(w,t,key)=>route(key)?.at(w,t,key)??null,\n  next:(t,key,name)=>route(key)?.next(t,key,name)??null,\n  journey:(key,to)=>route(key)?.journey(key,to)??null,\n  rideIdentity:(w,ride,closures=[])=>route(ride?.key)?.rideIdentity(w,ride,closures)??null,\n  rideAt:(w,t,ride,closures=[])=>route(ride?.key)?.rideAt(w,t,ride,closures)??null,\n  arrived:(w,t,ride,closures=[])=>route(ride?.key)?.arrived(w,t,ride,closures)??null}\n}\n";
const start='const regionalInitial=regionalFirstRelease(';
const finish='if(world63OwnerPlay)registerRegionalStops(transportStops,[...regionalRoutes,campusFederalBus,xuelinBus]);';
const mapPath='/city2d.js',routePath='/city2d-crosstown.js',htmlPath='/open-world.html';
const suffix='-compact-route-v1';
const digest=/^[a-f0-9]{64}$/;
function packedAssets(worker){
 return new Map([...worker.matchAll(/"(\/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g)]
 .filter(r=>Buffer.from(r[2],'base64').subarray(0,2).equals(Buffer.from([31,139]))).map(r=>[r[1],r[2]]))
}
function decode(map,key){const body=map.get(key);if(!body)fail('missing asset '+key);return gunzipSync(Buffer.from(body,'base64')).toString('utf8')}
function replace(source,old,next,where){
 if(source.split(old).length!==2)fail('non-unique anchor '+where+': '+old.slice(0,100));
 return source.replace(old,next)
}
export function composeRouteLazyCandidate(worker,{expectedWorkerSHA,expectedMapSHA=pins.map,expectedHtmlSHA=pins.html}={}){
 if(typeof worker!=='string'||!digest.test(expectedWorkerSHA??'')||hash(worker)!==expectedWorkerSHA)fail('wrong exact incoming Worker');
 if(!digest.test(expectedMapSHA)||!digest.test(expectedHtmlSHA))fail('invalid asset pins');
 const assets=packedAssets(worker);
 const originalMap=decode(assets,mapPath),oldRoute=decode(assets,routePath),oldHtml=decode(assets,htmlPath);
 if(hash(originalMap)!==expectedMapSHA||hash(oldHtml)!==expectedHtmlSHA||hash(oldRoute)!==pins.cross)fail('wrong incoming assets');
 for(const [path,sha] of Object.entries(pins.dependencies))if(hash(decode(assets,path))!==sha)fail('route source dependency changed '+path);
 const si=originalMap.indexOf(start),ei=originalMap.indexOf(finish);
 if(si<0||ei<si||originalMap.split(start).length!==2||originalMap.split(finish).length!==2||
 hash(originalMap.slice(si,ei+finish.length))!==pins.topology)fail('static route planning block changed');
 let newMap=originalMap;
 for(const h of mapHunks)newMap=replace(newMap,h.before,h.after,mapPath);
 let back=newMap;
 for(const h of mapHunks.slice().reverse())back=replace(back,h.after,h.before,mapPath+' inverse');
 if(back!==originalMap||/\bcityBuses\b/.test(newMap)||newMap.split('transportStops.get(').length!==2)fail('map hunk inverse or obsolete direct access');
 if(oldRoute.includes('export function lazyCrosstown('))fail('already patched');
 const newRoute=oldRoute+routeAppend;
 if(newRoute.slice(0,-routeAppend.length)!==oldRoute)fail('route append inverse');
 const refs=[...oldHtml.matchAll(/(<script type="module" src="\/world63-assets\/city2d\.js\?v=)([^"]+)(")/g)];
 if(refs.length!==1||refs[0][2].endsWith(suffix))fail('unexpected exact HTML map import');
 const ref=refs[0][0],nextRef=refs[0][1]+refs[0][2]+suffix+refs[0][3];
 const newHtml=replace(oldHtml,ref,nextRef,htmlPath);
 if(replace(newHtml,nextRef,ref,htmlPath+' inverse')!==oldHtml)fail('HTML inverse');
 const updates=[[mapPath,originalMap,newMap],[routePath,oldRoute,newRoute],[htmlPath,oldHtml,newHtml]];
 const edits=[];
 let output=worker;
 for(const [path,before,after] of updates){
  const oldPacked=assets.get(path),newPacked=gzipSync(Buffer.from(after),{level:9}).toString('base64');
  if(output.includes(JSON.stringify(newPacked)))fail('new gzip already present '+path);
  output=replace(output,JSON.stringify(oldPacked),JSON.stringify(newPacked),path+' gzip');
  edits.push({path,beforeSHA:hash(before),afterSHA:hash(after),beforeBytes:Buffer.byteLength(before),afterBytes:Buffer.byteLength(after),beforeGzip:Buffer.from(oldPacked,'base64').length,afterGzip:Buffer.from(newPacked,'base64').length,oldPacked,newPacked})
 }
 let undo=output;
 for(const e of edits.slice().reverse())undo=replace(undo,JSON.stringify(e.newPacked),JSON.stringify(e.oldPacked),e.path+' gzip inverse');
 const newAssets=packedAssets(output),changed=new Set(updates.map(x=>x[0]));
 if(undo!==worker||assets.size!==newAssets.size||[...assets].some(([k,v])=>!changed.has(k)&&newAssets.get(k)!==v))fail('whole Worker or unrelated asset changed');
 return {worker:output,rollback:worker,beforeWorkerSHA:expectedWorkerSHA,afterWorkerSHA:hash(output),unchangedAssets:assets.size-updates.length,mapHunkCount:mapHunks.length,assets:edits.map(({oldPacked,newPacked,...e})=>e)};
}
