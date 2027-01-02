// Exact unsigned source-only physical area delta. Not a release manifest,
// game runtime, owner approval, operating capacity, or position migration.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {readBlock} from '../../../site/city2d-rebuild-district.js';
import {national,metre} from '../../../site/city2d-grid.js';
import {measuredExistingBlockDigest} from './existing-reblock-impact.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),ck=(x,m)=>{if(!x)throw Error(m)},raw=(b,h)=>{ck(sha(b)===h,'wrong exact source bytes');return JSON.parse(b)};
const PIN='1a7ec1562be6d7b275ecb7215ec27e4d95a5d401f656593ea65777c373a827d6',OWNER='fcc0f4cf68e0f6a509b9203db9753cb5ad0dbad10c1ae0fd878acf9fcf3dd3d9';
const fields=['buildings','levels','footprintM2','grossM2','usableM2','freeM2','walkableM2','numberedBays','designHomes','designResidents','designBedPlaces','designCapacityAmount','designWorkstations'];
const empty=()=>Object.fromEntries(fields.map(k=>[k,0])),add=(a,b,sgn=1)=>{for(const k of fields)a[k]+=sgn*b[k]};
function geometry(l){const s=l.spec,foot=l.rect[2]*l.rect[3]/(metre*metre),gross=foot*s.levels;
 ck(Number.isFinite(foot)&&foot>0&&Number.isSafeInteger(s.levels)&&s.levels>0&&Math.abs(gross-s.grossM2)<1e-6&&Math.abs(foot-s.frontage*s.depth/metre**2)<1e-6,'native footprint/storey mismatch '+l.id);
 const x=empty();Object.assign(x,{buildings:1,levels:s.levels,footprintM2:foot,grossM2:gross,usableM2:s.usableM2,freeM2:s.freeM2,walkableM2:s.walkableM2,numberedBays:l.bays.length,designHomes:s.kind==='housing'?s.units:0,designResidents:s.kind==='housing'?s.people:0,designBedPlaces:s.kind==='service'?(s.beds??0):0,designCapacityAmount:s.kind==='service'?s.capacity.amount:0,designWorkstations:s.kind==='service'?(s.workstations??0):0});
 ck(fields.every(k=>Number.isFinite(x[k])&&x[k]>=0),'missing native measurement '+l.id);return x;
}
const metrics=(blocks)=>{const out={housing:empty(),service:empty(),blocks:blocks.length,landM2:0,extraBlocks:0,extraLandM2:0,extraBuildings:0,byType:{}};for(const b of blocks){const area=b.envelope[2]*b.envelope[3]/metre**2;out.landM2+=area;if(b.extension){out.extraBlocks++;out.extraLandM2+=area;out.extraBuildings+=b.lots.length;}for(const l of b.lots){const a=geometry(l),k=l.spec.kind+'/'+l.spec.type;ck(out[l.spec.kind]!==undefined,'unknown original lot kind');add(out[l.spec.kind],a);add(out.byType[k]??=empty(),a);}}return out;};
const diff=(a,b)=>{const o={housing:empty(),service:empty(),blocks:b.blocks-a.blocks,landM2:b.landM2-a.landM2,extraBlocks:b.extraBlocks-a.extraBlocks,extraLandM2:b.extraLandM2-a.extraLandM2,extraBuildings:b.extraBuildings-a.extraBuildings,byType:{}};for(const k of ['housing','service']){add(o[k],b[k]);add(o[k],a[k],-1);}for(const k of new Set([...Object.keys(a.byType),...Object.keys(b.byType)])){o.byType[k]=empty();add(o.byType[k],b.byType[k]??empty());add(o.byType[k],a.byType[k]??empty(),-1);}return o;};
const sumDelta=(a,b)=>{for(const k of ['blocks','landM2','extraBlocks','extraLandM2','extraBuildings'])a[k]+=b[k];for(const k of ['housing','service'])add(a[k],b[k]);for(const [k,v]of Object.entries(b.byType))add(a.byType[k]??=empty(),v);};
const reportMetrics=x=>{for(const k of ['housing','service'])delete x[k].designCapacityAmount;return x};
export function summarizeExactFinalGeometryDelta({inventoryBytes,ownerLedgerBytes,signedManifestBytes,signedDirectoryBytes,readOriginal,readCandidate,readReview}){
 ck(national&&metre===24,'national frame required');
 const inv=raw(inventoryBytes,PIN),ledger=raw(ownerLedgerBytes,OWNER),m=raw(signedManifestBytes,inv.parentPin.manifestDigest),directory=raw(signedDirectoryBytes,m.directory.digest);
 ck(inv.sourceOnly===true&&inv.mayActivate===false&&inv.signedMap===false&&inv.formalWriteAuthorized===false&&ledger.finalInventorySHA===PIN&&ledger.actualPrivateOwnerCount===null&&ledger.actualPrivatePlayerPositionCount===null&&directory.length===296&&m.districts.length===296&&inv.rows.length===296,'wrong source-only scope');
 const rows=[],global=metrics([]),seen=new Set();let changed=0,lotCount=0,originalBytes=0,candidateBytes=0,unchangedRawDistricts=0,exactAddressDirectoryRows=0;
 for(const ref of m.districts){const q=inv.rows.find(v=>v.district===ref.id),dir=directory.find(v=>v.id===ref.id);ck(q&&dir&&q.originalDigest===ref.digest&&!seen.has(ref.id),'missing district source');seen.add(ref.id);
  const ob=readOriginal(ref.id),o=raw(ob,ref.digest);const cb=q.unsignedCandidateDigest===ref.digest?ob:readCandidate(ref.id,q.unsignedCandidateDigest),c=raw(cb,q.unsignedCandidateDigest);
  ck(same(o.format,c.format)&&o.district===ref.id&&c.district===ref.id&&o.city===c.city&&o.state===c.state&&same(o.legacy.map(x=>[x[0],...x.slice(2)]),c.legacy.map(x=>[x[0],...x.slice(2)]))&&same(o.places.map(p=>p.id).sort(),c.places.map(p=>p.id).sort())&&same(dir.places,o.places.map(p=>p.id).sort()),'original address directory changed '+ref.id);
  const legacy=o.legacy.map(x=>x[0]).sort();ck(same(legacy,dir.doors),'original legacy door directory mismatch '+ref.id);exactAddressDirectoryRows++;originalBytes+=ob.length;candidateBytes+=cb.length;
  if(q.unsignedCandidateDigest===ref.digest)unchangedRawDistricts++;
  const rbytes=readReview(ref.id,q.reviewDigest),wrap=raw(rbytes,q.reviewDigest),r=wrap.review??wrap;
  ck(r.sourceOnly===true&&r.mayActivate===false&&r.authorizesWrite===false&&same(r.parentPin,inv.parentPin)&&r.district===ref.id&&r.previousDigest===ref.digest&&r.candidateDigest===q.unsignedCandidateDigest&&r.changed.length===r.counts.changedBlocks,'review mismatch');
  const a=[],b=[],ids=new Set();for(const plan of r.changed){const op=o.places.find(x=>x.id===plan.placeId),cp=c.places.find(x=>x.id===plan.placeId),old=op?.blocks[plan.blockIndex];
    ck(old&&measuredExistingBlockDigest(o,op,old)===plan.beforeBlockDigest,'wrong original changed block');const hs=plan.afterBlockDigests??[plan.afterBlockDigest];ck(hs.length&&new Set(hs).size===hs.length,'ambiguous changed allocation');const offset=r.changed.filter(p=>p.placeId===plan.placeId&&p.blockIndex<plan.blockIndex).reduce((n,p)=>n+(p.afterBlockDigests?.length??1)-1,0),after=cp?.blocks.slice(plan.blockIndex+offset,plan.blockIndex+offset+hs.length);ck(after?.length===hs.length&&after.every((v,i)=>measuredExistingBlockDigest(c,cp,v)===hs[i]),'missing or ambiguous candidate block');const next=after.map(v=>readBlock(c,cp,v));
    const before=readBlock(o,op,old);const by=new Map(next.flatMap(v=>v.lots.map(l=>[l.id,l])));ck(by.size===before.lots.length&&by.size===next.reduce((n,x)=>n+x.lots.length,0),'building identity or duplicate changed');
    for(const l of before.lots){const n=by.get(l.id);ck(n&&!ids.has(l.id)&&n.spec.kind===l.spec.kind&&n.spec.type===l.spec.type&&n.spec.use===l.spec.use,'original building identity/type changed');ids.add(l.id);const os=l.spec,ns=n.spec;
      ck(os.kind==='housing'?(os.units===ns.units&&os.people<=ns.people):(os.capacity.unit===ns.capacity.unit&&os.capacity.amount<=ns.capacity.amount&&(os.beds??0)<=(ns.beds??0)&&(os.workstations??0)<=(ns.workstations??0)&&ns.operatingCapacity===null),'original design capacities changed '+l.id);
      ck(n.bays.length>=l.bays.length,'original numbered bay removed '+l.id);}
    a.push(before);b.push(...next);changed++;
  }
  lotCount+=ids.size;const first=metrics(a),last=metrics(b),delta=diff(first,last);sumDelta(global,delta);
  rows.push({district:ref.id,originalDigest:ref.digest,candidateDigest:q.unsignedCandidateDigest,nativeReviewDigest:q.reviewDigest,originalDirectoryUnchanged:true,changedBlocks:r.changed.length,changedRegionLots:ids.size,oldAffectedGeometry:reportMetrics(first),newAffectedGeometry:reportMetrics(last),delta:reportMetrics(delta)});
 }
 ck(seen.size===296&&exactAddressDirectoryRows===296&&changed===ledger.counts.changedAllocationBlocks&&originalBytes===inv.verifiedOriginalBytes&&candidateBytes===inv.verifiedCurrentBytes&&global.housing.numberedBays+global.service.numberedBays===ledger.counts.newUnassignedParkingGeometry,'national geometry delta aggregate mismatch');
 ck(global.housing.buildings===0&&global.service.buildings===0&&global.housing.designHomes===0&&global.housing.designResidents>=0&&global.service.designCapacityAmount>=0&&global.service.designBedPlaces>=0&&global.service.designWorkstations>=0,'original building, dwelling or designed capacity lost');
 return {scope:'unsigned-source-original-directory-and-physical-measurement-delta-not-release-manifest',sourceOnly:true,signedMap:false,mayActivate:false,formalWriteAuthorized:false,inventorySHA:PIN,ownerImpactLedgerSHA:OWNER,originalMapPin:inv.parentPin,originalDirectorySHA:m.directory.digest,actualOriginalBytes:originalBytes,actualCandidateBytes:candidateBytes,exactOriginalDirectoryRows:exactAddressDirectoryRows,unchangedRawDistricts,changedAllocationBlocks:changed,affectedOriginalLots:lotCount,delta:reportMetrics(global),rows,semantics:{footprint:'native world-unit lot rectangle / 576',gross:'actual footprint times retained storeys; verified exact spec',usableFreeWalkable:'native design profile values; not operating capacity',capacity:'design capacity amount sums only within same building type; no cross-type aggregate',directory:'original settlement and legacy identifier plus non-spec metadata unchanged; candidate spec locators may differ',scope:'only exact changed allocations; old nationwide totals reused, not full new signed map or actual use'},originalOfficialSummary:{housing:Object.fromEntries(['buildings','units','footprintM2','grossM2','usableM2','freeM2','walkableM2'].map(k=>[k,m.summary.housing[k]])),services:Object.fromEntries(['buildings','footprintM2','grossM2','usableM2','freeM2','walkableM2'].map(k=>[k,m.summary.services[k]])),streets:Object.fromEntries(['blocks','landM2','parking'].map(k=>[k,m.summary.streets[k]]))},actualPropertyOrParkingRights:null,actualFormalOperatingCapacity:null,actualPrivatePositionMigration:null,actualOfficialAcceptance:null};
}

