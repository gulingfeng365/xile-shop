// Independent process-local object delta index. Sources C/D/F provide their
// own checked candidate geometry/visual proofs; this module does not generate
// geometry, assign rights, alter real map assets, or enable activation.
import {createHash} from 'node:crypto';
import {createMapManifestReader,measurePolygon} from './xl-map-02-a-manifest.mjs';
import {createCandidateBoundaryLocator} from './xl-map-02-a-boundary.mjs';
import {createCandidateComponentTopology} from './xl-map-02-a-component-topology.mjs';
const fail=m=>{throw Error(m)};
const isId=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
const isSha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const plain=x=>x&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const canonical=x=>{
  if(x===null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x))return JSON.stringify(x);
  if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';
  if(plain(x))return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
  fail('Unsupported candidate data');
};
const digest=x=>createHash('sha256').update(canonical(x),'utf8').digest('hex');
// Explicit canonical object-value digest for owner adapters. Distinct from
// original registry JSON byte/geometry digests and from archive byte pins.
export function shadowObjectValueDigest(value){return digest(value)}
const byteDigest=x=>createHash('sha256').update(x,'utf8').digest('hex');
const same=(a,b)=>digest(a)===digest(b);
const sort=x=>[...x].sort();
function exactKeys(x,keys){return plain(x)&&Object.keys(x).sort().join('|')===[...keys].sort().join('|')}
function uniqueIds(xs){
 if(!Array.isArray(xs)||!xs.length||xs.some(x=>!isId(x))||new Set(xs).size!==xs.length)fail('Missing/duplicate district declaration');
 return sort(xs);
}
function pinOf(manifest){return {world:manifest.world,revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest}}
function createContext(manifest,verifyOwnerRecord){
 if(typeof verifyOwnerRecord!=='function')fail('Explicit original-owner verifier required');
 const pin=pinOf(manifest),reader=createMapManifestReader(manifest),index=reader.readMapManifest(pin);
 let topology; return {pin,index:new Map(index.shards.map(x=>[x.districtId,x])),locator:createCandidateBoundaryLocator(manifest),verifyOwnerRecord,
  componentTopology:()=>topology??=createCandidateComponentTopology(manifest)};
}
function normalizeRecord(raw,ctx,{previous=null,operation='base'}={}){
 const keys=['id','layer','sourceId','districtIds','dependencies','geometry','appearance','evidenceDigest'];
 if(!exactKeys(raw,keys)||!isId(raw.id)||!isId(raw.sourceId)||!['physical','visual'].includes(raw.layer)||!isSha(raw.evidenceDigest))
   fail('Invalid object record');
 const districtIds=uniqueIds(raw.districtIds);
 for(const id of districtIds)if(!ctx.index.has(id))fail('Unknown object district');
 if(!Array.isArray(raw.dependencies))fail('Missing owner dependencies');
 const dependencies=raw.dependencies.map(d=>{
   if(!exactKeys(d,['districtId','shardDigest'])||!ctx.index.has(d.districtId)||ctx.index.get(d.districtId).digest!==d.shardDigest)
     fail('Wrong object shard dependency');
   return {...d};
 }).sort((a,b)=>a.districtId.localeCompare(b.districtId));
 if(new Set(dependencies.map(x=>x.districtId)).size!==dependencies.length||
   districtIds.some(id=>!dependencies.some(d=>d.districtId===id)))fail('Incomplete/duplicate object dependencies');
 // Raw records are public candidate-only shape, not generic owner payloads.
 // Physical scope currently covers original exact stopBox rectangles;
 // cross-district physical footprint union remains unknown and fails closed.
 let geometry,appearance;
 if(raw.layer==='physical'){
   if(raw.id!==raw.sourceId||raw.appearance!==null||!Array.isArray(raw.geometry?.entrance)||raw.geometry.entrance.length!==2||
     !raw.geometry.entrance.every(Number.isFinite))fail('Invalid physical source geometry');
   let rectangle;
   if(raw.geometry.type==='source-stop-box'){
     if(!exactKeys(raw.geometry,['type','entrance','stopBox','tileKey'])||!Number.isSafeInteger(raw.geometry.tileKey))fail('Invalid source stop box');
     rectangle=raw.geometry.stopBox;
   }else if(raw.geometry.type==='owner-footprint-polygon'){
     // C/D own this actual polygon and topology. The A boundary gate is
     // conservative: verify the owner-supplied polygon area and its entire
     // axis-aligned bounding rectangle before inspecting any candidate.
     if(!exactKeys(raw.geometry,['type','entrance','footprint']))fail('Invalid owner footprint');
     const footprint=raw.geometry.footprint;
     measurePolygon(footprint);
     const parts=footprint.type==='Polygon'?[footprint.coordinates]:footprint.coordinates;
     const points=parts.flat(2);
     if(points.length>100000)fail('Owner footprint too large');
     let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
     for(const [x,y] of points){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
     rectangle=[left,top,right-left,bottom-top];
   }else if(raw.geometry.type==='owner-rectilinear-components'){
     const g=raw.geometry;
     if(!exactKeys(g,['type','entrance','components','connectivity','componentGeometryDigest','originalFootprint','entrancePolicy'])||
       !isSha(g.componentGeometryDigest)||!Array.isArray(g.components)||g.components.some(c=>c.sourceObjectId!==raw.id)||
       previous&&!same(previous.geometry.entrance,g.entrance))fail('Invalid owner component identity/entrance');
     // A replacement must preserve the actual prior rectangle; declared original
     // footprint alone cannot let a candidate drop the original object.
     if(previous?.geometry.type==='source-stop-box'&&!same(previous.geometry.stopBox,g.originalFootprint))fail('Original component footprint mismatch');
     if(previous?.geometry.type==='owner-rectilinear-components'&&!same(previous.geometry.originalFootprint,g.originalFootprint))fail('Original component footprint changed');
     if(previous?.geometry.type==='owner-footprint-polygon')fail('Original polygon conversion requires separate owner topology');
     const p=ctx.componentTopology().checkComponents({components:g.components,declaredDistricts:districtIds,connectivity:g.connectivity,
       originalEntrance:g.entrance,candidateEntrance:g.entrance,originalFootprint:g.originalFootprint,entrancePolicy:g.entrancePolicy});
     if(!p.candidateTopologyVerified||p.componentGeometryDigest!==g.componentGeometryDigest||
       p.shardDependencies.some(d=>!dependencies.some(x=>x.districtId===d.districtId&&x.shardDigest===d.shardDigest)))fail('Physical component topology unverified');
   }else fail('Unsupported physical candidate geometry');
   if(rectangle){
   const proof=ctx.locator.checkRectangle({rectangle,declaredDistricts:districtIds});
   const sample=ctx.locator.checkStopBox({entrance:raw.geometry.entrance,stopBox:rectangle,declaredDistricts:districtIds});
   if(!proof.strictContainmentVerified||!sample.sampledGeometryVerified)fail('Physical candidate membership unverified');
   }
   geometry=structuredClone(raw.geometry);appearance=null;
 }else{
   if(!exactKeys(raw.geometry,['type','sourceGeometryDigest'])||raw.geometry.type!=='source-geometry-ref'||
     !isSha(raw.geometry.sourceGeometryDigest)||!plain(raw.appearance))fail('Invalid visual geometry reference');
   geometry=structuredClone(raw.geometry);appearance=structuredClone(raw.appearance);
 }
 const record={id:raw.id,layer:raw.layer,sourceId:raw.sourceId,districtIds,dependencies,geometry,appearance,evidenceDigest:raw.evidenceDigest};
 // Verifier is a caller-owned injected read. Even a valid callback does not
 // certify formal authorization; it only authorizes the local candidate record.
 let verified=false;
 try{verified=ctx.verifyOwnerRecord(structuredClone(record),{pin:{...ctx.pin},operation,previous:previous?structuredClone(previous):null})===true;}catch{}
 if(!verified)fail('Original owner candidate evidence unavailable');
 const geometryDigest=digest(geometry),appearanceDigest=digest(appearance);
 return {...record,geometryDigest,appearanceDigest,objectDigest:digest(record)};
}
function rawRecord(record){
 const {objectDigest,geometryDigest,appearanceDigest,...raw}=record;return raw;
}
function buildSnapshot(ctx,records){
 const byId=new Map(),byDistrict=new Map([...ctx.index.keys()].map(id=>[id,{physical:[],visual:[]}]));
 for(const r of records){
   if(byId.has(r.id))fail('Repeated stable object ID');
   byId.set(r.id,r);
   for(const d of r.dependencies)byDistrict.get(d.districtId)[r.layer].push({id:r.id,digest:r.objectDigest});
 }
 const shards=[...byDistrict.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([districtId,refs])=>{
   const physical=refs.physical.sort((a,b)=>a.id.localeCompare(b.id)),visual=refs.visual.sort((a,b)=>a.id.localeCompare(b.id));
   return {districtId,baseShardDigest:ctx.index.get(districtId).digest,physical,visual,
     physicalDigest:digest(physical),visualDigest:digest(visual),indexDigest:digest({physical,visual})};
 });
 return finishSnapshot(ctx,[...byId.values()],shards);
}
function finishSnapshot(ctx,records,shards){
 // Keep exact existing v1 global digest/serialization. All records and shard
 // references remain part of this whole-snapshot content digest even when
 // only dirty overlay layers are recomputed.
 const objects=records.sort((a,b)=>a.id.localeCompare(b.id));
 const body={schema:'xl-map-02-shadow-object-index-v1',pin:{...ctx.pin},objects,shards,
   scope:'candidate-object-overlay-only',activationEligible:false,formalRights:null};
 return {...body,snapshotDigest:digest(body)};
}
function buildDirtyCandidateSnapshot(ctx,base,objects,dirty){
 let dirtyDistricts=0,physicalLayers=0,visualLayers=0,reusedDistricts=0,reusedLayers=0,layerDigestComputations=0,indexDigestComputations=0;
 function layer(old,changes){
   if(!changes){reusedLayers++;return null}
   const refs=new Map(old.map(r=>[r.id,r]));
   for(const r of changes.remove){
     if(refs.get(r.id)?.digest!==r.digest)fail('Old object shard reference mismatch');
     refs.delete(r.id);
   }
   for(const r of changes.add){
     if(refs.has(r.id))fail('Duplicate dirty object shard reference');
     refs.set(r.id,r);
   }
   const rows=[...refs.values()].sort((a,b)=>a.id.localeCompare(b.id));layerDigestComputations++;
   return {rows,digest:digest(rows)};
 }
 const shards=base.shards.map(s=>{
   const edit=dirty.get(s.districtId);
   if(!edit){reusedDistricts++;reusedLayers+=2;return s}
   dirtyDistricts++;
   const p=layer(s.physical,edit.physical),v=layer(s.visual,edit.visual);
   if(p)physicalLayers++;
   if(v)visualLayers++;
   const physical=p?.rows??s.physical,visual=v?.rows??s.visual;
   indexDigestComputations++;
   return {districtId:s.districtId,baseShardDigest:s.baseShardDigest,physical,visual,physicalDigest:p?.digest??s.physicalDigest,visualDigest:v?.digest??s.visualDigest,indexDigest:digest({physical,visual})};
 });
 if(dirtyDistricts!==dirty.size)fail('Dirty object index references unknown district');
 const candidate=finishSnapshot(ctx,[...objects.values()],shards);
 const dirtyWork={dirtyDistricts,physicalLayers,visualLayers,reusedDistricts,reusedLayers,layerDigestComputations,indexDigestComputations,
   globalSnapshotDigestComputations:1,totalDistricts:base.shards.length};
 return {candidate,dirtyWork};
}
export function createShadowObjectIndex({manifest,records,verifyOwnerRecord}={}){
 const ctx=createContext(manifest,verifyOwnerRecord);
 if(!Array.isArray(records))fail('Missing object records');
 return buildSnapshot(ctx,records.map(r=>normalizeRecord(r,ctx)));
}
function verifyBase(snapshot,ctx){
 if(!snapshot||!same(snapshot.pin,ctx.pin)||!Array.isArray(snapshot.objects))fail('Object base pin mismatch');
 const rebuilt=buildSnapshot(ctx,snapshot.objects.map(r=>normalizeRecord(rawRecord(r),ctx)));
 if(!same(snapshot,rebuilt))fail('Corrupt object base snapshot');
 return rebuilt;
}
function computePlan(base,ctx,operations,declaredDistricts){
 if(!Array.isArray(operations)||!operations.length)fail('Missing candidate operations');
 const declared=uniqueIds(declaredDistricts),objects=new Map(base.objects.map(x=>[x.id,x])),seen=new Set(),affected=new Set(),edits=[],componentRecords=[],dirty=new Map();
 for(const op of operations){
   if(!exactKeys(op,['operation','id','expectedObjectDigest','record'])||!isId(op.id)||seen.has(op.id))fail('Repeated or malformed object operation');
   seen.add(op.id);
   const previous=objects.get(op.id)??null,kind=op.operation;
   if(previous?op.expectedObjectDigest!==previous.objectDigest:op.expectedObjectDigest!==null)fail('Stale object digest');
   let replacement=null;
   if(kind==='replace-physical-geometry'){
     if(previous?.layer!=='physical'||!op.record)fail('Physical edit requires existing stable physical ID');
     replacement=normalizeRecord(op.record,ctx,{previous,operation:kind});
     if(replacement.layer!=='physical'||replacement.id!==op.id||replacement.sourceId!==previous.sourceId||
       replacement.geometryDigest===previous.geometryDigest||replacement.appearanceDigest!==previous.appearanceDigest)
       fail('Physical edit cannot rename or alter visual layer');
   }else if(kind==='add-physical-candidate'){
     // An original owner may supply a separately registered candidate ID.
     // Never generate it here, reuse an existing ID, or create formal rights.
     if(previous||!op.record)fail('Physical candidate ID already exists');
     replacement=normalizeRecord(op.record,ctx,{operation:kind});
     if(replacement.layer!=='physical'||replacement.id!==op.id||replacement.sourceId!==replacement.id)fail('Invalid physical candidate addition');
   }else if(kind==='add-visual'){
     if(previous||!op.record)fail('Visual ID already exists');
     replacement=normalizeRecord(op.record,ctx,{operation:kind});
     if(replacement.layer!=='visual'||replacement.id!==op.id)fail('Invalid visual addition');
   }else if(kind==='replace-visual'){
     if(previous?.layer!=='visual'||!op.record)fail('Missing prior visual candidate');
     replacement=normalizeRecord(op.record,ctx,{previous,operation:kind});
     if(replacement.layer!=='visual'||replacement.id!==op.id||replacement.sourceId!==previous.sourceId||
       replacement.geometryDigest!==previous.geometryDigest||!same(replacement.dependencies,previous.dependencies)||
       !same(replacement.districtIds,previous.districtIds)||replacement.appearanceDigest===previous.appearanceDigest)
       fail('Visual edit cannot alter geometry or dependencies');
   }else if(kind==='remove-visual'){
     if(previous?.layer!=='visual'||op.record!==null)fail('Only an existing candidate visual may be removed');
     let verified=false;
     try{verified=ctx.verifyOwnerRecord(null,{pin:{...ctx.pin},operation:kind,previous:structuredClone(previous)})===true;}catch{}
     if(!verified)fail('Visual removal owner evidence unavailable');
   }else fail('Unsupported candidate operation');
   // Only the old/new owner dependency districts and affected layer need
   // reference changes. Other district indexes and untouched layers retain
   // their original immutable arrays/digests. Do not rescan global objects
   // to reconstruct those local shard references.
   for(const [record,action] of [[previous,'remove'],[replacement,'add']])for(const d of record?.dependencies??[]){
     affected.add(d.districtId);
     const entry=dirty.get(d.districtId)??{},layer=entry[record.layer]??{remove:[],add:[]};
     layer[action].push({id:record.id,digest:record.objectDigest});entry[record.layer]=layer;dirty.set(d.districtId,entry);
   }
   if(replacement?.geometry.type==='owner-rectilinear-components')componentRecords.push(replacement);
   if(replacement)objects.set(op.id,replacement);else objects.delete(op.id);
   edits.push({operation:kind,id:op.id,beforeObjectDigest:previous?.objectDigest??null,afterObjectDigest:replacement?.objectDigest??null,
     beforeGeometryDigest:previous?.geometryDigest??null,afterGeometryDigest:replacement?.geometryDigest??null,
     beforeAppearanceDigest:previous?.appearanceDigest??null,afterAppearanceDigest:replacement?.appearanceDigest??null});
 }
 if(!same(declared,sort(affected)))fail('Incomplete/extra object impact declaration');
 let componentSet=null;
 if(componentRecords.length){
   // All positive-area component intersections across edited owner records are
   // checked as a single candidate. Original component/entrance proofs remain
   // per owner; this set proof is not a claim about every unedited object.
   const components=componentRecords.flatMap(r=>r.geometry.components);
   const geometryDistricts=sort(new Set(components.flatMap(c=>c.declaredDistricts)));
   // Per-component exact seam contacts may include a declared neighbour even
   // when it has zero interior area. Include all per-owner dependency districts.
   const verifiedGeometries=componentRecords.map(r=>{
      const g=r.geometry;return ctx.componentTopology().checkComponents({components:g.components,declaredDistricts:r.districtIds,
       connectivity:g.connectivity,originalEntrance:g.entrance,candidateEntrance:g.entrance,originalFootprint:g.originalFootprint,entrancePolicy:g.entrancePolicy});});
   if(verifiedGeometries.some(p=>!p.candidateTopologyVerified))fail('Atomic component source changed');
   const allDistricts=sort(new Set(verifiedGeometries.flatMap(p=>p.components.flatMap(c=>c.boundaryCoverage.dependencyDistrictIds))));
   const p=ctx.componentTopology().checkComponents({components,declaredDistricts:allDistricts,connectivity:'independent'});
   if(!p.candidateTopologyVerified)fail('Atomic component set unverified: '+p.reason);
   componentSet={componentGeometryDigest:p.componentGeometryDigest,componentCount:components.length,componentOwnerCount:componentRecords.length,
     declaredGeometryDistricts:geometryDistricts,dependencyDistricts:p.declaredDistricts,componentAreaM2:p.componentAreaM2,crossDistrictSeamEvidence:p.crossDistrictSeamEvidence,
     adjacencyOnly:true,activationEligible:false};
 }
 const {candidate,dirtyWork}=buildDirtyCandidateSnapshot(ctx,base,objects,dirty),after=new Map(candidate.shards.map(s=>[s.districtId,s]));
 const changes=base.shards.filter(s=>s.indexDigest!==after.get(s.districtId).indexDigest).map(s=>{
   const r=after.get(s.districtId);
   return {districtId:s.districtId,physicalChanged:s.physicalDigest!==r.physicalDigest,visualChanged:s.visualDigest!==r.visualDigest,
    before:s.indexDigest,after:r.indexDigest};
 });
 if(!same(sort(changes.map(x=>x.districtId)),declared))fail('Unexpected object index change scope');
 const report={schema:'xl-map-02-shadow-object-plan-v1',baseSnapshotDigest:base.snapshotDigest,candidateSnapshotDigest:candidate.snapshotDigest,
   declaredDistricts:declared,edits,changes,unchangedDistricts:base.shards.filter(s=>!affected.has(s.districtId)).map(s=>s.districtId),
   ...(componentSet?{componentSet}:{}),activationEligible:false,formalRights:null};
 return {plan:{...report,planId:digest(report)},candidate,dirtyWork};
}
export function createShadowObjectStore({manifest,baseSnapshot,verifyOwnerRecord,maxStages=8,maxArchiveBytes=64*1024*1024}={}){
 if(!Number.isSafeInteger(maxStages)||maxStages<1||!Number.isSafeInteger(maxArchiveBytes)||maxArchiveBytes<1)fail('Invalid object store limits');
 const ctx=createContext(manifest,verifyOwnerRecord),base=verifyBase(baseSnapshot,ctx);
 const stages=new Map(),requests=new Map();let successfulPlanComputations=0,lastDirtyWork=null;
 const bounded=text=>{if(Buffer.byteLength(text,'utf8')>maxArchiveBytes)fail('Object archive budget exceeded')};
 function prepare({expectedBaseDigest,requestId,operations,declaredDistricts}={}){
   if(expectedBaseDigest!==base.snapshotDigest)fail('Stale object snapshot');
   if(!isId(requestId))fail('Invalid object request ID');
   const result=computePlan(base,ctx,operations,declaredDistricts);successfulPlanComputations++;lastDirtyWork=result.dirtyWork;return result;
 }
 function validation(plan){
   return {schema:'xl-map-02-shadow-object-validation-v1',planId:plan.planId,baseSnapshotDigest:plan.baseSnapshotDigest,
     candidateSnapshotDigest:plan.candidateSnapshotDigest,activationEligible:false,formalValidationComplete:false,
     validationDigest:digest({planId:plan.planId,baseSnapshotDigest:plan.baseSnapshotDigest,candidateSnapshotDigest:plan.candidateSnapshotDigest})};
 }
 return Object.freeze({
   planObjectDelta(request){return structuredClone(prepare(request).plan)},
   validateObjectDelta(request){
     const {plan}=prepare(request);
     if(request.expectedPlanId!==plan.planId)fail('Object plan mismatch');
     return validation(plan);
   },
   stageObjectDelta(request={}){
     const {expectedBaseDigest,requestId,operations,expectedPlanId,expectedValidationDigest}=request;
     const {plan,candidate}=prepare(request);
     // Optional in-process pin arguments preserve existing source callers;
     // the dedicated HTTP staging handler always supplies both.
     if(expectedPlanId!==undefined&&expectedPlanId!==plan.planId||
       expectedValidationDigest!==undefined&&expectedValidationDigest!==validation(plan).validationDigest)fail('Object plan validation mismatch');
     const requestDigest=digest({requestId,planId:plan.planId});
     const prior=requests.get(requestId);
     if(prior){
       if(prior.requestDigest!==requestDigest)fail('Object request ID conflict');
       return structuredClone(prior.receipt);
     }
     if(requests.size>=maxStages)fail('Object stage capacity exceeded');
     const stageId=digest({requestDigest,pin:ctx.pin});
     const receipt={stageId,requestId,planId:plan.planId,candidateSnapshotDigest:candidate.snapshotDigest,
       ...(plan.componentSet?{componentSet:plan.componentSet}:{}),
       rollbackSnapshotDigest:base.snapshotDigest,changes:plan.changes,unchangedDistricts:plan.unchangedDistricts,
       activationEligible:false,formalRights:null};
     const payload={schema:'xl-map-02-shadow-object-archive-v1',expectedBaseDigest,requestId,operations,declaredDistricts:plan.declaredDistricts,receipt};
     const serialized=JSON.stringify({payload,integrityDigest:digest(payload)});bounded(serialized);
     stages.set(stageId,{candidate,serialized,receipt});requests.set(requestId,{requestDigest,receipt});
     return structuredClone(receipt);
   },
   readSnapshot(snapshotDigest){
     const snapshot=snapshotDigest===base.snapshotDigest?base:[...stages.values()].find(s=>s.candidate.snapshotDigest===snapshotDigest)?.candidate;
     return snapshot?structuredClone(snapshot):null;
   },
   readObject({snapshotDigest,id}={}){
     const snapshot=snapshotDigest===base.snapshotDigest?base:[...stages.values()].find(s=>s.candidate.snapshotDigest===snapshotDigest)?.candidate;
     const value=snapshot?.objects.find(x=>x.id===id);
     return value?structuredClone(value):null;
   },
   readDistrict({snapshotDigest,districtId}={}){
     const snapshot=snapshotDigest===base.snapshotDigest?base:[...stages.values()].find(s=>s.candidate.snapshotDigest===snapshotDigest)?.candidate;
     const value=snapshot?.shards.find(x=>x.districtId===districtId);
     return value?structuredClone(value):null;
   },
   readStageReceipt(stageId){const receipt=stages.get(stageId)?.receipt;return receipt?structuredClone(receipt):null},
   rollbackReference(stageId){return stages.has(stageId)?base.snapshotDigest:null},
   archive(stageId){return stages.get(stageId)?.serialized??null},
   stats(){return {stages:stages.size,requests:requests.size,baseObjects:base.objects.length}},
   dirtyDiagnostics(){return {successfulPlanComputations,lastDirtyWork:lastDirtyWork?structuredClone(lastDirtyWork):null}}
 });
}
export function objectArchivePin(serialized){
 if(typeof serialized!=='string')fail('Missing object archive');return byteDigest(serialized);
}
export function restoreShadowObjectStore(serialized,{expectedArchiveDigest,manifest,baseSnapshot,verifyOwnerRecord,maxStages,maxArchiveBytes=64*1024*1024}={}){
 if(typeof serialized!=='string'||!Number.isSafeInteger(maxArchiveBytes)||maxArchiveBytes<1||Buffer.byteLength(serialized,'utf8')>maxArchiveBytes)
   fail('Invalid object archive budget');
 if(!isSha(expectedArchiveDigest)||expectedArchiveDigest!==byteDigest(serialized))fail('External object archive pin mismatch');
 const envelope=JSON.parse(serialized),payload=envelope?.payload;
 if(!payload||payload.schema!=='xl-map-02-shadow-object-archive-v1'||digest(payload)!==envelope.integrityDigest)fail('Object archive integrity mismatch');
 const store=createShadowObjectStore({manifest,baseSnapshot,verifyOwnerRecord,maxStages,maxArchiveBytes});
 const receipt=store.stageObjectDelta(payload);
 if(!same(receipt,payload.receipt))fail('Object archive receipt mismatch');
 return {store,receipt,activationEligible:false};
}
