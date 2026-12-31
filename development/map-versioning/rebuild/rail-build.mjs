// Reproduce the final nationwide package independently of the web worker.
// The intermediate is never served. Its gate removals and walking works
// are still rechecked against the original survey by verify-bundle.mjs.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {readArtifact,hash,put,seal,districtPath,prepareDirectory} from './artifact.mjs';
import {surveyInput} from './station-roads-survey.mjs';
import {hydrography} from './settlement-audit.mjs';
import {parentPin,networkFrom} from './station-scan.mjs';
import {applyNetwork} from './rail-network.mjs';
import {policy} from './station-policy.mjs';
import {rules} from './through-plan.mjs';
import {mapUpdate} from '../../../site/city2d-map-updates.js';
const read=file=>JSON.parse(readFileSync(file));
export function buildRail({plan,stage,receipt,demand,dest,progress=()=>{}}){
  const {artifact,parent,original,boundaries}=surveyInput(),water=hydrography();
  const source=readArtifact(stage,receipt.pin);
  const {format,status,revision,summary,stationReview:review,...body}=source.manifest;
  const {decisions,scanDigest,through,crossTown,extensionRules,demandHash,linkDigest}=plan;
  assert.deepEqual(plan.parent,parentPin);assert.deepEqual(plan.policy,policy);assert.deepEqual(extensionRules,rules);
  assert.deepEqual(demand.parent,parentPin);assert.equal(hash(demand),demandHash);
  assert.deepEqual(review.parent,parentPin);assert.deepEqual(decisions,review.decisions);
  assert.equal(scanDigest,review.scanDigest);assert.equal(review.planDigest,receipt.planDigest);
  assert.equal(review.planDigest,hash({parent:parentPin,policy,scanDigest,decisions}));
  const root=prepareDirectory(dest);
  assert.deepEqual(put(join(root,'directory.json'),source.directory()),body.directory);
  body.districts=[];
  const links=[],joined=[],changes=[...review.changes],dirty=[],connections=[];
  for(const ref of source.manifest.districts){
    const {id}=ref,ctx={original,water,boundary:boundaries.get(id)};
    const fresh=applyNetwork(source.district(id),ref.summary,plan,ctx,demand.districts[id]);
    changes.push(...fresh.changes);
    joined.push(...fresh.service);
    connections.push({district:id,...fresh.stats});
    links.push(...fresh.links);
    const stored=put(districtPath(root,id),fresh.shard);
    if(stored.digest!==artifact.manifest.districts[body.districts.length].digest)dirty.push(id);
    body.districts.push({...ref,...stored,lines:fresh.shard.metro.lines.map(l=>l.id),summary:fresh.summary});
    progress(id,body.districts.length,joined.length,links.length);
  }
  assert.equal(joined.length,through.length);
  assert.equal(hash(links),linkDigest,'changed transfer selection after works');
  body.stationReview={...review,planDigest:hash(plan),dirty,changes,extensionRules,through,crossTown,demandHash,linkDigest};
  const {pin,manifest}=seal(root,body);
  const bytes=statSync(join(root,'manifest.json')).size;
  assert(bytes<=4*1024*1024,'map reader manifest limit '+bytes);
  const child=readArtifact(root,pin),after=networkFrom(child).stats,before=receipt.before;
  const change=mapUpdate(parentPin,pin,changes);
  assert.deepEqual(change.districts.map(d=>d.district),dirty.toSorted());
  const r=manifest.summary.streets,merges=2*r.throughMembers-r.throughStops;
  assert.equal(after.physicalStations,before.physicalStations-2*decisions.length-merges+r.crossTownStops);
  assert.equal(after.publicEntrances,before.publicEntrances-2*decisions.length+r.crossTownEntrances);
  assert.equal(after.multipleExitStations.length,before.multipleExitStations.length+merges+r.crossTownEntrances-r.crossTownStops);
  assert.equal(r.parking,artifact.manifest.summary.streets.parking);
  assert.deepEqual(manifest.summary.housing,artifact.manifest.summary.housing);
  assert.deepEqual(manifest.summary.services,artifact.manifest.summary.services);
  return {parent:parentPin,pin,planDigest:hash(plan),before,after,bytes,dirty:dirty.length,merges,
    replay:receipt.replay,withdrawals:receipt.summary,proofs:receipt.proofs,joined,connections};
}
if(import.meta.main){
  const [file,stage,stageReceipt,loads,dest,report]=process.argv.slice(2);
  const result=buildRail({plan:read(file).plan,stage,receipt:read(stageReceipt),demand:read(loads),dest,
    progress:(id,n,joined,links)=>console.error(id,n,joined,links)});
  writeFileSync(report,JSON.stringify(result)+'\n',{flag:'wx'});
  console.log(JSON.stringify({pin:result.pin,bytes:result.bytes,merges:result.merges,links:result.connections.reduce((n,q)=>n+q.links,0),
    lines:result.after.lines,stations:result.after.physicalStations,entrances:result.after.publicEntrances}));
}
