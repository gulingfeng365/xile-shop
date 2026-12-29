// The input is the public, hash-checked door census from the preceding
// edition. All distances already include the station entry or exit route.
// It contains no player, account, fare or individually observed trip.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {readArtifact,hash} from './artifact.mjs';
import {parentPin,serviceProof,demandByLine,demandIndex} from './station-scan.mjs';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';

export function groupDemand(shard,proof,places){
  const {users,transfer}=demandByLine(shard,proof);
  const view=openDistrict(shard),result={};
  const rows=new Map(shard.metro.regional.filter(q=>q.line).map(q=>[q.line,q]));
  for(const line of shard.metro.lines){
    const r=rows.get(line.id),trips=users.get(line.id);
    if(!r||!['local','rural'].includes(r.kind)||transfer.has(line.id)||line.undersea||
      line.stations.length!==2||line.stations.some(s=>s.hub||s.exits?.length)||!trips.length)continue;
    let n=0,entry=0,exit=0;
    for(const u of trips){
      assert(u.shop===r.targetDoor);
      if(u.slot>=0)assert.deepEqual(shard.shopping.routes[u.slot],[line.id,...line.stations.map(s=>s.id),u.shop]);
      const home=view.locate(u.id);
      assert(home.settlementId===r.settlement&&home.spec.units>0);
      n+=home.spec.units;
      entry=Math.max(entry,u.entry);exit=Math.max(exit,u.exit);
    }
    const place=places.get(r.settlement);
    // Retained buildings can have spare homes beyond the settlement plan.
    assert(entry>0&&entry<=800&&exit>0&&exit<=800&&n>0&&place.housingUnits>0);
    const passengers=Math.round(place.passengerTrips*n/Math.max(n,place.housingUnits));
    result[line.id]={homes:trips.length,units:n,entry,exit,passengers};
  }
  return result;
}
export function census(doorRoot){
  const art=readArtifact(new URL('./candidate',import.meta.url).pathname,parentPin),proof=serviceProof(art,doorRoot);
  const places=demandIndex(),districts={};
  for(const {id} of art.manifest.districts)districts[id]=groupDemand(art.district(id),proof(id),places);
  return {parent:parentPin,districts};
}
if(import.meta.main){
  const [root,dest]=process.argv.slice(2);
  const report=census(root),all=Object.values(report.districts).flatMap(d=>Object.values(d));
  writeFileSync(dest,JSON.stringify(report)+'\n',{flag:'wx'});
  console.log({lines:all.length,homes:all.reduce((n,q)=>n+q.homes,0),digest:hash(report)});
}
