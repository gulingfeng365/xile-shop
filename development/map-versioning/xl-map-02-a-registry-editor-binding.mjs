// Two-phase candidate reference bridge: immutable object journal stage and
// complete public source archive are prepared independently, then a single
// lifecycle pointer CAS binds both by content digest. It is not a cross-DB
// transaction: a failed binding retains an unbound candidate stage, never a
// partially current registry or formal activation.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {openPublicRegistryArchive,verifyPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
import {objectArchivePin} from './xl-map-02-a-object-delta.mjs';
import {componentEvidenceStatus,candidateComponentPublicGeometry,candidateComponentAreaM2} from './xl-map-02-a-component-public.mjs';
const hashBytes=x=>createHash('sha256').update(x).digest('hex');
const hash=x=>hashBytes(JSON.stringify(x));
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fail=m=>{throw Error(m)};
const key=r=>r.kind+'\0'+r.id;
const sorted=xs=>[...xs].sort();
function root(directory){if(typeof directory!=='string'||!/^\/tmp\/xl-map-02-a-registry-[A-Za-z0-9_-]+$/.test(directory)||fs.realpathSync(directory)!==directory||!fs.lstatSync(directory).isDirectory())fail('Explicit temporary registry binding directory required');return directory}
function readProof(directory,digest){
 if(!sha(digest))fail('External binding digest required');
 const fd=fs.openSync(path.join(directory,digest+'.json'),fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
 try{
   const stat=fs.fstatSync(fd);if(!stat.isFile()||stat.size>1024*1024)fail('Binding proof exceeds budget');
   const bytes=Buffer.alloc(stat.size);let at=0;while(at<bytes.length){const n=fs.readSync(fd,bytes,at,bytes.length-at,at);if(!n)fail('Incomplete binding proof');at+=n}
   if(hashBytes(bytes)!==digest)fail('Wrong binding proof digest');
   const p=JSON.parse(bytes.toString('utf8'));if(p.schema!=='xl-map-02-public-registry-binding-v1'||p.activationEligible!==false)fail('Wrong binding proof scope');return p;
 }finally{fs.closeSync(fd)}
}
function putProof(directory,proof){
 const text=JSON.stringify(proof),digest=hashBytes(text);if(Buffer.byteLength(text)>1024*1024)fail('Binding proof exceeds budget');
 try{fs.writeFileSync(path.join(directory,digest+'.json'),text,{flag:'wx',mode:0o600})}
 catch(e){if(e.code!=='EEXIST')throw e;if(!same(readProof(directory,digest),proof))fail('Existing binding proof mismatch')}
 return digest;
}
function readRows(reader,districtId){
 const pin=reader.pin(),p=reader.readDistrictPin({...pin,districtId});if(!p)fail('Missing declared archive district');
 const rows=new Map();for(let offset=0;;){
   const page=reader.readDistrict({...pin,districtId,expectedDistrictDigest:p.districtDigest,offset,limit:200});
   if(!page)fail('Incomplete declared archive page');
   for(const r of page.records){if(rows.has(key(r)))fail('Duplicate archive district ref');rows.set(key(r),r)}
   if(page.nextOffset===null)break;offset=page.nextOffset;
 }
 if(rows.size!==p.recordCount)fail('Incomplete declared archive page');return rows;
}
export function createCandidateRegistryEditorBridge({directory,lifecycle,journal,resolveOwnerArchive,verifyOwnerArchive,authorize,ownerReviewSource=null}={}){
 directory=root(directory);
 if(!lifecycle||!journal||[resolveOwnerArchive,verifyOwnerArchive,authorize].some(x=>typeof x!=='function'))fail('Explicit temporary binding providers required');
 const permitted=async(action,scope)=>{if(await authorize(action,scope)!==true)fail('Candidate binding permission denied')};
 function stageEvidence(stageId){
   if(!sha(stageId))fail('Exact object stage ID required');
   const receipt=journal.readStageReceipt(stageId),text=journal.archive(stageId);
   if(!receipt||receipt.activationEligible!==false||typeof text!=='string')fail('Unverified object stage');
   const payload=JSON.parse(text).payload;
   if(!same(payload.receipt,receipt)||!Array.isArray(payload.operations)||!Array.isArray(payload.declaredDistricts))fail('Invalid original object stage archive');
   return {receipt,operations:payload.operations,declaredDistricts:payload.declaredDistricts,objectArchiveDigest:objectArchivePin(text)};
 }
 function oldNew(proof){
   const options={directory,maxCachedBlobs:4,maxCachedBytes:4*1024*1024};
   return {base:openPublicRegistryArchive({...options,expectedArchiveDigest:proof.baseArchiveDigest}),
     candidate:openPublicRegistryArchive({...options,expectedArchiveDigest:proof.candidateArchiveDigest})};
 }
 function verifyDelta(evidence,proof,mapping){
   const {base,candidate}=oldNew(proof),beforePin=base.pin(),afterPin=candidate.pin();
   if(beforePin.world!==afterPin.world||beforePin.registryDigest===afterPin.registryDigest)fail('Distinct candidate public registry pin required');
   const planned=sorted(evidence.receipt.changes.filter(c=>c.physicalChanged).map(c=>c.districtId));
   const declared=sorted(evidence.declaredDistricts);
   const oldPins=new Map(base.districtPagePins(beforePin).map(d=>[d.districtId,d.districtDigest]));
   const newPins=candidate.districtPagePins(afterPin);
   const changed=sorted(newPins.filter(d=>oldPins.get(d.districtId)!==d.districtDigest).map(d=>d.districtId));
   if(!same(changed,planned)||declared.some(d=>!oldPins.has(d)||!newPins.some(x=>x.districtId===d)))fail('Candidate archive does not match every physical/visual stage district');
   const physical=evidence.operations.filter(o=>o.operation==='replace-physical-geometry'||o.operation==='add-physical-candidate');
   if(!physical.length||!Array.isArray(mapping)||mapping.length!==physical.length||new Set(mapping.map(key)).size!==mapping.length||!same(sorted(mapping.map(m=>m.id)),sorted(physical.map(o=>o.id))))fail('Exact original physical object mappings required');
   const expected=new Set(mapping.map(key)),actual=new Set();
   for(const districtId of changed){
     const a=readRows(base,districtId),b=readRows(candidate,districtId);
     for(const k of new Set([...a.keys(),...b.keys()]))if(!same(a.get(k),b.get(k)))actual.add(k);
   }
   if(!same(sorted(actual),sorted(expected)))fail('Unrelated public record changes in candidate archive');
   const componentMappings=[];
   for(const m of mapping){
     if(!id(m.id)||!id(m.kind)||!sha(m.afterRecordDigest)||m.beforeRecordDigest!==null&&!sha(m.beforeRecordDigest))fail('Invalid public object mapping');
     const op=physical.find(o=>o.id===m.id);if(!op)fail('Mapping outside original object stage');
     const a=base.readObject({...beforePin,kind:m.kind,id:m.id}),b=candidate.readObject({...afterPin,kind:m.kind,id:m.id});
     if((a?.recordDigest??null)!==m.beforeRecordDigest||b?.recordDigest!==m.afterRecordDigest||b.activationEligible!==false||
       !same(sorted(b.districtIds),sorted(op.record.districtIds)))fail('Mapped public record digest or district mismatch');
     if(op.record.geometry.type==='source-stop-box'){
       if(m.kind!=='development-site'||b.geometry.type!=='Rectangle'||!same(b.geometry.coordinates,op.record.geometry.stopBox))fail('Original stop-box public geometry mismatch');
       if(a){
         const original=journal.readObject({snapshotDigest:evidence.receipt.rollbackSnapshotDigest,id:op.id});
         if(!original||!same(a.geometry.coordinates,original.geometry.stopBox))fail('Original stop-box rollback geometry mismatch');
       }
     }else if(op.record.geometry.type==='owner-rectilinear-components'){
       const g=op.record.geometry;
       if(!evidence.receipt.componentSet||beforePin.revision!==afterPin.revision||beforePin.manifestDigest!==afterPin.manifestDigest||
          !['building','development-site'].includes(m.kind)||!same(b.geometry,candidateComponentPublicGeometry(g))||
          !b.claims.some(c=>c.evidenceStatus===componentEvidenceStatus))fail('Exact candidate component public geometry mismatch');
       if(op.operation==='add-physical-candidate'&&a)fail('Candidate component ID would overwrite original public identity');
       if(op.operation==='replace-physical-geometry'){
         const original=journal.readObject({snapshotDigest:evidence.receipt.rollbackSnapshotDigest,id:op.id});
         if(!original||!a)fail('Original component rollback identity missing');
         const og=original.geometry,expected=og.type==='source-stop-box'?{type:'Rectangle',frame:'world-units',coordinates:og.stopBox}:
            og.type==='owner-rectilinear-components'?candidateComponentPublicGeometry(og):null;
         if(!expected||!same(a.geometry,expected)||!same(og.entrance,g.entrance))fail('Original component rollback geometry or entrance mismatch');
       }
       componentMappings.push({kind:m.kind,id:m.id,componentCount:g.components.length,componentGeometryDigest:g.componentGeometryDigest,componentAreaM2:candidateComponentAreaM2(g),
         geometryScope:'owner-components-not-formal-union',afterGeometryRevision:b.geometryRevision,activationEligible:false});
     }else if(b.claims.some(c=>c.evidenceStatus===componentEvidenceStatus))fail('Candidate component claim requires matching object-stage geometry');
   }
   // Verify complete archive content, including unchanged districts and
   // object buckets. Authority for non-stop-box physical geometry remains
   // with the original injected owner verifier below.
   verifyPublicRegistryArchive({directory,expectedArchiveDigest:proof.candidateArchiveDigest});
   return {beforePin,afterPin,changedDistricts:changed,declaredDistricts:declared,...(componentMappings.length?{componentMappings}:{})};
 }
 async function recheck(proof,stage){
   const result=verifyDelta(stage,proof,proof.mappings);
   if(!same(result.beforePin,proof.beforePin)||!same(result.afterPin,proof.afterPin)||!same(result.changedDistricts,proof.changedDistricts)||
     !same(result.declaredDistricts,proof.declaredDistricts)||!same(result.componentMappings??null,proof.componentMappings??null)||stage.objectArchiveDigest!==proof.objectArchiveDigest||hash(stage.receipt)!==proof.stageReceiptDigest||
     await verifyOwnerArchive({proof,evidence:stage,basePin:result.beforePin,candidatePin:result.afterPin})!==true)fail('Original candidate binding evidence rejected');
 }
 return Object.freeze({
  async prepare({stageId}={}){
   await permitted('prepare',{stageId,phase:'before-read'});
   const pointer=lifecycle.currentPointer(),stage=stageEvidence(stageId);
   await permitted('prepare',{stageId,districtIds:stage.declaredDistricts,phase:'scope'});
   const source=await resolveOwnerArchive({stageReceipt:stage.receipt,objectArchiveDigest:stage.objectArchiveDigest,baseArchiveDigest:pointer.archiveDigest});
   if(!source||!sha(source.candidateArchiveDigest)||!sha(source.ownerEvidenceDigest)||!Array.isArray(source.mappings))fail('Original owner archive binding unavailable');
   const skeleton={schema:'xl-map-02-public-registry-binding-v1',stageId,stageReceiptDigest:hash(stage.receipt),
    objectArchiveDigest:stage.objectArchiveDigest,objectCandidateSnapshotDigest:stage.receipt.candidateSnapshotDigest,objectRollbackSnapshotDigest:stage.receipt.rollbackSnapshotDigest,
    expectedLifecyclePin:pointer.lifecyclePin,baseArchiveDigest:pointer.archiveDigest,candidateArchiveDigest:source.candidateArchiveDigest,
    ownerEvidenceDigest:source.ownerEvidenceDigest,mappings:source.mappings.map(({kind,id,beforeRecordDigest,afterRecordDigest})=>({kind,id,beforeRecordDigest,afterRecordDigest})),activationEligible:false};
   const result=verifyDelta(stage,skeleton,skeleton.mappings),proof={...skeleton,...result};
   if(await verifyOwnerArchive({proof,evidence:stage,basePin:result.beforePin,candidatePin:result.afterPin})!==true)fail('Original candidate binding evidence rejected');
   await permitted('prepare',{stageId,districtIds:stage.declaredDistricts,phase:'before-save'});
   if(lifecycle.currentPointer().lifecyclePin!==pointer.lifecyclePin)fail('Candidate pointer changed during binding preparation');
   const bindingDigest=putProof(directory,proof);
   return {bindingDigest,proof,status:'prepared-unbound',activationEligible:false};
  },
  async commit({bindingDigest}={}){
   await permitted('commit',{bindingDigest,phase:'before-read'});
   const proof=readProof(directory,bindingDigest),stage=stageEvidence(proof.stageId);
   await permitted('commit',{bindingDigest,stageId:proof.stageId,districtIds:proof.declaredDistricts,phase:'scope'});
   await recheck(proof,stage);
   await permitted('commit',{bindingDigest,stageId:proof.stageId,districtIds:proof.declaredDistricts,phase:'before-cas'});
   const result=lifecycle.switchCandidate({requestId:'bind-'+bindingDigest,expectedLifecyclePin:proof.expectedLifecyclePin,candidateArchiveDigest:proof.candidateArchiveDigest});
   return {bindingDigest,proof,...result,status:'bound-candidate-only',activationEligible:false};
  },
  async read({bindingDigest}={}){
   await permitted('read',{bindingDigest,phase:'before-read'});
   const proof=readProof(directory,bindingDigest),stage=stageEvidence(proof.stageId);
   if(stage.objectArchiveDigest!==proof.objectArchiveDigest||hash(stage.receipt)!==proof.stageReceiptDigest)fail('Original object stage changed');
   await permitted('read',{bindingDigest,stageId:proof.stageId,districtIds:proof.declaredDistricts,phase:'scope'});
   const receipt=lifecycle.readSwitchReceipt('bind-'+bindingDigest);
   if(receipt&&(receipt.bindingDigest!==bindingDigest||receipt.currentArchiveDigest!==proof.candidateArchiveDigest||receipt.previousArchiveDigest!==proof.baseArchiveDigest))fail('Binding lifecycle receipt mismatch');
   const current=lifecycle.currentPointer();
   return {bindingDigest,proof,receipt,observedCurrent:current,isCurrentCandidateReference:!!receipt&&current.archiveDigest===proof.candidateArchiveDigest,
     status:receipt?'bound-candidate-only':'prepared-unbound',activationEligible:false};
  },
  async readDistrict({bindingDigest,districtId,side='candidate',kind,offset=0,limit=200}={}){
   await permitted('read-district',{bindingDigest,districtId,side,phase:'before-read'});
   if(!id(districtId)||!['candidate','base'].includes(side))fail('Exact bound district reference required');
   const record=await this.read({bindingDigest});if(!record.receipt)fail('Candidate archive remains unbound');
   const reader=oldNew(record.proof)[side],pin=reader.pin(),p=reader.readDistrictPin({...pin,districtId});
   if(!p)fail('Unknown bound district');
   await permitted('read-district',{bindingDigest,districtId,side,phase:'scope'});
   const page=reader.readDistrict({...pin,districtId,expectedDistrictDigest:p.districtDigest,...(kind?{kind}:{}),offset,limit});
   if(!page)fail('Incomplete bound district page');
   await permitted('read-district',{bindingDigest,districtId,side,phase:'after-read'});
   return {bindingDigest,side,pin,district:p,page,activationEligible:false};
  },
  async readOwnerReviews({bindingDigest,districtId,side='candidate'}={}){
   if(!ownerReviewSource)fail('Original owner reviews not injected');
   const bound=await this.readDistrict({bindingDigest,districtId,side});
   // No reuse of prior B/E owner evidence under the new public registry pin.
   const links=await ownerReviewSource.list({version:side,pin:bound.pin,districtId,object:null});
   return {bindingDigest,side,links,activationEligible:false};
  },
  async readOwnerReview({bindingDigest,districtId,side='candidate',linkId}={}){
   if(!ownerReviewSource||!id(linkId))fail('Exact original owner evidence link required');
   const bound=await this.readDistrict({bindingDigest,districtId,side});
   const value=await ownerReviewSource.read({version:side,pin:bound.pin,districtId,object:null},linkId);
   return {bindingDigest,side,value,activationEligible:false};
  },
  async rollbackReference({bindingDigest}={}){
   const result=await this.read({bindingDigest});if(!result.receipt)fail('Candidate archive remains unbound');
   return {bindingDigest,archiveDigest:result.proof.baseArchiveDigest,registryPin:result.proof.beforePin,objectSnapshotDigest:result.proof.objectRollbackSnapshotDigest,activationEligible:false};
  }
 });
}
