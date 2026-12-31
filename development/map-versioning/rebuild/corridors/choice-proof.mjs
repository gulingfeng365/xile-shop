import assert from 'node:assert/strict';
import {put} from '../artifact.mjs';
import {precision} from '../station-scan.mjs';
import {approved,checked,screenHash} from './evidence.mjs';
import {reachHash,residentOptions} from './reach-proof.mjs';
import {mixedHash,readMixed} from './mixed-audit.mjs';
import {fareHash} from './fare.mjs';

export const choiceHashes=Object.freeze({
  timed:'3ea3def2b58aa0aba653b496572b03a90881698441bfd0d0a8490307a50899a4',
  markets:'651a8b7c223bcb1ff9b54fb2d9ffb631574f5bce5f4c5755726d4895d7d372f7',
  dual:'a74194fa4595ce0c9b5a7b0672ceb3d2d2322041401803fc1cde63588d630485',
  mixed:mixedHash,audited:'2b016473d5b260b403c68feaa0a05cfde409c46ae32b3c8ef0d241a18650a1b1'
});
const scenarios=['projected','quota','allBeds'];
export function study(name,file){
  const r=checked(file,choiceHashes[name]);
  assert.deepEqual(r.pin,approved);assert.equal(r.screenHash,screenHash);assert.equal(r.tariff,fareHash);
  if(name==='audited'){
    assert.equal(r.mixedHash,mixedHash);assert.equal(r.activation,false);
  }else assert.equal(r.reachHash,reachHash);
  return r;
}
export function timetableChoices(mixed,replay){
  // The same pair can have several placements that pass the engineering
  // checks. Compare the alternatives, never count their benefits twice.
  const alternatives=[],proposals=[],locked=new Set(),used=new Set();
  for(const row of mixed.rows){
    const reviewed=[];
    for(const q of row.results.filter(t=>t.summary)){
      const r=replay.rows.find(v=>v.line===q.details.line);
      if(!r)continue;
      assert.equal(r.district,row.district);assert.equal(q.digest,r.digest);
      assert.deepEqual(q.summary,r.summary);assert(!used.has(r.line));used.add(r.line);
      assert.equal(r.preflight.status,'not-run');
      const measurements=r.audit.measurements;
      const net=Object.fromEntries(scenarios.map(k=>[k,precision(measurements.reduce((s,v)=>s+v.demand[k].netMinutes,0))]));
      const both=measurements.every(q=>scenarios.every(k=>q.demand[k].meanMs!=null&&q.demand[k].meanMs<=0));
      const feasible=scenarios.every(k=>net[k]<0);
      const item={district:r.district,line:r.line,members:q.details.members,stops:q.details.stops,
        category:q.category,depthM:q.details.deep.map(t=>t.viaM),galleryM:q.details.metres,
        ...r.summary,both,feasible,net,hostTrips:r.audit.hostTrips,alternative:q.variant};
      alternatives.push(item);
      if(feasible)reviewed.push(item);
    }
    reviewed.sort((a,b)=>Number(b.both)-Number(a.both)||a.delayMs-b.delayMs||a.oldGateMs-b.oldGateMs);
    if(reviewed.length){
      const chosen=reviewed[0];
      assert(chosen.members.every(id=>!locked.has(id)),'shared rail dependency');
      for(const id of chosen.members)locked.add(id);
      proposals.push(chosen);
    }
  }
  assert.equal(used.size,replay.rows.length);
  return {alternatives,proposals};
}
if(import.meta.main){
  const [time,shops,extra,rebuild,host,out]=process.argv.slice(2);
  assert(out,'node corridors/choice-proof.mjs TIMED MARKETS DUAL MIXED AUDIT OUT');
  const timed=study('timed',time),markets=study('markets',shops),dual=study('dual',extra);
  const mixed=readMixed(rebuild),audited=study('audited',host);
  const eligible=q=>q.capacityReview&&residentOptions(q);
  const matches=markets.rows.filter(r=>r.results.some(eligible)).length;
  const absent=timed.rows.filter(q=>q.estimate.projected.meanMs==null).length;
  const robust=timed.rows.filter(q=>scenarios.every(k=>q.estimate[k].meanMs!=null&&q.estimate[k].meanMs<0)).length;
  const joins=timetableChoices(mixed,audited);
  put(out,{activation:false,pin:approved,screenHash,reachHash,tariff:fareHash,choiceHashes,
    timed:{...timed.stats,absent,robust},markets:{...markets.summary,matches},dual:dual.summary,
    rebuild:mixed.summary,...joins});
}
