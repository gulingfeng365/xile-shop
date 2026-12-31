// CITY_NATIONAL=1 node development/map-versioning/rebuild/services-rural-audit.mjs BUNDLE [OUTPUT.json] [SELECTION.jsonl] [COVERAGE.jsonl]
// Public geometry only. The rural file is a planning graph between geographic
// centres. A route to a centre is not a street path, a timetable or a ticket.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {readArtifact} from './artifact.mjs';
import {national,metre,pixelsPerKm,streetTop} from '../../../site/city2d-grid.js';
import {isRetailStore} from '../../../site/city2d-rebuild-services.js';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {streetRect,streetY} from '../../../site/city2d-rebuild-block.js';
import {ruralFeederSites} from '../../../site/city2d-rural-feeder-manifest.js';
import {ruralDistrictShards} from '../../../site/city2d-rural-shard-index.js';
import {createRuralDistrictShardLoader} from '../../../site/city2d-rural-district-shard-loader.js';
import {ruralParcelSettlements} from '../../../site/city2d-rural-parcel-manifest.js';
import {coastFerryStops} from '../../../site/city2d-coast-ferry.js';
import {lines,stops} from '../../../site/city2d-transit.js';
import {originalRegionalOpening} from './transit-sources.mjs';

const source=name=>JSON.parse(readFileSync(new URL('../../../design/world/'+name,import.meta.url)));
const project=p=>p.map(x=>x*pixelsPerKm);
const round=n=>Math.round(n*1000)/1000;
const sq=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2;
const metres=(a,b)=>Math.sqrt(sq(a,b))/metre;
const same=(a,b)=>metres(a,b)<.001;
const byId=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const plus=(record,key,n=1)=>{record[key]=(record[key]??0)+n};
const shops=new Set(['shop','supermarket','multi-tenant-shopping-centre',
  'produce-market-agricultural-service','food-retail-production']);
const schools=new Set(['school','primary-school','lower-secondary-school','upper-secondary-school']);
const clinics=new Set(['clinic','hospital-outpatient-and-ward']);
const retail=isRetailStore;
const daily=q=>retail(q)&&shops.has(q.type);
const clinic=q=>clinics.has(q.type);
const school=q=>schools.has(q.type);

export function distribution(values){
  const sorted=values.slice().sort((a,b)=>a-b),n=sorted.length;
  if(!n)return null;
  return {count:n,minM:round(sorted[0]),medianM:round(sorted[Math.floor(n/2)]),
    p95M:round(sorted[Math.ceil(n*.95)-1]),maxM:round(sorted.at(-1)),sumM:round(sorted.reduce((a,b)=>a+b,0))};
}

// Exact nearest point with deterministic tie-breaking. This is a lower bound
// for any future street route and is never a claim of physical reachability.
export function nearestIndex(values){
  function split(rows,axis){
    if(!rows.length)return null;
    rows.sort((a,b)=>a.point[axis]-b.point[axis]||byId(a,b));
    const mid=rows.length>>1;
    return {item:rows[mid],axis,left:split(rows.slice(0,mid),1-axis),right:split(rows.slice(mid+1),1-axis)};
  }
  const root=split(values.slice(),0);
  return (p,accept=null)=>{
    let goal=null,best=Infinity;
    function search(q){
      if(!q)return;
      const {item,left,right,axis}=q,d=p[axis]-item.point[axis];
      const distance=sq(p,item.point);
      if((distance<best||distance===best&&byId(item,goal)<0)&&(!accept||accept(item))){
        best=distance;goal=item;
      }
      search(d<=0?left:right);
      if(d*d<=best)search(d<=0?right:left);
    }
    search(root);
    return goal?{...goal,lowerM:round(Math.sqrt(best)/metre)}:null;
  };
}

function lower([x,y,w,h],[a,b]){
  return Math.max(0,x-a,a-x-w)**2+Math.max(0,y-b,b-y-h)**2;
}

