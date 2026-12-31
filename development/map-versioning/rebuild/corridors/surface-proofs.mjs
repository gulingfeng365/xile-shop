// Reconcile two successive public bus subsets with the operator's original
// ride replay and geometric separation evidence. These externally reviewed
// fixture digests do not grant vehicle access or publish a new schedule.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {put} from '../artifact.mjs';
import {approved,checked} from './evidence.mjs';
import {changeSet,cityBuses,exclusions} from './surface-bundle.mjs';

export const receipts=Object.freeze([
  Object.freeze({edition:1,
    packed:'ab86854e6fe47b3c90320919447628d8ea002e54f3e7302af4f058871aa44b21',
    replay:'7ef597f6bb8a269060c3f6a03844649de1a9e280549b2ee90109d6aade1d42a1',
    separation:'278266fcb5fa0b7d2fc10afa8fbc0b62c229f8f3c42b82377bcfd4fa997a4798',
    protected:'f87d8ebd0aec53d9dee3eaee73920931d608e1aad0887f22d399cd046fcefa47',
    protectedProof:'9221f6342cdd6d408413ae94948d0502e264a2c0009ba12292cd863a7d502e71'}),
  Object.freeze({edition:2,
    packed:'b40a3a7692e2a75978b4eb4aa84286047d8c4945360c4743685319cb923a43bf',
    replay:'cdc9f7be1b5250a9f87a15b71713f72fb1fbd2e5359506fc570fceeff11655f9',
    separation:'a021eb2b3f3ded496523b7acbbd6b32126d53a6cb777efea6e46514b1dcd053b',
    protected:'1de7005ce5d6ccd36efbd9f8a95bd5a8d550ec9751ef02bc5f6634c5d817f206',
    protectedProof:'cd6033908a52020ad23c7e684a79da415999c32eebaea1877f9c9e4ab27a432f'})
]);
const sameSet=(x,y)=>assert.deepEqual(new Set(x),new Set(y));
const sum=(rows,f)=>rows.reduce((n,q)=>n+f(q),0);
const zip=(rows,f)=>Object.fromEntries(rows.map(q=>[q,f(q)]));

export function selectedCounts(book,keys){
  const rows=keys.map(k=>book.routes.get(k));assert(rows.every(Boolean));
  assert.equal(new Set(keys).size,keys.length);
  const count=f=>sum(rows,f);
  return {groups:rows.length,cities:new Set(rows.map(q=>q.city)).size,
    signs:count(q=>q.stops),calls:count(q=>q.calls),directions:count(q=>q.stops*(q.stops-1)),
    shortTurns:count(q=>Number(!!q.shortTurn))};
}

