// Source-only R1244 modern overlay pack step for #2349.
// The production-signed map bundle, URLs and bindings are NOT changed.
// No network, data access, deployment or game runtime.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {composeR1244IndustryDirectory,sourcePin} from './r1244-modern-national-industry-directory-readonly.mjs';
export const industryPackPin=Object.freeze({
 ...sourcePin,ownerSha256:'d9a3cd783709b0377ac32d9d82c85f355b3efd6c67639fcbbd297a9cfa1139dd',
 bundleDigest:'51d012f37a66f9962652b0d46ff57803c99ca1f03818a162815a553ad42056d0',
 releaseDigest:'5c8d9e546dd733d029746c6be235a41b31e35e1c3a45fd2aac5d6b1df2bd990e',
 mapManifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27',
 browserAssetTreeDigest:'e4ee0ab8f84eccacf2cc466a75eb066d090280d5360140926581d5e483e9b871'
});
const sha=value=>createHash('sha256').update(value).digest('hex');
const must=(ok,reason)=>{if(!ok)throw Error('R1244 industry overlay: '+reason)};
const slotKey='"/city2d-society.js":"';
function readSlot(module,expected){
 const i=module.indexOf(slotKey),patched=module.indexOf('"patched":{');
 must(patched>=0&&i>patched&&module.split(slotKey).length===2,'existing modern patched slot');
 const start=i+slotKey.length,end=module.indexOf('"',start),packed=module.slice(start,end);
 must(end>start&&packed.startsWith('H4sIA')&&packed.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(packed),'gzip slot');
 const compressed=Buffer.from(packed,'base64'),bytes=gunzipSync(compressed,{maxOutputLength:2*1024*1024});
 must(compressed.toString('base64')===packed&&Buffer.from(bytes.toString('utf8'),'utf8').equals(bytes)&&sha(bytes)===expected,'asset bytes');
 return {start,end,packed,source:bytes.toString('utf8'),assetSha256:sha(bytes),gzipSha256:sha(compressed)};
}
function signedBundle(module){
 const start=module.indexOf('"bundle":')+'"bundle":'.length,end=module.indexOf(',"bundleDigest":',start);
 must(start>='"bundle":'.length&&end>start&&module.split('"bundle":').length===2,'bundle');
 const text=module.slice(start,end),bundle=JSON.parse(text);
 const digest=module.match(/"bundleDigest":"([0-9a-f]{64})"/)?.[1];
 must(digest===industryPackPin.bundleDigest&&sha(JSON.stringify(bundle)+'\n')===digest&&
  bundle.pin.manifestDigest===industryPackPin.mapManifestDigest&&
  bundle.browser.assetTreeDigest===industryPackPin.browserAssetTreeDigest&&bundle.browser.links.length===3&&
  module.includes('"releaseDigest":"'+industryPackPin.releaseDigest+'"'),'signed owner bundle pin');
 return text;
}
export function composeR1244IndustryPack(module){
 must(typeof module==='string'&&sha(module)===industryPackPin.ownerSha256,'exact modern owner parent');
 const bundle=signedBundle(module),original=readSlot(module,industryPackPin.parentSha256);
 const result=composeR1244IndustryDirectory(original.source);
 const gzip=gzipSync(Buffer.from(result.content,'utf8'),{level:6}),after=gzip.toString('base64');
 const candidate=module.slice(0,original.start)+after+module.slice(original.end),pin=sha(candidate);
 const slot=readSlot(candidate,industryPackPin.candidateSha256);
 must(slot.source===result.content&&signedBundle(candidate)===bundle,'candidate decode and signed bundle');
 const rollback=next=>{
  must(sha(next)===pin,'candidate changed');
  const r=readSlot(next,industryPackPin.candidateSha256);
  const back=next.slice(0,r.start)+original.packed+next.slice(r.end);
  must(back===module,'exact module inverse');return back;
 };
 must(rollback(candidate)===module,'inverse verification');
 return {candidate,rollback,slot:Object.freeze({before:original.packed,after}),
  proof:Object.freeze({sourceOnly:true,releaseAuthorized:false,officialQa:false,module:industryPackPin.module,
   parentSha256:industryPackPin.ownerSha256,candidateSha256:pin,assetParent:industryPackPin.parentSha256,
   assetCandidate:industryPackPin.candidateSha256,gzipParent:original.gzipSha256,gzipCandidate:slot.gzipSha256,
   bundleDigest:industryPackPin.bundleDigest,exactSignedBundle:true,exactModuleInverse:true})};
}
// The original exact slot is allowed to be combined only after an unrelated
// source batch has preserved its bytes. This does not re-authorize that batch.
export function appendR1244IndustryToOwnerBatch(ownerCandidate,originalPack){
 const slot=readSlot(ownerCandidate,industryPackPin.parentSha256);
 must(slot.packed===originalPack.slot.before,'other composer changed industry slot');
 const bundle=signedBundle(ownerCandidate);
 const after=originalPack.slot.after,candidate=ownerCandidate.slice(0,slot.start)+after+ownerCandidate.slice(slot.end),pin=sha(candidate);
 must(readSlot(candidate,industryPackPin.candidateSha256).packed===after&&signedBundle(candidate)===bundle,'batch overlay');
 const rollback=next=>{
  must(sha(next)===pin,'combined owner changed');
  const r=readSlot(next,industryPackPin.candidateSha256);
  const back=next.slice(0,r.start)+slot.packed+next.slice(r.end);
  must(back===ownerCandidate,'batch owner inverse');return back;
 };
 must(rollback(candidate)===ownerCandidate,'owner inverse verification');
 return {candidate,rollback};
}
