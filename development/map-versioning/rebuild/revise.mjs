// Offline child of an independently pinned candidate. No active pointer,
// entitlement, vehicle, transit or save state can be modified here.
import {constants,copyFileSync,existsSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,
  realpathSync,renameSync,rmSync,rmdirSync} from 'node:fs';
import {basename,dirname,join,resolve,sep} from 'node:path';
import {isDeepStrictEqual as same} from 'node:util';
import {metre,national} from '../../../site/city2d-grid.js';
import {bayId,buildingPrefix,expectRevision,mapFormat,requireId,requirePin,verifySpec} from '../../../site/city2d-map-contract.js';
import {mapUpdate} from '../../../site/city2d-map-updates.js';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {housingFloor} from '../../../site/city2d-rebuild-housing.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {streetId} from '../../../site/city2d-rebuild-streets.js';
import {districtPath,encode,hash,prepareDirectory,put,railSurvey,readArtifact,seal,sha} from './artifact.mjs';
import {reviewedRailDistricts} from './rail-amendment.mjs';
import {configuredRetentionManifest} from '../../../site/city2d-reviewed-map-gate.js';
import {RETENTION_FIELD,reviewedRetentionDescriptor,reviewedCompactMask,reviewedRetentionInvalidations} from '../../../site/city2d-reviewed-retention-contract.js';
import {nationalIndex} from './build.mjs';
import {housingDesign} from './housing-design.mjs';
import {landIndex,siteConstraints} from './land.mjs';
import {auditShopping} from './shopping.mjs';
import {auditPassages} from './passage-plan.mjs';
import {auditSettlementLinks} from './settlement-plan.mjs';
import {auditMetro} from './metro-plan.mjs';
import {auditBlock,emptyStats} from './placement.mjs';
import {designService} from './services.mjs';

const world=name=>JSON.parse(readFileSync(new URL('../../../design/world/'+name,import.meta.url)));
const assert=(ok,message)=>{if(!ok)throw Error(message)};
const order=(a,b)=>a<b?-1:a>b?1:0;
const area=['footprintM2','grossM2','usableM2','freeM2','walkableM2'];
const capacities=new Map([
  ...['school','primary-school','lower-secondary-school','upper-secondary-school'].map(t=>[t,'schoolSeats']),
  ['clinic','clinicVisitsDay'],['hospital-outpatient-and-ward','hospitalBeds'],
  ['multi-tenant-shopping-centre','mallCustomerPlaces'],['manufacturing-workshop','factoryStations'],
  ['office','officeWorkstations']
]);

// Accept only measured templates. Never take an area, bed count, room mask
// or other claimed property independently from a caller-supplied rectangle.
function design(spec) {
  verifySpec(spec);
  const checked=spec.kind==='housing'?housingDesign(spec):designService(spec.type,spec);
  assert(same(spec,checked),'unmeasured building design');
  return checked;
}
function normalize(edits) {
  assert(national && Array.isArray(edits) && edits.length,'missing national geometry edits');
  const seen=new Set();
  return Array.from(edits,row=>{
    assert(row && Object.keys(row).every(k=>['district','id','facing','spec'].includes(k)),
      'unexpected edit field');
    const {district,id,facing,spec}=row;
    assert(!seen.has(requireId(id)),'duplicate building edit');
    seen.add(id);
    const out={district:requireId(district),id};
    if (Object.hasOwn(row,'facing')) {
      assert(['N','S','W','E'].includes(facing),'unknown facing');
      out.facing=facing;
    }
    if (Object.hasOwn(row,'spec')) out.spec=design(row.spec);
    assert(out.spec || out.facing,'missing design or facing');
    return out;
  }).sort((a,b)=>order(a.district,b.district)||order(a.id,b.id));
}

