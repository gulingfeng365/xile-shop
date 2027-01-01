// Recompute a district's operating graph after frequency changes. Return
// only a detached candidate with every unrelated depot and link intact.
import assert from 'node:assert/strict';
import {isDeepStrictEqual as same} from 'node:util';
import {hash} from '../artifact.mjs';
import {planRailYards} from '../rail-yard.mjs';
import {planRailLinks} from '../rail-link.mjs';
import {auditRailClearance} from '../rail-link-check.mjs';
import {auditRailTimings} from '../rail-link-timing.mjs';
import {verifyDoorBook} from '../review/stations/two-stops.mjs';
import {lineWithInterval} from './frequency.mjs';

function variant(base,ctx,links,choices){
  const selected=new Map(choices.map(q=>[q.line,q]));
  assert.equal(selected.size,choices.length);
  const lines=base.metro.lines.map(l=>selected.has(l.id)?lineWithInterval(l,selected.get(l.id)):l);
  assert.equal(lines.filter(l=>selected.has(l.id)).length,choices.length);
  const next={...base,metro:{...base.metro,lines}};
  if(!same(planRailLinks(next,ctx).links,links))return {reason:'interchange-selection'};
  const changed=new Set(choices.filter(r=>r.from!==r.to).map(r=>r.line));
  if(changed.size){
    let yards;
    try{yards=planRailYards(next,ctx).yards}
    catch(e){
      if(!/no safe rail yard|no physical staff entrance/.test(e.message))throw e;
      return {reason:'depot-clearance'};
    }
    for(const y of base.metro.yards)if(y.feeds.some(([id])=>!changed.has(id))&&!yards.some(q=>same(q,y)))
      return {reason:'depot-dependency'};
    next.metro.yards=yards;
  }
  return {next};
}

export function patchFrequencies(area,base,ctx,options){
  const {links}=planRailLinks(base,ctx);
  auditRailTimings(base,links,area.pin);
  const initial=hash(base),rejected=[];
  const result=variant(base,ctx,links,options);
  let next=result.next,accepted=options;
  if(result.reason){
    next=base;accepted=[];
    const order=options.toSorted((a,b)=>b.releasedKmH-a.releasedKmH||(a.line<b.line?-1:1));
    for(const row of order){
      const combined=variant(base,ctx,links,[...accepted,row]);
      if(combined.reason)rejected.push({line:row.line,reason:combined.reason});
      else{next=combined.next;accepted.push(row)}
    }
  }
  const survey=auditRailClearance(next,ctx,links);
  const timing=auditRailTimings(next,links,area.pin);
  const yards=planRailYards(next,ctx);
  assert.deepEqual(next.metro.yards,yards.yards);
  assert.equal(initial,hash(base));
  assert.deepEqual(next.places,area.shard.places);
  const book=verifyDoorBook(area.shard,next);
  return {next,accepted,rejected,verified:{book,yards:yards.stats,galleries:survey,
    links:links.length,transferDirections:timing.directions}};
}
