// CITY_NATIONAL=1 VERIFY_BUNDLE_ROOT=SEALED_DIRECTORY node --test development/map-versioning/rebuild/verify-bundle.test.mjs
// Set VERIFY_BUNDLE_FULL=1 for the full replay, and optionally VERIFY_BUNDLE_PARENT for one amendment.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {appendFileSync,cpSync,mkdtempSync,readFileSync,rmSync,unlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {metre} from '../../../site/city2d-grid.js';
import {layoutBlock,streetRect} from '../../../site/city2d-rebuild-block.js';
import {districtPath,encode,hash} from './artifact.mjs';
import {housingDesign} from './housing-design.mjs';
import {designService} from './services.mjs';
import {verifyBundle,verifyDirectory,verifyMeasuredBlock} from './verify-bundle.mjs';

const house=housingDesign({type:'detached',householdSize:3,grade:2,levels:2,perFloor:1});
const shop=designService('shop');
const building=(id,spec)=>({district:'YD-BC-01-D01',id,spec});
const block=vertical=>layoutBlock(streetRect(411,902,2,2),vertical,
  [building('shop',shop),building('road-1',house)],[building('road-2',house),building('road-3',house)]);

test('measured lot, entrance, footprint and every permanent bay are counted across four orientations',()=>{
  for(const vertical of [true,false]){
    const b=block(vertical),first=structuredClone(b),result=verifyMeasuredBlock(b);
    const bays=b.lots.flatMap(l=>l.bays);
    assert.equal(result.parcels,4);
    assert.equal(result.entrances,4);
    assert.equal(result.parking,bays.length);
    assert.equal(result.parkingArea,bays.reduce((n,[,,w,h])=>n+w*h,0));
    assert.equal(result.footprintArea,3*house.frontage*house.depth+shop.frontage*shop.depth);
    assert(result.parcelArea/metre**2>result.footprintArea/metre**2);
    assert.deepEqual(b,first);
  }
});

test('missing or conflicting geometry fails even with a valid original template',()=>{
  for(const alter of [
    (l,b)=>{l.id=l.plotId=b.lots[1].id},
    l=>l.plotId='other', l=>l.point[1]+=1, l=>l.rect[0]+=1, l=>l.parcel[0]-=2000,
    l=>l.bays.length=0, l=>l.bays[0][0]=-4000, l=>l.bays[0]=l.bays[1],
    (l,b)=>l.bays[0]=b.lots[1].bays[0], (l,b)=>l.parcel=b.lots[1].parcel,
    (l,b)=>b.roads.push(l.rect), (l,b)=>b.stations=[{rect:l.approach}]
  ]){
    const b=structuredClone(block(false));
    alter(b.lots[0],b);
    assert.throws(()=>verifyMeasuredBlock(b),alter.toString());
  }
});

test('edited measurements, capacity and room numbers must be proved by the canonical floor plans',()=>{
  for(const alter of [
    b=>b.lots[1].spec.slotMasks=[0,1], b=>b.lots[1].spec.units++,
    b=>b.lots[1].spec.people++, b=>b.lots[0].spec.walkableM2-=1,
    b=>b.lots[0].spec.capacity.amount++, b=>b.lots[0].spec.operatingCapacity=50,
    b=>b.lots[0].spec.grossM2*=1.5
  ]){
    const b=structuredClone(block(true));
    alter(b);
    assert.throws(()=>verifyMeasuredBlock(b),alter.toString());
  }
});