function retainAddresses(before,after) {
  assert(before.kind===after.kind && before.use===after.use && before.type===after.type &&
    after.levels>=before.levels,'change requires rezoning or retirement');
  const housing=before.kind==='housing';
  if (housing) {
    assert(before.householdSize===after.householdSize && before.units===after.units &&
      before.levels===after.levels && before.people<=after.people && before.unitM2<=after.unitM2,
      'dwelling demand or capacity would change');
  } else {
    assert(before.capacity.unit===after.capacity.unit && before.capacity.amount<=after.capacity.amount &&
      (before.workstations??0)<=(after.workstations??0),'service capacity would decrease');
  }
  const floor=housing?housingFloor:serviceFloor;
  const keys=plan=>housing?plan.units.map(u=>[u.floor,u.slot,u.room]):plan.rooms.map(r=>[r.id,r.kind]);
  for(let n=1;n<=after.levels;n++){
    const plan=floor(after,n);
    if(n<=before.levels)assert(same(keys(plan),keys(floor(before,n))),'existing room would be lost');
    const entries=housing?plan.units.map(u=>u.entry):plan.rooms.map(r=>r.point);
    assert([n===1?plan.entry:plan.core,...entries].every(p=>floorClear(after,plan,p)),
      'obstructed interior access');
  }
}

function streetRing({i,j,nx,ny}) {
  const ids=[];
  for(let u=i;u<i+nx;u++)ids.push(streetId(u,j,0),streetId(u,j+ny,0));
  for(let v=j;v<j+ny;v++)ids.push(streetId(i,v,1),streetId(i+nx,v,1));
  return ids.sort();
}
function changedLots(before,after) {
  const changes=[], streets=streetRing(before);
  const side=(lot,bounds)=>({district:lot.district,plots:[lot.plotId],streets,bounds});
  for(let k=0;k<before.lots.length;k++){
    const a=before.lots[k],b=after.lots[k];
    assert(a.id===b.id && a.plotId===b.plotId && a.settlementId===b.settlementId &&
      a.bays.length<=b.bays.length,'old serial or parking slot would be lost');
    if(same(a,b))continue;
    changes.push({kind:'building',id:a.id,layer:'buildings',before:side(a,a.parcel),after:side(b,b.parcel)});
    if(!same(a.spec,b.spec)||!same(a.point,b.point)||a.facing!==b.facing)
      changes.push({kind:'door',id:a.id,layer:'interiors',before:side(a,a.approach),after:side(b,b.approach)});
    for(const [n,rect] of b.bays.entries())if(!same(a.bays[n],rect)){
      changes.push({kind:'parking',id:bayId(b.id,n+1),layer:'buildings',
        before:a.bays[n]?side(a,a.bays[n]):null,after:side(b,rect)});
    }
  }
  return changes;
}

// The concatenated row order is the permanent allocation order. A change of
// axis or division can move neighbours. Keep every ID and bay ordinal and
// invalidate every moved object, including those absent from the request.
function editBlock(shard,place,r,before,requests) {
  assert(r[9]==null && !before.stations?.length &&
    !before.lots.some(l=>l.source?.terminalMode || l.spec.capacity?.unit==='waiting-seats'),
    'station frontage requires a transit rebuild');
  const codes=[...r[5],...r[6]], facing=new Map();
  for(const [index,edit] of requests) {
    const old=before.lots[index];
    assert(edit.facing && edit.facing!==old.facing || edit.spec && !same(edit.spec,old.spec),'unchanged building');
    if(edit.facing)facing.set(index,edit.facing);
    if(!edit.spec)continue;
    retainAddresses(old.spec,edit.spec);
    let number=shard.specs.findIndex(s=>same(s,edit.spec));
    if(number<0)number=shard.specs.push(edit.spec)-1;
    if(codes[index]<0)shard.legacy[-codes[index]-1][1]=number;
    else codes[index]=number;
  }
  const splits=Array.from({length:codes.length+1},(_,n)=>n)
    .sort((a,b)=>Math.abs(a-r[5].length)-Math.abs(b-r[5].length));
  for(const axis of [r[4],1-r[4]])for(const split of splits){
    const faces=axis?['W','E']:['N','S'];
    if([...facing].some(([n,face])=>faces[Number(n>=split)]!==face))continue;
    const trial=[...r];
    trial.splice(4,3,axis,codes.slice(0,split),codes.slice(split));
    let block;
    try{block=readBlock(shard,place,trial);auditBlock(block,emptyStats())}
    catch{continue}
    if(block.lots.some((l,n)=>l.bays.length<before.lots[n].bays.length))continue;
    const changes=changedLots(before,block);
    assert(changes.length,'no geometry change');
    r.splice(4,3,...trial.slice(4,7));
    return changes;
  }
  throw Error('no layout preserves the street, requested frontage and permanent bays');
}

