// Exact in-memory comparison of code-only inputs supplied by the existing
// publisher. Never accepts cookies, live bindings, remote links or accounts.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {isDeepStrictEqual as equal} from 'node:util';
import {diffWorld63Artifacts,inspectWorld63Artifact} from '../../../tools/world63-artifact-preservation.mjs';
import {reviewShadowMapArtifact} from '../xl-map-02-a-artifact.mjs';
import {hash,sha} from './artifact.mjs';

const check=(ok,why)=>{if(!ok)throw Error(why)};
const prefix=bundle=>'/national/'+bundle.pin.revision+'/';

function preserved(before,after,bundle) {
  const keep=after.assets.filter(row=>!row.path.startsWith(prefix(bundle)));
  const added=after.assets.filter(row=>row.path.startsWith(prefix(bundle)));
  check(equal(before.assets,keep)&&added.length===bundle.browser.count&&
    hash(added)===bundle.browser.assetTreeDigest,'unverified browser delta or modified original key');
}

// Produce an unsigned *proposal* on a separate copy. Adding the original
// authenticated routing/scene code is the publisher's independent operation.
// The reviewed delta for the final candidate must come from that owner.
export async function appendVersionedAssets({root,bundle,bundleDigest,entries,expectedParentDigest}) {
  check(hash(bundle)===bundleDigest,'wrong package');
  const source=structuredClone(entries);
  const before=await inspectWorld63Artifact(source);
  check(before.manifestSha256===expectedParentDigest,'unexpected original Worker');
  check(!before.assets.some(r=>r.path.startsWith(prefix(bundle))),'asset namespace already allocated');
  const bytes=readFileSync(join(root,'owner-assets.json'));
  check(sha(bytes)===bundle.browser.digest&&bytes.length===bundle.browser.bytes,'changed asset inputs');
  const files=JSON.parse(bytes);
  check(Object.keys(files).every(key=>key.startsWith(prefix(bundle))),'invalid asset prefix');
  const next=new Map(source),main=next.get('worker.js');
  const text=typeof main==='string'?main:new TextDecoder('utf-8',{fatal:true}).decode(main);
  // The original #1250 parser above already requires a single contiguous
  // object, no duplicate paths and no unparsed entries in it.
  const start=text.search(/"\/[A-Za-z0-9._/-]+"\s*:\s*"H4sI[A-Za-z0-9+/=]+"/);
  check(start>0,'missing original asset object');
  const addition=JSON.stringify(files).slice(1,-1)+',';
  next.set('worker.js',text.slice(0,start)+addition+text.slice(start));
  const after=await inspectWorld63Artifact(next);
  check(after.runtimeSha256===before.runtimeSha256,'runtime drift');
  preserved(before,after,bundle);
  return {entries:next,proposedDelta:await diffWorld63Artifacts(before,after),releaseApproved:false,
    authorizesWrite:false,integratedRuntime:false};
}

// Several holders reread the same immutable code during one review. Rehash
// every raw module on each pass, but inflate a verified tree only once. Keep
// hashes and public review data in memory, never the supplied Worker bytes.
let previous;
function modulePins(entries) {
  check(entries instanceof Map||Array.isArray(entries),'missing module entries');
  return [...entries].map(entry=>{
    check(Array.isArray(entry)&&entry.length===2&&typeof entry[0]==='string','invalid module entry');
    const [name,code]=entry;
    check(typeof code==='string'||code instanceof Uint8Array||code instanceof ArrayBuffer,'invalid module type');
    return [name,sha(code instanceof ArrayBuffer?new Uint8Array(code):code)];
  });
}

// Check exact raw AND gzip hashes, the original signed66 roster, all retained
// assets and the independently reviewed Worker changes. This is a necessary
// integrity check. It does not authenticate an approval or open a route.
export async function reviewWorkerArtifacts(bundle,source) {
  const input=structuredClone(source);
  const key={bundleDigest:hash(bundle),before:modulePins(input.parentEntries),after:modulePins(input.candidateEntries),
    expectedParentMainSha:input.expectedParentMainSha,signedAssetPins:input.signedAssetPins,reviewedDelta:input.reviewedDelta};
  if(previous&&equal(previous.key,key))return structuredClone(previous.result);
  const check66=await reviewShadowMapArtifact(input);
  check(check66.ok&&check66.verifiedSignedAssets===66,'original module or signed asset audit failed');
  const before=await inspectWorld63Artifact(input.parentEntries);
  const after=await inspectWorld63Artifact(input.candidateEntries);
  check(before.manifestSha256===check66.parentManifestSha256&&
    after.manifestSha256===check66.candidateManifestSha256,'reviewed Worker changed');
  preserved(before,after,bundle);
  function record(m) {
    return {modules:m.modules.length,modulesDigest:m.manifestSha256,assetTreeDigest:hash(m.assets),
      signedAssets:check66.verifiedSignedAssets,signedAssetsDigest:check66.signedAssetPinsDigest};
  }
  const result={before:record(before),after:record(after),reviewedDeltaDigest:check66.reviewedDeltaDigest};
  previous={key,result};
  return structuredClone(result);
}
