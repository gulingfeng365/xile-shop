// A readable crosswalk for one sealed public network. All boarding points,
// travel times, connections and capacities are decoded from that same pin.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {hash,readArtifact} from '../../artifact.mjs';
import {parentPin} from '../../station-scan.mjs';
import {territories} from '../../../../../site/city2d-territories.js';
import {metre,national} from '../../../../../site/city2d-grid.js';
import {routeMetres} from '../../../../../site/city2d-map-contract.js';
import {railYardGeometry} from '../../../../../site/city2d-rebuild-yard.js';
import {compileMetroLine,createRebuildMetro,nextMetroDeparture,metroConcourse} from '../../../../../site/city2d-rebuild-metro.js';
const names=new Map(territories.map(q=>[q.id,q.name]));
const read=f=>JSON.parse(readFileSync(f));
const [root,dir,reportFile,output]=process.argv.slice(2);
assert.ok(root&&dir&&reportFile&&output&&national&&metre===24);
const proof=file=>read(join(dir,file+'.json'));
const pin=proof('pin'),a=readArtifact(root,pin),r=read(reportFile);
const baseline=readArtifact(join(import.meta.dirname,'../../candidate'),parentPin);
const links=proof('links'),trips=proof('link-journeys'),two=proof('two-stops'),yards=proof('yards');
const {stationReview:review,summary}=a.manifest;
for(const source of [links,trips,two,r])assert.deepEqual(source.pin,pin);
for(const source of [two,r])assert.equal(source.planDigest,review.planDigest);
assert.equal(yards.revision,pin.revision);assert.ok(r.replay);
const lines=[],stations=[],crosswalk=[],gatebook=[],retired=[],interchanges=[],depots=[],samples=[],pairs=[],cities=new Map();
const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0),sec=x=>x/1000;
const byOld=new Map(review.through.flatMap(q=>q.members.map(id=>[id,q.id])));
const retiredById=new Map(r.proofs.map(q=>[q.line,q])),local=new Map(two.rows.map(q=>[q.line,q]));
const decision=new Map(review.decisions.map(q=>[q.line,q]));
const impacts=new Map(r.joined.map(q=>[q.id,q]));
const reason={'distinct-corridor':'目的地方向不同','outside-range':'周围一公里无邻站',interchange:'接入换乘',
 'former-street-access':'旧站口间接驳超限','no-verified-substitute':'暂无完整往返替代','isolated-delay':'单户延误超限',
 'mean-delay':'平均延误超限',demand:'总出行损失超限',terminal:'客运枢纽',extension:'街区外扩',transfer:'原换乘接驳',
 'replacement-service':'承接撤线客流'};
const regional={local:'区内接驳',rural:'城乡接驳',extension:'外扩街区',terminal:'客运枢纽'};
const genre=(m,l)=>m.crossTown?.includes(l.id)?'市内联络':l.id.startsWith('xlr-through-')?'贯通线':
  l.id.startsWith('xlu-')?'城市通勤':regional[local.get(l.id)?.kind]??'接驳';