// A layout preview cannot be sealed or used to authorize a map switch. The
// full transaction below independently checks land, ledger and aggregate data.
export function previewGeometry(original,edits) {
  const shard=structuredClone(original), pending=new Map(normalize(edits).map(e=>[e.id,e]));
  const changes=[];
  openDistrict(shard);
  for(const spec of shard.specs)design(spec);
  for(const place of shard.places)for(const r of place.blocks){
    const block=readBlock(shard,place,r), requests=[];
    for(const [n,lot] of block.lots.entries()){
      const edit=pending.get(lot.id);
      if(!edit)continue;
      assert(edit.district===lot.district,'wrong edit district');
      pending.delete(lot.id);
      requests.push([n,edit]);
    }
    if(requests.length)changes.push(...editBlock(shard,place,r,block,requests));
  }
  assert(!pending.size,'unknown building');
  openDistrict(shard);
  return {shard,changes};
}

const zeros=keys=>Object.fromEntries(keys.map(k=>[k,0]));
function measure(shard,inputs) {
  const land=landIndex(inputs), streets=emptyStats();
  const extension={contains:r=>land.expansion.some(([x,y,e,s])=>x<r[0] && y<r[1] && e>r[0]+r[2] && s>r[1]+r[3]) &&
    ![...land.shapes.values()].some(shape=>shape.intersects(r))};
  const housing=zeros([...area,'buildings','units','bedPlaces','legacyBuildings']);
  const services=zeros([...area,'buildings','legacyBuildings',...capacities.values()]);
  for(const place of shard.places)for(const r of place.blocks){
    const block=readBlock(shard,place,r);
    const shape=block.extension?extension:land.shapes.get(place.id);
    assert(shape && land.eligible(shape,...r.slice(0,4)),'street block outside usable land');
    land.reserve(...r.slice(0,4),block.extension);
    auditBlock(block,streets);
    for(const {id,spec:s} of block.lots){
      const row=s.kind==='housing'?housing:services;
      row.buildings++;
      if(!id.startsWith('xlb-'))row.legacyBuildings++;
      for(const key of area)row[key]+=key==='footprintM2'?s.frontage*s.depth/metre**2:s[key];
      if(row===housing){
        housing.units+=s.units;
        housing.bedPlaces+=s.people;
      } else if(capacities.has(s.type))services[capacities.get(s.type)]+=s.capacity.amount;
    }
  }
  if(inputs.rail){
    inputs.rail(shard,housing,streets);
    return {housing,services,streets};
  }
  Object.assign(streets,auditSettlementLinks(shard,inputs,inputs.constraints));
  if(shard.passages)Object.assign(streets,auditPassages(shard,inputs));
  if(shard.shopping)Object.assign(streets,auditShopping(shard,inputs));
  if(shard.metro){
    const m=auditMetro(shard,inputs,inputs.constraints);
    assert(m.metroDoors+m.walkDoors===streets.extraBuildings,'unserved extension buildings');
    Object.assign(streets,{...m.terminalCounts,...m.cityCounts,...m.regionalCounts,metroLines:m.lines,stationLifts:m.lifts,railLengthM:m.trackM,
      feederLinks:shard.metro.links.length,metroDoors:m.metroDoors,walkDoors:m.walkDoors});
  }else assert(!streets.extraBlocks,'missing extension transit evidence');
  return {housing,services,streets};
}

