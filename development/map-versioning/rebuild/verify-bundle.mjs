// CITY_NATIONAL=1 node --max-old-space-size=2048 development/map-versioning/rebuild/verify-bundle.mjs ROOT
// Optional: --pin TRUSTED_PIN.json, --parent PARENT_ROOT (nearest parent first).
// Re-read public, fixed inputs. Never open accounts, title records or game state.
import {lstatSync,readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual as same} from 'node:util';
import {across,deep,national,metre} from '../../../site/city2d-grid.js';
import {mapFormat,requirePin,expectRevision,sameRevision,buildingPrefix,verifySpec,parkingSpaces} from '../../../site/city2d-map-contract.js';
import {contains,overlaps,toFloor,streetRect,verge} from '../../../site/city2d-rebuild-block.js';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {housingFloor} from '../../../site/city2d-rebuild-housing.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {readIncomeAggregate} from '../../society/world63-c38-income-read-runtime.mjs';
import {hash,readArtifact,districtPath,sha,sumDistricts} from './artifact.mjs';
import {nationalIndex} from './build.mjs';
import {housingDesign} from './housing-design.mjs';
import {planHousing} from './housing.mjs';
import {designService,planServices} from './services.mjs';
import {collectSources} from './sources.mjs';
import {landIndex,siteConstraints,surface} from './land.mjs';
import {auditShopping} from './shopping.mjs';
import {auditPassages} from './passage-plan.mjs';
import {auditSettlementLinks} from './settlement-plan.mjs';
import {regionalBaseline,reviewRegionalDistrict} from './compat-ledger.mjs';
import {regionalBook} from './regional.mjs';
import {auditMetro,metroLine} from './metro-plan.mjs';
import {auditBlock,emptyStats} from './placement.mjs';
import {rollbackRevision} from './revise.mjs';
import {stationVerifier} from './station-verify.mjs';
import {configuredRetentionManifest} from '../../../site/city2d-reviewed-map-gate.js';
import {RETENTION_FIELD,reviewedRetentionDescriptor,reviewedCompactMask} from '../../../site/city2d-reviewed-retention-contract.js';

const world=name=>JSON.parse(readFileSync(new URL('../../../design/world/'+name,import.meta.url)));
const ensure=(ok,message)=>{if(!ok)throw Error(message)};
const compare=(a,b)=>a<b?-1:a>b?1:0;
const publicFields=['city','variant','sector','schoolIndex','schoolStage','terminalMode','officeCode',
  'branch','sunnyMall','lodging','rural','core','lotId'];
const areaKeys=['footprintM2','grossM2','usableM2','freeM2','walkableM2'];
const capacities=new Map([
  ...['school','primary-school','lower-secondary-school','upper-secondary-school'].map(t=>[t,'schoolSeats']),
  ['clinic','clinicVisitsDay'],['hospital-outpatient-and-ward','hospitalBeds'],
  ['multi-tenant-shopping-centre','mallCustomerPlaces'],['manufacturing-workshop','factoryStations'],
  ['office','officeWorkstations']
]);
const zero=keys=>Object.fromEntries(keys.map(k=>[k,0]));
const fields=(row,list)=>row && same(Object.keys(row).sort(),list.slice().sort());
const inside=([x,y,w,h],[u,v,t,d])=>u>=x && v>=y && u+t<=x+w && v+d<=y+h;

// Regrouping the same integer rectangles before dividing by 576 incurs
// roundoff. Cardinalities, original design identities and hashes stay exact.
function matches(actual,expected,key='summary') {
  if (actual && typeof actual==='object') {
    ensure(fields(expected,Object.keys(actual)),key+' fields differ');
    for(const [name,value] of Object.entries(actual))matches(value,expected[name],key+'.'+name);
  } else if(key.endsWith('M2')) {
    ensure(Number.isFinite(expected) && Math.abs(actual-expected)<=.00001+Math.abs(actual)*1e-11,key+' area mismatch');
  } else ensure(actual===expected,key+' mismatch');
}

