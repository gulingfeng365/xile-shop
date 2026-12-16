import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as space from '../../world/space.mjs';
import {ecologyAt,makeCandidateEcology} from './rural-ecology.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../../../design/world/'+name,import.meta.url),'utf8'));
const f=JSON.parse(readFileSync(new URL('../../world/review/XL-GEO-1.0-rc1/r2-district-query-fixtures.json',import.meta.url)));
const [inside,edge]=f.samples,context={eventId:'freedom/geo-test',clock:f.clockContext};
test('candidate geography resolves to an exact district ecology, never parcel claims',()=>{
 const r=ecologyAt(...inside.pointEastSouthKm,context);
 assert.equal(r.districtId,'YD-QL-04-D01');
 assert.equal(r.sourceRevision,f.sourceRevision);
 assert.deepEqual(r.ecology,read('ecosystems.json').districts[r.districtId]);
 for(const k of ['parcelSuitability','protectionStatus','speciesStatus']) assert.equal(r[k],'unknown');
 assert.throws(()=>{r.ecology.soil='mutated'},TypeError);
});
test('edge and outside retain unknown, shared clock still required',()=>{
 const r=ecologyAt(...edge.pointEastSouthKm,context);
 assert.equal(r.ambiguous,true);assert.equal(r.ecology,null);
 assert.equal(ecologyAt(-2,-2,context).ecology,null);
 assert.throws(()=>ecologyAt(...inside.pointEastSouthKm),/eventId/);
});
test('stale metadata, wrong coverage and invented protection zones fail closed',()=>{
 const base=read('ecosystems.json'),territories=read('territories.json'),d={...base.districts};delete d[inside.expectedDistrictId];
 assert.throws(()=>makeCandidateEcology(space,{...base,version:'draft'},territories),/incompatible/);
 assert.throws(()=>makeCandidateEcology(space,{...base,zones:[]},territories),/coverage/);
 assert.throws(()=>makeCandidateEcology(space,{...base,districts:d},territories),/coverage/);
});
