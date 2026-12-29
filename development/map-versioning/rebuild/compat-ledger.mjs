// Offline survey reconciliation. A route book can retain every one of its
// anchors while an unrelated neighbourhood has silently reused its serials.
// Check the whole allocation against the survey's actual immutable base.
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual as same} from 'node:util';
import {bayId,requirePin,sameRevision} from '../../../site/city2d-map-contract.js';
import {openDistrict,readBlock} from '../../../site/city2d-rebuild-district.js';
import {hash,readArtifact} from './artifact.mjs';

const check=(condition,message)=>{if(!condition)throw Error(message)};
const loadBook=()=>JSON.parse(readFileSync(new URL('./regional-ledger.json',import.meta.url)));

export function regionalBaseline(root,book=loadBook()) {
  check(root&&[1,2].includes(book?.format)&&Object.keys(book.districts).length===296,'regional baseline required');
  const base=readArtifact(root,requirePin(book.basePin));
  const districts=base.manifest.districts;
  check(districts.length===296&&districts.every(d=>Array.isArray(book.districts[d.id]))&&
    !base.manifest.summary.streets.regionalLines,'regional survey baseline mismatch');
  if(book.format===2)check(same(book.baseDigests,Object.fromEntries(districts.map(d=>[d.id,d.digest]))),
    'regional baseline digest list mismatch');
  base.directory();
  return base.district;
}

// An unchanged record uses the same design catalogue, old source index,
// settlement prefix, first serial, ordered frontages, position and axis.
// This determines every plot, dwelling key, doorway and parking rectangle.
// For an added entrance compare the actual decoded lots too. A positive
// legacy station slot can retire a *last* bay. Never shift ordinals.
function changedFrontage(previous,current,before,after,old,newer,retired) {
  const a=readBlock(previous,before,old),b=readBlock(current,after,newer);
  const entries=b.stations??[];
  check((a.stations??[]).every(g=>entries.some(h=>same(g,h))),'prior station changed');
  check(a.lots.length===b.lots.length,'changed frontage capacity');
  for(const [i,lot] of a.lots.entries()){
    const next=b.lots[i];
    check(same(lot,{...next,bays:lot.bays}),'reassigned measured lot');
    const ordinal=lot.bays.length;
    if(same(lot.bays,next.bays))continue;
    const [x,y,w,h]=lot.bays.at(-1);
    check(lot.id.startsWith('xlb-')&&ordinal>=2&&same(lot.bays.slice(0,-1),next.bays)&&
      entries.some(g=>g.plotId===lot.id&&same(g.shaft,[x+w/2,y+h/2])),'reassigned parking space');
    retired.push(bayId(lot.id,ordinal));
  }
}

// This comparison is separate from the line, accessibility, collision and
// clearance verifier. It is safe on a structured clone during compilation,
// but handoff must load the independent sealed baseline by its original pin.
export function reviewRegionalDistrict(previous,current,ledger) {
  const district=previous?.district;
  check(district&&current?.district===district&&Array.isArray(ledger),'regional district mismatch');
  for(const key of ['format','city','state','specs','legacy'])
    check(same(previous[key],current[key]),'changed regional allocation '+district+' '+key);
  check(previous.places.length===current.places.length,'changed settlement count');
  const retiredParking=[];
  let blocks=0,newDoors=0;
  for(const [i,p] of previous.places.entries()){
    const q=current.places[i];
    check(q&&same({...p,blocks:null},{...q,blocks:null})&&p.blocks.length===q.blocks.length,
      'changed permanent settlement allocation '+district);
    newDoors+=p.highWater;
    for(const [j,r] of p.blocks.entries()){
      const s=q.blocks[j];
      check(r.length>=8&&s.length>=8&&r[0]===s[0]&&r[1]===s[1]&&r[2]===s[2]&&r[3]===s[3]&&
        r[4]===s[4]&&same(r[5],s[5])&&same(r[6],s[6])&&r[7]===s[7]&&(r[8]??0)===(s[8]??0),
        'changed permanent block allocation '+district);
      if(!same(r.slice(9),s.slice(9)))changedFrontage(previous,current,p,q,r,s,retiredParking);
      blocks++;
    }
  }
  const anchors=new Set(),view=openDistrict(current);
  for(const entry of ledger){
    check(Array.isArray(entry)&&entry.length>=3&&entry[1]&&entry[2]&&!!entry[3]===!!entry[4],
      'incomplete regional anchors');
    for(const id of entry.slice(1,5))if(id!=null)anchors.add(id);
  }
  for(const id of anchors)check(view.locate(id)?.district===district,'missing permanent regional anchor');
  const oldDoors=previous.legacy.length;
  return {district,doors:newDoors+oldDoors,oldDoors,newDoors,blocks,anchors:anchors.size,retiredParking};
}

// The bay list is deterministic public map geometry. Occupancy, car IDs,
// ownership, private saves and source receipts never enter this report.
export function reviewRegionalIdentity({baseRoot,root,expected,book=loadBook(),onRetiredParking}={}) {
  const original=regionalBaseline(baseRoot,book);
  const current=readArtifact(root,requirePin(expected)),base=readArtifact(baseRoot,book.basePin);
  const prior=base.manifest,manifest=current.manifest;
  check(!sameRevision(base.pin,current.pin)&&same(prior.directory,manifest.directory)&&
    same(prior.sourceSurvey,manifest.sourceSurvey)&&prior.sourceManifestDigest===manifest.sourceManifestDigest&&
    prior.sourceRevision===manifest.sourceRevision,'unrelated regional survey');
  current.directory();
  const counts={districts:0,doors:0,oldDoors:0,newDoors:0,blocks:0,anchors:0},retired=[];
  for(const {id,summary} of manifest.districts){
    const result=reviewRegionalDistrict(original(id),current.district(id),book.districts[id]);
    check(result.doors===summary.streets.buildings&&result.blocks===summary.streets.blocks&&
      result.retiredParking.length===prior.districts.find(d=>d.id===id).summary.streets.parking-summary.streets.parking,
      'unreconciled district allocation');
    counts.districts++;
    for(const key of ['doors','oldDoors','newDoors','blocks','anchors'])counts[key]+=result[key];
    retired.push(...result.retiredParking);
  }
  retired.sort();
  check(new Set(retired).size===retired.length&&counts.districts===296&&
    counts.doors===manifest.summary.streets.buildings&&counts.blocks===manifest.summary.streets.blocks&&
    retired.length===prior.summary.streets.parking-manifest.summary.streets.parking,
    'unreconciled regional allocation');
  const result={ok:true,basePin:base.pin,pin:current.pin,ledgerDigest:hash(book),...counts,
    retiredParking:retired.length,retiredParkingDigest:hash(retired),writes:0,authorizesWrite:false};
  onRetiredParking?.(Object.freeze(retired));
  return result;
}

if(import.meta.main){
  const [baseRoot,root,pinPath]=process.argv.slice(2);
  if(!pinPath)throw Error('usage: compat-ledger.mjs BASE_ROOT CANDIDATE_ROOT EXPECTED_PIN');
  console.log(JSON.stringify(reviewRegionalIdentity({baseRoot,root,expected:JSON.parse(readFileSync(pinPath))}),null,2));
}
