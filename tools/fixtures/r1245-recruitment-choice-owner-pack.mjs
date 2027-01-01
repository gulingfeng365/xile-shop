// Source-only exact R1245 recruitment comparison and import cache edge.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {composeR1244JobChoiceRefresh} from './r1244-recruitment-choice-refresh-readonly.mjs';
export const r1245RecruitmentPin=Object.freeze({
 worker:'xile-world63-official',version:'5ffff109-81d1-4ef8-ab65-66f38e1db248',module:'world63-map296-entry.mjs',
 ownerParent:'f48e90d64d898927a56792f3eb9cbcddac342ec4261a5c84042b813e018cd655',ownerCandidate:'b67accdcc56258335e4cf5c55e9aba51b4e2ea7aa763112ba274769b9988df3a',
 bundleDigest:'51d012f37a66f9962652b0d46ff57803c99ca1f03818a162815a553ad42056d0',releaseDigest:'5c8d9e546dd733d029746c6be235a41b31e35e1c3a45fd2aac5d6b1df2bd990e',
 mapManifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27',browserAssetTreeDigest:'e4ee0ab8f84eccacf2cc466a75eb066d090280d5360140926581d5e483e9b871',
 slots:[
  {
    "path": "/city2d-society.js",
    "assetParent": "88000c2b301efe19edfecde37bc7bce66b4fd3f91976e5183019eb2b3fdb2581",
    "assetCandidate": "41138ac6d0030b342b87bacc0db01794f8bf4e263c840182ed604c70716cf4cb",
    "gzipParent": "43cc8ed5ece8bf428a920a7f3a059d75138e00403de0c3bb63dd1e7752c351f8",
    "gzipCandidate": "76bcbf989db41645f760b9b6cfa9efd58808e2837f32b725ad8aeb1aff1a4f82"
  },
  {
    "path": "/city2d.js",
    "assetParent": "ea4f54dd6b11afc9d87e6b861889d80e07e24849e17c1135bed5536cf17ebbd4",
    "assetCandidate": "ec92588ebf5f5e125091446cbf1f3015f931932d678fb8a744381ed52b18a87a",
    "gzipParent": "ba60abdf13a3c07969cc971893b1c41d7e619ef6ebb546c94decf3fd4b05be53",
    "gzipCandidate": "7b7a0d31ec107200aa8147658a22c498b1e179909638200f33553d2d1efda81a"
  }
]
});
const sha=value=>createHash('sha256').update(value).digest('hex');
const must=(ok,message)=>{if(!ok)throw Error('R1245 recruitment pack: '+message)};
function signedBundle(module){
 const start=module.indexOf('"bundle":')+9,end=module.indexOf(',"bundleDigest":',start);
 must(start>=9&&end>start&&module.split('"bundle":').length===2,'bundle');
 const text=module.slice(start,end),bundle=JSON.parse(text),pin=r1245RecruitmentPin;
 must(module.match(/"bundleDigest":"([0-9a-f]{64})"/)?.[1]===pin.bundleDigest&&sha(JSON.stringify(bundle)+'\n')===pin.bundleDigest&&
  bundle.pin.manifestDigest===pin.mapManifestDigest&&bundle.browser.assetTreeDigest===pin.browserAssetTreeDigest&&
  bundle.browser.links.length===3&&module.includes('"releaseDigest":"'+pin.releaseDigest+'"'),'signed bundle unchanged');
 return text;
}
function slot(module,spec,candidate=false){
 const key='"'+spec.path+'":"',i=module.indexOf(key),patched=module.indexOf('"patched":{');
 must(patched>=0&&i>patched&&module.split(key).length===2,'existing patched slot '+spec.path);
 const start=i+key.length,end=module.indexOf('"',start),packed=module.slice(start,end);
 must(end>start&&packed.startsWith('H4sIA')&&packed.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(packed),'gzip slot');
 const bytes=Buffer.from(packed,'base64'),asset=gunzipSync(bytes,{maxOutputLength:2*1024*1024}),source=asset.toString('utf8');
 must(bytes.toString('base64')===packed&&Buffer.from(source,'utf8').equals(asset)&&
  sha(bytes)===(candidate?spec.gzipCandidate:spec.gzipParent)&&sha(asset)===(candidate?spec.assetCandidate:spec.assetParent),'exact slot bytes '+spec.path);
 return {start,end,packed,source};
}
const oldEdge='city2d-society.js?v=case-clock-1180-retail-88000c2b301e';
const newEdge='city2d-society.js?v=case-clock-1180-retail-41138ac6d003';
function replaceEdge(source){
 must(source.split(oldEdge).length===2&&!source.includes(newEdge),'exact single consumer import');
 return source.replace(oldEdge,newEdge);
}
export function composeR1245RecruitmentPack(module){
 must(typeof module==='string'&&sha(module)===r1245RecruitmentPin.ownerParent,'exact active owner parent');
 const bundle=signedBundle(module),changes=[];
 let candidate=module;
 for(const spec of r1245RecruitmentPin.slots){
  const original=slot(candidate,spec);
  const result=spec.path==='/city2d-society.js'?composeR1244JobChoiceRefresh(original.source):replaceEdge(original.source);
  const packed=gzipSync(Buffer.from(result,'utf8'),{level:6}).toString('base64');
  candidate=candidate.slice(0,original.start)+packed+candidate.slice(original.end);
  must(slot(candidate,spec,true).source===result,'decoded candidate');
  changes.push({spec,before:original.packed,after:packed});
 }
 must(sha(candidate)===r1245RecruitmentPin.ownerCandidate&&signedBundle(candidate)===bundle,'exact combined owner and signed bundle');
 const rollback=next=>{
  must(sha(next)===r1245RecruitmentPin.ownerCandidate,'changed candidate');
  let back=next;
  for(const p of changes.slice().reverse()){
   const q=slot(back,p.spec,true);must(q.packed===p.after,'changed candidate slot');
   back=back.slice(0,q.start)+p.before+back.slice(q.end);
  }
  must(back===module,'exact owner rollback');return back;
 };
 must(rollback(candidate)===module,'rollback');
 return {candidate,rollback,proof:Object.freeze({sourceOnly:true,officialQa:false,releaseAuthorized:false,
  parent:r1245RecruitmentPin.ownerParent,candidate:r1245RecruitmentPin.ownerCandidate,
  slots:r1245RecruitmentPin.slots,signedBundle:true,exactInverse:true})};
}
