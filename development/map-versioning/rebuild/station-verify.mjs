// Independent validation for a station-only child. Original allocation,
// elevation, station numbering and travel dependencies remain verified
// against their immutable, ordered survey. Recomputing that greedy survey
// after a removal could silently move a retained platform.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyNetwork} from './rail-network.mjs';
import {rules} from './through-plan.mjs';
import {originalStations} from './station-baseline.mjs';
import {hash} from './artifact.mjs';
import {parentPin,physicalNetwork,classify,demandIndex} from './station-scan.mjs';
import {policy} from './station-policy.mjs';
import {compact} from './station-plan.mjs';
import {rebuildDistrict} from './station-edit.mjs';
import {certifyDecision} from './station-build.mjs';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {compileMetroLine,nextMetroDeparture} from '../../../site/city2d-rebuild-metro.js';
import {retainedWorld,hydrography} from './settlement-audit.mjs';
import {mapUpdate} from '../../../site/city2d-map-updates.js';

// Rebuild the original catchment from the source directly. No values
// from the proposal determine who is counted, or their residential weight.
function inventory(shard,edits,network,places){
  const view=openDistrict(shard),members=Map.groupBy(shard.shopping.doors,([,slot])=>slot);
  const users=new Map(),items=[];
  for(const d of edits){
    const r=shard.metro.regional.find(q=>q.line===d.line),line=shard.metro.lines.find(q=>q.id===d.line);
    assert(r&&line&&d.district===shard.district);
    const option=compact(d);
    assert.deepEqual({district:d.district,line:d.line,...option},d);
    assert(!option.overrides&&!((option.plots||option.roads)&&option.service.line)&&!(option.plots&&option.roads));
    const target=view.locate(r.targetDoor),homes=[];
    if(r.kind==='local'){
      const slots=shard.shopping.routes.flatMap((q,i)=>q[0]===line.id?[i]:[]);
      assert.equal(slots.length,1);
      const slot=slots[0];
      assert.deepEqual(shard.shopping.routes[slot],[line.id,...line.stations.map(s=>s.id),r.targetDoor]);
      for(const [id] of members.get(slot))homes.push(view.locate(id));
    }else{
      assert.equal(r.kind,'rural');
      const p=shard.places.find(p=>p.id===r.settlement);
      assert(!shard.metro.access.some(q=>q.settlement===p.id&&q.mode==='metro'),'connecting branch');
      for(const block of p.blocks)homes.push(...readBlock(shard,p,block).lots);
    }
    assert(homes.some(h=>h.id===r.sourceDoor)&&homes.every(h=>h.spec.kind==='housing'&&h.settlementId===r.settlement));
    const uses=homes.map(h=>({id:h.id,shop:r.targetDoor}));
    const row=classify(line,network,r.kind,uses,false);
    assert.equal(row.reason,null);
    const source=places.get(r.settlement),timetable=compileMetroLine(line);
    const dep=nextMetroDeparture(timetable,...line.stations.map(s=>s.id),0);
    assert(dep&&target.settlementId===r.destination);
    Object.assign(row,{source:r.settlement,target:r.destination,origin:r.sourceDoor,store:r.targetDoor,
      units:homes.reduce((n,h)=>n+h.spec.units,0),vehicles:timetable.vehicles.length,
      localTrips:source.passengerTrips,localUnits:source.housingUnits,headwayMs:timetable.headwayMs});
    users.set(line.id,uses);items.push({row,option});
  }
  return {users,items};
}
export function stationVerifier(artifact){
  const base=originalStations(artifact);
  if(!base)return null;
  const {original,retired}=base,{stationReview:review}=artifact.manifest;
  const {decisions,scanDigest}=review;
  const plan={parent:parentPin,policy,scanDigest,decisions};
  let demand;
  if(review.through){
    assert.deepEqual(review.extensionRules,rules);
    const {extensionRules,through,crossTown,demandHash,linkDigest}=review;
    Object.assign(plan,{extensionRules,through,crossTown,demandHash,linkDigest});
    demand=JSON.parse(readFileSync(new URL('./review/stations/demand.json',import.meta.url)));
    assert.deepEqual(demand.parent,parentPin);
    assert.equal(hash(demand),demandHash,'invalid prior public demand');
  }
  assert.equal(review.planDigest,hash(plan),'station ledger mismatch');
  assert.equal(retired.size,decisions.length);
  assert.deepEqual(new Set(decisions.map(d=>d.line)),retired);
  const event=mapUpdate(parentPin,artifact.pin,review.changes);
  assert.deepEqual(event.districts.map(q=>q.district),review.dirty.toSorted());
  const unroll=({format,status,revision,summary,districts,stationReview,...rest})=>rest;
  assert.deepEqual(unroll(artifact.manifest),unroll(original.manifest));
  const groups=Map.groupBy(decisions,q=>q.district);
  const places=demandIndex(),world=retainedWorld(original),water=hydrography();
  const network=physicalNetwork(original.manifest.districts.flatMap(r=>original.district(r.id).metro.lines));
  const changes=[],railChanges=[],links=[],addedRoads=[],addedBridges=[],addedPassages=[];
  function district(shard,ref,boundary,constraints){
    const id=ref.id,edits=groups.get(id);
    if(!edits&&!demand)return null;
    const prior=base.before(shard),old=original.manifest.districts.find(q=>q.id===id);
    const ctx={boundary,constraints,original:world,water};
    let rebuilt={shard:prior,summary:old.summary,passages:[]},computed={};
    if(edits){
      const {users,items}=inventory(prior,edits,network,places);
      rebuilt=rebuildDistrict(prior,old,items,users,ctx);
      certifyDecision(prior,shard,items,users,ctx,{runHost:false,cache:true});
      changes.push(...rebuilt.changes);
      addedRoads.push(...rebuilt.addition.roads.map(edge=>[id,...edge]));
      addedBridges.push(...rebuilt.addition.bridges.map(b=>[id,...b.edge]));
      addedPassages.push(...rebuilt.passages.map(p=>p.id));
      groups.delete(id);
    }
    const passages=rebuilt.passages;
    if(demand){
      rebuilt=applyNetwork(rebuilt.shard,rebuilt.summary,plan,ctx,demand.districts[id]);
      computed=rebuilt.counters;
      railChanges.push(...rebuilt.changes);links.push(...rebuilt.links);
    }
    assert.equal(hash(rebuilt.shard),ref.digest,'unexpected changes to '+id);
    assert.deepEqual(ref.summary,rebuilt.summary);
    return {prior,passages,computed,stats:rebuilt.summary.streets};
  }
  function finish(){
    assert.equal(groups.size,0);
    if(demand)assert.equal(hash(links),review.linkDigest,'unapproved interchange');
    assert.deepEqual(review.changes,[...changes,...railChanges]);
    assert.deepEqual(review.addedRoads,addedRoads);
    assert.deepEqual(review.addedBridges,addedBridges);
    assert.deepEqual(review.addedPassages,addedPassages);
  }
  return {district,finish,original};
}