export function ruralInventory(artifact){
  assert.ok(national&&metre===24);
  const records=source('settlements.json'),all=new Map(records.map(r=>[r.id,r]));
  const places=new Map(),gates=[],venues=[];
  for(const {id} of artifact.manifest.districts){
    const shard=artifact.district(id);
    const spec=code=>shard.specs[code<0?shard.legacy[-code-1][1]:code];
    for(const line of shard.metro?.lines??[])for(const stop of line.stations){
      for(const g of [stop,...stop.exits??[]]){
        gates.push({id:g.id,station:stop.id,line:line.id,district:id,point:g.point,
          accessM:round(routeMetres(g.access)+g.depthM)});
      }
    }
    for(const p of shard.places){
      const data=all.get(p.id);
      assert.equal(data.districtId,id);
      const point=project(data.center),service=[];
      let central,best=Infinity,housing=0,units=0;
      for(const row of p.blocks){
        let live=false;
        for(const side of [row[5],row[6]])for(const code of side){
          const q=spec(code);
          if(q.kind==='housing'){housing++;units+=q.units}
          else live=true;
        }
        if(!live&&(row[8]===1||lower(streetRect(row[0],row[1],row[2],row[3]),point)>best))continue;
        const block=readBlock(shard,p,row);
        for(const lot of block.lots){
          const {id:door,point:foot,spec:{kind,type,use}}=lot;
          const d=sq(foot,point);
          if(!block.extension&&d<best){central={id:door,point:foot};best=d}
          if(kind==='service'){
            const q={id:door,point:foot,settlement:p.id,district:id,kind,type,use};
            venues.push(q);service.push(q);
          }
        }
      }
      assert.ok(!places.has(p.id)&&central);
      places.set(p.id,{id:p.id,district:id,kind:p.kind,point,central,housing,units,service,
        population:data.population,plannedBusStops:data.facilities.busStop});
    }
  }
  assert.equal(places.size,records.length);
  assert.equal(venues.length,artifact.manifest.summary.services.buildings);
  return {venues,gates,places};
}

export function feederGraph(places,links,hubs){
  const next=new Map();
  for(const route of links){
    const a=places.get(route.origin),b=places.get(route.destination),path=route.path.map(project);
    assert.ok(a&&b&&a.district===b.district&&!next.has(a.id)&&a.id!==b.id);
    assert.ok(same(path[0],a.point)&&same(path.at(-1),b.point));
    const lengthM=routeMetres(path);
    assert.ok(Math.abs(lengthM-route.km*1000)<.001);
    next.set(a.id,{id:route.id,mode:route.mode,to:b.id,lengthM});
  }
  return id=>{
    const visited=new Set(),edges=[];
    let node=id;
    while(next.has(node)){
      assert.ok(!visited.has(node),'cycle '+node);
      visited.add(node);
      const edge=next.get(node);edges.push(edge);node=edge.to;
    }
    assert.equal(node,hubs.get(places.get(id).district));
    return edges;
  };
}

async function originalFeeders(){
  const bySource=new Map();
  function remember(spec,roadM){
    bySource.set(spec.source,{link:spec.link,roadM:round(roadM),viaTown:spec.viaTown??null});
  }
  for(const {spec,proof} of ruralFeederSites)remember(spec,proof.roadM);
  const loader=createRuralDistrictShardLoader(ruralDistrictShards,{origin:'https://local.invalid',maxResident:1,
    fetchImpl:url=>new Response(readFileSync(new URL('../../../site/'+url.pathname.split('/').at(-1),import.meta.url)))});
  const use=({spec,rootPath})=>{
    let [[,j],steps]=rootPath,length=0;
    for(const k of steps){
      if(k==='N'||k==='S'){
        const next=j+(k==='N'?-1:1);
        length+=Math.abs(streetY(next)-streetY(j));j=next;
      }else {assert.ok(k==='E'||k==='W');length+=840}
    }
    remember(spec,length/metre);
  };
  for(const row of ruralParcelSettlements)use(row);
  for(const {district} of ruralDistrictShards)for(const row of (await loader.load(district)).rows)use(row);
  return bySource;
}

