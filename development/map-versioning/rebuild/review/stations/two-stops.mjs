// CITY_NATIONAL=1 node two-stops.mjs BUNDLE EXPECTED_PIN PARENT_DOOR_DIR OUTPUT [REVIEW_PLAN]
// Read the pinned public door census and planning aggregates only. A door
// can depend on more than one line. Count its flats once per service and
// once nationally, with a separate national total for each service scope.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {hash,readArtifact} from '../../artifact.mjs';
import {parentPin,serviceProof,demandIndex,scan,dist,precision} from '../../station-scan.mjs';
import {housingDemand} from '../../housing-quotas.mjs';
import {pairSettlement} from '../../housing-match.mjs';
import {inspectDwelling} from '../../housing-spaces.mjs';
import {readIncomeAggregate} from '../../../../society/world63-c38-income-read-runtime.mjs';
import {openDistrict,readBlock} from '../../../../../site/city2d-rebuild-district.js';
import {isRetailStore} from '../../../../../site/city2d-rebuild-services.js';
import {compileMetroLine,nextMetroDeparture} from '../../../../../site/city2d-rebuild-metro.js';
import {requirePin,routeMetres} from '../../../../../site/city2d-map-contract.js';

const read=file=>JSON.parse(readFileSync(file));
const local=file=>join(import.meta.dirname,file);
const sum=(rows,key)=>rows.reduce((s,r)=>s+(r[key]??0),0);
const band=m=>m<315?'<315':m<500?'315–499':m<1000?'500–999':m<2000?'1000–1999':
  m<3500?'2000–3499':m<5000?'3500–4999':m<10000?'5000–9999':'≥10000';
const two=line=>line.stations.length===2;
const plain=line=>!line.stations.some(s=>s.transfers?.length);
const short=line=>line.lengthM<1000;

// The first eight fields fix footprint, orientation, designs in both rows
// and the starting serial. Position 8 is the expansion flag. The lift
// records starting at position 9 may legitimately change on this edition.
export function verifyDoorBook(before,after){
  const id=before.district;
  assert.equal(after.district,id);
  for(const key of ['legacy','specs'])assert.equal(hash(after[key]),hash(before[key]),key+' drift '+id);
  assert.equal(before.places.length,after.places.length);
  const old=new Set(),counts={buildings:0,housing:0,units:0,legacyDoors:0,legacyHousing:0,legacyUnits:0};
  for(const [i,p] of after.places.entries()){
    const {blocks,...meta}=p,{blocks:prev,...previous}=before.places[i];
    assert.deepEqual(meta,previous);assert.equal(blocks.length,prev.length);
    let serial=1;
    for(const [j,record] of blocks.entries()){
      const prior=prev[j];
      assert.equal(record[7],serial);
      assert.equal(record[8]??0,prior[8]??0);
      assert.deepEqual(record.slice(0,8),prior.slice(0,8),'door order or footprint drift '+p.id);
      for(const row of [record[5],record[6]])for(const code of row){
        const legacy=code<0?after.legacy[-code-1]:null;
        if(code<0){
          assert.ok(legacy&&!old.has(legacy[0]),'unknown or repeated legacy door '+p.id);
          old.add(legacy[0]);counts.legacyDoors++;
        }else serial++;
        const spec=after.specs[legacy?legacy[1]:code];
        counts.buildings++;
        if(spec.kind!=='housing')continue;
        counts.housing++;counts.units+=spec.units;
        if(legacy){counts.legacyHousing++;counts.legacyUnits+=spec.units}
      }
    }
    assert.equal(p.highWater,serial-1);
  }
  assert.equal(old.size,after.legacy.length);
  return counts;
}