for(const ref of a.manifest.districts){
 const {id,city,state}=ref,area=[names.get(state),names.get(city),names.get(id),id];
 assert.ok(area.every(Boolean));
 const m=a.district(id).metro,prev=baseline.district(id).metro;
 const map=new Map(m.lines.map(l=>[l.id,l]));
 const byGate=new Map();
 for(const line of m.lines)for(const [n,stop] of line.stations.entries()){
  assert.equal(line.district,id);
  for(const [j,gate] of [stop,...stop.exits??[]].entries()){
   assert.ok(!byGate.has(gate.id));byGate.set(gate.id,{line,stop,gate,n,j});
  }
 }
 const access=createRebuildMetro({pin,lines:m.lines});
 const origins=new Map(),facilities=new Map(),indexed=new Set();
 if(!cities.has(city))cities.set(city,{city,state,districts:0,lines:0,through:0,two:0,old:0,stations:0,gates:0,
   calls:0,links:0,multiple:0,km:0,trains:0,yards:0,bays:0,longest:0,longestName:''});
 const town=cities.get(city);
 town.districts++;town.old+=prev.lines.length;
 for(const old of prev.lines){
  const q=decision.get(old.id),next=map.get(byOld.get(old.id)??old.id);
  assert.equal(!!q,!next);
  if(next)assert.equal(next.district,id);
  const to=next??map.get(q?.service.line);
  const how=next?next.id===old.id?'原线保留':'贯通':to?'改乘邻线':'改为步行';
  const replacement=q?.service.targetDoor??'';
  crosswalk.push([...area,old.id,old.name,old.stations.length,old.lengthM/1000,how,to?.id??'',to?.name??'',replacement]);
  for(const [index,station] of old.stations.entries())for(const gate of [station,...station.exits??[]]){
   const target=byGate.get(next?gate.id:index?q.service.exitId:q.service.entryId);
   assert.equal(!!target,!!to);
   if(target)assert.equal(target.line.id,to.id);
   if(next){
    assert.deepEqual(target.gate.point,gate.point);
    assert.equal(target.gate.plotId,gate.plotId);
   }
   const result=!next?how:next.id===old.id?'原口保留':target.j?'并站保留出入口':'贯通保留出入口';
   gatebook.push([...area,old.name,index+1,station.name,gate.id,result,to?.name??'',target?target.n+1:null,
    target?.stop.name??'',target?target.j+1:null,target?.gate.id??'',old.id,to?.id??'',replacement]);
  }
  if(next&&next.id!==old.id){
   const idx=origins.get(next.id)??new Set();
   idx.add(old.id);origins.set(next.id,idx);
  }
  if(q){
   const p=retiredById.get(old.id),c=p.cost;
   retired.push([...area,p.line,p.name,p.separationM,p.doors,p.units,p.originalShop?'原店':'同用途替代店',
    to?'改乘邻线':q.plots?'步行地道':q.roads?'道路或桥梁':'原有步道',p.store,replacement,to?.id??'',
    sec(c.beforeMs),sec(c.afterMs),sec(c.meanDelayMs),sec(c.maxDelayMs),c.maxEntryM,c.maxExitM,c.maxCorridorM,c.passengerMinutes]);
  }
 }
 for(const q of m.yards){
  const g=railYardGeometry(q,map);
  town.yards++;town.bays+=g.capacity;
  const t=g.bays.filter(b=>b.kind==='storage'&&!b.clearFirst.length).length;
  depots.push([...area,g.id,g.name,g.type==='depot'?'车辆段':'停车检修库',g.common?'共用':'独立',
   g.feeds.map(f=>map.get(f.lineId).name).join(' / '),g.feeds.map(f=>f.depthM).join(' / '),
   g.capacity,t,g.inspection,g.tracks.length,Math.max(...g.bays.map(b=>b.clearFirst.length)),g.areaM2,
   g.feeds.map(f=>f.lineId).join(' / '),g.staff.map(s=>s.plotId).join(' / ')]);
  for(const f of g.feeds){
   assert(!facilities.has(f.lineId));facilities.set(f.lineId,g.id);
  }
 }
 const stationIds=new Set(),gates=new Set(),onLine=new Map();
 for(const l of m.lines){
  const line=compileMetroLine(l),stops=line.stations,n=stops.length,first=stops[0],last=stops.at(-1),modes=genre(m,l);
  const forward=nextMetroDeparture(line,first.id,last.id,0),back=nextMetroDeparture(line,last.id,first.id,0);
  const changes=stops.filter(s=>s.transfers?.length),count=stops.reduce((sum,s)=>sum+1+s.exits.length,0);
  const old=origins.get(l.id),impact=impacts.get(l.id);
  assert.equal(!!old,!!impact);assert(facilities.has(l.id));
  town.lines++;town.calls+=n;town.two+=Number(n===2);town.through+=Number(!!old);
  town.multiple+=Number(changes.length>1);town.km+=line.lengthM/1000;town.trains+=line.vehicles.length;
  if(n>town.longest){town.longest=n;town.longestName=l.name}
  lines.push([...area,modes,line.name,n,changes.length,count,line.lengthM/1000,line.lengthM/(n-1),
   sec(line.headwayMs),sec(forward.rideMs),sec(back.rideMs),line.vehicles.length,l.depthM,
   old?.size??0,impact?.homes??null,impact?.units??null,impact?sec(impact.delayMs):null,l.id,facilities.get(l.id)]);
  if(n===2){
   const q=local.get(l.id);assert.ok(q&&q.district===id);
   pairs.push([...area,line.name,modes,line.lengthM,reason[q.held]??q.held??'保留',q.connections,
    q.homes,q.households,q.people,q.units,q.fleet,sec(line.headwayMs),sec(forward.rideMs),q.line]);
  }
  for(const [i,s] of stops.entries()){
   const raw=l.stations[i],hub=s.hub??s.id;
   stationIds.add(hub);assert(!onLine.has(s.id));onLine.set(s.id,{line,s,raw});
   for(const [index,gate] of [raw,...raw.exits??[]].entries()){
    const identity=index?gate.id:hub;
    const before=gates.has(identity);
    gates.add(identity);
    const geometry=access.access(l.id,s.id,gate.id);
    stations.push([...area,line.name,i+1,s.name,s.atM/1000,i?s.atM-stops[i-1].atM:null,index+1,
     before?'共用口':'独立计入',gate.plotId,...gate.point.map(x=>x/metre),gate.depthM,
     geometry.distanceM,sec(geometry.durationMs),(s.transfers??[]).map(t=>t.lineName).join(' / '),line.id,hub,identity,gate.id]);
   }
  }
 }
 for(const {a:u,b:v,via=[]} of links.districts[id].links){
  const x=onLine.get(u),y=onLine.get(v);
  const edge=x.s.transfers.find(t=>t.stationId===v);
  assert(edge?.lineId===y.line.id&&x.line.id!==y.line.id);
  const [g,h]=[x,y].map(b=>access.access(b.line.id,b.s.id,b.s.id));
  const path=metroConcourse(g,h),back=metroConcourse(h,g);
  const horizontal=routeMetres([g.shaft,...via,h.shaft]);
  assert.ok(path.length&&sum(path,'durationMs')===sum(back,'durationMs'));
  interchanges.push([...area,x.line.name,x.s.name,y.line.name,y.s.name,horizontal?'联络通道':'共用井',
    horizontal,via.length,sec(sum(path,'durationMs')),x.line.id,x.s.id,y.line.id,y.s.id]);
  assert(!indexed.has(u+' '+v));indexed.add(u+' '+v);
 }
 town.links+=indexed.size;town.stations+=stationIds.size;town.gates+=gates.size;
}
for(const t of trips.rows)for(const [index,run] of [t.forward,t.backward].entries()){
 const legs=run.sections;
 assert.equal(legs.length,3);
 const stops=legs.reduce((n,l)=>n+l.departMs-l.boardedMs+l.alightMs-l.arriveMs,0);
 assert.equal(run.enterMs+run.exitMs+sum(legs,'waitMs')+sum(legs,'rideMs')+sum(legs,'transferMs')+stops,run.durationMs);
 samples.push([names.get(t.district),t.name,t.stops,index?'返程':'去程',legs[0].name,legs[0].start,
   legs[0].end,legs[1].start,legs[1].end,legs[2].start,legs[2].name,legs[2].end,sec(sum(legs,'rideMs')),
   sec(sum(legs,'waitMs')),sec(sum(legs,'transferMs')),sec(run.enterMs+run.exitMs),sec(stops),sec(run.durationMs),t.center,t.district]);
}
const regions=[...cities.values()].map(q=>[names.get(q.state),names.get(q.city),q.districts,q.old,q.lines,q.through,
 q.two,q.stations,q.gates,q.links,q.multiple,q.km,q.trains,q.yards,q.bays,q.longest,q.longestName,q.city]);