function originalStops(){
  const registry=[];
  const add=(s,line,mode)=>{
    if(!s||!Number.isSafeInteger(s.i)||!Number.isSafeInteger(s.j))return;
    const {i,j}=s;
    const point=[840*i+420,(streetTop(j)+streetTop(j+1))/2];
    registry.push({id:s.name,line,mode,point});
  };
  for(const line of lines)for(const name of line.path)add(stops.get(name),line.name,line.mode);
  for(const g of originalRegionalOpening())for(const run of g.runs??[g])
    for(const stop of run.stops)add(stop,run.key,run.mode);
  for(const s of coastFerryStops)registry.push({id:s.name,line:'north-bay-ferry:coast-pilot-v1',mode:'渡轮',point:[s.x,s.landY]});
  return nearestIndex(registry);
}

const local=(p,f)=>nearestIndex(p.service.filter(f))(p.point);
const route=edges=>({lines:edges.map(q=>q.id),lengthM:round(edges.reduce((n,q)=>n+q.lengthM,0))});

export function selectRuralDestinations(report,coverage){
  const verified=coverage&&new Map(coverage.map(r=>[r.place,r]));
  return report.rows.map(r=>{
    const v=verified?.get(r.id);
    if(verified)assert.ok(v?.homes===r.housing&&v.district===r.district);
    const options=r.districtShops;
    const direct=v?.direct.find(d=>d.id===r.central.id);
    const existing=v?.rail.filter(d=>d.id===r.central.id)??[];
    return {district:r.district,settlement:r.id,sourceDoor:r.central.id,sourcePoint:r.central.point,
      ...options[0],alternatives:options.slice(1),existingLines:existing.map(d=>d.line),direct:direct??null,
      checked:!!v,walkDoors:v?.direct.length??null,metroDoors:v?.rail.length??null,homes:r.housing,
      feeder:r.feeder};
  });
}

export function exportRuralDestinations(report,selection,coverage){
  let rows;
  if(coverage){
    const input=readFileSync(coverage,'utf8').trim().split('\n').map(line=>JSON.parse(line));
    const header=input.shift(),footer=input.pop();
    assert.deepEqual(header.pin,report.pin);
    assert.equal(header.scope,'no-service');
    assert.equal(footer.stats.places,report.rows.length);
    assert.equal(input.length,report.rows.length);
    rows=input;
  }
  const candidates=selectRuralDestinations(report,rows);
  writeFileSync(selection,candidates.map(row=>JSON.stringify(row)+'\n').join(''),{flag:'wx',mode:0o600});
  return candidates.length;
}

