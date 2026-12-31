// Independent aggregate-only local-review disclosure evidence. This module
// never approves publication, emits a detailed catalogue or contacts an
// authority. Original archive bytes/versions remain untouched.
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),hashBytes=x=>createHash('sha256').update(x).digest('hex'),hash=x=>hashBytes(JSON.stringify(x));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),fail=m=>{throw Error(m)},int=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===[...ks].sort().join('|');
const pin=p=>exact(p,['world','revision','manifestDigest','registryDigest'])&&p.world==='YD'&&typeof p.revision==='string'&&p.revision&&sha(p.manifestDigest)&&sha(p.registryDigest);
const policyFields=['schema','archiveDigest','registryPin','parentArchiveDigest','parentRegistryPin','sourceAggregateReceiptDigest','independentAddedRecordSetDigest',
 'sourcePairCount','addedRecordCount','sourceDistrictCount','parentObjectCount','objectCount','localOnly','publicationApproved','externalDisclosureApproved','formalPublishAuthorized','activationEligible','policyDigest'];
const requiredExternalInputs=['explicit-user-external-disclosure-authorization','original-source-owner-external-disclosure-authorization','independent-safety-review-of-exact-disclosure','separate-formal-publisher-review'];
export function verifyLocalArchiveDisclosurePolicy(policy,{expectedPolicyDigest,archiveDigest,registryPin}={}){
 if(!exact(policy,policyFields)||!sha(expectedPolicyDigest)||policy.policyDigest!==expectedPolicyDigest||policy.schema!=='xl-map-02-local-review-disclosure-policy-v1'||
    policy.archiveDigest!==archiveDigest||!same(policy.registryPin,registryPin)||!pin(policy.registryPin)||!pin(policy.parentRegistryPin)||
    !sha(policy.archiveDigest)||!sha(policy.parentArchiveDigest)||policy.parentArchiveDigest===policy.archiveDigest||
    !sha(policy.sourceAggregateReceiptDigest)||!sha(policy.independentAddedRecordSetDigest)||!int(policy.sourcePairCount,1)||policy.addedRecordCount!==policy.sourcePairCount*2||
    !int(policy.sourceDistrictCount,1)||policy.sourceDistrictCount>296||!int(policy.parentObjectCount,1)||policy.objectCount!==policy.parentObjectCount+policy.addedRecordCount||
    policy.parentRegistryPin.world!==policy.registryPin.world||policy.parentRegistryPin.revision!==policy.registryPin.revision||
    policy.parentRegistryPin.manifestDigest!==policy.registryPin.manifestDigest||policy.parentRegistryPin.registryDigest===policy.registryPin.registryDigest||
    policy.localOnly!==true||policy.publicationApproved!==false||policy.externalDisclosureApproved!==false||policy.formalPublishAuthorized!==false||policy.activationEligible!==false)return false;
 const {policyDigest,...body}=policy;return hash(body)===policyDigest;
}
export function createLocalArchiveDisclosurePolicy({archive,parentArchive,evidence,verifyIndependentAggregate}={}){
 if(typeof archive?.pin!=='function'||typeof parentArchive?.pin!=='function'||typeof verifyIndependentAggregate!=='function'||!evidence)fail('Explicit local archive and independent aggregate evidence required');
 const registryPin=archive.pin(),parentRegistryPin=parentArchive.pin(),archiveDigest=archive.stats().archiveDigest,parentArchiveDigest=parentArchive.stats().archiveDigest,
   objectCount=archive.summary(registryPin)?.objectCount,parentObjectCount=parentArchive.summary(parentRegistryPin)?.objectCount;
 if(evidence.archiveDigest!==archiveDigest||evidence.parentArchiveDigest!==parentArchiveDigest||evidence.registryDigest!==registryPin.registryDigest||
    evidence.parentRegistryDigest!==parentRegistryPin.registryDigest||evidence.objectCount!==objectCount||evidence.parentObjectCount!==parentObjectCount||
    evidence.localOnly!==true||evidence.publicationApproved!==false||evidence.externalDisclosureApproved!==false||
    verifyIndependentAggregate({...evidence})!==true)fail('Exact independent local disclosure evidence rejected');
 const body={schema:'xl-map-02-local-review-disclosure-policy-v1',archiveDigest,registryPin,parentArchiveDigest,parentRegistryPin,
   sourceAggregateReceiptDigest:evidence.sourceAggregateReceiptDigest,independentAddedRecordSetDigest:evidence.independentAddedRecordSetDigest,
   sourcePairCount:evidence.sourcePairCount,addedRecordCount:evidence.addedRecordCount,sourceDistrictCount:evidence.sourceDistrictCount,
   parentObjectCount,objectCount,localOnly:true,publicationApproved:false,externalDisclosureApproved:false,formalPublishAuthorized:false,activationEligible:false};
 const policy={...body,policyDigest:hash(body)};
 if(!verifyLocalArchiveDisclosurePolicy(policy,{expectedPolicyDigest:policy.policyDigest,archiveDigest,registryPin}))fail('Malformed aggregate local disclosure policy');
 return policy;
}
// Separate private local sidecar directory, not part of either archive's
// immutable file inventory. An external receipt pin is always required.
export function createLocalDisclosurePolicyStore({directory}={}){
 if(typeof directory!=='string'||!/^\/tmp\/xl-map-02-a-disclosure-[A-Za-z0-9_-]+$/.test(directory)||fs.realpathSync(directory)!==directory||!fs.lstatSync(directory).isDirectory())fail('Explicit temporary local disclosure directory required');
 const readPolicy=({fileDigest,expectedPolicyDigest,archiveDigest,registryPin}={})=>{
     if(!sha(fileDigest)||!sha(expectedPolicyDigest)||!sha(archiveDigest)||!pin(registryPin))return null;
     let fd;
     try{
       fd=fs.openSync(path.join(directory,fileDigest+'.json'),fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);const st=fs.fstatSync(fd);
       if(!st.isFile()||st.size>16384||st.size<1)return null;
       const bytes=Buffer.alloc(st.size);let at=0;while(at<bytes.length){const count=fs.readSync(fd,bytes,at,bytes.length-at,at);if(!count)return null;at+=count}
       if(hashBytes(bytes)!==fileDigest)return null;
       const value=JSON.parse(bytes.toString('utf8'));return verifyLocalArchiveDisclosurePolicy(value,{expectedPolicyDigest,archiveDigest,registryPin})?value:null;
     }catch{return null}finally{if(fd!==undefined)fs.closeSync(fd)}
 };
 return Object.freeze({
   put(policy){
     if(!verifyLocalArchiveDisclosurePolicy(policy,{expectedPolicyDigest:policy?.policyDigest,archiveDigest:policy?.archiveDigest,registryPin:policy?.registryPin}))fail('Unverified local disclosure policy');
     const text=JSON.stringify(policy),digest=hashBytes(text),file=path.join(directory,digest+'.json');
     try{fs.writeFileSync(file,text,{flag:'wx',mode:0o600})}catch(e){if(e.code!=='EEXIST'||!same(readPolicy({fileDigest:digest,expectedPolicyDigest:policy.policyDigest,archiveDigest:policy.archiveDigest,registryPin:policy.registryPin}),policy))fail('Local disclosure sidecar conflict')}
     return {fileDigest:digest,policyDigest:policy.policyDigest,archiveDigest:policy.archiveDigest,publicationApproved:false,externalDisclosureApproved:false};
   },
   read:readPolicy
 });
}
// A policy is a negative permission bound to an immutable archive, not a
// transferable approval. A missing/invalid policy cannot approve export.
export function reviewLocalDisclosure({archiveDigest,registryPin,policyEnvelope,observedCurrentArchiveDigest=null,requestedAction='local-review'}={}){
 if(!['local-review','external-export','formal-release'].includes(requestedAction))fail('Unknown disclosure preflight action');
 const p=policyEnvelope?.policy,valid=verifyLocalArchiveDisclosurePolicy(p,{expectedPolicyDigest:policyEnvelope?.expectedPolicyDigest,archiveDigest,registryPin});
 const current=sha(observedCurrentArchiveDigest)?observedCurrentArchiveDigest:null;
 const scope={archiveDigest:sha(archiveDigest)?archiveDigest:null,registryDigest:pin(registryPin)?registryPin.registryDigest:null,observedCurrentArchiveDigest:current,
   matchesObservedCurrent:current&&sha(archiveDigest)?current===archiveDigest:null};
 const policy=valid?{policyDigest:p.policyDigest,sourceAggregateReceiptDigest:p.sourceAggregateReceiptDigest,independentAddedRecordSetDigest:p.independentAddedRecordSetDigest,
   sourcePairCount:p.sourcePairCount,sourceDistrictCount:p.sourceDistrictCount,addedRecordCount:p.addedRecordCount,parentObjectCount:p.parentObjectCount,objectCount:p.objectCount,localOnly:true}:null;
 const result={schema:'xl-map-02-local-review-disclosure-preflight-v1',scope,requestedAction,policy,
   status:valid?'local-review-only-external-disclosure-blocked':'unverified-disclosure-policy-blocked',
   localAggregateReviewEligible:valid&&requestedAction==='local-review',localHistoricalReview:valid&&scope.matchesObservedCurrent===false,
   externalDisclosureApproved:false,publicationApproved:false,formalReleaseEligible:false,formalPublishAuthorized:false,activationEligible:false,externalDisclosureEligible:false,
   aggregateOnly:true,requiredExternalInputs:[...requiredExternalInputs]};
 return {...result,preflightDigest:hash(result)};
}
