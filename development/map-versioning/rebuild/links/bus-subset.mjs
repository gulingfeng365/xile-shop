// Prove retained journeys from the checked original table. Read the selected
// geometry and stops, never replay an already verified identical journey.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {verifiedBusBundle} from './bus-increment.mjs';
import {protectedSelection} from './bus-protect.mjs';
import {busSiteId} from './bus-reader.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');

export function tableCounts(m){
  const c={groups:0,stops:0,calls:0,services:0,journeys:0,through:0,sections:0,replayed:0,
    rescheduled:0,trials:0,shortTurns:0,suspendedSections:m.stats.suspendedSections??0};
  for(const r of m.routes){
    // An admitted duty has n distinct stops and n−1 two-way sections.
    // Every ordered pair has one journey. A section between stops k and
    // k+1 is used by 2*k*(n-k) pairs, hence (n³−n)/3 in total.
    const n=r.stops;
    assert.ok(Number.isSafeInteger(n)&&n>=2&&r.calls===2*(n-1));
    c.groups++;c.stops+=n;c.calls+=r.calls;c.services+=n-1;
    c.journeys+=n*(n-1);c.through+=n*(n-1)-r.calls;c.sections+=(n**3-n)/3;
    if(r.group==='silver-bus:01'){assert.equal(n,2);c.trials+=2}
    if(r.shortTurn)c.shortTurns++;else if(r.timetableTag)c.rescheduled++;
  }
  c.replayed=c.journeys;
  assert.equal(c.trials,2);
  for(const k of ['groups','stops','calls','services','journeys','rescheduled','shortTurns','suspendedSections'])
    assert.equal(c[k],m.stats[k]??0,k);
  return c;
}

export function checkSubset(read,anchor,source,journeys,checks){
  const old=verifiedBusBundle(source.read,source.anchor),next=verifiedBusBundle(read,anchor);
  assert.equal(old.m.source,next.m.source);assert.deepEqual(old.m.pin,next.m.pin);
  assert.equal(sha(journeys.bytes),journeys.digest);
  const q=JSON.parse(journeys.bytes);
  assert.equal(q.digest,source.anchor.digest);assert.deepEqual(q.pin,anchor.pin);
  assert.deepEqual(q.errors,[]);
  if(checks.length===1){
    assert.equal(q.start,0);assert.equal(q.end,old.routes.size);assert.equal(q.total,q.end);
    assert.ok(!q.scope);
  }else assert.equal(q.scope,'station-extension');
  assert.deepEqual(q.counts,tableCounts(old.m));
  const blocked=protectedSelection(old.m,source.anchor,checks);
  for(const [key,r] of old.routes){
    if(blocked.has(key))assert.ok(!next.routes.has(key));
    else{
      assert.deepEqual(next.routes.get(key),r);
      assert.match(r.key,/^links\/bus-map\/r-\d{4}\.json$/);
      const bytes=read(r.key);
      assert.equal(bytes.length,r.bytes);assert.equal(sha(bytes),r.digest);
    }
  }
  assert.equal(next.routes.size+blocked.size,old.routes.size);
  for(const [id,s] of old.stops){
    const [, ,name]=s;
    const key=id.startsWith('silver-right:')?'silver-bus:01':id.slice(9,-name.length-1);
    assert.ok(id===busSiteId(key,name)&&old.routes.has(key));
    if(blocked.has(key))assert.ok(!next.stops.has(id));
    else assert.deepEqual(next.stops.get(id),s);
  }
  for(const id of next.stops.keys())assert.ok(old.stops.has(id));
  const counts=tableCounts(next.m);
  return {scope:'protected-subset',pin:anchor.pin,digest:anchor.digest,
    reused:{digest:source.anchor.digest,proofSha256:journeys.digest,counts:q.counts},
    blocked:blocked.size,separation:checks.map(r=>r.digest),counts,unavailable:next.m.stats.unavailable,errors:[]};
}
if(import.meta.main){
  const [root,pin,base,basePin,proof,shaProof,clearance,shaClearance,more,shaMore,...extra]=process.argv.slice(2);
  assert.ok(root&&pin&&base&&basePin&&proof&&shaProof&&clearance&&shaClearance&&!!more===!!shaMore&&!extra.length,
    'bus-subset.mjs ROOT PIN PRIOR PRIOR_PIN JOURNEYS SHA SEPARATION SHA [DELTA_SEPARATION SHA]');
  const read=root=>key=>readFileSync(join(root,key)),parse=path=>JSON.parse(readFileSync(path));
  const item=(path,digest)=>({bytes:readFileSync(path),digest}),checks=[item(clearance,shaClearance)];
  if(more)checks.push(item(more,shaMore));
  console.log(JSON.stringify(checkSubset(read(root),parse(pin),{read:read(base),anchor:parse(basePin)},
    item(proof,shaProof),checks)));
}