export async function auditRuralServices(root,output,selection,coverage){
  const artifact=readArtifact(root),{pin}=artifact,{places,gates,venues}=ruralInventory(artifact);
  const hubs=new Map(source('regions.json').filter(r=>r.tier==='district').map(r=>[r.id,r.serviceHub]));
  const chain=feederGraph(places,source('rural-links.json'),hubs);
  const old=await originalFeeders(),oldStops=originalStops(),metro=nearestIndex(gates);
  const service=nearestIndex(venues),shop=nearestIndex(venues.filter(retail)),dailyShop=nearestIndex(venues.filter(daily));
  const rows=[],destinations=new Map();
  const perDistrict=Map.groupBy(venues.filter(daily),v=>v.district);
  const counts={population:0,housing:0,units:0,kind:{},mode:{},busSites:0,oldRoadEvidence:0,
    nearestRetailInFeeder:0,nearestRetailOutsideDistrict:0,retailWithinRadius:0,
    nearestGateWithinRadius:0,oldStopTilesNear:0,directToDistrictHub:0,missingShopAtTarget:0,
    noDailyShopAtTarget:0,noSchoolAtHub:0,noClinicAtHub:0};
  function destination(p){
    if(!destinations.has(p.id))destinations.set(p.id,{id:p.id,central:p.central,point:p.point,district:p.district,
      nearestRetail:local(p,retail),nearestDaily:local(p,daily),nearestSchool:local(p,school),nearestClinic:local(p,clinic)});
    return destinations.get(p.id);
  }
  for(const p of places.values()){
    const edges=chain(p.id);
    if(p.service.length)continue;
    assert.ok(edges.length);
    const a=p.central.point,b=destination(places.get(edges[0].to)),hub=destination(places.get(hubs.get(p.district)));
    const nearestService=service(a),nearestRetail=shop(a),nearestDaily=dailyShop(a);
    const nearestMetro=metro(a),oldTile=oldStops(a);
    const oldRoad=old.get(p.id)??null;
    const ordered=perDistrict.get(p.district).map(q=>({q,d:metres(q.point,a)}))
      .sort((x,y)=>x.d-y.d||byId(x.q,y.q));
    const districtShops=[];
    const groups=new Set();
    for(const {q,d} of ordered){
      if(groups.has(q.settlement))continue;
      groups.add(q.settlement);
      districtShops.push({destination:q.settlement,retailDoor:q.id,retailPoint:q.point,lowerM:round(d)});
      if(groups.size===8)break;
    }
    assert.ok(districtShops.length);
    const row={id:p.id,district:p.district,kind:p.kind,central:p.central,point:p.point,units:p.units,districtShops,
      housing:p.housing,population:p.population,plannedBusStops:p.plannedBusStops,oldRoad,
      nearestService,nearestRetail,nearestDaily,nearestMetro,oldTile,
      feeder:{...edges[0],lengthM:round(edges[0].lengthM)},hub:{...route(edges),to:hub.id}};
    rows.push(row);
    counts.population+=p.population;counts.housing+=p.housing;counts.units+=p.units;
    plus(counts.kind,p.kind);plus(counts.mode,edges[0].mode);
    if(p.plannedBusStops)counts.busSites++;
    if(oldRoad)counts.oldRoadEvidence++;
    if(nearestRetail.settlement===b.id)counts.nearestRetailInFeeder++;
    if(nearestRetail.district!==p.district)counts.nearestRetailOutsideDistrict++;
    if(nearestRetail.lowerM<=800)counts.retailWithinRadius++;
    if(nearestMetro?.lowerM<=800)counts.nearestGateWithinRadius++;
    // A tile-centre search expanded by a full half-diagonal cannot rule
    // out a legacy stop anywhere on that tile. No boarding authorization.
    if(oldTile.lowerM<=800+Math.hypot(420,360)/metre)counts.oldStopTilesNear++;
    if(b.id===hub.id)counts.directToDistrictHub++;
    if(!b.nearestRetail)counts.missingShopAtTarget++;
    if(!b.nearestDaily)counts.noDailyShopAtTarget++;
    if(!hub.nearestSchool)counts.noSchoolAtHub++;
    if(!hub.nearestClinic)counts.noClinicAtHub++;
  }
  const stats={settlements:places.size,noService:rows.length,feederTargets:new Set(rows.map(r=>r.feeder.to)).size,
    districtHubs:new Set(rows.map(r=>r.hub.to)).size,...counts,
    lowerInDistrict:distribution(rows.map(q=>q.districtShops[0].lowerM)),
    feeder:distribution(rows.map(q=>q.feeder.lengthM)),districtChain:distribution(rows.map(q=>q.hub.lengthM)),
    lowerRetail:distribution(rows.map(q=>q.nearestRetail.lowerM)),lowerDaily:distribution(rows.map(q=>q.nearestDaily.lowerM))};
  const report={pin,status:'geometry-only',stats,rows,destinations:[...destinations.values()]};
  readArtifact(root,pin);
  if(output)writeFileSync(output,JSON.stringify(report)+'\n',{flag:'wx',mode:0o600});
  if(selection)exportRuralDestinations(report,selection,coverage);
  return {pin,stats};
}
if(import.meta.main)console.log(JSON.stringify(await auditRuralServices(...process.argv.slice(2)),null,2));