function regular(path,max) {
  const stat=lstatSync(path);
  ensure(stat.isFile() && stat.size>0 && stat.size<=max*1024*1024,'invalid map file or reader limit');
}
function inventory(root,rows) {
  ensure(same(readdirSync(root).sort(),['directory.json','districts','manifest.json','pin.json']),
    'unlisted or missing map files');
  regular(join(root,'pin.json'),1);
  regular(join(root,'manifest.json'),4);
  regular(join(root,'directory.json'),32);
  const dir=join(root,'districts');
  ensure(lstatSync(dir).isDirectory() && same(readdirSync(dir).sort(),rows.map(r=>r.id+'.json').sort()),
    'unexpected district files');
  for (const row of rows)regular(districtPath(root,row.id),16);
}
function readPin(root) {
  const bytes=readFileSync(join(root,'pin.json'));
  const pin=requirePin(JSON.parse(bytes));
  ensure(same(pin,{...mapFormat,revision:pin.revision,manifestDigest:pin.manifestDigest}) &&
    sha(bytes)===hash(pin),'non-canonical pin');
  return pin;
}

// Exported for corruption tests. No geometry is considered verified until
// verifyBundle has subsequently traversed the complete ledger.
export function verifyDirectory(root,expectedPin) {
  const pin=readPin(root);
  if(expectedPin)expectRevision(pin,expectedPin);
  const artifact=readArtifact(root,pin),m=artifact.manifest,rows=m.districts;
  const {revision,...body}=m;
  ensure(fields(m,['format','status','sourceRevision','sourceManifestDigest','sourceGeometryVersion',
    'seams','sourceSurvey','waterDigest','transportDigest','directory','districts','summary','revision',
    ...(m.amendment?['amendment']:[]),...(m.stationReview?['stationReview']:[])]) &&
    !(m.amendment&&m.stationReview)&&fields(m.directory,['digest','bytes']),'unexpected manifest fields');
  ensure(same(m.format,mapFormat) && hash(m)===pin.manifestDigest &&
    revision==='xl-map-02-'+hash(body).slice(0,24),'incorrect manifest revision');
  const configured=configuredRetentionManifest(),streetReview=reviewedRetentionDescriptor(m,pin,configured);
  if(configured&&sameRevision(pin,configured.pin))ensure(streetReview&&hash(streetReview.descriptor)===configured.descriptorDigest,'missing reviewed compact manifest descriptor');
  if(streetReview)ensure(configured&&hash(streetReview.descriptor)===configured.descriptorDigest,'unreviewed exact compact manifest descriptor');
  inventory(root,rows);
  const directory=artifact.directory(),places=new Set(),doors=new Set(),lines=new Set();
  ensure(directory.length===296 && hash(directory)===m.directory.digest,'address directory mismatch');
  for(const [n,d] of directory.entries()){
    const ref=rows[n];
    ensure(fields(ref,['id','state','city','adminDigest','inputDigest','settlements','digest','bytes',
      'summary','lines']),'unexpected district reference');
    ensure(fields(d,['id','places','doors']) && d.id===ref.id && d.places.length===ref.settlements &&
      d.doors.length===ref.summary.housing.legacyBuildings+ref.summary.services.legacyBuildings,
      'district ledger mismatch');
    for(const id of d.places){
      const prefix=buildingPrefix(id);
      ensure(!places.has(prefix),'duplicate permanent settlement prefix');
      places.add(prefix);
    }
    for(const id of d.doors){
      ensure(typeof id==='string' && !id.startsWith('xlb-') && !doors.has(id),'duplicate or reserved legacy door');
      doors.add(id);
    }
    for(const id of ref.lines){
      ensure(!lines.has(id),'duplicate metro line');
      lines.add(id);
    }
  }
  ensure(places.size===18138 && doors.size===m.sourceSurvey.housing+m.sourceSurvey.services &&
    lines.size===(m.summary.streets.metroLines??0),'national directory totals differ');
  return streetReview?{artifact,directory,streetReview}:{artifact,directory};
}

function lineage(root,artifact,parents) {
  let current=artifact;
  const edited=new Map();
  for(const parentRoot of parents){
    const link=current.manifest.amendment;
    ensure(link,'unexpected ancestor');
    const parent=readArtifact(parentRoot,link.parent);
    rollbackRevision({root,expected:current.pin,parentRoot,parentPin:parent.pin});
    for(const edit of link.edits)if(edit.spec && !edited.has(edit.id))edited.set(edit.id,edit.district);
    current=parent;
    root=parentRoot;
  }
  ensure(!current.manifest.amendment,'amended candidate requires its complete --parent chain');
  return {original:current,edited};
}

