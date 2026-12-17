import test from 'node:test';
import assert from 'node:assert/strict';
import {assessFareChange} from './fare-impact.mjs';
const base={phase:'effective',lineId:'city-silver-1',revision:1,previousFare:1,newFare:100,standardFare:1,
 regularRiders:900,alternativeShare:.6,commuterDependence:.8,mobilization:.85,activationWorldMs:1802479753842,publicOffice:'district-bus-office'};
test('only a real effective scheduled price revision creates a deterministic simulation event',()=>{
 assert.equal(assessFareChange({...base,phase:'proposed'}),null);
 assert.equal(assessFareChange({...base,phase:'rejected'}),null);
 const r=assessFareChange(base);
 assert.deepEqual(r,assessFareChange({...base}));
 assert.notEqual(r.eventId,assessFareChange({...base,revision:2}).eventId);
 assert.ok(r.projectedRiders<base.regularRiders*.6);assert.ok(r.complaints>200);assert.ok(r.sentiment<0);
});
test('strong tariff shock may draw real office protest but never manufactures injuries',()=>{
 const results=Array.from({length:24},(_,i)=>assessFareChange({...base,revision:i+1}));
 assert.ok(results.some(x=>x.protest?.estimatedPeople>=3));
 assert.ok(results.some(x=>x.protest===null));
 for(const r of results){assert.equal('injuries'in r,false);assert.ok(r.effectsRequireEvidence.includes('injury'))}
 assert.equal(assessFareChange({...base,publicOffice:undefined}).protest,null);
});
test('alternative transport changes demand, and relief doesn’t generate a protest',()=>{
 const a=assessFareChange({...base,alternativeShare:0}),b=assessFareChange({...base,alternativeShare:1});
 assert.ok(b.projectedRiders<a.projectedRiders);
 const drop=assessFareChange({...base,previousFare:100,newFare:1});
 assert.equal(drop.complaints,0);assert.equal(drop.protest,null);assert.ok(drop.sentiment>0);
});
