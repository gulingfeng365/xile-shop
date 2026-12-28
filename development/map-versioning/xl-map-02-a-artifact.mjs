// Publisher-only offline comparison. Reuse #1250 exact guard, adding the
// separate signed-map asset invariant. No fetch, packaging, writes, account
// data, activation or authorization. Missing actual entries stays unknown.
import {createHash} from 'node:crypto';
import {inspectWorld63Artifact,reviewWorld63ArtifactPreservation} from '../../tools/world63-artifact-preservation.mjs';
import publishedR850Proof from '../../tools/fixtures/r849-prestatic-nine-pr-proof.json' with {type:'json'};
const expectedPaths=new Set(publishedR850Proof.proof.signed66.assets.map(x=>x.path));
const shaOK=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const blocked=(reason)=>({ok:false,disposition:reason,activationEligible:false,formalValidationComplete:false});
export async function reviewShadowMapArtifact({parentEntries,candidateEntries,reviewedDelta,expectedParentMainSha,signedAssetPins}={}) {
  if(!parentEntries||!candidateEntries)return blocked('actual-artifact-unavailable');
  if(!shaOK(expectedParentMainSha)||!Array.isArray(signedAssetPins)||signedAssetPins.length!==66||
    new Set(signedAssetPins.map(x=>x.path)).size!==66||
    signedAssetPins.some(x=>!expectedPaths.has(x.path)||!shaOK(x.sourceSha)||!shaOK(x.gzipSha)))
    return blocked('signed-parent-pin-invalid');
  let parent,candidate;
  try{parent=await inspectWorld63Artifact(parentEntries);candidate=await inspectWorld63Artifact(candidateEntries);}
  catch{return blocked('artifact-inspection-failed');}
  if(parent.modules.find(x=>x.name==='worker.js')?.sha256!==expectedParentMainSha)return blocked('wrong-parent-main');
  const original=await reviewWorld63ArtifactPreservation(parent,candidate,reviewedDelta);
  if(!original.ok)return {...blocked('artifact-preservation-blocked'),guardErrors:original.errors};
  const maps=[parent,candidate].map(m=>new Map(m.assets.map(x=>[x.path,x])));
  const changes=signedAssetPins.filter(p=>maps.some(m=>{
    const x=m.get(p.path);return !x||x.sha256!==p.sourceSha||x.packedSha256!==p.gzipSha;
  })).map(x=>x.path);
  if(changes.length)return {...blocked('signed-map-assets-changed'),signedAssetsMismatched:changes};
  return {ok:true,disposition:'artifact-and-signed-map-preserved',scope:'caller-supplied-code-only',
    parentManifestSha256:parent.manifestSha256,candidateManifestSha256:candidate.manifestSha256,
    verifiedSignedAssets:66,reviewedDeltaDigest:digest(reviewedDelta),signedAssetPinsDigest:digest([...signedAssetPins].sort((a,b)=>a.path.localeCompare(b.path))),changedModules:original.actual.modules.length,changedAssets:original.actual.assets.length,
    activationEligible:false,formalValidationComplete:false};
}
