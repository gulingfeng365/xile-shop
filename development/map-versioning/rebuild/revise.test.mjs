// CITY_NATIONAL=1 [REVISE_ROOT=SEALED_DIRECTORY] node --test development/map-versioning/rebuild/revise.test.mjs
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {appendFileSync,existsSync,mkdtempSync,readFileSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {mapFormat,newBuildingId,parkingSpaces} from '../../../site/city2d-map-contract.js';
import {createMapUpdates} from '../../../site/city2d-map-updates.js';
import {createRevisionCompatibility} from '../../../site/city2d-rebuild-compat.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {housingFloor,housingSlots} from '../../../site/city2d-rebuild-housing.js';
import {blockClear} from '../../../site/city2d-rebuild-physics.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {districtPath,railSurvey,readArtifact} from './artifact.mjs';
import {housingDesign} from './housing-design.mjs';
import {designService} from './services.mjs';
import {previewGeometry,revise,rollbackRevision} from './revise.mjs';

const district='YD-BC-02-D01',id='road-597308753';
const place='YD-BC-02/village/0005',second=newBuildingId(place,1);
const home=housingDesign({type:'detached',householdSize:4,bedsPerUnit:6,grade:2,levels:2,perFloor:1});
const large=housingDesign({...home,grade:3});
const shop=designService('shop');
const taller=designService('shop',{programLevels:2});

function fixture() {
  return {district,city:'YD-BC-02',state:'YD-BC',format:mapFormat,
    specs:[home,shop],legacy:[[id,0,'示例住宅',{rural:true}]],
    places:[{id:place,name:'示例村',kind:'village',highWater:3,
      blocks:[[14900,7200,2,2,1,[1,0],[-1,1],1]]}]};
}
const turn={district,id,facing:'S',spec:large};
const expand={district,id:second,spec:taller};

const floorPlan=(spec,n)=>(spec.kind==='housing'?housingFloor:serviceFloor)(spec,n);
function reader(a,b,sourcePin,pin,options={}) {
  return createRevisionCompatibility({sourcePin,pin,previousLot:a.locate,locate:b.locate,floorPlan,
    streetClear:(x,y)=>blockClear(b.at(x,y),[x,y]),
    authorize:({home,actorId})=>!!home && actorId==='sample',...options});
}
function reenter(from,to,sourcePin,pin,door) {
  const old=from.locate(door),next=to.locate(door);
  const go=reader(from,to,sourcePin,pin),back=reader(to,from,pin,sourcePin);
  const home=door+'#101',options={home,actorId:'sample'};
  const f=old.spec.levels===2 && old.spec.type==='detached'?2:1;
  const room=floorPlan(old.spec,f).rooms.find(r=>r.unit==='101');
  const pose={mode:'national-63',version:2,scene:'indoor',locationId:door,floor:f,
    x:room.point[0],y:room.point[1],streetX:old.point[0],streetY:old.point[1],mapRevision:sourcePin.revision};
  const forward=go.restore(pose,options);
  assert.equal(forward.reason,'same-home');
  assert.equal(forward.pose.floor,f);
  assert.equal(forward.pose.locationId,door);
  assert.equal(forward.pose.mapManifestDigest,pin.manifestDigest);
  assert.deepEqual([forward.pose.streetX,forward.pose.streetY],next.point);
  assert.deepEqual(go.undo(forward.rollback),pose);
  assert.equal(back.undo(forward.rollback),null);
  const reversed=back.restore(forward.pose,options);
  assert.equal(reversed.reason,'same-home');
  assert.deepEqual([reversed.pose.streetX,reversed.pose.streetY],old.point);
  assert.equal(go.restore(pose,{home}).reason,'public-door-only');
  assert.equal(go.restore({...pose,mapRevision:undefined},options).reason,'unexpected-pose-revision');
  assert.equal(go.restore({...pose,mapManifestDigest:pin.manifestDigest},options).reason,'unexpected-pose-revision');
  assert.equal(go.restore({...pose,x:0,y:0},options).reason,'blocked-source-interior');
}

test('later revisions keep old and allocated room keys, fence both snapshots and reject invented bays',()=>{
  const s=fixture(),a=openDistrict(s),b=openDistrict(previewGeometry(s,[turn,expand]).shard);
  const parent={...mapFormat,revision:'a',manifestDigest:'1'.repeat(64)};
  const child={...mapFormat,revision:'b',manifestDigest:'2'.repeat(64)};
  reenter(a,b,parent,child,id);
  reenter(a,b,parent,child,newBuildingId(place,2));
  let current=parent;
  const changed=reader(a,b,parent,child,{readSourcePin:()=>current,
    previousLot:key=>{current=child;return a.locate(key)}});
  assert.equal(changed.resolve(id).reason,'stale-map-revision');
  assert.throws(()=>reader(a,b,parent,parent),/distinct/);
  const store=b.locate(second);
  const saved={mode:'national-63',version:2,scene:'indoor',locationId:second,floor:2,
    x:200,y:200,streetX:store.point[0],streetY:store.point[1],mapRevision:child.revision};
  const back=reader(b,a,child,parent);
  const blocked=back.restore(saved);
  assert.equal(blocked.reason,'target-floor-unavailable');
  assert.deepEqual(back.undo(blocked.rollback),saved);
  const bays=parkingSpaces(b.locate(id));
  const move=reader(a,b,parent,child,{parking:key=>bays.find(r=>r.id===key),verifyRecord:()=>true});
  const plan=old=>move.planMigration({sourceRevision:parent.revision,parkingAssignments:[
    {id:'sample',vehicleId:'sample-car',buildingId:id,parkingId:old,targetParkingId:bays[0].id}
  ]});
  assert.equal(plan(bays[0].id).parkingAssignments[0].targetParkingId,bays[0].id);
  assert.equal(plan(bays[1].id).reason,'previous-bay-unavailable');
});

test('one coherent edit preserves permanent serials, home slots and every existing bay',()=>{
  const input=fixture(),old=structuredClone(input),a=openDistrict(input);
  const outcome=previewGeometry(input,[turn,expand]);
  assert.deepEqual(outcome,previewGeometry(input,[expand,turn]));
  assert.deepEqual(input,old);
  const {shard,changes}=outcome,b=openDistrict(shard);
  assert.equal(shard.places[0].highWater,3);
  assert.equal(shard.places[0].blocks[0][7],1);
  assert.equal(b.locate(id).facing,'S');
  assert.deepEqual(b.locate(id).spec,large);
  assert.deepEqual(b.locate(second).spec,taller);
  assert.equal(housingSlots(b.locate(id).spec,1)[0].room,'101');
  assert.deepEqual(housingSlots(b.locate(id).spec,2),[]);
  const next=[...b.blocks()][0].lots;
  const earlier=[...a.blocks()][0].lots;
  assert.deepEqual(next.map(l=>l.id),earlier.map(l=>l.id));
  for(const lot of next){
    const oldBays=parkingSpaces(a.locate(lot.id)).map(p=>p.id);
    assert.deepEqual(parkingSpaces(lot).slice(0,oldBays.length).map(p=>p.id),oldBays);
  }
  const change=changes.find(c=>c.kind==='building'&&c.id===id);
  assert.deepEqual(change.before.bounds,a.locate(id).parcel);
  assert.deepEqual(change.after.bounds,b.locate(id).parcel);
  assert.equal(change.before.streets.length,8);
  assert.equal(changes.filter(c=>c.kind==='building').length,4);
  assert.equal(changes.filter(c=>c.kind==='door').length,4);
  assert(changes.some(c=>c.kind==='parking'));
  assert.doesNotMatch(JSON.stringify(changes),/示例住宅|#101|income|household/);
});

test('rejects ambiguous, stale, forged, overcrowded or transport-dependent geometry',()=>{
  for(const bad of [
    [],[turn,turn],[{...turn,actor:'private'}],[{...turn,id:'missing'}],[{...turn,district:'other'}],
    [{district,id,facing:'E'}],[{...turn,facing:'west'}],[{...turn,spec:{...large,freeM2:0}}],
    [{...turn,spec:housingDesign({...home,bedsPerUnit:4})}],[{...turn,spec:shop}],
    [turn,{district,id:second,facing:'W'}]
  ])assert.throws(()=>previewGeometry(fixture(),bad));
  const station=fixture();
  station.places[0].blocks[0].push(0,[0,'station-sample','示例站']);
  assert.throws(()=>previewGeometry(station,[turn]),/transit rebuild/);
  const terminal=fixture();
  terminal.legacy[0][3].terminalMode='高铁';
  assert.throws(()=>previewGeometry(terminal,[expand]),/transit rebuild/);
  const ledger=fixture();
  ledger.places[0].highWater++;
  assert.throws(()=>previewGeometry(ledger,[turn]),/serial/);
  const smaller=fixture();
  smaller.specs[1]=taller;
  assert.throws(()=>previewGeometry(smaller,[{...expand,spec:shop}]),/retirement/);
  const occupied=fixture();
  occupied.places[0].blocks[0].splice(2,2,1,1);
  assert.throws(()=>previewGeometry(occupied,[turn]));
});

test('same room count cannot conceal swapped dwelling floors or an invented key',()=>{
  const s=fixture();
  s.specs[0]=housingDesign({type:'lowrise',levels:2,grade:2,perFloor:2,householdSize:2,slotMasks:[1,2]});
  const other=housingDesign({...s.specs[0],slotMasks:[2,1]});
  assert.equal(other.units,s.specs[0].units);
  assert.throws(()=>previewGeometry(s,[{district,id,spec:other}]),/room/);
  const unnumbered=fixture();
  unnumbered.specs[0]=housingDesign({...home,unnumbered:true});
  assert.throws(()=>previewGeometry(unnumbered,[turn]),/room/);
});

const root=process.env.REVISE_ROOT;
test('real amended and restored national snapshots stay independently readable',{skip:!root},t=>{
  const temp=mkdtempSync(join(tmpdir(),'xl-map-revise-'));
  t.after(()=>rmSync(temp,{recursive:true,force:true}));
  const readPin=dir=>JSON.parse(readFileSync(join(dir,'pin.json')));
  const expected=readPin(root),parent=readArtifact(root,expected);
  const output=join(temp,'child');
  const patch={root,expected,output,edits:[turn]};
  assert.throws(()=>revise({...patch,expected:{...expected,manifestDigest:'0'.repeat(64)}}),/stale/);
  assert.throws(()=>revise({...patch,output:root}),/independent/);
  assert.throws(()=>revise({...patch,output:join(root,'nested')}),/independent/);
  assert.throws(()=>revise({...patch,edits:[turn,{district,id:'unresolved',spec:taller}]}),/unknown/);
  assert(!existsSync(output));

  const result=revise(patch);
  assert.deepEqual(result.previous,expected);
  assert.deepEqual(readPin(root),expected);
  assert.notEqual(result.pin.revision,expected.revision);
  assert.deepEqual(result.dirty,[district]);
  assert.throws(()=>revise(patch),/independent/);
  const child=readArtifact(output,result.pin);
  const baseline=parent.manifest;
  assert.deepEqual(child.directory(),parent.directory());
  assert.deepEqual(child.manifest.amendment.parent,expected);
  assert.deepEqual(child.manifest.amendment.changes,result.changes);
  assert.equal(child.manifest.stationReview,undefined);
  assert.deepEqual(railSurvey(child.manifest),railSurvey(baseline));
  if(railSurvey(baseline)){
    assert.deepEqual(child.manifest.amendment.railSurvey,railSurvey(baseline));
    assert.deepEqual(child.district(district).metro,parent.district(district).metro);
    assert.throws(()=>railSurvey({...child.manifest,stationReview:railSurvey(baseline)}),/ambiguous/);
  }
  assert.deepEqual(baseline.districts.filter((r,n)=>r.digest!==child.manifest.districts[n].digest)
    .map(r=>r.id),[district]);
  assert.equal(child.manifest.summary.housing.units,baseline.summary.housing.units);
  assert.equal(child.manifest.summary.housing.bedPlaces,baseline.summary.housing.bedPlaces);
  const former=openDistrict(parent.district(district)),current=openDistrict(child.district(district));
  reenter(former,current,expected,result.pin,id);
  const neighbour=former.at(...former.locate(id).point).lots.find(l=>l.id.startsWith('xlb-') &&
    l.spec.kind==='housing' && housingSlots(l.spec,1).some(u=>u.room==='101'));
  assert(neighbour);
  reenter(former,current,expected,result.pin,neighbour.id);
  const old=former.locate(id);
  const revised=current.locate(id);
  assert.equal(revised.facing,'S');
  assert.notDeepEqual(old.point,revised.point);
  const delta=large.footprintM2-old.spec.footprintM2;
  assert(delta>0 && Math.abs(result.summary.housing.footprintM2-baseline.summary.housing.footprintM2-delta)<1e-5);

  const events=[],updates=createMapUpdates(expected);
  updates.subscribe('assets',e=>events.push(e),[district]);
  updates.subscribe('navigation',()=>assert.fail('unexpected neighbour event'),['YD-BC-01-D01']);
  assert.deepEqual(updates.apply(result.pin,result.changes,result.previous).failures,[]);
  assert.equal(events.length,1);
  assert(events[0].districts[0].plots.length>1);
  assert.equal(events[0].districts[0].streets.length,8);

  const reverse={root:output,expected:result.pin,parentRoot:root,parentPin:expected};
  const undo=rollbackRevision(reverse);
  assert.deepEqual(undo.pin,expected);
  assert.deepEqual(undo.summary,baseline.summary);
  assert.deepEqual(updates.apply(undo.pin,undo.changes,undo.previous).failures,[]);
  assert.equal(events.length,2);
  assert.deepEqual(events[0].districts,events[1].districts);
  assert.deepEqual(updates.pin(),expected);
  assert.throws(()=>rollbackRevision({...reverse,parentPin:result.pin}),/stale/);

  // Even an unrelated shard is part of each complete snapshot.
  const other=baseline.districts.find(d=>d.id!==district).id;
  const path=districtPath(output,other);
  const original=districtPath(root,other);
  const bytes=readFileSync(path);
  assert.notEqual(statSync(path).ino,statSync(original).ino);
  appendFileSync(path,' ');
  assert.throws(()=>rollbackRevision(reverse),/changed district/);
  assert.deepEqual(readFileSync(original),bytes);
  writeFileSync(path,bytes);
  const manifest=join(output,'manifest.json'),manifestBytes=readFileSync(manifest);
  appendFileSync(manifest,Buffer.alloc(4*1024*1024,32));
  assert.throws(()=>rollbackRevision(reverse),/map reader limit/);
  writeFileSync(manifest,manifestBytes);
  assert.deepEqual(readPin(root),expected);
  t.diagnostic('One dirty district from '+expected.revision+' to '+result.pin.revision+' and back');
});

test('real metro frontage blocks the entire batch, other lots retain audited access',{skip:!root},t=>{
  const temp=mkdtempSync(join(tmpdir(),'xl-map-metro-revise-'));
  t.after(()=>rmSync(temp,{recursive:true,force:true}));
  const expected=JSON.parse(readFileSync(join(root,'pin.json')));
  const parent=readArtifact(root,expected),output=join(temp,'child');
  const districtWithMetro='YD-YL-05-D02';
  const old=parent.district(districtWithMetro);
  const blocks=[...openDistrict(old).blocks()];
  const station=blocks.find(b=>b.stations?.length);
  assert(station && station.lots.length>1);
  const other=station.lots.find(l=>l.id!==station.stations[0].plotId);
  assert.throws(()=>revise({root,expected,output,edits:[turn,{
    district:districtWithMetro,id:other.id,facing:other.facing==='N'?'W':'N'
  }]}),/transit rebuild/);
  assert(!existsSync(output));
  // Some former ordinary shops have gained station entrances. Use an
  // actual non-station block for the positive case on both survey and
  // operating snapshots, while retaining the rejection above.
  const ordinary=blocks.filter(b=>!b.stations?.length&&!b.passages?.length&&
    !b.lots.some(l=>l.source?.terminalMode||l.spec.capacity?.unit==='waiting-seats'))
    .flatMap(b=>b.lots).find(l=>isDeepStrictEqual(l.spec,shop));
  assert(ordinary);
  const store={district:districtWithMetro,id:ordinary.id,spec:taller};
  const result=revise({root,expected,output,edits:[turn,store]});
  const child=readArtifact(output,result.pin);
  assert.deepEqual(result.dirty,[district,districtWithMetro]);
  assert.deepEqual(child.district(districtWithMetro).metro,old.metro);
  const updatedShop=openDistrict(child.district(districtWithMetro)).locate(store.id);
  assert.deepEqual(updatedShop.spec,taller);
  assert.equal(result.summary.streets.metroDoors,parent.manifest.summary.streets.metroDoors);
  assert.equal(result.summary.streets.stationLifts,parent.manifest.summary.streets.stationLifts);
  assert.equal(result.summary.services.buildings,parent.manifest.summary.services.buildings);
  assert(Math.abs(result.summary.services.grossM2-parent.manifest.summary.services.grossM2-
    taller.grossM2+shop.grossM2)<1e-5);
  const undo=rollbackRevision({root:output,expected:child.pin,parentRoot:root,parentPin:expected});
  assert.deepEqual(undo.dirty,result.dirty);
  assert.deepEqual(undo.pin,parent.pin);
  t.diagnostic('Revalidated unchanged lifts and branch line during a two-district revision');
});
