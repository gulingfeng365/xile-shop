// Unpriced offline clock enumeration. No account or client can seed it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {linksFixture} from './fixture.mjs';
import {linkGround} from './net.mjs';
import {silverGroup} from './bus.mjs';
import {railDispatches,tramDispatches,busDispatches,summarizeDispatches} from './dispatch-audit.mjs';

test('exactly 80 distinct physical dispatches for 22 rail directions in a warmed 20 minute cycle',async()=>{
  const {original}=await linksFixture();
  const rows=railDispatches(original),t=summarizeDispatches(rows);
  assert.equal(rows.length,22);
  assert.equal(t.hsr.sampleRuns,78);assert.equal(t.rail.sampleRuns,2);
  assert.equal(t.hsr.sampleCapacity,78*384);
  assert.ok(rows.every(r=>r.originalTrial===(r.dispatchService==='K102')));
  assert.throws(()=>summarizeDispatches([...rows,rows[0]]));
});

test('every one of 29,106 stop pairs maps to one of 126 tram direction chains per headway',()=>{
  const rows=tramDispatches(),{tram}=summarizeDispatches(rows);
  assert.equal(tram.ticketOptions,63*22*21);assert.equal(tram.sampleRuns,63*2);
  assert.equal(tram.sampleCapacity,126*48);
  assert.ok(rows.every(r=>r.runMetres===2205&&r.periodMs===6400));
});

test('one free Silver circuit includes both passenger directions and never overlaps its next departure',async()=>{
  const fixture=await linksFixture();
  const g=await silverGroup(fixture.original,linkGround(fixture)),r=busDispatches(g);
  const {silver}=summarizeDispatches([r]);
  assert.ok(r.originalTrial);assert.equal(silver.sampleRuns,1);assert.equal(silver.sampleCapacity,36);
  assert.equal(silver.ticketOptions,2);assert.equal(silver.crossCycle,0);
  assert.equal(silver.sampleRunMetres,Math.round(g.calls.reduce((n,c)=>n+c.length,0)/24));
});