export function replayProof(book,q){
  assert.equal(q.digest,book.anchor.digest);assert.deepEqual(q.pin,approved);
  assert.deepEqual(q.errors,[]);assert.deepEqual(q.unavailable,book.stats.unavailable);
  const all=selectedCounts(book,[...book.routes.keys()]);
  for(const k of ['groups','services','stops','calls','journeys','rescheduled','shortTurns','suspendedSections']){
    const optional=k==='shortTurns'||k==='suspendedSections';
    assert.equal(q.counts[k]??(optional?0:undefined),book.stats[k]??(optional?0:undefined));
  }
  assert.equal(q.counts.replayed,all.directions);
  assert.equal(q.counts.journeys,all.directions);assert.equal(q.counts.stops,all.signs);
  assert.equal(q.counts.calls,all.calls);assert.equal(q.counts.shortTurns,all.shortTurns);
  return all;
}
function evidenceFor(root,entry,old){
  const path=name=>join(root,'links-bus-'+name+'-v'+entry.edition);
  const raw=cityBuses(path('packed'),entry.packed,old?.raw);
  const replay=checked(path('proof')+'.json',entry.replay);
  const total=replayProof(raw,replay);
  const separation=path('separation')+'.json',geometry=checked(separation,entry.separation);
  const candidate=cityBuses(path('protected'),entry.protected,raw);
  const proof=checked(path('protected-proof')+'.json',entry.protectedProof);
  const active=replayProof(candidate,proof);
  assert.equal(proof.scope,'protected-subset');
  assert.deepEqual(proof.separation,receipts.slice(0,entry.edition).map(q=>q.separation));
  assert.deepEqual(proof.reused,{digest:raw.anchor.digest,proofSha256:entry.replay,counts:replay.counts});
  assert.deepEqual(geometry.pin,approved);assert.equal(geometry.digest,raw.anchor.digest);
  assert.equal(geometry.groups,total.groups);assert(geometry.minBusM>0);
  assert.equal(geometry.tramPairs,geometry.checked*63);
  assert.equal(geometry.busPairs,(2*total.groups-geometry.checked-1)*geometry.checked/2);

  let newHeld,extension;
  if(!old){
    assert.equal(replay.start,0);assert.equal(replay.end,total.groups);assert.equal(replay.total,total.groups);
    newHeld=exclusions(raw,separation,entry.separation);
    extension=[...raw.routes.keys()];
  }else{
    const delta=changeSet(old.raw,raw,new Set());
    assert(!delta.removed.length&&!delta.changed.length);
    extension=delta.added;
    assert.equal(replay.scope,'station-extension');
    assert.deepEqual(replay.reused,{digest:old.raw.anchor.digest,proofSha256:old.entry.replay,counts:old.replay.counts});
    assert.equal(geometry.baseEvidence,old.geometry.baseEvidence);
    assert.equal(geometry.addedEvidence,entry.replay);
    assert.equal(replay.added.reserve.length,extension.length);
    sameSet(extension,replay.added.reserve.map(s=>s.id));
    for(const q of replay.added.reserve){
      const route=raw.routes.get(q.id);
      assert(route?.shortTurn&&route.city===q.city&&q.rows>0&&q.marginM>0);
    }
    newHeld=new Set();
    for(const q of geometry.errors){
      assert(!newHeld.has(q.group)&&extension.includes(q.group));
      assert.equal(q.tramCity,raw.routes.get(q.group).city);
      assert(q.service&&q.clearanceM===0&&geometry.checks.some(c=>c.group===q.group&&
        c.k===q.k&&c.service===q.service&&c.clearanceM===0));
      newHeld.add(q.group);
    }
  }
  assert.equal(geometry.checked,extension.length);
  const held=new Set([...(old?.held??[]),...newHeld]),delta=changeSet(raw,candidate,held);
  assert(!delta.added.length&&!delta.changed.length);
  sameSet(delta.removed,held);assert.equal(proof.blocked,held.size);
  assert.equal(proof.unavailable.clearance,held.size+(raw.stats.unavailable.clearance??0));
  const added=extension.filter(k=>!newHeld.has(k));
  if(old){
    const changes=changeSet(old.candidate,candidate,new Set());
    assert(!changes.changed.length&&!changes.removed.length);
    sameSet(changes.added,added);
  }
  const summary={inventory:total,active,withheld:selectedCounts(raw,[...held]),
    previouslyActive:old?.candidate.routes.size??0,
    newlyOffered:selectedCounts(candidate,added),newlyWithheld:selectedCounts(raw,[...newHeld])};
  for(const key of ['groups','signs','calls','directions','shortTurns']){
    assert.equal(active[key]+summary.withheld[key],total[key]);
    assert.equal(summary.newlyOffered[key]+(old?.summary.active[key]??0),active[key]);
  }
  return {entry,summary,raw,geometry,replay,held,candidate};
}

export function checkProtected(root,{inspect}={}){
  const versions=[];let old;
  for(const entry of receipts){
    const audit=evidenceFor(root,entry,old);
    versions.push({edition:entry.edition,original:audit.raw.anchor,selected:audit.candidate.anchor,
      ...audit.summary});
    inspect?.(audit,old);
    old=audit;
  }
  return {mode:'operator-separation-evidence',pin:approved,receipts,versions,
    held:zip([...old.held],key=>old.raw.routes.get(key).digest),ticketAuthority:null,formalWrites:0};
}
if(import.meta.main){
  const [root,out]=process.argv.slice(2);assert(out,'ROOT OUT');
  const report=checkProtected(root);
  console.log(put(out,report),JSON.stringify(report.versions.map(q=>q.active)));
}