async function inputs(artifact,directory) {
  const {base,regions}=nationalIndex();
  const m=artifact.manifest,water=world('hydrology.json'),transport=world('transport-network.json');
  ensure(m.sourceRevision===base.sourceRevision && m.sourceManifestDigest===base.manifestDigest &&
    m.sourceGeometryVersion===base.sourceGeometryVersion && m.seams===base.seams.length &&
    m.waterDigest===hash(water) && m.transportDigest===hash(transport),'national source mismatch');
  const income=await readIncomeAggregate(readFileSync(new URL('../../society/world63-c38-income-projection.json.gz.b64',import.meta.url),'utf8'));
  ensure(income?.districts.length===296,'missing C38 evidence');
  const extraAddresses=m.sourceSurvey.suppliedBuildings?directory.flatMap(d=>d.doors):[];
  const old=await collectSources({extraAddresses});
  ensure(same(old.summary,m.sourceSurvey),'old address survey mismatch');
  const doors=new Map(old.districts.map(d=>[d.id,d]));
  const places=Object.groupBy(world('settlements.json'),s=>s.districtId);
  const outlines=Object.groupBy(world('settlement-footprints.geojson').features,f=>f.properties.districtId);
  const cells=Object.groupBy(world('land-cells.json'),r=>r[0]);
  const list=base.shards.map(({districtId:id,digest,payload},n)=>{
    const district=regions.find(d=>d.id===id),{housing,services}=doors.get(id);
    const ref=m.districts[n],dir=directory[n];
    ensure(ref.id===id && district.cityId===payload.cityId && district.stateId===payload.stateId &&
      ref.city===district.cityId && ref.state===district.stateId && ref.adminDigest===digest &&
      ref.settlements===district.settlementCount && places[id].length===outlines[id].length &&
      same(dir.places,places[id].map(p=>p.id).sort()) &&
      same(dir.doors,[...housing,...services].map(s=>s.id).sort()),'source hierarchy mismatch '+id);
    const input={district,housing,services,boundary:payload.boundary,adminDigest:digest,
      income:income.districts.find(i=>i.district===id),settlements:places[id],footprints:outlines[id],landCells:cells[id]};
    if(m.summary.streets.regionalLines)input.regional=regionalBook(id);
    ensure(hash(input)===ref.inputDigest,'source input digest mismatch '+id);
    return input;
  });
  return {list,constraints:siteConstraints(water,transport)};
}

function design(spec) {
  verifySpec(spec);
  const canonical=spec.kind==='housing'?housingDesign(spec):designService(spec.type,spec);
  ensure(same(canonical,spec),'measured design mismatch');
  return canonical;
}

// Test one copy of every distinct measured design, then count every physical
// instance that uses that exact copy. Only templates are retained across areas.
function verifyInterior(s) {
  const home=s.kind==='housing',floor=home?housingFloor:serviceFloor;
  const names=new Set();
  let beds=0,capacity=0,rooms=0,units=0;
  for(let level=1;level<=s.levels;level++){
    const plan=floor(s,level);
    ensure(floorClear(s,plan,level===1?plan.entry:plan.core),'inaccessible floor landing');
    for(const r of plan.rooms){
      ensure(floorClear(s,plan,r.point),'blocked room destination '+s.type);
      capacity+=r.capacity??0;
      rooms++;
    }
    for(const unit of plan.units??[]){
      ensure(unit.floor===level && !names.has(unit.room) && floorClear(s,plan,unit.entry),'invalid room access');
      names.add(unit.room);
      units++;
    }
    beds+=plan.fixtures.filter(f=>f.kind==='bed').length;
  }
  ensure(home?units===s.units && beds===s.people:capacity===s.capacity.amount,'interior capacity mismatch');
  return {rooms,names};
}

function anchoredServices(input,land) {
  const ids=input.settlements.map(s=>s.id).sort();
  return input.services.map(s=>{
    if(s.settlementId)return s;
    let closest=Infinity,settlementId;
    for (const id of ids) {
      const d=land.shapes.get(id).distance2(s.point,closest);
      if(d<closest){closest=d;settlementId=id}
      if(!d)break;
    }
    ensure(settlementId,'missing service polygon');
    return {...s,settlementId};
  });
}

function programmes(input,land) {
  const homes=planHousing(input),services=planServices({...input,services:anchoredServices(input,land)});
  delete homes.summary.byIncomeAndSize;
  const byPlace=new Map(input.settlements.map(s=>[s.id,{newStock:new Map(),oldStock:new Map()}]));
  for(const run of [...homes.runs,...services.runs]) {
    const {newStock,oldStock}=byPlace.get(run.settlementId);
    if(run.legacy){
      ensure(run.count===1 && !oldStock.has(run.legacy.id),'duplicate historical demand');
      oldStock.set(run.legacy.id,run);
    }else newStock.set(run.spec,(newStock.get(run.spec)??0)+run.count);
  }
  return {byPlace,housing:homes.summary,services:services.summary};
}