function reconcile(summary,old,next,region) {
  const result=structuredClone(summary);
  assert(same(old.streets,summary.streets),'stale street ledger');
  result.streets=next.streets;
  for(const kind of ['housing','services'])for(const [k,v] of Object.entries(old[kind])){
    const base=summary[kind][k];
    assert(area.includes(k)?Math.abs(base-v)<.001:base===v,'stale '+kind+' total '+k);
    result[kind][k]=base+(next[kind][k]-v);
  }
  const {housing:h,services:s}=result;
  assert(h.people===region.population && h.bedPlaces>=h.people && h.units>=h.households &&
    h.units===h.targetUnits+h.retainedSurplus && h.vacancies===h.units-h.households &&
    s.schoolSeats>=region.schoolSeats && s.clinicVisitsDay>=region.clinicVisitsDay &&
    s.factoryStations*s.manufacturingShifts>=s.manufacturingSlots && s.hospitalBeds>=s.bedDemand &&
    s.officeWorkstations>=s.officeDemand && s.mallCustomerPlaces>=s.mallDemand,'insufficient district supply');
  return result;
}

function directoryIndex(parent,base) {
  const list=parent.directory(), index=new Map(list.map(d=>[d.id,d]));
  const places=new Set(),doors=new Set();
  assert(list.length===296 && index.size===296,'incomplete directory');
  for(const d of list) {
    for(const id of d.places){
      const prefix=buildingPrefix(id);
      assert(!places.has(prefix),'duplicate settlement');
      places.add(prefix);
    }
    for(const id of d.doors){
      assert(!requireId(id).startsWith('xlb-') && !doors.has(id),'duplicate or reserved door');
      doors.add(id);
    }
  }
  const m=parent.manifest;
  assert(places.size===18138 && doors.size===m.sourceSurvey.housing+m.sourceSurvey.services,
    'incomplete permanent directory');
  const source=new Map(base.shards.map(s=>[s.districtId,s]));
  for(const row of m.districts){
    const d=index.get(row.id),admin=source.get(row.id);
    assert(d && admin && d.doors.length===row.summary.housing.legacyBuildings+row.summary.services.legacyBuildings &&
      row.adminDigest===admin.digest && admin.payload.cityId===row.city &&
      admin.payload.stateId===row.state && d.places.length===row.settlements,'district evidence mismatch');
  }
  return {index,source};
}

function prepare(parent,edits) {
  assert(!parent.manifest.amendment||!Object.hasOwn(parent.manifest.amendment,RETENTION_FIELD),'reviewed retention generation requires explicit new owner replay');
  const {base,regions}=nationalIndex();
  const hydrology=world('hydrology.json'),transport=world('transport-network.json');
  const {revision,summary,status,format,amendment,stationReview,...body}=parent.manifest;
  const survey=railSurvey(parent.manifest);
  const reviewed=survey&&reviewedRailDistricts(parent,survey);
  assert(body.sourceRevision===base.sourceRevision && body.sourceManifestDigest===base.manifestDigest &&
    body.sourceGeometryVersion===base.sourceGeometryVersion && body.seams===base.seams.length &&
    body.waterDigest===hash(hydrology) && body.transportDigest===hash(transport),'unverified land or transport source');
  const {index,source}=directoryIndex(parent,base);
  const constraints=siteConstraints(hydrology,transport);
  const footprints=Object.groupBy(world('settlement-footprints.geojson').features,f=>f.properties.districtId);
  const places=Object.groupBy(world('settlements.json'),s=>s.districtId);
  const cells=Object.groupBy(world('land-cells.json'),r=>r[0]);
  const requests=Map.groupBy(edits,e=>e.district),shards=new Map(),changes=[];
  body.districts=body.districts.map(row=>{
    const {id}=row;
    if(!requests.has(id))return row;
    const old=parent.district(id),stored=index.get(id),region=regions.find(r=>r.id===id);
    assert(same(old.metro?.lines.map(l=>l.id)??[],row.lines) &&
      same(old.places.map(p=>p.id).sort(),stored.places) &&
      same(old.legacy.map(([door])=>door).sort(),stored.doors),'affected ledger disagrees with directory');
    const {shard,changes:affected}=previewGeometry(old,requests.get(id));
    const inputs={settlements:places[id],boundary:source.get(id).payload.boundary,footprints:footprints[id],landCells:cells[id],
      constraints,expansionKm2:region.constructionKm2.expansion};
    if(reviewed)inputs.rail=reviewed(id,inputs);
    const summary=reconcile(row.summary,measure(old,inputs),measure(shard,inputs),region);
    const bytes=encode(shard);
    changes.push(...affected);
    shards.set(id,shard);
    return {...row,summary,digest:sha(bytes),bytes:bytes.length};
  });
  assert(shards.size===requests.size,'unknown district');
  body.amendment={parent:parent.pin,edits,dirty:[...shards.keys()],changes,...(survey?{railSurvey:survey}:{})};
  return {body,shards};
}

