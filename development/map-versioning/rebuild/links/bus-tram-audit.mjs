// Reuse a byte-identical protected subset. Independently bind every new
// service to its signed motion, traffic separation and physical dispatch,
// then replay only the added passengers through the actor state machine.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {verifiedBusBundle} from './bus-increment.mjs';
import {tableCounts} from './bus-subset.mjs';
import {auditBusTable} from './bus-audit.mjs';
import {busDispatches,summarizeDispatches} from './dispatch-audit.mjs';
import {certifyTramClock} from './bus-tram-clock.mjs';
import {reserveOwners} from '../corridors/rural/conflicts.mjs';
import {surroundingClearance} from './bus-tram-certify.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
function document(q,pin){
  assert.equal(hash(q.bytes),q.digest);
  const doc=JSON.parse(q.bytes);
  assert.deepEqual(doc.pin,pin);assert.deepEqual(doc.errors,[]);
  return doc;
}

export function retainedTramProof(read,anchor,previous,proofs){
  const next=verifiedBusBundle(read,anchor),base=verifiedBusBundle(previous.read,previous.anchor);
  const old=document(previous.proof,anchor.pin);
  assert.ok(['protected-subset','tram-priority'].includes(old.scope));
  assert.equal(old.digest,previous.anchor.digest);assert.deepEqual(old.counts,tableCounts(base.m));
  assert.equal(base.m.source,next.m.source);assert.deepEqual(base.m.pin,next.m.pin);
  const accepted=new Map();
  for(const ref of proofs)for(const approved of document(ref,anchor.pin).accepted){
    assert.equal(approved.review,'world63-tram-priority-v1');assert.equal(approved.separation.ok,true);
    assert.ok(!accepted.has(approved.key)&&!base.routes.has(approved.key));
    const r=next.routes.get(approved.key);
    assert.ok(r?.digest===approved.asset&&r.key.endsWith('/r-'+approved.id+'.json'));
    assert.equal(!!r.shortTurn,approved.shortTurn);
    assert.equal(r.city,approved.city);
    accepted.set(approved.key,approved);
  }
  assert.ok(accepted.size>0&&base.routes.size+accepted.size===next.routes.size);
  for(const [key,r] of base.routes){
    assert.deepEqual(next.routes.get(key),r);
    assert.match(r.key,/^links\/bus-map\/r-\d{4}\.json$/);
    const data=read(r.key);assert.equal(data.length,r.bytes);assert.equal(hash(data),r.digest);
  }
  for(const [key,curb] of base.stops)assert.deepEqual(next.stops.get(key),curb);
  return {accepted,old,target:tableCounts(next.m)};
}

export async function auditTramAdditions(read,anchor,previous,proofs,{fixture,specs,progress}={}){
  const {accepted,old,target}=retainedTramProof(read,anchor,previous,proofs);
  const owners=reserveOwners(),dispatches=[],checked=[];
  const selected=new Set(accepted.keys());
  const additions=await auditBusTable(read,anchor,{fixture,specs,selected,progress,observe:g=>{
    const q=accepted.get(g.key),track=owners.find(t=>t.kind==='tram'&&t.id===g.city);
    assert.equal(q.period,g.period);
    // Validate the actual loader's runtime bytes, including any timetable
    // labels or tags applied during sealing, against the independent report.
    assert.deepEqual(certifyTramClock(g,track),q.separation);
    assert.deepEqual(surroundingClearance(g,owners),q.surrounding);
    if(!g.shortTurn)assert.equal(g.retiming.tramPriority,q.traffic);
    checked.push(g.key);dispatches.push(busDispatches(g));
  }});
  const counts={...old.counts};
  for(const [key,n] of Object.entries(additions.counts))counts[key]+=n;
  if(!additions.errors.length){
    assert.deepEqual(counts,target);assert.equal(checked.length,accepted.size);
    assert.deepEqual(new Set(checked),selected);assert.equal(additions.counts.trials,0);
  }
  return {scope:'tram-priority',pin:anchor.pin,digest:anchor.digest,
    reused:{digest:previous.anchor.digest,proofSha256:previous.proof.digest,counts:old.counts},
    proofs:proofs.map(p=>p.digest),added:{counts:additions.counts,checked,dispatches,totals:summarizeDispatches(dispatches)},
    counts,unavailable:additions.unavailable,errors:additions.errors};
}
if(import.meta.main){
  const [root,pin,base,file,prior,priorSha,...parts]=process.argv.slice(2);
  assert.ok(root&&pin&&base&&file&&prior&&priorSha&&parts.length>0&&!(parts.length%2),
    'bus-tram-audit.mjs ROOT PIN PRIOR_ROOT PRIOR_PIN PRIOR_PROOF PRIOR_SHA [APPROVAL_REPORT SHA]...');
  const read=root=>k=>readFileSync(join(root,k)),proof=(path,digest)=>({bytes:readFileSync(path),digest});
  const previous={read:read(base),anchor:JSON.parse(readFileSync(file)),proof:proof(prior,priorSha)};
  const proofs=[];
  for(let i=0;i<parts.length;i+=2)proofs.push(proof(parts[i],parts[i+1]));
  const result=await auditTramAdditions(read(root),JSON.parse(readFileSync(pin)),previous,proofs,
    {progress:q=>{if(q.groups%10===0||q.failed)console.error(JSON.stringify(q))}});
  console.log(JSON.stringify(result));if(result.errors.length)process.exitCode=1;
}