// A successor compares only changed source districts, preserving previously verified
// rows rather than re-running the entire historical national geometry summary.
export function deriveDistrictPhysicalMeasurement({ref,dir,q,originalBytes,candidateBytes,nativeReviewBytes,parentPin}){
 ck(national&&metre===24&&ref?.id===q?.district&&dir?.id===ref.id&&q.originalDigest===ref.digest,'wrong original district/frame');
 const o=raw(originalBytes,ref.digest),c=raw(candidateBytes,q.unsignedCandidateDigest);
 ck(same(o.format,c.format)&&o.district===ref.id&&c.district===ref.id&&o.city===c.city&&o.state===c.state&&same(o.legacy.map(x=>[x[0],...x.slice(2)]),c.legacy.map(x=>[x[0],...x.slice(2)]))&&same(o.places.map(p=>p.id).sort(),c.places.map(p=>p.id).sort())&&same(dir.places,o.places.map(p=>p.id).sort())&&same(o.legacy.map(x=>x[0]).sort(),dir.doors),'original directory or address identity changed');
 const wrap=raw(nativeReviewBytes,q.reviewDigest),r=wrap.review??wrap;
 ck(r.sourceOnly===true&&r.authorizesWrite===false&&r.mayActivate===false&&same(r.parentPin,parentPin)&&r.district===ref.id&&r.previousDigest===ref.digest&&r.candidateDigest===q.unsignedCandidateDigest&&r.changed.length===r.counts.changedBlocks,'review mismatch');
  const a=[],b=[],ids=new Set();for(const plan of r.changed){const op=o.places.find(x=>x.id===plan.placeId),cp=c.places.find(x=>x.id===plan.placeId),old=op?.blocks[plan.blockIndex];
    ck(old&&measuredExistingBlockDigest(o,op,old)===plan.beforeBlockDigest,'wrong original changed block');const hs=plan.afterBlockDigests??[plan.afterBlockDigest];ck(hs.length&&new Set(hs).size===hs.length,'ambiguous changed allocation');const offset=r.changed.filter(p=>p.placeId===plan.placeId&&p.blockIndex<plan.blockIndex).reduce((n,p)=>n+(p.afterBlockDigests?.length??1)-1,0),after=cp?.blocks.slice(plan.blockIndex+offset,plan.blockIndex+offset+hs.length);ck(after?.length===hs.length&&after.every((v,i)=>measuredExistingBlockDigest(c,cp,v)===hs[i]),'missing or ambiguous candidate block');const next=after.map(v=>readBlock(c,cp,v));
    const before=readBlock(o,op,old);const by=new Map(next.flatMap(v=>v.lots.map(l=>[l.id,l])));ck(by.size===before.lots.length&&by.size===next.reduce((n,x)=>n+x.lots.length,0),'building identity or duplicate changed');
    for(const l of before.lots){const n=by.get(l.id);ck(n&&!ids.has(l.id)&&n.spec.kind===l.spec.kind&&n.spec.type===l.spec.type&&n.spec.use===l.spec.use,'original building identity/type changed');ids.add(l.id);const os=l.spec,ns=n.spec;
      ck(os.kind==='housing'?(os.units===ns.units&&os.people<=ns.people):(os.capacity.unit===ns.capacity.unit&&os.capacity.amount<=ns.capacity.amount&&(os.beds??0)<=(ns.beds??0)&&(os.workstations??0)<=(ns.workstations??0)&&ns.operatingCapacity===null),'original design capacities changed '+l.id);
      ck(n.bays.length>=l.bays.length,'original numbered bay removed '+l.id);}
    a.push(before);b.push(...next);
  }
  const first=metrics(a),last=metrics(b),delta=diff(first,last);
  return {district:ref.id,originalDigest:ref.digest,candidateDigest:q.unsignedCandidateDigest,nativeReviewDigest:q.reviewDigest,originalDirectoryUnchanged:true,changedBlocks:r.changed.length,changedRegionLots:ids.size,oldAffectedGeometry:reportMetrics(first),newAffectedGeometry:reportMetrics(last),delta:reportMetrics(delta)};
}