// Digest every unchanged file too. Copies are independent files, never links
// back to live data. An interrupted transaction has no public child directory.
function verified(root,expected) {
  // Keep the transaction within the game reader's per-file allocations. A
  // large batch can otherwise seal successfully and fail on its first load.
  for(const [name,maxMiB] of [['manifest.json',4],['directory.json',32]]){
    const stat=lstatSync(join(root,name));
    assert(stat.isFile() && stat.size<=maxMiB*1024*1024,'snapshot outside map reader limit');
  }
  assert(lstatSync(join(root,'pin.json')).isFile() && lstatSync(join(root,'districts')).isDirectory(),
    'unverified map link');
  const snapshot=readArtifact(root,requirePin(expected));
  const {revision,...content}=snapshot.manifest;
  assert(same(snapshot.pin,{...mapFormat,revision,manifestDigest:expected.manifestDigest}) &&
    same(content.format,mapFormat) && revision==='xl-map-02-'+hash(content).slice(0,24),'invalid content revision');
  snapshot.directory();
  for(const row of snapshot.manifest.districts){
    const path=districtPath(root,row.id);
    const stat=lstatSync(path);
    assert(stat.isFile() && stat.size<=16*1024*1024,'district outside map reader limit');
    const bytes=readFileSync(path);
    assert(bytes.length===row.bytes && sha(bytes)===row.digest,'changed district bytes');
  }
  expectRevision(readArtifact(root,expected).pin,snapshot.pin);
  return snapshot;
}
function result(previous,pin,summary,{dirty,changes},reverse=false) {
  if(reverse)changes=changes.map(c=>({...c,before:c.after,after:c.before}));
  mapUpdate(previous,pin,changes);
  return {previous,pin,summary,dirty,changes};
}
export function revise({root,expected,output,edits}={}) {
  const normalized=normalize(edits);
  const original=realpathSync(root),out=resolve(output),folder=realpathSync(dirname(out));
  const target=join(folder,basename(out));
  assert(!existsSync(target) && !target.startsWith(original+sep),'a new independent output is required');
  const parent=verified(original,expected);
  const {body,shards}=prepare(parent,normalized);
  const temporary=mkdtempSync(join(folder,'.revising-'));
  try{
    const stage=prepareDirectory(join(temporary,'candidate'));
    const copy=(a,b)=>copyFileSync(a,b,constants.COPYFILE_EXCL|constants.COPYFILE_FICLONE);
    copy(join(original,'directory.json'),join(stage,'directory.json'));
    for(const row of body.districts){
      const path=districtPath(stage,row.id);
      if(shards.has(row.id))put(path,shards.get(row.id));
      else copy(districtPath(original,row.id),path);
    }
    const {pin,manifest}=seal(stage,body);
    verified(stage,pin);
    const answer=result(parent.pin,pin,manifest.summary,body.amendment);
    verified(root,parent.pin);
    // Exclusive reservation protects even a concurrently created empty target.
    mkdirSync(target,{mode:0o700});
    try{renameSync(stage,target)}
    catch(error){rmdirSync(target);throw error}
    return answer;
  } finally {rmSync(temporary,{recursive:true,force:true})}
}

