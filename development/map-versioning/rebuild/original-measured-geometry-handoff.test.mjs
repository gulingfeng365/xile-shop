import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {prepareOriginalMeasuredGeometryHandoff,openMeasuredGeometryHandoff,originalMeasuredHandoffDigest} from './original-measured-geometry-handoff.mjs';
import {requirePin} from '../../../site/city2d-map-contract.js';
import {openVerifiedSchoolBoundaryContext} from './school-campus-site-review.mjs';
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const explicitBytes=gunzipSync(Buffer.from(readFileSync(new URL('./evidence/explicit-measured-floor-typed-draft-v1.json.gzip.b64',import.meta.url),'utf8'),'base64'));
test('real original map and exact source proofs compile a reusable measured geometry handoff',{skip:!process.env.XL_MEASURED_MAP_ROOT||!process.env.XL_LEGACY_REAR_REVIEW_RAW||!process.env.XL_SCALE_COMPOSITION_RAW},()=>{
 const args={mapRoot:process.env.XL_MEASURED_MAP_ROOT,legacyBytes:readFileSync(process.env.XL_LEGACY_REAR_REVIEW_RAW),explicitBytes,compositionBytes:readFileSync(process.env.XL_SCALE_COMPOSITION_RAW)};
 const a=prepareOriginalMeasuredGeometryHandoff(args),b=a.manifest(),expected={expectedParentPin:b.parentPin,expectedHandoffDigest:originalMeasuredHandoffDigest};
 assert.equal(a.handoffDigest,digest(b));assert.equal(a.handoffDigest,originalMeasuredHandoffDigest);
 assert.deepEqual(b.summary,{buildings:252,floors:4002,uniqueFloorPatterns:37,oldWorldPoints:329300,separateAreaContribution:false});
 const reader=openMeasuredGeometryHandoff(JSON.parse(JSON.stringify(b)),expected);
 let n=0;for(const r of b.buildings)for(const f of r.floors){
  const q={parentPin:b.parentPin,handoffDigest:a.handoffDigest,district:r.anchor.district,buildingId:r.anchor.buildingId,originalSpecDigest:r.anchor.originalSpecDigest,level:f.level};
  assert.equal(reader.classifyOwner(q),'selected');const x=reader.readFloor(q);assert.ok(x&&x.mayActivate===false&&x.actualSignedChildPin===null);
  assert.deepEqual(x.anchor,r.anchor);assert.deepEqual(x.worldPhysicalParts,f.worldPhysicalParts);
  assert.deepEqual(x.geometry,b.patterns.find(p=>p.patternDigest===f.patternDigest).geometry);
  assert.equal(reader.readFloor({...q,originalSpecDigest:'wrong'}),null);
  assert.equal(reader.readFloor({...q,level:r.anchor.levels+1}),null);assert.equal(reader.classifyOwner({...q,originalSpecDigest:'wrong'}),'selected');
  assert.equal(reader.readFloor({...q,handoffDigest:'wrong'}),null);n++;
 }
 assert.equal(n,4002);
 const r=b.buildings[0],q={parentPin:b.parentPin,handoffDigest:a.handoffDigest,district:r.anchor.district,buildingId:r.anchor.buildingId,originalSpecDigest:r.anchor.originalSpecDigest,level:1};
 reader.readFloor(q).anchor.door.point[0]++;assert.deepEqual(reader.readFloor(q).anchor,r.anchor);
 assert.equal(reader.classifyOwner({...q,buildingId:'no-selected-owner'}),'unverified-owner');
 // A selected ID can never be treated as a v1 nonselected owner in another district.
 const genuineOtherDistrict=b.buildings.find(x=>x.anchor.district!==q.district).anchor.district;
 assert.equal(reader.classifyOwner({...q,district:genuineOtherDistrict}),'invalid-scope');
 assert.equal(reader.readFloor({...q,district:genuineOtherDistrict}),null);
 assert.equal(reader.classifyOwner({...q,district:'unknown-district'}),'invalid-scope');
 const actual=openVerifiedSchoolBoundaryContext(args.mapRoot),originalLot=actual.districtFor('YD-BC-01-D01').view.locate('district-33-4');assert.ok(originalLot);
 const unselected={...q,district:originalLot.district,buildingId:originalLot.id,originalSpecDigest:digest(originalLot.spec)};
 assert.equal(reader.classifyOwner(unselected),'unverified-owner'); // no authenticated map loaded
 const withOriginal=openMeasuredGeometryHandoff(JSON.parse(JSON.stringify(b)),{...expected,mapRoot:args.mapRoot});
 assert.equal(withOriginal.classifyOwner(unselected),'not-selected');
 assert.equal(withOriginal.readFloor(unselected),null); // unchanged existing v1 owner handles it
 assert.equal(withOriginal.classifyOwner({...unselected,district:genuineOtherDistrict}),'unverified-owner');
 assert.equal(withOriginal.classifyOwner({...unselected,originalSpecDigest:'wrong'}),'unverified-owner');
 assert.equal(withOriginal.classifyOwner({...unselected,district:'unknown-district'}),'unverified-owner');
 assert.equal(withOriginal.classifyOwner({...unselected,buildingId:'no-selected-owner'}),'unverified-owner');
 assert.equal(withOriginal.classifyOwner({...q,district:genuineOtherDistrict}),'invalid-scope');
 assert.equal(reader.classifyOwner({...q,parentPin:{...q.parentPin,minor:1}}),'invalid-scope');
 assert.throws(()=>requirePin({...q.parentPin,minor:1}));
 const bad=structuredClone(b);bad.buildings[0].anchor.door.point[0]++;
 assert.throws(()=>openMeasuredGeometryHandoff(bad,expected));
 assert.throws(()=>openMeasuredGeometryHandoff(bad,{...expected,expectedHandoffDigest:digest(bad)}));
 assert.throws(()=>openMeasuredGeometryHandoff({...b,mayActivate:true},expected));
 assert.throws(()=>openMeasuredGeometryHandoff(b,{...expected,expectedParentPin:{...b.parentPin,revision:'not-current'}}));
 assert.throws(()=>prepareOriginalMeasuredGeometryHandoff({...args,legacyBytes:Buffer.concat([args.legacyBytes,Buffer.from(' ')])}));
});
