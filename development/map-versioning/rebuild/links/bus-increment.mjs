// Reuse a complete, independently pinned passenger audit. Prior trajectories,
// service identities and stop records must be byte-equivalent throughout.
// Only additional short workings receive new passenger, dispatch and swept
// envelope tests. No release activation or user data is involved.
// CITY_NATIONAL=1 node links/bus-increment.mjs NEW_ROOT NEW_PIN BASE_ROOT BASE_PIN BASE_PROOF PROOF_SHA256
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {reserveOwners} from '../corridors/rural/conflicts.mjs';
import {auditBusTable} from './bus-audit.mjs';
import {busManifest,busFormat} from './bus-reader.mjs';
import {sweptReserve} from './bus-reserve.mjs';
import {busDispatches,summarizeDispatches} from './dispatch-audit.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
function bytes(read,ref){
  assert.match(ref.key,/^links\/bus-map\/(manifest|c-\d{2}|r-\d{4})\.json$/);
  const data=read(ref.key);
  assert.ok(data.byteLength<=1_000_000);
  assert.equal(data.byteLength,ref.bytes);
  assert.equal(sha(data),ref.digest);
  return data;
}
function bundle(read,anchor){
  assert.equal(anchor.key,busManifest);
  const m=JSON.parse(bytes(read,anchor));
  assert.equal(m.format,busFormat);assert.deepEqual(m.pin,anchor.pin);
  const stops=new Map(),routes=new Map(),cities=new Set();
  for(const r of m.routes){
    assert.ok(!routes.has(r.group));routes.set(r.group,r);
  }
  for(const c of m.cities){
    assert.ok(!cities.has(c.city));cities.add(c.city);
    const index=JSON.parse(bytes(read,c)),[west,north,east,south]=c.bounds;
    assert.equal(c.city,index.city);assert.equal(index.stops.length,c.stops);
    for(const row of index.stops){
      const [id,,x,y]=row;
      assert.ok(!stops.has(id)&&x>=west&&x<=east&&y>=north&&y<=south);
      stops.set(id,[index.city,...row]);
    }
  }
  assert.equal(stops.size,m.stats.stops);assert.equal(routes.size,m.stats.groups);
  return {m,routes,stops};
}
function complete(counts,stats){
  for(const v of Object.values(counts))assert.ok(Number.isSafeInteger(v)&&v>=0);
  for(const k of ['groups','stops','calls','services','journeys','rescheduled','shortTurns','suspendedSections'])
    assert.equal(counts[k],stats[k]??0,k);
  assert.equal(counts.replayed,counts.journeys);assert.equal(counts.trials,2);
}
export function verifyBusBaseline(read,anchor,base){
  assert.equal(sha(base.proof),base.trustedDigest);
  const proof=JSON.parse(base.proof);
  assert.ok(!proof.scope&&proof.start===0&&proof.end===proof.total);
  assert.deepEqual(proof.errors,[]);
  assert.equal(proof.digest,base.anchor.digest);assert.deepEqual(proof.pin,base.anchor.pin);
  assert.deepEqual(anchor.pin,base.anchor.pin);
  const old=bundle(base.read,base.anchor),next=bundle(read,anchor);
  assert.equal(old.m.source,next.m.source);
  assert.equal(old.routes.size,proof.total);
  complete(proof.counts,old.m.stats);
  assert.equal(old.m.stats.shortTurns??0,0);
  assert.ok(next.routes.size>old.routes.size);
  for(const [key,r] of old.routes){
    assert.deepEqual(next.routes.get(key),r);
    assert.ok(!r.shortTurn);
    // Verify the actual replacement bytes against the old pinned record.
    bytes(read,r);
  }
  for(const [key,stop] of old.stops)assert.deepEqual(next.stops.get(key),stop);
  const additions=[...next.routes.values()].filter(q=>!old.routes.has(q.group));
  assert.equal(additions.length,next.m.stats.shortTurns);
  assert.ok(additions.every(q=>!!q.shortTurn));
  return {proof,stats:next.m.stats};
}
export async function auditBusExtension(read,anchor,base,{fixture,specs,progress}={}){
  const {proof,stats}=verifyBusBaseline(read,anchor,base);
  const owners=new Map(reserveOwners().filter(p=>p.kind==='bus').map(p=>[p.id,p]));
  const reserve=[],dispatches=[];
  const added=await auditBusTable(read,anchor,{fixture,specs,progress,additionsOnly:true,observe:g=>{
    const clearance=sweptReserve(g,owners.get(g.key));
    assert.ok(clearance.marginM>=0,'swept body exceeds reserved operating area');
    const d=busDispatches(g);
    reserve.push(clearance);dispatches.push(d);
  }});
  const counts={...proof.counts};
  for(const [key,n] of Object.entries(added.counts))counts[key]=(counts[key]??0)+n;
  if(!added.errors.length){
    assert.equal(added.counts.groups,stats.shortTurns);
    assert.equal(added.counts.replayed,added.counts.journeys);
    complete(counts,stats);
  }
  return {scope:'station-extension',pin:anchor.pin,digest:anchor.digest,
    reused:{digest:base.anchor.digest,proofSha256:base.trustedDigest,counts:proof.counts},
    added:{counts:added.counts,reserve,dispatches,totals:summarizeDispatches(dispatches)},
    counts,unavailable:added.unavailable,errors:added.errors};
}
if(import.meta.main){
  const [root,file,previous,priorPin,proof,trustedDigest,...extra]=process.argv.slice(2);
  assert.ok(root&&file&&previous&&priorPin&&proof&&trustedDigest&&!extra.length,
    'supply the replacement, base, independent timetable pins, proof and proof digest');
  const files=root=>key=>readFileSync(join(root,key));
  const base={read:files(previous),anchor:JSON.parse(readFileSync(priorPin)),proof:readFileSync(proof),trustedDigest};
  const report=await auditBusExtension(files(root),JSON.parse(readFileSync(file)),base,
    {progress:p=>{if(p.groups%10===0)console.error(JSON.stringify(p))}});
  console.log(JSON.stringify(report));
  if(report.errors.length)process.exitCode=1;
}
export {bundle as verifiedBusBundle};