// Follow a reassigned household by its stable door, never by the former
// position of a route in the shopping table. Through services keep their
// original gates, including former stations now used as secondary exits.
export function serviceDoors(before,after,proof,plan){
  const metro=after.metro,lines=new Map(metro.lines.map(l=>[l.id,l]));
  const previous=new Map(before.metro.lines.map(l=>[l.id,l]));
  const routes={priorWalk:0,priorRail:0,unchanged:0,joined:0,reassigned:0,toWalk:0,priorTransfers:0};
  const members=new Map(plan.through.filter(q=>q.district===after.district).flatMap(t=>t.members.map(m=>[m,t.id])));
  const edits=new Map(plan.decisions.filter(q=>q.district===after.district).map(q=>[q.line,q]));
  const local=new Map(after.shopping.doors.map(([id,i])=>[id,after.shopping.routes[i]]));
  const walks=new Map(after.shopping.walks??[]);
  assert.equal(local.size,after.shopping.doors.length);assert.equal(walks.size,after.shopping.walks?.length??0);
  const rural=m=>new Map(m.regional.filter(q=>q.kind==='rural').map(q=>[q.settlement,q]));
  const prior=rural(before.metro),current=rural(metro),users=new Map(),sources=new Map();
  const affected=new Set(),gates=new Map();
  for(const line of lines.values())for(const s of line.stations)for(const e of [s,...s.exits??[]]){
    assert.ok(!gates.has(e.id),'ambiguous metro entrance '+e.id);
    gates.set(e.id,{station:s.id,line:line.id});
  }
  function use(lineId,place,id,reason){
    const line=lines.get(lineId);assert.ok(line,'missing active line '+lineId);
    if(!two(line))return;
    if(!users.has(id))users.set(id,{place,services:new Set()});
    const user=users.get(id);assert.equal(user.place,place);user.services.add(line);
    if(!sources.has(lineId))sources.set(lineId,new Set());
    sources.get(lineId).add(reason);affected.add(place);
  }
  for(const p of proof){
    assert.equal(p.district,after.district);assert.equal(p.pending.length,0);
    routes.priorWalk+=p.walk.length;
    routes.priorRail+=p.rail.length+p.transfers.length;
    routes.priorTransfers+=p.transfers.length;
    for(const [id,slot] of p.rail){
      const rural=slot<0,former=prior.get(p.place),next=current.get(p.place);
      const [original,entryId,exitId,targetDoor]=rural?
        [former.line,former.entryId,former.exitId,former.targetDoor]:before.shopping.routes[slot];
      const edit=edits.get(original),service=edit?.overrides?.[id]??edit?.service??{line:original,entryId,exitId,targetDoor};
      const expected=members.get(service.line)??service.line;
      const route=rural?[next.line,next.entryId,next.exitId,next.targetDoor]:
        (walks.has(id)?[null,null,null,walks.get(id)]:local.get(id));
      if(!rural)assert.ok(walks.delete(id)||local.delete(id),'unassigned old door '+id);
      assert.equal(route[0],expected,'line mismatch '+id);
      assert.equal(route[3],service.targetDoor,'destination mismatch '+id);
      if(expected===null){routes.toWalk++;continue}
      if(edit)routes.reassigned++;
      else if(members.has(original))routes.joined++;
      else routes.unchanged++;
      const [line,entry,exit]=route;
      const pair=members.has(service.line)&&!service.entryId?previous.get(service.line).stations.map(s=>s.id):
        [service.entryId,service.exitId];
      assert.deepEqual([entry,exit],pair,'lost original gate '+id);
      if(entry||exit){
        const a=gates.get(entry),b=gates.get(exit);
        assert.ok(a?.line===line&&b?.line===line&&a.station!==b.station,'invalid gate pair '+id);
      }
      use(line,p.place,id,rural?'rural':'shop');
    }
    for(const [id,,via] of p.transfers)for(const line of via)use(line,p.place,id,'prior interchange');
  }
  assert.equal(local.size+walks.size,0,'unmatched replacement doors');
  for(const ext of metro.access??[])if(ext.line){
    const p=after.places.find(q=>q.id===ext.settlement);
    for(const record of p.blocks)if(record[8]===1)for(const l of readBlock(after,p,record).lots){
      if(l.spec.kind==='housing')use(ext.line,p.id,l.id,'extension');
    }
  }
  assert.equal(routes.priorRail,routes.unchanged+routes.joined+routes.reassigned+routes.toWalk+routes.priorTransfers);
  return {users,sources,affected,routes};
}