const root=process.env.VERIFY_BUNDLE_ROOT;
const read=(dir,file)=>JSON.parse(readFileSync(join(dir,file)));
test('a local pin, hashes or summary alone cannot cover substituted or extra files',{skip:!root},t=>{
  const scratch=mkdtempSync(join(tmpdir(),'xl-verify-'));
  t.after(()=>rmSync(scratch,{recursive:true,force:true}));
  const dir=join(scratch,'copy');
  cpSync(root,dir,{recursive:true});
  const expected=read(root,'pin.json');
  const {artifact}=verifyDirectory(dir,expected);
  assert.deepEqual(artifact.pin,expected);
  assert.throws(()=>verifyDirectory(dir,{...expected,unitsPerMetre:1}),/incompatible/);
  assert.throws(()=>verifyDirectory(dir,{...expected,manifestDigest:'0'.repeat(64)}),/stale/);
  const extra=join(dir,'districts','undeclared.json');
  writeFileSync(extra,'{}');
  assert.throws(()=>verifyDirectory(dir),/unexpected district/);
  unlinkSync(extra);
  const row=artifact.manifest.districts[0],file=districtPath(dir,row.id),bytes=readFileSync(file);
  appendFileSync(file,' ');
  assert.throws(()=>artifact.district(row.id),/map artifact mismatch/);
  assert.deepEqual(readFileSync(districtPath(root,row.id)),bytes);
  writeFileSync(file,bytes);
  const index=join(dir,'manifest.json');
  appendFileSync(index,' ');
  assert.throws(()=>verifyDirectory(dir),/unverified national manifest/);
  writeFileSync(index,encode(artifact.manifest));

  // Deliberately recompute all local digests for a bad directory on the copy.
  // Even without an external expected pin it must fail the namespace check.
  const directory=artifact.directory();
  const entry=directory.find(d=>d.doors.length>1);
  entry.doors[1]=entry.doors[0];
  writeFileSync(join(dir,'directory.json'),encode(directory));
  const {revision,...body}=artifact.manifest;
  body.directory={digest:hash(directory),bytes:encode(directory).length};
  const m={...body,revision:'xl-map-02-'+hash(body).slice(0,24)};
  writeFileSync(index,encode(m));
  writeFileSync(join(dir,'pin.json'),encode({...expected,revision:m.revision,manifestDigest:hash(m)}));
  assert.throws(()=>verifyDirectory(dir),/duplicate or reserved/);
  assert.deepEqual(read(root,'pin.json'),expected);
});

test('pinned national replay derives physical totals from every district and all source programmes',
  {skip:!root || process.env.VERIFY_BUNDLE_FULL!=='1'},async t=>{
    const expectedPin=process.env.VERIFY_BUNDLE_PIN?
      JSON.parse(readFileSync(process.env.VERIFY_BUNDLE_PIN)):read(root,'pin.json'),m=read(root,'manifest.json');
    const parents=process.env.VERIFY_BUNDLE_PARENT?[process.env.VERIFY_BUNDLE_PARENT]:[];
    const baseRoot=process.env.REGIONAL_BASE;
    const report=await verifyBundle(root,{expectedPin,parents,baseRoot});
    assert.equal(report.ok,true);
    assert.equal(report.baselineVerified,!!baseRoot);
    assert.deepEqual(report.pin,expectedPin);
    assert.equal(report.writes,0);
    assert.equal(report.releaseApproved,false);
    assert.equal(report.liveRightsVerified,false);
    assert.equal(report.verifiedParentRevisions,parents.length);
    assert.equal(report.districts,296);
    assert.equal(report.entrances,m.summary.streets.buildings);
    assert.equal(report.parking,m.summary.streets.parking);
    assert.equal(report.oldHomeKeys,m.sourceSurvey.homeKeys);
    assert.equal(report.newDoors+report.oldDoors,report.parcels);
    assert.equal(report.housing.units,m.summary.housing.units);
    assert.equal(report.services.schoolSeats,m.summary.services.schoolSeats);
    assert.equal(report.streets.metroDoors+report.streets.walkDoors,report.streets.extraBuildings);
    assert(Math.abs(report.areaM2.footprints-m.summary.housing.footprintM2-m.summary.services.footprintM2)<.001);
    assert.deepEqual(read(root,'pin.json'),expectedPin);
    t.diagnostic(report.parcels+' plots, peak RSS '+report.peakRssMiB+' MiB');
  });