// Cell interiors cannot be shared even by distinct districts. World-grid
// indices fit into a 57 MiB bitmap, independent of the number of apartments.
function occupiedCells() {
  const bits=new Uint8Array(Math.ceil(across*deep/8));
  return (i,j,w,h)=>{
    for(let y=j;y<j+h;y++)for(let x=i;x<i+w;x++){
      const k=y*across+x,byte=k>>>3,mask=1<<(k&7);
      ensure(!(bits[byte]&mask),'national street blocks overlap');
      bits[byte]|=mask;
    }
  };
}

function stationAudit(shard,ref,stats,lifts,extensionPlaces,land,inputs) {
  if(!shard.metro){
    ensure(!inputs.regional && !inputs.settlements.some(s=>s.facilities.metro>0) && !shard.legacy.some(r=>r[3]?.terminalMode) && !stats.extraBlocks && !lifts.size && !ref.lines.length,'missing extension access');
    return;
  }
  const {metro}=shard;
  ensure((stats.extraBlocks || metro.terminals?.length || metro.city || metro.regional?.length) && same(metro.lines.map(l=>l.id),ref.lines) &&
    same(metro.access.map(a=>a.settlement).sort(),[...extensionPlaces].sort()),'metro access ledger mismatch');
  const boundary=surface(inputs.boundary),view=openDistrict(shard);
  ensure(fields(metro,['lines','links','access',...(metro.terminals?['terminals']:[]),...(metro.city?['city']:[]),
    ...(metro.regional?['regional']:[]),...(inputs.station?.computed?.yardLines!=null?['yards']:[]),
    ...(inputs.station?.computed?.crossTownLines?['crossTown']:[])]) && new Set(metro.links.map(e=>e.join(','))).size===metro.links.length,
    'metro link ledger mismatch');
  const destinations=new Set();
  for(const a of metro.access){
    const lot=view.locate(a.destination);
    ensure(['walk','metro'].includes(a.mode) && fields(a,['settlement','mode','destination',...(a.mode==='metro'?['line']:[])]) &&
      lot?.settlementId===a.settlement && !view.at(...lot.point)?.extension,'invalid extension destination');
    if(a.mode==='metro')destinations.add(a.line);
  }
  for(const t of metro.terminals??[])if(t.line)destinations.add(t.line);
  for(const r of metro.regional??[])if(r.line)destinations.add(r.line);
  for(const hub of metro.city?.stations??[])for(const line of hub.lines)destinations.add(line);
  for(const id of metro.crossTown??[])destinations.add(id);
  ensure(same([...destinations].sort(),ref.lines.slice().sort()),'unconnected metro line');
  for(const e of metro.links){
    const [i,j,axis]=e;
    ensure(e.length===3 && e.every(Number.isSafeInteger),'invalid feeder edge');
    const [x,y,w,h]=streetRect(i,j,1-axis,axis);
    ensure([0,1].includes(axis) && boundary.contains([x-420,y-440,w+840,h+880]) &&
      inputs.constraints.clear(i,j,1-axis,axis,[x-verge,y-verge,w+2*verge,h+2*verge],true),
      'feeder outside construction reserve');
  }
  for(const line of metro.lines){
    // Terminal and city entrances are surveyed inside their measured halls by auditMetro.
    if(line.id.startsWith('xlt-')||line.id.startsWith('xlu-'))continue;
    const entrances=line.stations.map(s=>lifts.get(s.id));
    ensure(entrances.every(Boolean),'missing physical station');
    if(line.id.startsWith('xlr-')){
      for(const entry of entrances)ensure(lifts.delete(entry.id),'duplicate regional entrance');
      if(line.id.startsWith('xlr-through-'))for(const s of line.stations)for(const e of [s,...s.exits??[]]){
        if(e!==s)ensure(lifts.delete(e.id),'missing or duplicate secondary exit');
        const actual=view.at(...e.point).stations.find(q=>q.id===e.id);
        ensure(actual&&Object.keys(actual).every(k=>same(actual[k],e[k])),'unverified regional gate');
      }
      continue; // numeric depth, clearance and timetable are checked in auditRegional
    }
    const rebuilt=metroLine(line.id,line.name,shard.district,entrances);
    for(const [n,s] of line.stations.entries()){
      ensure(lifts.delete(s.id),'duplicate station lift');
      if(!s.exits)continue;
      rebuilt.stations[n].exits=s.exits.map(exit=>{
        const lift=lifts.get(exit.id);
        ensure(lift && lifts.delete(exit.id),'duplicate station exit');
        const [x,y]=lift.shaft,[u,v]=s.shaft;
        return {...lift,platform:s.platform,depthM:s.depthM,galleryDepthM:s.depthM-6,
          access:[lift.point,[x,y],[u,y],[u,v],s.platform]};
      });
    }
    const original=inputs.station?.prior?.metro.lines.find(l=>l.id===line.id)??line;
    ensure(same(original,rebuilt),'station, platform or track mismatch');
  }
  ensure(!lifts.size,'unreported station fixture');
  const audit=auditMetro(inputs.station?.prior??shard,inputs,inputs.constraints);
  ensure(audit.metroDoors+audit.walkDoors===stats.extraBuildings && Math.abs(land.extraAreaM2()-stats.extraAreaM2)<.001,
    'extension demand mismatch');
  Object.assign(stats,{...audit.terminalCounts,...audit.cityCounts,...audit.regionalCounts,metroLines:audit.lines,stationLifts:audit.lifts,railLengthM:audit.trackM,
    feederLinks:metro.links.length,metroDoors:audit.metroDoors,walkDoors:audit.walkDoors});
  if(inputs.station){
    // Counts are derived independently from the original sealed fragment,
    // its diff and the surviving stations, not copied from the manifest.
    const q=inputs.station.stats;
    Object.assign(stats,inputs.station.computed);
    for(const k of ['metroLines','stationLifts','railLengthM','regionalLines','regionalSingleTracks',
      'regionalTrackM','localRoutes','ruralWalks','ruralReuses'])if(k in q)stats[k]=q[k];
    ensure(stats.metroLines===metro.lines.length,'unverified station reduction');
  }
}

