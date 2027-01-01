// R1244 exact anonymous model retail handoff retention. Pure source assembly.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
export const retailHandoffPin=Object.freeze({
 module:'world63-map296-entry.mjs',asset:'/city2d-retail-model-visitors.js',
 ownerSha256:'d9a3cd783709b0377ac32d9d82c85f355b3efd6c67639fcbbd297a9cfa1139dd',ownerCandidateSha256:'66cd6aa119cc072e0c7a3da2ae8dd231ec49881f97384dcce4379d7f53128f89',
 parentSha256:'1b374e21e3e6b3d2d54433daed5ded6a82a49eac911e9a1b598dbcd1caba23d8',candidateSha256:'1ce1aaf6b62745f41779a31353923690345ee277e79a59fa56691a22f1285756',
 gzipParent:'b7098559242766dd2dce75cf74e028ec90fda269ce831ee114fdefb2f04963cd',gzipCandidate:'b6c1eaa568ec9bbc3bad7c2ed027931972a021db2d19fdc2ff6850180dab150e',
 bundleDigest:'51d012f37a66f9962652b0d46ff57803c99ca1f03818a162815a553ad42056d0',
 releaseDigest:'5c8d9e546dd733d029746c6be235a41b31e35e1c3a45fd2aac5d6b1df2bd990e',
 mapManifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27',
 browserAssetTreeDigest:'e4ee0ab8f84eccacf2cc466a75eb066d090280d5360140926581d5e483e9b871'
});
const [before,after]=[" function retry(pending,k){\n  next=now()+12000;discardHandoff();\n  try{\n   if(job===pending&&key===k&&packet&&mode()==='live-v1'&&authorized()&&\n      keyOf(session,session.lot(),session.floor()?.pose())===k&&\n      packet.viewerScope===session.scope&&packet.venue===session.lot()?.id&&\n      packet.district===session.lot()?.district&&sameRevision(packet.pin,session.pin)&&\n      validTime(prior)&&prior>=packet.worldMs&&prior-packet.sealAsOfWorldMs<=LAG&&now()<expires)return;\n  }catch{}\n  discardPackets();\n }"," function retry(pending,k){\n  if(job!==pending||key!==k)return;\n  const stamp=now();next=stamp+12000;\n  try{\n   const lot=session.lot(),pose=session.floor()?.pose();\n   if(mode()==='live-v1'&&authorized()&&keyOf(session,lot,pose)===k&&validTime(prior)){\n    // Both slots were returned by the original authenticated reader. A\n    // later transport timeout cannot revoke either slot before its own\n    // deadline. A future packet is retained but sample() still renders\n    // nothing from it before the original owner worldMs.\n    const retained=(p,deadline)=>p&&stamp<deadline&&verifiedRetailClockPair(p)&&\n     p.viewerScope===session.scope&&p.venue===lot?.id&&p.district===lot?.district&&\n     sameRevision(p.pin,session.pin)&&prior-p.sealAsOfWorldMs<=LAG;\n    if(!retained(packet,expires)){packet=null;expires=0}\n    if(!retained(handoff,handoffExpires))discardHandoff();\n    return;\n   }\n  }catch{}\n  discardPackets();\n }"];
const sha=value=>createHash('sha256').update(value).digest('hex');
const must=(ok,reason)=>{if(!ok)throw Error('R1244 retail handoff: '+reason)};
const slotKey='"/city2d-retail-model-visitors.js":"';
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
 must(digest===retailHandoffPin.bundleDigest&&sha(JSON.stringify(bundle)+'\n')===digest&&
  bundle.pin.manifestDigest===retailHandoffPin.mapManifestDigest&&
  bundle.browser.assetTreeDigest===retailHandoffPin.browserAssetTreeDigest&&bundle.browser.links.length===3&&
  module.includes('"releaseDigest":"'+retailHandoffPin.releaseDigest+'"'),'signed owner bundle pin');
 return text;
}

export function composeR1244RetailHandoffSource(parent){
 must(sha(parent)===retailHandoffPin.parentSha256&&parent.split(before).length===2,'asset parent');
 const candidate=parent.replace(before,after);
 must(sha(candidate)===retailHandoffPin.candidateSha256&&candidate.replace(after,before)===parent,'exact candidate inverse');
 return candidate;
}
export function composeR1244RetailHandoffPack(module){
 must(typeof module==='string'&&sha(module)===retailHandoffPin.ownerSha256,'exact original modern owner');
 const bundle=signedBundle(module),original=readSlot(module,retailHandoffPin.parentSha256);
 must(original.gzipSha256===retailHandoffPin.gzipParent,'original gzip');
 const result=composeR1244RetailHandoffSource(original.source),gzip=gzipSync(Buffer.from(result,'utf8'),{level:6}),after=gzip.toString('base64');
 const candidate=module.slice(0,original.start)+after+module.slice(original.end),pin=sha(candidate);
 const slot=readSlot(candidate,retailHandoffPin.candidateSha256);
 must(pin===retailHandoffPin.ownerCandidateSha256&&slot.gzipSha256===retailHandoffPin.gzipCandidate&&
  slot.source===result&&signedBundle(candidate)===bundle,'exact source and signed owner');
 const rollback=next=>{
  must(sha(next)===pin,'candidate changed');
  const r=readSlot(next,retailHandoffPin.candidateSha256);
  const back=next.slice(0,r.start)+original.packed+next.slice(r.end);
  must(back===module,'exact module inverse');return back;
 };
 must(rollback(candidate)===module,'inverse verification');
 return {candidate,rollback,slot:Object.freeze({before:original.packed,after}),
  proof:Object.freeze({sourceOnly:true,releaseAuthorized:false,officialQa:false,module:retailHandoffPin.module,
   parentSha256:retailHandoffPin.ownerSha256,candidateSha256:pin,assetParent:retailHandoffPin.parentSha256,
   assetCandidate:retailHandoffPin.candidateSha256,gzipParent:original.gzipSha256,gzipCandidate:slot.gzipSha256,
   bundleDigest:retailHandoffPin.bundleDigest,exactSignedBundle:true,exactModuleInverse:true})};
}
export function appendR1244RetailHandoffToOwnerBatch(ownerCandidate,originalPack){
 const slot=readSlot(ownerCandidate,retailHandoffPin.parentSha256);
 must(slot.packed===originalPack.slot.before&&slot.gzipSha256===retailHandoffPin.gzipParent,'other composer changed retail handoff slot');
 const bundle=signedBundle(ownerCandidate),after=originalPack.slot.after;
 const candidate=ownerCandidate.slice(0,slot.start)+after+ownerCandidate.slice(slot.end),pin=sha(candidate);
 const replaced=readSlot(candidate,retailHandoffPin.candidateSha256);
 must(replaced.packed===after&&replaced.gzipSha256===retailHandoffPin.gzipCandidate&&signedBundle(candidate)===bundle,'batch overlay');
 const rollback=next=>{
  must(sha(next)===pin,'combined owner changed');
  const r=readSlot(next,retailHandoffPin.candidateSha256);
  const back=next.slice(0,r.start)+slot.packed+next.slice(r.end);
  must(back===ownerCandidate,'batch owner inverse');return back;
 };
 must(rollback(candidate)===ownerCandidate,'owner inverse verification');return {candidate,rollback};
}
