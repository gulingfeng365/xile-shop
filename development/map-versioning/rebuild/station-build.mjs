// A content-addressed child of the accepted parent. The input plan
// contains public construction choices only. Timetables, travel costs,
// addresses and street geometry are reconstructed and checked here.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {mapUpdate} from '../../../site/city2d-map-updates.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {prepareDirectory,readArtifact,put,districtPath,seal,hash} from './artifact.mjs';
import {surveyInput} from './station-roads-survey.mjs';
import {scan,parentPin,serviceProof,demandByLine,networkFrom} from './station-scan.mjs';
import {hydrography} from './settlement-audit.mjs';
import {routingContext,evaluate} from './station-metrics.mjs';
import {rebuildDistrict} from './station-edit.mjs';
import {policy,rejection,dependencies} from './station-policy.mjs';
import {compact} from './station-plan.mjs';

const read=path=>JSON.parse(readFileSync(path));
function checkEdits(plan,survey){
  assert.deepEqual(plan.policy,policy);
  assert.deepEqual(plan.parent,parentPin);
  assert.deepEqual(survey.pin,parentPin);
  assert.equal(hash(survey),plan.scanDigest);
  const lines=new Map(survey.lines.map(r=>[r.line,r]));
  const withdrawn=new Set(plan.decisions.map(q=>q.line));
  assert.equal(withdrawn.size,plan.decisions.length);
  const items=[];
  for(const d of plan.decisions){
    const {line,district}=d,row=lines.get(line);
    assert(row&&!row.reason&&row.district===district,'not a removable branch '+line);
    const option=compact(d);
    assert.deepEqual({district,line,...option},d,'unsupported plan fields');
    assert(!(d.plots&&d.roads)&&!(d.service.line&&(d.plots||d.roads)));
    for(const id of dependencies(option)){
      assert(!withdrawn.has(id)&&lines.get(id)?.district===district,'missing replacement '+id);
    }
    items.push({row,option});
  }
  return Map.groupBy(items,q=>q.row.district);
}

export function certifyDecision(source,shard,items,users,ctx,{runHost=true,cache=false}={}){
  const {original,water}=ctx;
  const before=routingContext(source,original,water,{runHost,cache});
  const after=routingContext(shard,original,water,{runHost,cache});
  const proofs=[];
  for(const {row,option} of items){
    const result=evaluate(before,after,row,users.get(row.line),option);
    const reason=result.reason??rejection(row,result.cost);
    if(reason)throw Error('ineligible removal '+row.line+' '+reason);
    proofs.push({line:row.line,kind:row.kind,district:row.district,stops:row.stops,name:row.name,
      lengthM:row.actualLengthM,separationM:row.separationM,doors:row.homes,units:row.units,vehicles:row.vehicles,
      localPopulation:row.localPopulation,localTrips:row.localTrips,destinationJobs:row.destinationJobs,
      store:row.store,capacity:row.capacity,...result});
  }
  return proofs;
}
export function applyDistrict(source,ref,items,doors,ctx){
  const membership=demandByLine(source,doors);
  const {users,transfer}=membership;
  for(const {row} of items){
    assert(!transfer.has(row.line),'protected transfer');
    assert.equal(row.homes,users.get(row.line)?.length);
  }
  const changes=rebuildDistrict(source,ref,items,users,ctx);
  const {shard,removed}=changes;
  const ground=streetGround(openDistrict(shard));
  for(const line of removed)for(const s of line.stations){
    assert(ground.clear(s.point),'closed pavement '+s.id);
  }
  return {...changes,users};
}
export function summarize(proofs){
  const total=field=>proofs.reduce((n,q)=>n+q[field],0);
  const max=field=>Math.max(...proofs.map(p=>p.cost[field]));
  const mean=field=>Math.round(proofs.reduce((n,q)=>n+q.cost[field]*q.units,0)/total('units'));
  return {retired:proofs.length,removedStations:proofs.length*2,vehicles:total('vehicles'),doors:total('doors'),
    units:total('units'),sameShop:proofs.filter(q=>q.originalShop).length,
    lengthM:Math.round(total('lengthM')),meanBeforeMs:mean('beforeMs'),meanAfterMs:mean('afterMs'),
    maxDelayMs:max('maxDelayMs'),maxEntryM:max('maxEntryM'),maxExitM:max('maxExitM'),maxCorridorM:max('maxCorridorM')};
}