function checkLot(lot,envelope,counts) {
  // auditBlock calls verifyLot for each lot and checks pairwise collisions,
  // full foot approaches, sidewalks, crossings and all parking rectangles.
  const {rect,parcel,approach,point,threshold,spec}=lot;
  const local=toFloor(lot,threshold);
  ensure(lot.id===lot.plotId && inside(envelope,parcel) && inside(parcel,rect) &&
    inside(parcel,approach) && contains(approach,...point) &&
    local[0]===spec.frontage/2 && local[1]===spec.depth,'door or footprint outside parcel');
  const bays=parkingSpaces(lot);
  counts.parcels++;
  counts.parcelArea+=parcel[2]*parcel[3];
  counts.footprintArea+=rect[2]*rect[3];
  counts.entrances++;
  counts.parking+=bays.length;
  const prefix='bay/'+encodeURIComponent(lot.id)+'/';
  for(const [n,bay] of bays.entries()){
    ensure(bay.id===prefix+(n+1) && bay.buildingId===lot.id && bay.district===lot.district &&
      bay.assignedTo===null && bay.occupied===null && inside(envelope,bay.rect) &&
      contains(bay.rect,...bay.point),'ambiguous or occupied physical bay');
    counts.parkingArea+=bay.rect[2]*bay.rect[3];
  }
}

const newCounts=()=>zero(['parcels','entrances','newDoors','oldDoors','oldHomeKeys','floorPlates',
  'functionalRooms','parking','parcelArea','footprintArea','parkingArea']);

// The standalone form also checks designs. National traversal supplies the
// exact canonical templates that were already audited across every floor.
export function verifyMeasuredBlock(block,stats=emptyStats(),counts=newCounts(),designs=null) {
  auditBlock(block,stats);
  const ids=new Set();
  for(const lot of block.lots) {
    ensure(!ids.has(lot.id),'duplicate building in one street block');
    ids.add(lot.id);
    if(designs)ensure(designs.has(lot.spec),'unmeasured lot');
    else verifyInterior(design(lot.spec));
    checkLot(lot,block.envelope,counts);
  }
  return counts;
}