const sorted=(k,asc=false)=>(a,b)=>(asc?1:-1)*(a[k]-b[k]);
const {before,after,merges,withdrawals}=r,s=summary.streets;
const counts={regions,lines:lines.sort(sorted(6)),stations,interchanges:interchanges.sort(sorted(9)),samples,depots:depots.sort(sorted(10)),
 crosswalk,gatebook,retired:retired.sort(sorted(6,true)),pairs:pairs.sort(sorted(6,true))};
assert.deepEqual(Object.values(counts).map(q=>q.length),[63,after.lines,s.stationLifts,s.connectionPairs,
 2*s.multiTransferLines,s.railYards,before.lines,baseline.manifest.summary.streets.stationLifts,review.decisions.length,two.rows.length]);
assert.equal(gatebook.filter(q=>q[8]==='并站保留出入口').length,merges);
assert.equal(gatebook.filter(q=>q[8].endsWith('保留出入口')).length,2*s.throughMembers);
assert.equal(gatebook.filter(q=>q[8].startsWith('改')).length,withdrawals.removedStations);
assert.equal(sum([...cities.values()],'stations'),after.physicalStations);
assert.equal(sum([...cities.values()],'gates'),after.publicEntrances);
assert.equal(sum([...cities.values()],'trains'),s.yardStorage);
const brief=({lines,physicalStations,publicEntrances,multipleExitStations,nearPairs,adjacentNearPairs})=>
 ({lines,physicalStations,publicEntrances,multiple:multipleExitStations.length,nearPairs,adjacentNearPairs});
const totals={before:brief(before),after:brief(after),merges,withdrawals,s,unique:two.unique.all,crosswalk:two.crosswalk.total};
writeFileSync(output,JSON.stringify({pin,totals,counts})+'\n',{flag:'wx'});
console.log(JSON.stringify({pin,hash:hash(counts),rows:Object.fromEntries(Object.entries(counts).map(([k,v])=>[k,v.length]))}));
