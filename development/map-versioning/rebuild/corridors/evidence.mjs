// Inputs are the measured national map, its public door census and the
// previous two-stop housing study. No observed passenger or account records.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {readArtifact,sha} from '../artifact.mjs';
import {demandByLine,demandIndex} from '../station-scan.mjs';
import {metre,national} from '../../../../site/city2d-grid.js';
import {openDistrict} from '../../../../site/city2d-rebuild-district.js';

const local=path=>join(import.meta.dirname,'..',path);
const read=file=>JSON.parse(readFileSync(file));
export const sourceHashes=Object.freeze({
  census:'174b1a0e6d5f436a63dc5758273108d33ce40d9e0f1d191355ebded8b2965ddb',
  housing:'e38fd5e693ddd445637de8b4cff98dd89ad1e545bbd1e2078e8e380dd40ec849'
});
export function checked(file,expected){
  const bytes=readFileSync(file);
  assert.equal(sha(bytes),expected,'wrong evidence digest '+file);
  return JSON.parse(bytes);
}
export const approved=Object.freeze(read(local('review/stations/evidence/pin.json')));
export function validateDoors(shard,proof,total){
  const places=new Set(shard.places.map(p=>p.id));
  let walk=0,rail=0,transfer=0;
  for(const p of proof){
    assert(p.district===shard.district&&places.delete(p.place)&&p.pending.length===0);
    walk+=p.walk.length;rail+=p.rail.length+p.transfers.length;transfer+=p.transfers.length;
    for(const [,,entry,exit] of p.rail)assert(entry>0&&entry<=800&&exit>0&&exit<=800);
  }
  assert.equal(places.size,0);
  assert.deepEqual([proof.length,walk,rail,transfer,walk+rail,total.pending],
    [total.places,total.walk,total.rail,total.transfer,total.homes,0]);
}

// The current door census is authoritative for services, the earlier
// housing study is only authoritative for per-flat matched projection.
export function corridorSource(doors,twoStops){
  assert(national&&metre===24,'set CITY_NATIONAL=1');
  assert(doors&&twoStops,'supply the rail-map door directory and two-stops.json');
  const artifact=readArtifact(local('rail-map'),approved);
  assert.deepEqual(artifact.pin,approved);
  const census=checked(local('review/stations/evidence/services-national.json'),sourceHashes.census);
  const housing=checked(twoStops,sourceHashes.housing);
  for(const proof of [census,housing])assert.deepEqual(proof.pin,approved);
  assert.equal(artifact.manifest.stationReview.planDigest,housing.planDigest);
  assert.equal(housing.mode,'offline-planning');
  assert(census.ok&&census.stats.pending===0&&census.capM===800);
  assert.equal(housing.doorBook.housing,census.stats.homes);
  const places=demandIndex(),refs=new Map(census.districts.map(q=>[q.id,q]));
  assert.equal(refs.size,296);
  const rows=new Map(housing.rows.map(r=>[r.line,r]));
  assert.equal(rows.size,4492);assert.equal(rows.size,housing.rows.length);
  function district(id){
    const ref=refs.get(id);assert(ref,'unreviewed district '+id);
    const shard=artifact.district(id);
    const proof=checked(join(doors,id+'.json'),ref.proofDigest);
    validateDoors(shard,proof,ref.total);
    const {users,transfer}=demandByLine(shard,proof);
    const regional=Map.groupBy(shard.metro.regional.filter(r=>r.line),r=>r.line);
    const view=openDistrict(shard,{cacheLimit:256});
    const lines=new Map(shard.metro.lines.map(l=>[l.id,l]));
    const pairs=shard.metro.lines.filter(l=>l.stations.length===2);
    for(const l of pairs)assert.equal(rows.get(l.id)?.district,id,'unreviewed line '+l.id);
    return {shard,pairs,lines,view,proof,users,transfer,regional,rows,places,pin:approved};
  }
  return {artifact,census,housing,district,pin:approved,places,rows};
}

// Registers are inputs to a later counterfactual, never authority by
// themselves. A different survey, pin or row ordering requires a new review.
export const screenHash='1187bf7b3b665223a66113ec693f628c6196b68af91c5a2771f5ed68a956082f';
export function reviewedScreen(file){
  const receipt=checked(file,screenHash);
  assert.deepEqual(receipt.pin,approved);
  const index=new Map(receipt.rows.map(q=>[q.line,q]));
  assert.equal(index.size,4492);
  return {...receipt,index};
}