function reconcile(plan,stock,stats,ref,interiors,counts) {
  const h=zero([...areaKeys,'buildings','units','bedPlaces']);
  h.byType=zero(Object.keys(plan.housing.byType));
  const s=zero([...areaKeys,'buildings',...capacities.values()]);
  for(const [spec,quantity] of stock){
    const row=spec.kind==='housing'?h:s;
    row.buildings+=quantity;
    row.footprintM2+=spec.frontage*spec.depth*quantity/metre**2;
    for(const k of areaKeys.slice(1))row[k]+=quantity*spec[k];
    if(row===h){
      row.byType[spec.type]+=quantity;
      row.units+=quantity*spec.units;
      row.bedPlaces+=quantity*spec.people;
    }else if(capacities.has(spec.type))s[capacities.get(spec.type)]+=quantity*spec.capacity.amount;
    counts.floorPlates+=quantity*spec.levels;
    counts.functionalRooms+=quantity*interiors.get(spec).rooms;
  }
  const measured={housing:{...plan.housing,...h},services:{...plan.services,...s},streets:stats};
  matches(measured,ref.summary);
  ensure(h.units===plan.housing.units && h.buildings===plan.housing.buildings &&
    s.buildings===plan.services.buildings && stats.buildings===h.buildings+s.buildings &&
    h.bedPlaces>=plan.housing.people && [...capacities.values()].every(k=>s[k]>=plan.services[k]),
    'constructed supply below plan');
  return {...ref,summary:measured};
}

function verifyDistrict(shard,ref,input,ctx) {
  const {constraints,interiors,counts,occupy,original,edited}=ctx;
  const {district,settlements,boundary,footprints,landCells}=input;
  const land=landIndex({boundary,footprints,landCells,constraints,expansionKm2:district.constructionKm2.expansion});
  const expansion={contains:r=>land.expansion.some(([w,n,e,s])=>w<r[0] && n<r[1] && e>r[0]+r[2] && s>r[1]+r[3]) &&
    ![...land.shapes.values()].some(p=>p.intersects(r))};
  const names=settlements.slice().sort((a,b)=>compare(a.id,b.id));
  const plan=programmes(input,land);
  const streetRef=ctx.streetReview?.rows.get(ref.id),mask=reviewedCompactMask(shard,ref,streetRef,ctx.streetReview?.descriptor.originalPin);
  if(mask){const {[RETENTION_FIELD]:discard,...base}=shard;
    ensure(ctx.retentionOriginalRefs?.get(ref.id)===streetRef.originalDistrictDigest&&hash(mask)===streetRef.compactMaskDigest&&
      hash(base)===streetRef.baseDigest,'reviewed compact original/base/mask digest differs');}
  ensure(hash(shard)===ref.digest && same(shard.format,mapFormat) && shard.places.length===names.length &&
    fields(shard,['format','district','city','state','legacy','specs','places',...(shard.metro?['metro']:[]),...(shard.footways?['footways']:[]),...(shard.passages?['passages']:[]),
      ...(shard.shopping?['shopping']:[]),...(mask?[RETENTION_FIELD]:[])]),
    'district shape or digest differs');
  const designs=new Map(),stock=new Map();
  for(const spec of shard.specs){
    const measured=design(spec);
    if(!interiors.has(measured))interiors.set(measured,verifyInterior(measured));
    designs.set(spec,measured);
  }
  ensure(new Set(designs.values()).size===designs.size,'duplicate design catalogue entry');
  const view=openDistrict(shard);
  const stats=emptyStats(),lifts=new Map(),extensionPlaces=new Set();
  let earliest;
  for(const [index,place] of shard.places.entries()) {
    const home=names[index];
    ensure(home.id===place.id && home.kind===place.kind && home.name===place.name &&
      fields(place,['id','kind','name','blocks','highWater']),'wrong settlement ownership');
    const {newStock,oldStock}=plan.byPlace.get(place.id);
    const prefix=buildingPrefix(place.id);
    let serial=0;
    for(const r of place.blocks){
      const [i,j,w,h,,a,b,first,extra,station]=r;
      ensure(first===serial+1 && (r.length===8 || r.length===9 && extra===1 ||
        r.length===10 && [0,1].includes(extra) && Array.isArray(station) &&
          (Array.isArray(station[0])?station.length>1&&station.every(r=>Array.isArray(r)&&r.length===3):station.length===3)),
        'unexpected street block encoding');
      const scope=extra?expansion:land.shapes.get(place.id);
      ensure(scope && land.eligible(scope,i,j,w,h),'administrative, water, transport or settlement encroachment');
      land.reserve(i,j,w,h,extra===1);
      occupy(i,j,w,h);
      if(extra)extensionPlaces.add(place.id);
      const block=readBlock(shard,place,r);
      verifyMeasuredBlock(block,stats,counts,designs);
      for(const lift of block.stations??[]){
        const fixed=[...block.roads,...block.walks,...block.aprons,...block.crossings,
          ...block.lots.flatMap(l=>[l.rect,l.approach,...l.bays])];
        ensure(!lifts.has(lift.id) && inside(block.envelope,lift.rect) &&
          !fixed.some(rect=>overlaps(rect,lift.rect)),'station occupies pavement, road or parking');
        lifts.set(lift.id,lift);
      }
      for(let k=0;k<block.lots.length;k++){
        const lot=block.lots[k],code=k<a.length?a[k]:b[k-a.length];
        const canonical=designs.get(lot.spec);
        ensure(canonical && lot.district===ref.id && lot.settlementId===home.id,'cross-district geometry');
        stock.set(canonical,(stock.get(canonical)??0)+1);
        let expected=canonical;
        if(edited.has(lot.id)){
          ensure(edited.get(lot.id)===ref.id,'mismatched amended building');
          earliest??=openDistrict(original.district(ref.id));
          expected=design(earliest.locate(lot.id)?.spec);
          edited.delete(lot.id);
        }
        if(code>=0){
          // Across districts the prefixes are globally unique. Within each,
          // no serial can be skipped or reused. No legacy ID has this prefix.
          ensure(lot.id===prefix+(++serial).toString(36) && newStock.get(expected)>0,'invalid generated serial or design');
          newStock.set(expected,newStock.get(expected)-1);
          counts.newDoors++;
        }else{
          const item=oldStock.get(lot.id);
          ensure(item && item.spec===expected && oldStock.delete(lot.id),'wrong original lot or settlement');
          const src=item.legacy, meta=Object.fromEntries(publicFields.filter(key=>src[key]!=null).map(key=>[key,src[key]]));
          ensure(same(shard.legacy[-code-1],[src.id,shard.specs.indexOf(lot.spec),src.name??null,meta]) &&
            lot.spec.levels>=Math.max(src.levels??0,src.accessibleLevels??0) && lot.spec.use===src.use &&
            same(view.locate(lot.id)?.point,lot.point),'changed historical entry');
          for(const key of src.keys??[]){
            ensure(key.startsWith(src.id+'#') && interiors.get(canonical).names.has(key.slice(src.id.length+1)),
              'historical unit alias mismatch');
            counts.oldHomeKeys++;
          }
          counts.oldDoors++;
        }
      }
    }
    ensure(place.highWater===serial && !oldStock.size && [...newStock.values()].every(n=>n===0),
      'unfulfilled settlement programme or serial ledger');
  }
  // Replay the sealed station change first. lineage() has independently
  // replayed every subsequent lot amendment against this exact edition.
  const stationBase=ctx.station&&ctx.railBase;
  const station=ctx.station?.district(stationBase?stationBase.district(ref.id):shard,
    stationBase?ctx.railRefs.get(ref.id):ref,boundary,constraints);
  const initial=station?.prior??shard;
  Object.assign(stats,auditSettlementLinks(initial,input,constraints));
  if(shard.shopping||ctx.expectShopping)Object.assign(stats,auditShopping(initial,input));
  if(shard.passages||ctx.expectPassages)Object.assign(stats,auditPassages(initial,input,lifts));
  if(station){
    for(const p of station.passages)for(const e of p.ends)
      ensure(same(lifts.get(e.id),e)&&lifts.delete(e.id),'unverified added passage fixture');
    for(const k of ['settlementRoads','settlementBridges','settlementRoadM','settlementPairs','settlementTransfers',
        'shoppingDoors','shoppingRoutes','explicitWalks','passages','passageLifts','passageM'])
      if(k in station.stats)stats[k]=station.stats[k];
  }
  stationAudit(shard,ref,stats,lifts,extensionPlaces,land,{boundary,settlements,constraints,regional:input.regional,station});
  return reconcile(plan,stock,stats,ref,interiors,counts);
}