export function buildStations(plan,doors,dest,{survey,replay=true,progress=()=>{}}={}){
  const {artifact,original,constraints,boundaries}=surveyInput();
  survey??=scan(new URL('./candidate',import.meta.url).pathname,doors);
  const byDistrict=checkEdits(plan,survey),proof=serviceProof(artifact,doors),water=hydrography();
  const root=prepareDirectory(dest);
  const {revision,summary,status,format,...body}=artifact.manifest;
  body.districts=[];
  assert.deepEqual(put(join(root,'directory.json'),artifact.directory()),body.directory);
  const proofs=[],stationReview={parent:artifact.pin,planDigest:hash(plan),scanDigest:plan.scanDigest,
    decisions:plan.decisions,retired:[],addedRoads:[],
    addedBridges:[],addedPassages:[],dirty:[],changes:[]};
  for(const ref of artifact.manifest.districts){
    const {id}=ref,path=districtPath(root,id),source=artifact.district(id);
    const items=byDistrict.get(id);
    if(!items){
      const stored=put(path,source);assert.equal(stored.digest,ref.digest);
      body.districts.push(ref);continue;
    }
    const ctx={boundary:boundaries.get(id),constraints,original,water};
    const r=applyDistrict(source,ref,items,proof(id),ctx);
    proofs.push(...certifyDecision(source,r.shard,items,r.users,ctx,{runHost:replay,cache:!replay}));
    stationReview.dirty.push(id);
    stationReview.changes.push(...r.changes);
    stationReview.retired.push(...r.removed.map(l=>l.id));
    stationReview.addedPassages.push(...r.passages.map(p=>p.id));
    stationReview.addedRoads.push(...r.addition.roads.map(edge=>[id,...edge]));
    stationReview.addedBridges.push(...r.addition.bridges.map(q=>[id,...q.edge]));
    const stored=put(path,r.shard);
    assert.notEqual(stored.digest,ref.digest);
    body.districts.push({...ref,...stored,summary:r.summary,lines:r.shard.metro.lines.map(l=>l.id)});
    byDistrict.delete(id);
    progress(id,proofs.length);
  }
  assert.equal(byDistrict.size,0);
  assert.equal(proofs.length,plan.decisions.length);
  assert.deepEqual(new Set(stationReview.retired),new Set(proofs.map(p=>p.line)));
  body.stationReview=stationReview;
  const {pin}=seal(root,body);
  const child=readArtifact(root,pin),after=networkFrom(child).stats,before=survey.stats;
  const change=mapUpdate(artifact.pin,pin,stationReview.changes);
  assert.deepEqual(change.districts.map(d=>d.district),stationReview.dirty.toSorted());
  assert.equal(before.publicEntrances-after.publicEntrances,proofs.length*2);
  assert.equal(before.physicalStations-after.physicalStations,proofs.length*2);
  assert.equal(before.interchanges,after.interchanges);
  assert.deepEqual(after.multipleExitStations,before.multipleExitStations);
  assert.deepEqual(child.manifest.summary.housing,artifact.manifest.summary.housing);
  assert.deepEqual(child.manifest.summary.services,artifact.manifest.summary.services);
  assert.equal(child.manifest.summary.streets.parking,artifact.manifest.summary.streets.parking);
  return {pin,parent:artifact.pin,replay,planDigest:hash(plan),before,after,
    summary:{...summarize(proofs),districts:stationReview.dirty.length,roads:stationReview.addedRoads.length,
      bridges:stationReview.addedBridges.length,passages:stationReview.addedPassages.length},proofs};
}
if(import.meta.main){
  const [file,doors,dest,report,trial]=process.argv.slice(2);
  const result=buildStations(read(file).plan,doors,dest,{survey:trial?read(trial):null,replay:!trial,
    progress:(id,n)=>console.error(id,n)});
  writeFileSync(report,JSON.stringify(result)+'\n',{flag:'wx'});
  console.log(JSON.stringify({pin:result.pin,after:result.after,summary:result.summary}));
}