export const tally=()=>({homes:0,legacyHomes:0,units:0,capacity:0,projectedHomes:0,households:0,people:0,reserves:0,surplus:0});
export function countDoor(groups,legacy){
  const counters=new Set(groups);
  for(const c of counters){c.homes++;c.legacyHomes+=Number(legacy)}
  let active=false;
  return (beds,kind,size)=>{
    assert.ok(['projected','retainedSurplus','reserve'].includes(kind));
    for(const c of counters){
      c.units++;c.capacity+=beds;
      if(kind==='projected'){
        c.people+=size;c.households++;if(!active)c.projectedHomes++;
      }else if(kind==='reserve')c.reserves++;
      else c.surplus++;
    }
    if(kind==='projected')active=true;
  };
}

function matchHousing(shard,demand,proofs,users,affected,unique,source){
  const usage=new Map(),seen=new Set();
  for(const user of users.values()){
    const {place,services}=user;
    const lines=[...services],scopes=new Set(['all']);
    if(lines.some(plain))scopes.add('plain');
    if(lines.some(short))scopes.add('short');
    if(lines.some(l=>plain(l)&&short(l)))scopes.add('plainShort');
    if(lines.length>1)scopes.add('multiple');
    const counters=[];
    for(const line of lines){
      scopes.add(source.get(line.id).kind);
      if(!usage.has(line.id))usage.set(line.id,{counts:tally(),places:new Map()});
      const r=usage.get(line.id);counters.push(r.counts);
      r.places.set(place,0);
    }
    for(const scope of scopes)counters.push(unique[scope]??=tally());
    user.counters=counters;
  }
  for(const p of shard.places)if(affected.has(p.id)){
    pairSettlement(shard,p,demand.get(p.id),proofs,(building,flat,unit,kind,grade,size)=>{
      const user=users.get(building.door);
      if(!user)return;
      assert.equal(user.place,p.id);
      if(!user.count){
        user.count=countDoor(user.counters,building.legacy);
        seen.add(building.door);
      }
      user.count(flat.beds,kind,size);
      for(const line of user.services){
        const entries=usage.get(line.id).places;
        entries.set(p.id,entries.get(p.id)+1);
      }
    });
  }
  assert.equal(seen.size,users.size,'missing or nonresidential source doors '+shard.district);
  return usage;
}

// A straight line is only a lower bound. Check the selected physical shop
// against every retail door in this district. Never count a lodging desk.
export function compareMarkets(view,regional,stores){
  const home=view.locate(regional.sourceDoor),shop=view.locate(regional.targetDoor);
  assert.ok(home?.spec.kind==='housing'&&home.settlementId===regional.settlement);
  assert.ok(isRetailStore(shop?.spec)&&shop.settlementId===regional.destination);
  const lower=dist(home.point,shop.point);
  let nearest=shop,best=lower,count=0,closer=0;
  for(const lot of stores){
    if(!isRetailStore(lot.spec))continue;
    const d=dist(home.point,lot.point);count++;
    if(d<lower)closer++;
    if(d<best){nearest=lot;best=d}
  }
  assert.ok(count>0&&stores.some(s=>s.id===shop.id));
  return {line:regional.line,sourceDoor:home.id,shop:shop.id,nearestDoor:nearest.id,retailDoors:count,
    lowerM:precision(lower),nearestM:precision(best),closer};
}

function totals(lines){
  const range=lines.map(r=>r.outboundM);
  return {lines:lines.length,connected:lines.filter(r=>r.connections).length,
    districts:new Set(lines.map(r=>r.district)).size,homes:sum(lines,'homes'),units:sum(lines,'units'),
    households:sum(lines,'households'),people:sum(lines,'people'),fleet:sum(lines,'fleet'),
    single:lines.filter(r=>r.single).length,outboundM:precision(sum(lines,'outboundM')),
    min:range.length?Math.min(...range):null,max:range.length?Math.max(...range):null};
}
function grouped(rows,key){
  return Object.fromEntries([...Map.groupBy(rows,r=>r[key])].map(([k,v])=>[k,totals(v)]));
}

