import {createHash} from 'node:crypto';
// Source-only composer for the exact official R1244 packed current owner.
// Input is the ORIGINAL deployed module text, not a substitute runtime. It
// returns candidate source for coordinated release review and never performs
// an upload, deployment, DB operation, route change, or game execution.
export const originalCurrentOwnerSha256='5098abc8db9eb8680cfc7492f8ea5f44ddfa427750e76e5bee80a03055f50ed7';
const oldSignature='function createCurrentModelSegmentRuntime({authorize,c38,readClock,readProcessedClock,initializationDeploymentApproval,privateScopeJson=null,deploymentApproval=null,physicalBindingProof=null,now=Date.now}={}){';
const newSignature=oldSignature.replace('physicalBindingProof=null,','physicalBindingProof=null,bindPrivateNpcAnchorPreparation=null,');
const originalOwner='const owner=createCurrentModelSegmentOwner({deploymentApproval,privateScope:s,readVerifiedDatabaseIdentity:verifyDatabase,readInitializedPartition:readPartition,readInitializedPartitions:readPartitions,readClock,now});';
const originalImport="import {createNationalContinuousOwnerHandler as __g10CreateNationalOwnerHost} from './world63-pop-national-continuous-owner-host.mjs';";
const newImport="import {createCurrentOwnerAnchorPartitionReader as __g10CreateAnchorPartitionReader} from './npc-formal-anchor-current-owner.mjs';";
const attachment=`
 // Optional server-composition hook only. Bind the narrow read consumer from
 // this existing owner; do not export raw initializer or authority symbols.
 // Never accept a binding function, receipt refs or authorization via HTTP.
 if(bindPrivateNpcAnchorPreparation!==null){
  if(typeof bindPrivateNpcAnchorPreparation!=='function')throw Error('private anchor composition invalid');
  const verifyAnchorOriginalScope=async env=>{
   if(env?.SOCIETY!=='enabled'||env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.WORLD63_DUAL_PHASE!=='cutover-v1'||oldWriteScopes.some(k=>!!env[k]&&env[k]!=='disabled'))return null;
   // The original inspect implementation verifies the signed scope, original
   // exact physical binding and immutable opening receipt; inspectDurable is
   // read-only historical evidence, never authority for mutation.
   return now()>=s.expiresRealMs?owner.inspectDurable(env,s,currentSegmentAuthority):owner.inspect(env,s,currentSegmentAuthority);
  };
  const privateRead=__g10CreateAnchorPartitionReader({privateScope:s,readPartition,readPartitions,verifyOriginalScope:verifyAnchorOriginalScope,now});
  if(!privateRead||bindPrivateNpcAnchorPreparation(privateRead)!==true)throw Error('private anchor composition unavailable');
 }`;
function replaceSingleton(text,marker,replacement){const i=text.indexOf(marker);if(i<0||i!==text.lastIndexOf(marker))throw Error('original owner source marker mismatch');return text.slice(0,i)+replacement+text.slice(i+marker.length)}
export function composeVerifiedCurrentOwnerAnchorPreparation(original){
 if(typeof original!=='string'||createHash('sha256').update(original,'utf8').digest('hex')!==originalCurrentOwnerSha256)throw Error('exact official current owner module required');
 if(original.includes('__g10CreateAnchorPartitionReader')||original.includes('bindPrivateNpcAnchorPreparation'))throw Error('already composed');
 let candidate=replaceSingleton(original,originalImport,originalImport+'\n'+newImport);
 candidate=replaceSingleton(candidate,oldSignature,newSignature);
 return replaceSingleton(candidate,originalOwner,originalOwner+'\n'+attachment);
}
