import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {apartment,wards} from '../../../site/city2d-atlas.js';
import {sunnyMallId} from '../../../site/city2d-enterprise.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {expand} from '../../../site/city2d-roam.js';
import {createRuralDistrictShardLoader} from '../../../site/city2d-rural-district-shard-loader.js';
import {ruralDistrictShards} from '../../../site/city2d-rural-shard-index.js';
import {schools} from '../../../site/city2d-schools.js';
import {collectResidentialSurveyRecords} from '../xl-map-02-c-national-source.mjs';
import {enumerateSurveySampleTiles,surveyNonresidential} from '../xl-map-02-d-survey.mjs';
import {collectSources,resolveProceduralSource,sourceForAddress} from './sources.mjs';

const oldWorld = () => expand(region(simulate(0)),0,()=>{});
const read = path => JSON.parse(readFileSync(new URL(path,import.meta.url)));
const supplemental = 'road-963543817';

test('original procedural cells and open company fronts are resolved by exact ID only',()=>{
  const map = oldWorld(), old = resolveProceduralSource(map,supplemental);
  assert.equal(old.id,supplemental);
  assert.deepEqual(sourceForAddress(map,supplemental+'#101'),old);
  assert.deepEqual(sourceForAddress(map,supplemental+':1'),old);
  for (const bad of [null,0,'road-0','road-000963543817','road-99999999999999999',
    supplemental+'#105',supplemental+'#0101',supplemental+'#101#101',supplemental+':0',
    supplemental+':999','front-0-648','front-63-0','front-0-3']) assert.equal(sourceForAddress(map,bad),null);
  const shop = {city:0,sites:[3],name:'测试服务',form:1,sector:6,open:true};
  map.syncFronts([shop]);
  const front = sourceForAddress(map,'front-0-3:2');
  assert.equal(front.sector,6);
  assert.equal(front.accessibleLevels,2);
  assert.equal(sourceForAddress(map,'front-0-3:3'),null);
  assert.equal(sourceForAddress(map,'front-0-3#101'),null);
  map.syncFronts([{...shop,sealed:true}]);
  assert.equal(sourceForAddress(map,'front-0-3'),null);
});

test('296 districts include the C/D surveys, verified market and rural sources once',async t=>{
  const {districts,summary} = await collectSources({extraAddresses:[supplemental,supplemental+'#101',supplemental+':1']});
  assert.equal(summary.completeProceduralEnumeration,false);
  assert.equal(summary.officialRightsVerified,false);
  assert.equal(summary.suppliedBuildings,1);
  assert.equal(summary.marketListings,1890);
  assert.equal(summary.additionalFloorCandidates,5746);
  assert.equal(summary.classifiedFloorCandidates,5692);
  assert.equal(summary.unclassifiedFloorCandidates,54);
  assert.equal(summary.parcelHomes,43106);
  assert.equal(summary.rural,43597);
  assert.equal(summary.housing,59788);
  assert.equal(summary.services,19795);
  assert.equal(new Set(districts.map(d=>d.id)).size,296);
  const indexed = new Map(), rooms = new Set(), services = [];
  for (const d of districts) {
    assert.ok(d.housing.length && d.services.length);
    services.push(...d.services);
    for (const s of [...d.services,...d.housing]) {
      assert.equal(s.district,d.id);
      assert.ok(!indexed.has(s.id));
      indexed.set(s.id,s);
      assert.equal(sourceForAddress(null,s.id,indexed),s);
      for (const k of s.keys ?? []) {
        assert.ok(!rooms.has(k));
        rooms.add(k);
        assert.equal(sourceForAddress(null,k,indexed),s);
      }
    }
  }
  assert.equal(rooms.size,summary.homeKeys);
  assert.equal(rooms.size-indexed.get(supplemental).keys.length,182814);
  for (const unit of wards.keys()) {
    const src = indexed.get(apartment(unit).id);
    assert.equal(src.marketUnit,unit);
    assert.ok(rooms.has(src.marketHome));
  }
  for (const s of schools) assert.equal(indexed.get(s.id)?.schoolStage,s.stage);
  assert.equal(services.filter(s=>s.branch!=null).length,126);
  assert.equal(services.filter(s=>s.officeCode!=null).length,3);
  assert.equal(services.filter(s=>s.terminalMode==='航空').length,20);
  assert.equal(services.filter(s=>s.terminalMode==='高铁').length,10);
  assert.equal(indexed.get(sunnyMallId).sunnyMall,true);

  const map = oldWorld(), regions = read('../../../design/world/regions.json');
  const designRows = read('../../society/world63-pop-district-settlement-candidate.json');
  const {samples} = enumerateSurveySampleTiles(designRows);
  const {records} = collectResidentialSurveyRecords(map,regions,samples);
  for (const {review,district} of records) {
    const r = indexed.get(review.door);
    assert.equal(r.district,district);
    assert.deepEqual(r.keys,review.legacyRoomKeys);
    assert.deepEqual(r.dwellingFloors,review.floors.map(f=>f.floor));
  }
  const survey = surveyNonresidential(map,designRows);
  assert.equal(survey.orphan.length,0);
  for (const d of survey.districts) for (const b of d.buildings) {
    const r = indexed.get(b.id);
    assert.equal(r.district,d.district);
    assert.equal(r.use,b.use);
    assert.deepEqual(r.point,b.originalDoorWorld);
    assert.deepEqual(r.rect,b.footprintRectWorld);
    assert.equal(r.terminalMode,b.terminalMode);
  }
  t.diagnostic(JSON.stringify({residentialSources:records.length,nonresidentialSources:survey.observedCount,
    unresolvedSurveyExpectations:survey.missing.length,verifiedShards:ruralDistrictShards.length}));

  // Expensive independent replay of the original game loader. Rebuild from
  // first principles on request, retaining only one district's shard at once.
  if (process.env.REPLAY_RURAL_SHARDS === '1') await replayRuralWorld(indexed,t);
});

async function replayRuralWorld(indexed,t) {
  const mount = await import('../../../site/city2d-rural-parcel-mount.js?v=rural-parcel-batch-ruralParcelBatch603v1-ruralParcel6504v1-ruralParcel16822v1-ruralDistrictShardV1-ruralLongFeeder10kmV1-ruralVerifiedTownChainV1');
  const loader = createRuralDistrictShardLoader(ruralDistrictShards,{
    origin:'https://local.invalid',maxResident:1,
    fetchImpl:url=>new Response(readFileSync(new URL('../../../site/'+url.pathname.split('/').at(-1),import.meta.url)))
  });
  mount.configureRuralParcelShards(loader);
  const map = oldWorld();
  let houses = 0, cells = 0;
  for (const {district,homes} of ruralDistrictShards) {
    assert.equal((await mount.prepareRuralParcelDistrict(district)).homes,homes);
    for (const {parcels,format} of loader.get(district).rows) for (const [key,,receipts] of parcels) {
      cells++;
      for (const receipt of receipts) {
        const id = format===2 ? 'road-'+(key*4+receipt[0]) : receipt[0];
        assert.deepEqual(resolveProceduralSource(map,id),indexed.get(id));
        const actual = mount.readVerifiedRuralPhysicalAddress(map,id+'#101');
        assert.equal(actual?.physicalAddressVerified,true);
        assert.equal(actual.rightsAssigned,false);
        houses++;
      }
    }
  }
  assert.equal(houses,43106);
  assert.equal(cells,33130);
  t.diagnostic(JSON.stringify({actualMapRuralAddresses:houses,actualMapRuralCells:cells}));
}
