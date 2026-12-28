// Additive specialized candidate view over a separately hash-pinned, already
// verified E unified district proof. Never recomputes C geometry (or pretends
// 64 supplemental source objects are part of the base sample denominator).
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
const sha=s=>createHash('sha256').update(s).digest('hex'),hash=x=>sha(JSON.stringify(x));
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const valid=x=>x===null||Number.isFinite(x)&&x>=0;
const equalN=(a,b)=>a===b||Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-6;
const official=territories.filter(t=>t.tier==='district'),cities=territories.filter(t=>t.tier==='city'),states=territories.filter(t=>t.tier==='state');
const idSet=new Set(official.map(d=>d.id));
const keyed=(rows,key)=>{
 if(!Array.isArray(rows))throw Error('missing rows');
 const map=new Map();for(const r of rows){const id=key(r);if(typeof id!=='string'||!id||map.has(id))throw Error('duplicate row');map.set(id,r)}
 return map;
};
const shapeKeys=['baselineSourceBuildings','supplementalSourceBuildings','existingEnvelopeCandidateFits','unplacedCandidatePlans','candidateGrossM2','candidateFunctionalM2','candidateCirculationAndReserveM2','candidateEquipmentAreaM2','candidateRooms'];
const shapeAreas=shapeKeys.slice(4);
const metricKeys=['specializedBaselineSourceBuildings','specializedSupplementalSourceBuildings','genericFallbackSampledBuildings','legacyInteractionObjects','specializedExistingEnvelopeCandidateFits','specializedUnplacedCandidatePlans','specializedCandidateGrossM2','specializedCandidateFunctionalM2','specializedCandidateCirculationAndReserveM2','specializedCandidateEquipmentAreaM2','specializedCandidateRooms'];
const sumKnown=xs=>xs.length&&xs.every(x=>x!==null&&valid(x))?xs.reduce((a,b)=>a+b,0):null;
function makeSource(r,ref,legacy,revision){
 if(r.districtId!==ref.districtId||r.cityId!==ref.cityId||r.actualOperatingCapacity!==null||
    r.baselineSampledBuildings!==ref.baselineSampledBuildings||r.specializedBaselineBuildings!==ref.specializedBaselineBuildings||
    r.supplementalSpecializedBuildings!==ref.supplementalSourceBuildings||r.genericFallbackBuildings!==ref.genericFallbackBuildings||
    r.specializedBaselineBuildings+r.genericFallbackBuildings!==r.baselineSampledBuildings||legacy.length!==ref.legacyInteractionCount||
    !r.programmes||typeof r.programmes!=='object'||Array.isArray(r.programmes))throw Error('specialized district scope mismatch');
 const programmes=Object.entries(r.programmes);
 for(const [key,value] of programmes){
  if(!key||!value||shapeKeys.some(k=>!Object.hasOwn(value,k)||!valid(value[k]))||
     value.actualStaff!==null||value.actualEquipment!==null||value.actualOperatingCapacity!==null||
     shapeKeys.slice(0,4).some(k=>!nat(value[k]))||
     (value.candidateFunctionalM2!==null&&value.candidateGrossM2!==null&&value.candidateEquipmentAreaM2!==null&&value.candidateCirculationAndReserveM2!==null&&
       !equalN(value.candidateGrossM2,value.candidateFunctionalM2+value.candidateEquipmentAreaM2+value.candidateCirculationAndReserveM2)))throw Error('invalid specialized summary metric');
 }
 const a=programmes.map(([,v])=>v);
 if(a.reduce((n,v)=>n+v.baselineSourceBuildings,0)!==r.specializedBaselineBuildings||a.reduce((n,v)=>n+v.supplementalSourceBuildings,0)!==r.supplementalSpecializedBuildings)throw Error('specialized source counts mismatch');
 const metrics={specializedBaselineSourceBuildings:r.specializedBaselineBuildings,specializedSupplementalSourceBuildings:r.supplementalSpecializedBuildings,
   genericFallbackSampledBuildings:r.genericFallbackBuildings,legacyInteractionObjects:legacy.length,
   specializedExistingEnvelopeCandidateFits:sumKnown(a.map(v=>v.existingEnvelopeCandidateFits)),specializedUnplacedCandidatePlans:sumKnown(a.map(v=>v.unplacedCandidatePlans)),
   specializedCandidateGrossM2:sumKnown(a.map(v=>v.candidateGrossM2)),specializedCandidateFunctionalM2:sumKnown(a.map(v=>v.candidateFunctionalM2)),
   specializedCandidateCirculationAndReserveM2:sumKnown(a.map(v=>v.candidateCirculationAndReserveM2)),specializedCandidateEquipmentAreaM2:sumKnown(a.map(v=>v.candidateEquipmentAreaM2)),
   specializedCandidateRooms:sumKnown(a.map(v=>v.candidateRooms))};
 const core={scope:'specialized-district-observation-v1',revision,districtId:r.districtId,cityId:r.cityId,
  archiveDistrictDigest:ref.digest,metrics,programmes:r.programmes,legacyInteractions:legacy,formalCapacity:null,formalWriteAuthorized:false};
 return {...core,sourceDigest:hash(core)};
}
// Lightweight summary is not an authority. Its per-district source digest
// becomes usable only after original D archive readback and arithmetic check.
export function createSpecializedObservationSource({manifestJson,manifestDigest,summary,readArchive,decodeDistrictArchive}={}){
 if(typeof manifestJson!=='string'||!hex(manifestDigest)||sha(manifestJson)!==manifestDigest||
   typeof readArchive!=='function'||typeof decodeDistrictArchive!=='function')throw Error('missing specialized source pin/readers');
 const manifest=JSON.parse(manifestJson),revision=manifest.mapRevision;
 if(manifest.scope!=='isolated-architecture-archive-manifest-v1'||manifest.archiveKind!=='specialized-additive'||manifest.formalWriteAuthorized!==false||
    manifest.completeNationalScope!==true||manifest.districtCount!==296||
    summary?.scope!=='specialized-programme-district-summary-v1'||summary.activationEligible!==false||!Array.isArray(summary.legacyInteractionObjects))throw Error('wrong specialty scope');
 const refs=keyed(manifest.districts,r=>r.districtId),rows=keyed(summary.districts,r=>r.districtId),sources=new Map(),legacyIds=new Set();
 if(refs.size!==296||rows.size!==296)throw Error('incomplete source');
 for(const l of summary.legacyInteractionObjects){
  if(!idSet.has(l.districtId)||legacyIds.has(l.id)||l.physicalFootprintM2!==null||l.actualOperatingCapacity!==null)throw Error('invalid legacy summary');legacyIds.add(l.id);
 }
 for(const d of official){
  const ref=refs.get(d.id),r=rows.get(d.id);
  if(!ref||!hex(ref.digest)||!r||r.cityId!==d.parentId)throw Error('bad district refs');
  sources.set(d.id,makeSource(r,ref,summary.legacyInteractionObjects.filter(l=>l.districtId===d.id),revision));
 }
 let reads=0;
 return Object.freeze({
  revision,manifestDigest,listReferences:()=>[...sources.values()].map(s=>({districtId:s.districtId,specializedDigest:s.sourceDigest})),
  async readDistrictObservation(q){
   const expected=sources.get(q?.districtId);
   if(!expected||q.revision!==revision||q.digest!==expected.sourceDigest)return null;
   try{
    reads++;
    const ref=refs.get(q.districtId),json=await readArchive({districtId:q.districtId,digest:ref.digest,mapRevision:revision});
    if(typeof json!=='string'||sha(json)!==ref.digest)return null;
    const a=decodeDistrictArchive(json,ref.digest);
    if(!a||a.archiveKind!=='specialized-additive'||a.districtId!==q.districtId||a.cityId!==ref.cityId||a.mapRevision!==revision||a.formalWriteAuthorized!==false||
      !Array.isArray(a.plans)||a.plans.length!==ref.buildingCount+ref.legacyInteractionCount||new Set(a.plans.map(p=>p.id)).size!==a.plans.length)return null;
    const actual={},legacy=[];
    for(const p of a.plans){
     if(p.sourceDistrictId!==q.districtId||p.actualOperatingCapacity!==null||p.actualFunctionalFit!==null||p.constructionEligible!==false)return null;
     if(p.sourceKind==='legacy-interaction-box-only'){if(p.sourceFootprintRectWorld!==null)return null;legacy.push(p.id);continue;}
     if(!['baseline-specialization','supplemental-original-registry'].includes(p.sourceKind)||!p.classification?.key||p.programme!==p.classification.key)return null;
     const k=p.classification.key,stat=actual[k]??={baselineSourceBuildings:0,supplementalSourceBuildings:0,existingEnvelopeCandidateFits:0,unplacedCandidatePlans:0,
      candidateGrossM2:0,candidateFunctionalM2:0,candidateCirculationAndReserveM2:0,candidateEquipmentAreaM2:0,candidateRooms:0};
     stat.baselineSourceBuildings+=Number(p.sourceKind==='baseline-specialization');stat.supplementalSourceBuildings+=Number(p.sourceKind==='supplemental-original-registry');
     stat.existingEnvelopeCandidateFits+=Number(p.existingEnvelopeGeometryFits===true);stat.unplacedCandidatePlans+=Number(!!p.unplacedAlternative);
     const f=p.existingEnvelopeGeometryFits?p.existingPlateFloorPlans:p.unplacedAlternative?.levelPlans;
     if(!Array.isArray(f)||!f.length)return null;
     stat.candidateGrossM2+=f.reduce((n,v)=>n+v.grossM2,0);stat.candidateFunctionalM2+=f.reduce((n,v)=>n+v.roomM2,0);
     stat.candidateCirculationAndReserveM2+=f.reduce((n,v)=>n+v.commonM2,0);stat.candidateEquipmentAreaM2+=f.reduce((n,v)=>n+v.equipmentM2,0);
     stat.candidateRooms+=f.reduce((n,v)=>n+v.rooms.filter(r=>r.use!=='equipment').length,0);
    }
    if(Object.keys(actual).length!==Object.keys(expected.programmes).length||Object.keys(actual).some(k=>!expected.programmes[k]||
      shapeKeys.some(f=>!equalN(actual[k][f],expected.programmes[k][f])))||legacy.length!==expected.legacyInteractions.length||
      legacy.some(id=>!expected.legacyInteractions.some(x=>x.id===id)))return null;
    return structuredClone(expected);
   }catch{return null}
  },
  stats:()=>({archiveReads:reads})
 });
}
function baseGroup(id,rows){
 const keys=Object.keys(rows[0]?.metrics??{}),metrics=Object.fromEntries(keys.map(k=>{
  const known=rows.map(r=>r.metrics[k]).filter(v=>v!==null&&valid(v)),total=known.reduce((n,v)=>n+v,0);
  return [k,{knownDistrictCount:known.length,unknownDistrictCount:rows.length-known.length,knownSubtotal:known.length?total:null,completeDistrictTotal:known.length===rows.length?total:null}];
 }));
 return {scope:'verified-base-space-aggregate-v1',id,districtCount:rows.length,
  digest:hash(rows.map(r=>[r.districtId,r.digest]).sort(([a],[b])=>a.localeCompare(b))),metrics,formalWriteAuthorized:false};
}
function verifyBaseProof(json,digest,revision){
 if(typeof json!=='string'||!hex(digest)||sha(json)!==digest)throw Error('base proof pin mismatch');
 const proof=JSON.parse(json);
 if(proof.revision!==revision||proof.national?.scope!=='unified-space-aggregate-v1'||proof.national.formalWriteAuthorized!==false)throw Error('wrong base proof scope');
 const rows=keyed(proof.districts,r=>r.districtId);
 if(rows.size!==296)throw Error('base proof coverage');
 for(const d of official){
  const r=rows.get(d.id);if(!r||r.scope!=='unified-district-space-v1'||r.revision!==revision||r.cityId!==d.parentId||r.formalWriteAuthorized!==false||
    Object.entries(r.metrics).some(([k,v])=>!valid(v)||k.startsWith('formal')&&v!==null))throw Error('invalid base district');
  const {digest,...core}=r;if(hash(core)!==digest)throw Error('base district digest mismatch');
 }
 if(hash([...rows].map(([d,r])=>[d,r.digest]).sort(([a],[b])=>a.localeCompare(b)))!==proof.national.digest)throw Error('base rollup digest mismatch');
 const aggregate=baseGroup('YD',[...rows.values()]);
 for(const [key,v] of Object.entries(aggregate.metrics)){
  const actual=proof.national.metrics?.[key];
  if(!actual||v.knownDistrictCount!==actual.knownDistrictCount||v.unknownDistrictCount!==actual.unknownDistrictCount||
    !equalN(v.knownSubtotal,actual.knownSubtotal)||!equalN(v.completeDistrictTotal,actual.completeDistrictTotal))throw Error('base rollup arithmetic mismatch');
 }
 return {proof,rows};
}
export function createSpecializedSpaceProjection({baseProofJson,baseProofDigest,revision}={}){
 const {proof,rows}=verifyBaseProof(baseProofJson,baseProofDigest,revision),overlay=new Map(),groups=new Map(),baseGroups=new Map();
 for(const c of cities)baseGroups.set(c.id,baseGroup(c.id,[...rows.values()].filter(d=>d.cityId===c.id)));
 for(const s of states)baseGroups.set(s.id,baseGroup(s.id,[...rows.values()].filter(d=>d.stateId===s.id)));
 for(const id of ['YD',...cities.map(c=>c.id),...states.map(s=>s.id)])groups.set(id,{members:0,refs:new Map(),metrics:new Map(),programmes:new Map()});
 const ancestry=d=>{const city=rows.get(d).cityId;return [city,cities.find(c=>c.id===city).parentId,'YD']};
 for(const d of rows.keys())for(const id of ancestry(d))groups.get(id).members++;
 function addMetric(index,key,v,sign){if(v===null)return;const c=index.get(key)??{known:0,sum:0};c.known+=sign;c.sum+=sign*v;index.set(key,c);}
 function modify(source,sign){for(const id of ancestry(source.districtId)){
   const g=groups.get(id);for(const k of metricKeys)addMetric(g.metrics,k,source.metrics[k],sign);
   for(const [type,row] of Object.entries(source.programmes)){
    const m=g.programmes.get(type)??new Map();for(const k of shapeKeys)addMetric(m,k,row[k],sign);g.programmes.set(type,m);
   }
   if(sign===1)g.refs.set(source.districtId,source.sourceDigest);else g.refs.delete(source.districtId);
 }}
 const expectedScope=s=>s&&s.scope==='specialized-district-observation-v1'&&s.revision===revision&&idSet.has(s.districtId)&&
    s.cityId===rows.get(s.districtId).cityId&&s.formalCapacity===null&&s.formalWriteAuthorized===false&&
    metricKeys.every(k=>Object.hasOwn(s.metrics,k)&&valid(s.metrics[k]))&&Object.values(s.programmes).every(r=>r.actualOperatingCapacity===null&&r.actualStaff===null&&r.actualEquipment===null&&shapeKeys.every(k=>valid(r[k])));
 function apply(s){
  if(!expectedScope(s))throw Error('invalid specialized observation');
  const {sourceDigest,...core}=s;if(hash(core)!==sourceDigest)throw Error('specialized source digest mismatch');
  const old=overlay.get(s.districtId);if(old?.sourceDigest===sourceDigest)return false;
  if(old)modify(old,-1);modify(s,1);overlay.set(s.districtId,structuredClone(s));return true;
 }
 const metric=(m,k,size)=>{const v=m.get(k)??{known:0,sum:0};return {knownDistrictCount:v.known,unknownDistrictCount:size-v.known,knownSubtotal:v.known?v.sum:null,completeDistrictTotal:v.known===size?v.sum:null}};
 function group(id){
  const g=groups.get(id);if(!g)return null;
  return {scope:'specialized-space-overlay-aggregate-v1',revision,id,baseProofDigest,baseNationalDigest:proof.national.digest,districtCount:g.members,
   specializedDigest:hash([...g.refs].sort(([a],[b])=>a.localeCompare(b))),metrics:Object.fromEntries(metricKeys.map(k=>[k,metric(g.metrics,k,g.members)])),
   programmes:Object.fromEntries([...g.programmes].map(([type,m])=>[type,Object.fromEntries(shapeKeys.map(k=>[k,metric(m,k,g.members)]))])),
   actualOperatingCapacity:null,formalWriteAuthorized:false};
 }
 function boundBaseScope(id,expectedProofDigest){
  if(expectedProofDigest!==baseProofDigest)return null;
  const source=id==='YD'?proof.national:rows.get(id)??baseGroups.get(id);if(!source)return null;
  const base=structuredClone(source),core={scope:'base-model-proof-source-binding-v1',id,revision,baseProofDigest,baseDigest:base.digest,baseContentDigest:hash(base)};
  return {base,sourceBinding:{...core,bindingDigest:hash(core)}};
 }
 let boundManifestDigest=null,boundRefs=new Map(),generation=0;
 async function refreshCore({sourceRevision,refs,readDistrictObservation}={},run){
  if(sourceRevision!==revision||!Array.isArray(refs)||typeof readDistrictObservation!=='function'||new Set(refs.map(x=>x.districtId)).size!==refs.length||
   refs.some(x=>!idSet.has(x.districtId)||!hex(x.specializedDigest)))throw Error('wrong specialization refs');
  let reads=0;const changed=[],unchanged=[],blocked=[];
  for(const r of refs){
   const previous=overlay.get(r.districtId)?.sourceDigest;
   if(previous===r.specializedDigest){unchanged.push(r.districtId);continue}
   try{reads++;const data=await readDistrictObservation({districtId:r.districtId,revision,digest:r.specializedDigest});
    if(run!==generation||data?.sourceDigest!==r.specializedDigest||(overlay.get(r.districtId)?.sourceDigest)!==previous)throw Error('stale source');
    apply(data);changed.push({districtId:r.districtId,groups:ancestry(r.districtId)});
   }catch{blocked.push(r.districtId)}
  }
  return {changed,unchanged,blocked,sourceReads:reads,formalWriteAuthorized:false};
 }
 function readDistrict(districtId){if(!rows.has(districtId))return null;const base=rows.get(districtId),s=overlay.get(districtId);
  return {scope:'base-plus-specialized-district-view-v1',districtId,revision,base:structuredClone(base),specialized:s?structuredClone(s):null,formalActualCapacity:null,formalWriteAuthorized:false};}
 function boundDistrict(districtId,pin){
  if(pin?.revision!==revision||pin.baseProofDigest!==baseProofDigest||pin.mapManifestDigest!==proof.mapManifestDigest||!hex(proof.mapManifestDigest)||pin.specializedManifestDigest!==boundManifestDigest||!hex(boundManifestDigest))return null;
  const view=readDistrict(districtId);
  if(!view?.specialized||view.specialized.sourceDigest!==boundRefs.get(districtId))return null;
  const core={scope:'district-base-and-specialized-source-binding-v1',districtId,revision,baseProofDigest,mapManifestDigest:proof.mapManifestDigest,specializedManifestDigest:boundManifestDigest,
   baseDistrictDigest:view.base.digest,specializedSourceDigest:view.specialized.sourceDigest,specializedArchiveDistrictDigest:view.specialized.archiveDistrictDigest,viewContentDigest:hash(view)};
  return {view,sourceBinding:{...core,bindingDigest:hash(core)}};
 }
 return Object.freeze({
  readBoundBaseScope:boundBaseScope,
  verifyBoundBaseScope(value,{id,expectedProofDigest}={}){const expected=boundBaseScope(id,expectedProofDigest);return expected!==null&&hash(expected)===hash(value)},
  async refresh(input){const run=++generation;boundManifestDigest=null;boundRefs=new Map();return refreshCore(input,run)},
  async refreshBound({source,expectedManifestDigest}={}){
   if(source?.revision!==revision||!hex(expectedManifestDigest)||source.manifestDigest!==expectedManifestDigest||typeof source.listReferences!=='function'||typeof source.readDistrictObservation!=='function')throw Error('wrong owner specialty manifest pin');
   const refs=source.listReferences();if(refs.length!==296)throw Error('incomplete bound district references');
   const run=++generation;boundManifestDigest=null;boundRefs=new Map();
   const result=await refreshCore({sourceRevision:revision,refs,readDistrictObservation:source.readDistrictObservation},run);
   if(run===generation){boundManifestDigest=expectedManifestDigest;boundRefs=new Map(refs.map(r=>[r.districtId,r.specializedDigest]));}
   return result;
  },
  readDistrict,
  readBoundDistrict:boundDistrict,
  verifyBoundDistrict(value,{districtId,pin}={}){const expected=boundDistrict(districtId,pin);return expected!==null&&hash(expected)===hash(value)},
  readCity:id=>cities.some(c=>c.id===id)?{base:structuredClone(baseGroups.get(id)),specialized:group(id),formalWriteAuthorized:false}:null,readState:id=>states.some(s=>s.id===id)?{base:structuredClone(baseGroups.get(id)),specialized:group(id),formalWriteAuthorized:false}:null,readNational:()=>({base:structuredClone(proof.national),specialized:group('YD'),formalWriteAuthorized:false})
 });}