// Extend the existing replay only AFTER prepare(parent,normalize(edits))
// has reconstructed legitimate base geometry, summary and original change
// records. The signed review field is not a substitute for building edits,
// an owner receipt, a raw map source, or the actual parent chain.
function replayReviewedRetention(child,parent,body){
 const link=child.manifest.amendment;
 if(!Object.hasOwn(link,RETENTION_FIELD))return;
 const configured=configuredRetentionManifest(),review=reviewedRetentionDescriptor(child.manifest,child.pin,configured);
 assert(configured&&review&&hash(review.descriptor)===configured.descriptorDigest,'reviewed retention owner manifest not configured');
 expectRevision(review.descriptor.originalPin,parent.pin);
 // The first reviewed attachment is against an original parent without
 // a compact field. A later mask generation requires its own reviewed
 // continuity/replay contract, not automatic retention of an older scope.
 assert(!parent.manifest.amendment||!Object.hasOwn(parent.manifest.amendment,RETENTION_FIELD),'reviewed retention parent already has a mask generation');
 const refs=new Map(child.manifest.districts.map(r=>[r.id,r])),baseRefs=new Map(body.districts.map(r=>[r.id,r])),parentRefs=new Map(parent.manifest.districts.map(r=>[r.id,r])),dirty=new Set(body.amendment.dirty);
 const changed=new Set(body.amendment.changes.map(c=>c.kind+'/'+c.id)),additional=[];
 for(const [id,row] of review.rows){
   const base=baseRefs.get(id),ref=refs.get(id),old=parentRefs.get(id);
   assert(base&&ref&&old&&dirty.has(id)&&base.digest===row.baseDigest&&old.digest===row.originalDistrictDigest&&
     same({...ref,digest:base.digest,bytes:base.bytes},base),'reviewed retention cannot replace original geometry/dirty replay '+id);
   const shard=child.district(id),mask=reviewedCompactMask(shard,ref,row,review.descriptor.originalPin),{[RETENTION_FIELD]:removed,...without}=shard;
   const baseBytes=encode(without),fullBytes=encode(shard);
   assert(mask&&hash(mask)===row.compactMaskDigest&&sha(baseBytes)===base.digest&&baseBytes.length===base.bytes&&
     sha(fullBytes)===ref.digest&&fullBytes.length===ref.bytes,'exact reviewed compact/base/full raw mismatch '+id);
   // The canonical existing geometry replay was proved separately above.
   // Deterministic STREET invalidations only extend that exact public scope.
   for(const change of reviewedRetentionInvalidations(mask)){
     const key=change.kind+'/'+change.id;
     assert(!changed.has(key),'duplicate original reviewed street invalidation');
     changed.add(key);additional.push(change);
   }
 }
 body.districts=body.districts.map(ref=>review.rows.has(ref.id)?{...ref,digest:refs.get(ref.id).digest,bytes:refs.get(ref.id).bytes}:ref);
 body.amendment={...body.amendment,changes:[...body.amendment.changes,...additional],[RETENTION_FIELD]:review.descriptor};
}

// Reconstruct the patch, including invalidation extents, from the two trusted
// pins. A caller cannot substitute a matching revision label or undo a sibling.
// No file is written. The owner can publish the event after validating saves.
export function rollbackRevision({root,expected,parentRoot,parentPin}={}) {
  const child=verified(root,expected),parent=verified(parentRoot,parentPin);
  const link=child.manifest.amendment;
  expectRevision(link?.parent,parent.pin);
  const {body}=prepare(parent,normalize(link.edits));
  replayReviewedRetention(child,parent,body);
  const {format,status,revision,summary,...actual}=child.manifest;
  assert(same(actual,body),'revision does not replay against this parent');
  verified(parentRoot,parent.pin);
  verified(root,child.pin);
  return result(child.pin,parent.pin,parent.manifest.summary,body.amendment,true);
}

if(import.meta.main) {
  const [action,config]=process.argv.slice(2);
  assert(config && ['revise','rollback'].includes(action),'usage: revise.mjs revise|rollback request.json');
  const run=action==='revise'?revise:rollbackRevision;
  console.log(JSON.stringify(run(JSON.parse(readFileSync(config))),null,2));
}