export async function auditTwoStops(root,expected,doorDir,planFile=local('plan.json')){
  const artifact=readArtifact(root,requirePin(expected)),review=artifact.manifest.stationReview;
  assert.deepEqual(artifact.pin,expected);
  const parentRoot=local('../../candidate'),base=readArtifact(parentRoot,parentPin);
  const {plan,held}=read(planFile),loads=read(local('demand.json'));
  assert.deepEqual(review.parent,parentPin);assert.equal(hash(plan),review.planDigest);
  assert.equal(hash(loads),review.demandHash);assert.deepEqual(loads.parent,parentPin);
  assert.deepEqual(artifact.manifest.directory,base.manifest.directory);
  assert.deepEqual(artifact.directory(),base.directory(),'door directory changed');
  const prior=scan(parentRoot,doorDir);
  assert.equal(hash(prior),review.scanDigest,'unmatched parent scan');
  const source=new Map(prior.lines.map(l=>[l.line,l])),proof=serviceProof(base,doorDir);
  const replacements=new Set(plan.decisions.flatMap(d=>[d.service,...Object.values(d.overrides??{})].map(q=>q.line).filter(Boolean)));
  const places=demandIndex(),byDistrict=Map.groupBy([...places.values()],p=>p.districtId);
  const regions=read(local('../../../../../design/world/regions.json'));
  const district=new Map(regions.filter(q=>q.tier==='district').map(q=>[q.id,q]));
  const income=await readIncomeAggregate(readFileSync(local('../../../../society/world63-c38-income-projection.json.gz.b64'),'utf8'));
  const incomeByDistrict=new Map(income.districts.map(q=>[q.district,q]));
  const models=new Map(),unique={},rows=[],longMarkets=[],doorBook={},crosswalk={total:{},districts:{}};
  let checked=0;
  for(const ref of artifact.manifest.districts){
    const id=ref.id,shard=artifact.district(id),before=base.district(id),metro=shard.metro;
    const book=verifyDoorBook(before,shard);
    assert.equal(book.buildings,ref.summary.streets.buildings);
    assert.equal(book.housing,ref.summary.housing.buildings);assert.equal(book.units,ref.summary.housing.units);
    for(const [k,v] of Object.entries(book))doorBook[k]=(doorBook[k]??0)+v;
    const {users,affected,sources,routes}=serviceDoors(before,shard,proof(id),plan);
    assert.equal(routes.priorWalk+routes.priorRail,book.housing);
    crosswalk.districts[id]=routes;
    for(const [k,v] of Object.entries(routes))crosswalk.total[k]=(crosswalk.total[k]??0)+v;
    const quotas=housingDemand({district:district.get(id),settlements:byDistrict.get(id),income:incomeByDistrict.get(id)});
    const profiles=new Map(quotas.places.map(p=>[p.settlement.id,p]));
    const proofs=shard.specs.map(spec=>{
      if(spec.kind!=='housing')return null;
      const key=JSON.stringify(spec);
      if(!models.has(key))models.set(key,inspectDwelling(spec));
      return models.get(key);
    });
    const usage=matchHousing(shard,profiles,proofs,users,affected,unique,source);
    const service=new Map(metro.regional.filter(r=>r.line&&!r.entryId).map(r=>[r.line,r]));
    let view,shops;
    for(const raw of metro.lines.filter(two)){
      const line=compileMetroLine(raw),prior=source.get(line.id),load=loads.districts[id][line.id];
      assert.equal(prior?.district,id,'unmatched two-stop service '+line.id);
      const [a,b]=line.stations,reg=service.get(line.id),use=usage.get(line.id),c=use?.counts;
      const connections=line.stations.filter(s=>s.transfers?.length).length;
      const reserve=metro.yards.flatMap(y=>y.feeds).filter(f=>f[0]===line.id).reduce((n,r)=>n+r[3],0);
      const lengthM=routeMetres(line.track);
      assert.equal(reserve,line.vehicles.length,'fleet mismatch '+line.id);
      assert.ok(Math.abs(lengthM-raw.lengthM)<.001);
      const reason=held[line.id]??prior.reason;assert.ok(reason,'unexplained service '+line.id);
      if(['local','rural'].includes(prior.kind))assert.ok(c?.homes>0,'no associated homes '+line.id);
      if(load&&!replacements.has(line.id)){
        assert.equal(c?.homes,load.homes);assert.equal(c?.units,load.units);
      }
      if(lengthM>=10000&&['rural','local'].includes(prior.kind)){
        assert.equal(reg?.kind,prior.kind);
        view??=openDistrict(shard);
        if(!shops){
          shops=[];
          for(const b of view.blocks())for(const lot of b.lots)if(isRetailStore(lot.spec))shops.push(lot);
        }
        longMarkets.push({district:id,...compareMarkets(view,reg,shops)});
      }
      let trips=null;
      if(use){
        trips=0;
        for(const [place,n] of use.places){
          const p=places.get(place);
          trips+=p.passengerTrips*n/Math.max(p.housingUnits,n);
        }
      }
      rows.push({line:line.id,name:line.name,district:id,state:shard.state,city:shard.city,
        kind:prior.kind,held:reason,from:a.name,to:b.name,source:reg?.settlement,destination:reg?.destination,
        sourcePopulation:places.get(reg?.settlement)?.population,
        connections,secondary:line.stations.reduce((n,s)=>n+(s.exits?.length??0),0),
        replacement:replacements.has(line.id),undersea:!!raw.undersea,
        assignments:[...sources.get(line.id)??[]],homes:c?.homes??null,legacyHomes:c?.legacyHomes??null,
        units:c?.units??null,capacity:c?.capacity??null,projectedHomes:c?.projectedHomes??null,
        households:c?.households??null,people:c?.people??null,estimatedTrips:trips===null?null:precision(trips),
        kmGroup:band(lengthM),outboundM:precision(lengthM),returnM:precision(line.returnLengthM),
        single:!line.returnTrack,fleet:line.vehicles.length,headwayMs:line.headwayMs,
        rideMs:nextMetroDeparture(line,a.id,b.id,0).rideMs,depthM:raw.depthM});
    }
    checked+=metro.lines.filter(two).length;
  }
  assert.equal(new Set(rows.map(q=>q.line)).size,checked);
  const isolated=rows.filter(q=>!q.connections),small=rows.filter(q=>q.outboundM<1000);
  const stats={all:totals(rows),plain:totals(isolated),short:totals(small),plainShort:totals(small.filter(q=>!q.connections)),
    unassigned:totals(rows.filter(q=>q.homes!==null&&!q.people)),unknown:totals(rows.filter(q=>q.homes===null)),
    bands:grouped(rows,'kmGroup'),kinds:grouped(rows,'kind'),states:grouped(rows,'state'),cities:grouped(rows,'city'),
    districts:grouped(rows,'district'),reasons:grouped(rows,'held'),shortReasons:grouped(small,'held'),
    longMarkets:longMarkets.length,nonNearest:longMarkets.filter(q=>q.closer).length};
  readArtifact(root,expected);
  return {pin:artifact.pin,parent:base.pin,mode:'offline-planning',planDigest:review.planDigest,
    scope:'Stats and rows are service references. Unique counts each door and its planned households once per group. Null demand is unknown. Held is a review label.',
    reviewLabelsDigest:hash(held),doorBook,crosswalk,unique,stats,longMarkets,rows};
}
if(import.meta.main){
  const [root,pin,doors,out,plan]=process.argv.slice(2);
  assert.ok(root&&pin&&doors&&out,'CITY_NATIONAL=1 node two-stops.mjs BUNDLE PIN PARENT_DOOR_DIR OUTPUT [REVIEW_PLAN]');
  const data=await auditTwoStops(root,read(pin),doors,plan);
  writeFileSync(out,JSON.stringify(data)+'\n',{flag:'wx'});
  console.log(JSON.stringify({pin:data.pin,all:data.stats.all,unique:data.unique.all,
    doorBook:data.doorBook,crosswalk:data.crosswalk.total,longMarkets:data.stats.longMarkets,nonNearest:data.stats.nonNearest}));
}