export async function verifyBundle(root,{expectedPin,parents=[],progress,baseRoot}={}) {
  ensure(national && metre===24 && root,'use CITY_NATIONAL=1 and a sealed national bundle');
  const {artifact,directory,streetReview}=verifyDirectory(root,expectedPin);
  const {pin,manifest}=artifact;
  // Do not bypass the original complete parent chain for reviewed street data.
  const chain=lineage(root,artifact,parents);
  const retentionOriginalRefs=streetReview?new Map(readArtifact(parents[0],streetReview.descriptor.originalPin).manifest.districts.map(r=>[r.id,r.digest])):null;
  const baseline=baseRoot?regionalBaseline(baseRoot):null;
  const {list,constraints}=await inputs(artifact,directory);
  const counts=newCounts();
  const ctx={...chain,streetReview,retentionOriginalRefs,constraints,counts,expectPassages:!!manifest.summary.streets.passages,
    expectShopping:!!manifest.summary.streets.shoppingDoors,interiors:new Map(),occupy:occupiedCells()};
  ctx.station=stationVerifier(chain.original);
  if(ctx.station&&chain.original!==artifact){
    ctx.railBase=chain.original;
    ctx.railRefs=new Map(chain.original.manifest.districts.map(r=>[r.id,r]));
    ensure(same(manifest.amendment.railSurvey,chain.original.manifest.stationReview),'lost rail ancestry');
  }
  const rows=[];
  for(const [n,ref] of manifest.districts.entries()){
    expectRevision(readPin(root),pin);
    try {
      const current=artifact.district(ref.id);
      if(baseline){
        const initial=ctx.station?.original.district(ref.id)??(chain.original===artifact?current:chain.original.district(ref.id));
        const r=reviewRegionalDistrict(baseline(ref.id),initial,regionalBook(ref.id));
        ensure(!r.retiredParking.length,'changed parking during network build');
      }
      rows.push(verifyDistrict(current,ref,list[n],ctx));
    }catch(error){throw Error(ref.id+' '+error.message,{cause:error})}
    progress?.(n+1,counts.parcels);
    expectRevision(readPin(root),pin);
  }
  ensure(!chain.edited.size,'unresolved revision');
  ctx.station?.finish();
  const physical=sumDistricts(rows,chain.original.manifest.stationReview);
  matches(physical,manifest.summary);
  const {housing,services,streets}=physical;
  ensure(counts.parcels===streets.buildings && counts.entrances===counts.parcels &&
    counts.newDoors+counts.oldDoors===counts.parcels && counts.oldDoors===housing.legacyBuildings+services.legacyBuildings &&
    counts.oldHomeKeys===housing.legacyNumbers && counts.oldHomeKeys===manifest.sourceSurvey.homeKeys &&
    counts.parking===streets.parking && counts.parcelArea>=counts.footprintArea &&
    counts.parcelArea+counts.parkingArea<=streets.landM2*metre**2,'unreconciled doors or area');
  matches(counts.footprintArea/metre**2,housing.footprintM2+services.footprintM2,'groundM2');
  // The inventory can change without moving the pin. Recheck every file
  // after the traversal, including the first and all unchanged districts.
  const final=verifyDirectory(root,pin);
  ensure(same(directory,final.directory),'directory changed during verification');
  for(const ref of rows)ensure(sha(readFileSync(districtPath(root,ref.id)))===ref.digest,
    'district changed during verification '+ref.id);
  expectRevision(readPin(root),pin);
  const {parcelArea,footprintArea,parkingArea,...objects}=counts;
  return {ok:true,pin,baselineVerified:!!baseline,externalPinMatched:!!expectedPin,verifiedParentRevisions:parents.length,
    unitsPerMetre:metre,districts:rows.length,cities:physical.cities,states:physical.states,
    settlements:physical.settlements,templates:ctx.interiors.size,blocks:streets.blocks,...objects,
    areaM2:{streetBlocks:streets.landM2,parcels:parcelArea/metre**2,footprints:footprintArea/metre**2,
      parking:parkingArea/metre**2,gross:housing.grossM2+services.grossM2,usable:housing.usableM2+services.usableM2,
      free:housing.freeM2+services.freeM2,walkable:housing.walkableM2+services.walkableM2},
    housing,services,streets,sourceSurvey:manifest.sourceSurvey,
    scope:'sealed candidate geometry, current public design and address inputs',
    liveRightsVerified:false,releaseApproved:false,writes:0,authorizesWrite:false,
    peakRssMiB:Math.ceil(process.resourceUsage().maxRSS/1024)};
}

if(import.meta.main){
  const [root,...args]=process.argv.slice(2),parents=[];
  let expectedPin,baseRoot;
  while(args.length){
    const option=args.shift(),value=args.shift();
    if(option==='--parent' && value)parents.push(value);
    else if(option==='--base'&&value&&!baseRoot)baseRoot=value;
    else if(option==='--pin' && value && !expectedPin)expectedPin=requirePin(JSON.parse(readFileSync(value)));
    else throw Error('expected a bundle, optional --pin FILE, --base DIR and --parent DIR');
  }
  const report=await verifyBundle(root,{expectedPin,parents,baseRoot,progress:(n,total)=>{
    if(n===1 || n%25===0 || n===296)console.error(n+' / 296 districts, '+total+' buildings');
  }});
  console.log(JSON.stringify(report,null,2));
}
