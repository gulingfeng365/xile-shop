// CITY_NATIONAL=1 node rail-yard-check.mjs MAP_ROOT EXTERNAL_PIN.json [--plan | --draft DIRECTORY]
// Default: verify installed geometry, its deterministic derivation and
// every assigned vehicle. --plan modifies only an in-memory copy. --draft
// reads unsealed district files against the parent's district roster and
// must not be reported as a sealed release check.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {national,metre} from '../../../site/city2d-grid.js';
import {readArtifact} from './artifact.mjs';
import {hydrography} from './settlement-audit.mjs';
import {planRailYards,auditRailYards} from './rail-yard.mjs';
import {verifyYardGeometry} from './rail-yard-audit.mjs';

const read=path=>JSON.parse(readFileSync(path));
const administrative=new URL('../../../design/world/administrative-boundaries.geojson',import.meta.url);
export function checkRailYards(root,pin,{plan=false,draft=null}={}){
  assert.ok(national&&metre===24,'CITY_NATIONAL=1 required');
  const source=readArtifact(root,pin),water=hydrography();
  const boundaries=new Map(read(administrative).features.map(f=>[f.properties.id,f.geometry]));
  const mode=draft?'draft':plan?'plan':'installed';
  const totals={},checks={};
  let districts=0,maxCapacity=0,bytes=0,minRadius=Infinity;
  for(const {id,summary} of source.manifest.districts){
    const shard=draft?read(join(draft,id+'.json')):source.district(id);
    assert.equal(shard.district,id,'different district');
    const options={boundary:boundaries.get(id),water};
    let stats;
    if(mode==='installed')stats=auditRailYards(shard,options,summary.streets);
    else {
      const result=planRailYards(shard,options);
      shard.metro.yards=result.yards;
      stats=result.stats;
    }
    const audit=verifyYardGeometry(shard,options);
    assert.ok(audit.lines===stats.yardLines&&audit.trains===stats.yardStorage&&
      audit.bays===stats.yardStorage+stats.yardInspection&&audit.tracks===stats.yardTracks&&
      audit.shared===stats.yardShared&&audit.switches===stats.yardSwitches&&
      Math.abs(audit.trackM-stats.yardTrackM)<.005001&&Math.abs(audit.areaM2-stats.yardAreaM2)<.005001&&
      !stats.yardFoundationIntrusions&&!stats.yardSurfaceM2,'yard count mismatch '+id);
    districts++;
    for(const [k,v] of Object.entries(stats))totals[k]=(totals[k]??0)+v;
    for(const [k,v] of Object.entries(audit)){
      if(k==='minRadiusM')minRadius=Math.min(minRadius,v??Infinity);
      else checks[k]=(checks[k]??0)+v;
    }
    for(const y of shard.metro.yards)maxCapacity=Math.max(maxCapacity,y.capacity);
    bytes+=Buffer.byteLength(JSON.stringify(shard.metro.yards));
  }
  readArtifact(root,pin);
  checks.minRadiusM=Number.isFinite(minRadius)?Number(minRadius.toFixed(5)):null;
  checks.areaM2=Number(checks.areaM2.toFixed(2));
  checks.trackM=Number(checks.trackM.toFixed(2));
  for(const k of ['yardTrackM','yardAreaM2'])totals[k]=Number(totals[k].toFixed(2));
  return {mode,revision:mode==='installed'?source.pin.revision:null,source:source.pin.revision,
    districts,maxCapacity,bytes,totals,checks};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),[root,pin,mode,draft]=args;
  if(!(args.length===2||args.length===3&&mode==='--plan'||args.length===4&&mode==='--draft'))
    throw Error('expected MAP_ROOT EXTERNAL_PIN.json [--plan | --draft DIRECTORY]');
  console.log(JSON.stringify(checkRailYards(root,read(pin),{plan:mode==='--plan',draft})));
}
