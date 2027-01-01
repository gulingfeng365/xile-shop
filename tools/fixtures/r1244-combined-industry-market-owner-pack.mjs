// Exact source-only #2349 + #2356 overlay on the actual R1244 modern owner.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {composeR1244IndustryDirectory,sourcePin} from './r1244-modern-national-industry-directory-readonly.mjs';
import {composeR1244MarketNavigation,pins as marketPins} from './r1244-market-offer-door-navigation.mjs';
export const combinedRetailPin=Object.freeze({
 ...sourcePin,ownerSha256:'d9a3cd783709b0377ac32d9d82c85f355b3efd6c67639fcbbd297a9cfa1139dd',ownerCandidateSha256:'6be956e3a34fece73734486181f719040fda783d58706d06f1e2c0f4fa7d3798',
 candidateSha256:'88000c2b301efe19edfecde37bc7bce66b4fd3f91976e5183019eb2b3fdb2581',gzipParent:'9c7c99b21ae852e58e7a8940c363ad572d083f15611af7b8be8093c3e94f8fd3',gzipCandidate:'43cc8ed5ece8bf428a920a7f3a059d75138e00403de0c3bb63dd1e7752c351f8',
 bundleDigest:'51d012f37a66f9962652b0d46ff57803c99ca1f03818a162815a553ad42056d0',
 releaseDigest:'5c8d9e546dd733d029746c6be235a41b31e35e1c3a45fd2aac5d6b1df2bd990e',
 mapManifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27',
 browserAssetTreeDigest:'e4ee0ab8f84eccacf2cc466a75eb066d090280d5360140926581d5e483e9b871'
});
const sha=value=>createHash('sha256').update(value).digest('hex');
const must=(ok,reason)=>{if(!ok)throw Error('R1244 combined retail overlay: '+reason)};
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
 must(digest===combinedRetailPin.bundleDigest&&sha(JSON.stringify(bundle)+'\n')===digest&&
  bundle.pin.manifestDigest===combinedRetailPin.mapManifestDigest&&
  bundle.browser.assetTreeDigest===combinedRetailPin.browserAssetTreeDigest&&bundle.browser.links.length===3&&
  module.includes('"releaseDigest":"'+combinedRetailPin.releaseDigest+'"'),'signed owner bundle pin');
 return text;
}

export function composeR1244CombinedRetailPack(module){
 must(typeof module==='string'&&sha(module)===combinedRetailPin.ownerSha256,'exact original modern owner');
 const bundle=signedBundle(module),original=readSlot(module,combinedRetailPin.parentSha256);
 must(original.gzipSha256===combinedRetailPin.gzipParent,'original gzip');
 const industry=composeR1244IndustryDirectory(original.source).content;
 must(sha(industry)===marketPins.withIndustry,'directory source intermediate');
 const result=composeR1244MarketNavigation(industry),gzip=gzipSync(Buffer.from(result,'utf8'),{level:6}),after=gzip.toString('base64');
 const candidate=module.slice(0,original.start)+after+module.slice(original.end),pin=sha(candidate);
 const slot=readSlot(candidate,combinedRetailPin.candidateSha256);
 must(pin===combinedRetailPin.ownerCandidateSha256&&slot.gzipSha256===combinedRetailPin.gzipCandidate&&
  slot.source===result&&signedBundle(candidate)===bundle,'exact combined source and signed owner');
 const rollback=next=>{
  must(sha(next)===pin,'candidate changed');
  const r=readSlot(next,combinedRetailPin.candidateSha256);
  const back=next.slice(0,r.start)+original.packed+next.slice(r.end);
  must(back===module,'exact module inverse');return back;
 };
 must(rollback(candidate)===module,'inverse verification');
 return {candidate,rollback,slot:Object.freeze({before:original.packed,after}),
  proof:Object.freeze({sourceOnly:true,releaseAuthorized:false,officialQa:false,module:combinedRetailPin.module,
   parentSha256:combinedRetailPin.ownerSha256,candidateSha256:pin,assetParent:combinedRetailPin.parentSha256,
   assetCandidate:combinedRetailPin.candidateSha256,gzipParent:original.gzipSha256,gzipCandidate:slot.gzipSha256,
   bundleDigest:combinedRetailPin.bundleDigest,exactSignedBundle:true,exactModuleInverse:true})};
}
// Independently composed unrelated slots may be retained only if their
// candidate still contains the exact byte-original society gzip and signed map.
export function appendR1244CombinedRetailToOwnerBatch(ownerCandidate,originalPack){
 const slot=readSlot(ownerCandidate,combinedRetailPin.parentSha256);
 must(slot.packed===originalPack.slot.before&&slot.gzipSha256===combinedRetailPin.gzipParent,'other composer changed retail slot');
 const bundle=signedBundle(ownerCandidate),after=originalPack.slot.after;
 const candidate=ownerCandidate.slice(0,slot.start)+after+ownerCandidate.slice(slot.end),pin=sha(candidate);
 const replaced=readSlot(candidate,combinedRetailPin.candidateSha256);
 must(replaced.packed===after&&replaced.gzipSha256===combinedRetailPin.gzipCandidate&&signedBundle(candidate)===bundle,'batch overlay');
 const rollback=next=>{
  must(sha(next)===pin,'combined owner changed');
  const r=readSlot(next,combinedRetailPin.candidateSha256);
  const back=next.slice(0,r.start)+slot.packed+next.slice(r.end);
  must(back===ownerCandidate,'batch owner inverse');return back;
 };
 must(rollback(candidate)===ownerCandidate,'owner inverse verification');
 return {candidate,rollback};
}
