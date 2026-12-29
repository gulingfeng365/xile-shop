// Reconcile actual platform / public door ownership with the address book.
// Count stations independently from lifts. Check both revisions and the
// assignment crosswalk, not only the district printed on a line's label.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {hash,readArtifact} from '../../artifact.mjs';
import {parentPin,physicalNetwork} from '../../station-scan.mjs';
import {metre,national} from '../../../../../site/city2d-grid.js';
import {openDistrict} from '../../../../../site/city2d-rebuild-district.js';

const read=p=>JSON.parse(readFileSync(p));
const [root,pinFile,reportFile,bookFile]=process.argv.slice(2);
assert(root&&pinFile&&reportFile&&bookFile&&national&&metre===24);
const pin=read(pinFile),report=read(reportFile),book=read(bookFile);
const candidate=readArtifact(root,pin),prior=readArtifact(join(import.meta.dirname,'../../candidate'),parentPin);
const review=candidate.manifest.stationReview;
assert.deepEqual(report.pin,pin);assert.deepEqual(book.pin,pin);assert.equal(report.replay,true);
assert.equal(review.planDigest,report.planDigest);
assert.equal(hash(read(join(import.meta.dirname,'plan.json')).plan),review.planDigest);
const round=x=>Math.round(x*1000)/1000;
function inspect(a,comparison){
 const districtCity=new Map(a.manifest.districts.map(r=>[r.id,r.city]));
 const data=[],histogram={},distinct=new Set(),sample=[];
 const checked={gates:0,lines:0,links:0,interCityLines:0,interDistrictLines:0};
 const index=new Map();
 for(const {id,city,lines} of a.manifest.districts){
  const shard=a.district(id),view=openDistrict(shard);
  assert.deepEqual(shard.metro.lines.map(l=>l.id),lines);
  for(const l of shard.metro.lines){
   const districts=new Set(),cities=new Set();
   checked.lines++;
   assert.equal(l.district,id);
   for(const s of l.stations){
    assert(!index.has(s.id));index.set(s.id,{district:id,city,line:l.id});
    for(const g of [s,...s.exits??[]]){
     const plot=view.locate(g.plotId);
     assert(plot,'missing public address '+g.plotId);
     assert.equal(plot.district,id,g.plotId);
     districts.add(plot.district);cities.add(districtCity.get(plot.district));
     distinct.add(g===s?s.hub??s.id:g.id);checked.gates++;
    }
   }
   if(cities.size!==1||!cities.has(city))checked.interCityLines++;
   if(districts.size!==1||!districts.has(id))checked.interDistrictLines++;
   histogram[l.stations.length]=(histogram[l.stations.length]??0)+1;
   if(l.stations.length>=11)sample.push({district:id,line:l.id,name:l.name,stops:l.stations.length,
    metres:round(l.lengthM),transfers:l.stations.filter(s=>s.transfers?.length).length});
   data.push(l);
  }
 }
 for(const l of data)for(const s of l.stations)for(const t of s.transfers??[]){
  const next=index.get(t.stationId);
  assert.equal(next.line,t.lineId);
  assert.equal(next.district,l.district);
  checked.links++;
 }
 assert.equal(checked.interCityLines,0);assert.equal(checked.interDistrictLines,0);
 const {groups,pairs,stats}=physicalNetwork(data);
 assert.deepEqual(stats,comparison);
 assert.equal(distinct.size,stats.publicEntrances);
 assert.equal(checked.gates,a.manifest.summary.streets.stationLifts);
 assert.equal(checked.lines,a.manifest.summary.streets.metroLines);
 const interCityPairs=pairs.filter(p=>districtCity.get(groups.get(p.a).district)!==districtCity.get(groups.get(p.b).district));
 assert(interCityPairs.every(p=>!p.sharedLine&&!p.adjacent));
 const near=interCityPairs.map(({a,b,distanceM})=>({a,b,distanceM:round(distanceM)}));
 assert.equal(new Set(districtCity.values()).size,63);
 return {cities:63,districts:districtCity.size,...checked,stations:stats.physicalStations,
  uniqueGates:stats.publicEntrances,multipleExits:stats.multipleExitStations.length,
  nearPairs:stats.nearPairs,nearAdjacent:stats.adjacentNearPairs,interCityPairs:near,
  histogram,examples:sample.sort((a,b)=>b.stops-a.stops||b.metres-a.metres)};
}
const previous=inspect(prior,report.before),current=inspect(candidate,report.after);
assert.equal(current.links,2*candidate.manifest.summary.streets.connectionPairs);
const {gatebook,lines,pairs}=book.counts;
assert.equal(gatebook.length,previous.gates);
assert.equal(lines.length,current.lines);
assert.equal(pairs.length,current.histogram['2']);
assert.equal(2*review.decisions.length,gatebook.filter(q=>q[8].startsWith('改')).length);
const sum=(list,f)=>list.reduce((n,q)=>n+f(q),0);
const group=rows=>Object.fromEntries([...Map.groupBy(rows,x=>x)].map(([k,v])=>[k,v.length]));
const through=report.joined;
// Measure the distribution at the old origin. A useful new end-to-end trip
// should not hide extra time or a lost street entrance on an individual branch.
const branches=through.flatMap(q=>q.service),rules=review.extensionRules;
assert.equal(new Set(branches.map(q=>q.old)).size,branches.length);
const restoredGates=gatebook.filter(q=>q[8]==='贯通保留出入口'||q[8]==='并站保留出入口');
assert.equal(restoredGates.length,2*branches.length);
const originTimeRows=(list)=>({branches:list.length,doors:sum(list,q=>q.homes),units:sum(list,q=>q.units)});
const branchEffects={faster:originTimeRows(branches.filter(q=>q.out+q.back<0)),
 equal:originTimeRows(branches.filter(q=>q.out+q.back===0)),slower:originTimeRows(branches.filter(q=>q.out+q.back>0)),
 maxOneWayIncreaseMs:Math.max(...branches.flatMap(q=>[q.out,q.back])),
 maxPositiveOnlyMeanMs:Math.max(...through.map(q=>q.meanLossMs))};
assert(branchEffects.maxOneWayIncreaseMs<=rules.maxDelayMs);
assert(branchEffects.maxPositiveOnlyMeanMs<=rules.meanDelayMs);
assert.equal(sum(branches,q=>q.units),sum(through,q=>q.units));
assert.equal(sum(branches,q=>q.homes),sum(through,q=>q.homes));
const stations={original:previous,current,retired:report.withdrawals,
 combined:report.merges,branchEffects,through:{lines:through.length,members:sum(through,q=>q.service.length),
  doors:sum(through,q=>q.homes),units:sum(through,q=>q.units),trainsetsBefore:sum(through,q=>q.priorFleet),
  trainsetsAfter:sum(through,q=>q.fleet),weightedSeconds:round(sum(through,q=>q.delayMs*q.units)/sum(through,q=>q.units)/1000)},
 linesByType:group(lines.map(q=>q[4])),keptPairs:group(pairs.map(q=>q[7])),entranceChanges:group(gatebook.map(q=>q[8]))};
console.log(JSON.stringify({pin,parent:parentPin,planDigest:report.planDigest,...stations},null,2));
