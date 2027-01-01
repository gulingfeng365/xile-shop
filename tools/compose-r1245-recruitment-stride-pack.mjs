// Pure source-only R1245 consolidation of exact #2375 recruitment and #2376
// stride candidates. Existing independent composers are explicit dependencies:
// no runtime/game request, no upload/deployment, no formal data/rights change.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
export const pins=Object.freeze({
 ownerParent:'f48e90d64d898927a56792f3eb9cbcddac342ec4261a5c84042b813e018cd655',ownerCandidate:'792efd54a81412da5f091d797db30e015755af9d5f6d86db511b0de8556bf33f',
 workerParent:'b8c8801bcace89bee8c5ea1eb0d5f56861cd3e85edec88a35aefc9b9ce25b97f',workerCandidate:'87885ab80db40205b7a14d8dccc6b8926f0dfc0b2c89070d2cf52b5476ea2471',
 recruitmentOwner:'b67accdcc56258335e4cf5c55e9aba51b4e2ea7aa763112ba274769b9988df3a',recruitmentSociety:'41138ac6d0030b342b87bacc0db01794f8bf4e263c840182ed604c70716cf4cb',
 recruitmentHost:'ec92588ebf5f5e125091446cbf1f3015f931932d678fb8a744381ed52b18a87a',
 strideSociety:'4ac61c55e0f436d7b5e2b5fbb03e17a850de207803216375172f300b5fa0255d',strideHost:'d361e83a34eb0ebe23c5eb9eb38965811fb765c7c24befaabbc5a370ee8a10b5',
 bundleDigest:'51d012f37a66f9962652b0d46ff57803c99ca1f03818a162815a553ad42056d0',releaseDigest:'5c8d9e546dd733d029746c6be235a41b31e35e1c3a45fd2aac5d6b1df2bd990e',
 manifestDigest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27',treeDigest:'e4ee0ab8f84eccacf2cc466a75eb066d090280d5360140926581d5e483e9b871',
 assets:[
  {
    "path": "/city2d-society.js",
    "assetParent": "88000c2b301efe19edfecde37bc7bce66b4fd3f91976e5183019eb2b3fdb2581",
    "assetCandidate": "74ccdeee30442d44c9b37d7b3e05922055aa9fa889bfafd9bd9d952ad6c1a989",
    "gzipParent": "43cc8ed5ece8bf428a920a7f3a059d75138e00403de0c3bb63dd1e7752c351f8",
    "gzipCandidate": "ac8908be951a5836475f6591ca3b1cfd54ea6eb06c7936e7942461f6ec074dc3",
    "assetBytes": 384213,
    "encoded": [
      161428,
      162804
    ]
  },
  {
    "path": "/city2d.js",
    "assetParent": "ea4f54dd6b11afc9d87e6b861889d80e07e24849e17c1135bed5536cf17ebbd4",
    "assetCandidate": "b32dcc7e6c2e39e4f7515d4e8f32e37dc28e6568d185329109e56391988dfe33",
    "gzipParent": "ba60abdf13a3c07969cc971893b1c41d7e619ef6ebb546c94decf3fd4b05be53",
    "gzipCandidate": "f9a71569774449db393be540ba04b34757cb42d7936e7acb0611a40322f8d587",
    "assetBytes": 944590,
    "encoded": [
      407728,
      407776
    ]
  },
  {
    "path": "/open-world.html",
    "assetParent": "fc8a6999cf4678dfe5526925d3d189d4ae927c67f5d39f118dc1e04424e9d1f5",
    "assetCandidate": "e3b303e914bad79adf52cfb3ee39a9aeb213018639e2b9343a6a0931a2758ad2",
    "gzipParent": "c7befd8458af0943df4b73ec177d89912e11103a7ddd54094e8e7dd7ece7a140",
    "gzipCandidate": "37525e5b4e236d82b92148e5232dfe401d0e17b2f1672aed54ebdcaee2229270",
    "assetBytes": 21251,
    "encoded": [
      11656,
      11668
    ]
  }
]
});
const sha=x=>createHash('sha256').update(x).digest('hex');
const must=(valid,msg)=>{if(!valid)throw Error('R1245 recruitment/stride composition: '+msg)};
const once=(src,before,after)=>{must(src.split(before).length===2,'missing/duplicate exact anchor');return src.replace(before,after)};
function slot(src,path){
 const key='"'+path+'":"',at=src.indexOf(key)+key.length,end=src.indexOf('"',at);
 must(src.split(key).length===2&&at>=key.length&&end>at,'missing/duplicate gzip slot '+path);
 const packed=src.slice(at,end),gzip=Buffer.from(packed,'base64'),raw=gunzipSync(gzip,{maxOutputLength:2*1024*1024}),text=raw.toString('utf8');
 must(gzip.toString('base64')===packed&&Buffer.from(text,'utf8').equals(raw),'noncanonical gzip/utf8 '+path);
 return {path,start:at,end,packed,gzip,text};
}
function exactSlot(src,spec,candidate=false){
 const s=slot(src,spec.path);
 must(sha(s.gzip)===(candidate?spec.gzipCandidate:spec.gzipParent)&&sha(s.text)===(candidate?spec.assetCandidate:spec.assetParent),'exact slot pin '+spec.path);
 return s;
}
function encoded(text,spec){
 const gzip=gzipSync(Buffer.from(text,'utf8'),{level:6});
 must(sha(text)===spec.assetCandidate&&sha(gzip)===spec.gzipCandidate,'exact combined asset/gzip '+spec.path);
 return gzip.toString('base64');
}
function signed(src){
 const key='"bundle":',i=src.indexOf(key)+key.length,end=src.indexOf(',"bundleDigest":',i);
 must(src.split(key).length===2&&end>i,'signed bundle');
 const text=src.slice(i,end),bundle=JSON.parse(text);
 must(sha(JSON.stringify(bundle)+'\n')===pins.bundleDigest&&src.includes('"bundleDigest":"'+pins.bundleDigest+'"')&&src.includes('"releaseDigest":"'+pins.releaseDigest+'"')&&
  bundle.pin.manifestDigest===pins.manifestDigest&&bundle.browser.assetTreeDigest===pins.treeDigest&&bundle.browser.links.length===3,'signed bundle pin');
 return text;
}
const blockStart=' function appendCurrentJobChoices(host){\n',blockEnd='\n const popPilotQuery=new URLSearchParams(location.search);';
function recruitmentBlock(s){
 must(s.split(blockStart).length===2&&s.split(blockEnd).length===2,'recruitment source block');
 const a=s.indexOf(blockStart),b=s.indexOf(blockEnd,a);
 must(b>a,'recruitment source block order');return s.slice(a,b);
}
const strideEdge='city2d-society.js?v=case-clock-1180-retail-88000c2b301e-stride-recovery-4ac61c55e0f4';
const combinedEdge='city2d-society.js?v=case-clock-1180-retail-74ccdeee3044-recruitment-stride-v1';
function allSlots(s){return [...s.matchAll(/"\/(?:[^"\s]+)":"[A-Za-z0-9+/=]+"/g)].map(m=>m[0])}
// Consumer passes the ORIGINAL #2375 composeR1245RecruitmentPack and
// #2376 composeR1245StrideRecoveryAsset. Exact independent outputs are
// pinned before combining; do not substitute an approximate source version.
export function composeR1245RecruitmentStrideOwner(module,{composeRecruitmentPack,composeStrideAsset}={}){
 must(typeof module==='string'&&sha(module)===pins.ownerParent&&typeof composeRecruitmentPack==='function'&&typeof composeStrideAsset==='function','owner/dependency source pins');
 const signedBefore=signed(module),[socSpec,hostSpec]=pins.assets;
 const soc=exactSlot(module,socSpec),host=exactSlot(module,hostSpec),recruited=composeRecruitmentPack(module)?.candidate;
 must(typeof recruited==='string'&&sha(recruited)===pins.recruitmentOwner,'independent recruitment owner');
 const recruitSoc=slot(recruited,socSpec.path).text,recruitHost=slot(recruited,hostSpec.path).text;
 must(sha(recruitSoc)===pins.recruitmentSociety&&sha(recruitHost)===pins.recruitmentHost,'independent recruitment assets');
 const strideSoc=composeStrideAsset(socSpec.path,soc.text),strideHost=composeStrideAsset(hostSpec.path,host.text);
 must(sha(strideSoc)===pins.strideSociety&&sha(strideHost)===pins.strideHost,'independent stride assets');
 const before=recruitmentBlock(soc.text),after=recruitmentBlock(recruitSoc);
 must(once(soc.text,before,after)===recruitSoc&&recruitmentBlock(strideSoc)===before,'disjoint recruitment/stride source');
 const society=once(strideSoc,before,after),consumer=once(strideHost,strideEdge,combinedEdge);
 must(once(society,after,before)===strideSoc&&!consumer.includes(strideEdge),'exact merged raw fields');
 const sg=encoded(society,socSpec),hg=encoded(consumer,hostSpec);
 let candidate=once(once(module,soc.packed,sg),host.packed,hg);
 must(sha(candidate)===pins.ownerCandidate&&signed(candidate)===signedBefore&&exactSlot(candidate,socSpec,true).text===society&&exactSlot(candidate,hostSpec,true).text===consumer,'combined owner exact');
 const old=allSlots(module),fresh=allSlots(candidate),unchanged=old.filter(x=>!x.startsWith('"/city2d-society.js"')&&!x.startsWith('"/city2d.js"'));
 must(old.length===185&&fresh.length===185&&unchanged.length===183&&unchanged.every(x=>fresh.includes(x)),'untouched modern slots');
 const restore=next=>{must(sha(next)===pins.ownerCandidate,'owner candidate pin');const original=once(once(next,hg,host.packed),sg,soc.packed);must(original===module,'owner exact inverse');return original};
 must(restore(candidate)===module,'owner exact inverse');
 return Object.freeze({candidate,restore,proof:Object.freeze({sourceOnly:true,officialQa:false,releaseAuthorized:false,parent:pins.ownerParent,candidate:pins.ownerCandidate,signedBundle:true,untouchedSlots:183,exactInverse:true})});
}
// Separate old main Worker cache edge only. Return coordinate edit for
// other nonoverlapping source patches on the exact same R1245 Worker.
export function r1245RecruitmentStrideWorkerHtmlEdit(worker,{composeStrideAsset}={}){
 must(typeof worker==='string'&&sha(worker)===pins.workerParent&&typeof composeStrideAsset==='function','worker/dependency source pins');
 const spec=pins.assets[2],old=exactSlot(worker,spec);
 must(old.start===3721499&&old.end===3733155,'worker original html coordinate');
 const html=composeStrideAsset(spec.path,old.text),packed=encoded(html,spec);
 return Object.freeze({start:old.start,end:old.end,before:old.packed,after:packed});
}
export function composeR1245RecruitmentStrideWorker(worker,dependencies){
 const e=r1245RecruitmentStrideWorkerHtmlEdit(worker,dependencies);
 const candidate=worker.slice(0,e.start)+e.after+worker.slice(e.end);
 must(sha(candidate)===pins.workerCandidate,'combined worker exact');
 const restore=next=>{must(sha(next)===pins.workerCandidate,'worker candidate pin');const original=once(next,e.after,e.before);must(original===worker,'worker exact inverse');return original};
 must(restore(candidate)===worker,'worker exact inverse');
 return Object.freeze({candidate,restore,edits:Object.freeze([e]),proof:Object.freeze({sourceOnly:true,officialQa:false,releaseAuthorized:false,parent:pins.workerParent,candidate:pins.workerCandidate,exactInverse:true})});
}
