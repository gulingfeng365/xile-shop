// Pure source-only official R1245 assembly; no I/O, upload, deployment, DDL,
// credentials, new preview grant, population materialization or game execution.
import {createHash} from 'node:crypto';
import {composeVerifiedCurrentOwnerAnchorPreparation} from './compose-world63-formal-anchor-current-owner.mjs';
import {composeVerifiedSelectedCurrentActivity} from './compose-world63-selected-current-activity.mjs';
import {composeR1244SelectedCurrentSceneWorker} from './compose-r1244-selected-current-scene-worker.mjs';
import {composeVerifiedFormalSceneDutyStatus} from './compose-world63-formal-scene-duty-status.mjs';
export const officialR1245Version='5ffff109-81d1-4ef8-ab65-66f38e1db248';
export const canonicalR1245TypedSource='6d56801f19cd7260de98075cb9a7a325dfad60edcce9d1d111d3a5ad0f100a98';
export const canonicalCurrentSceneTypedCandidate='27c81a92346ac0e1d19bd6c493907ca113fe6438c8c5b29b9058f7efee73c156';
export const originalDigests=Object.freeze({
  "current-household-coverage-reader.mjs": "f47f680ede60a3b05a00b718f007a058cbb6400bed6dc8e07516449eb505eb19",
  "formal-household-economy.mjs": "a8661ac830fca47b806710d0b14f12779f106c72faa8248115b8e348ee55d244",
  "national-opening-r2-reader.mjs": "6964c392a21d434454506e9a48961b11ebae879713bc193c3655d6e99aa3c62e",
  "pop-c38-formal-runtime.mjs": "134c8f38baa05e1607362fcf28170a64f4c176e65a1c44e855e528c3971dd8d3",
  "pop-campus-vocational-runtime.mjs": "393c3fbbf82dfaa5eba7a9364cf370afffc64a395ce2288b080a896719dab846",
  "pop-catalog-demand-runtime.mjs": "1fe5cdbfc837015688ed7596e39cda54760de912a34cbf0abc1be3bb561f8c63",
  "pop-catalog-staffing-runtime.mjs": "4b27037c729d6e0e8004ea8089eecd1b8ed90a4da76ef9ef0c12e3de83431e18",
  "pop-compact-simulation-admission-pilot-runtime.mjs": "0f8b2db1d79c08ed9bb7851916aaa9cff3f9e36551a4abc4e090ed2bf379c3bb",
  "pop-formal-append-scene-runtime.mjs": "2486bbb8933ce312313adafb2d7bcfc4b6c0b1305c3403f19dbe588ad926eb6c",
  "pop-formal-bulk-scheduler-pilot-runtime.mjs": "ec3529aef9147141329eeba8aa8416261515f007e90592d2d72b46ff2e18db49",
  "pop-formal-current-activity-owner-runtime.mjs": "5098abc8db9eb8680cfc7492f8ea5f44ddfa427750e76e5bee80a03055f50ed7",
  "pop-formal-current-activity-private.mjs": "163d4a829a8ed0465da3a5e0891ef8917256a1cb12162f00b6c8ba65c38b4453",
  "pop-formal-current-activity-scene-readout-runtime.mjs": "5384f46f7c1e33dfe539657a8944bb1b9ffdfcaa7006a28ee24eff19e2234386",
  "pop-formal-economic-pressure-runtime.mjs": "40d1a855b075cc69a3dea1947f65f6ed587dbf81a262999270ff8e1f940cb29b",
  "pop-formal-entry-employer-runtime.mjs": "c4f3a5457f0837dfec0ab70f12330d2894d927fac87995b1831ff083358fb9ba",
  "pop-formal-generated-runtime.mjs": "9e3d465bee577c852747a48f0b8fa8444d8ed6d6c2d12ec8ddacf020a9ae7352",
  "pop-formal-income-runtime.mjs": "8bdd5abe82799f453d1673c47d85a3a9799bd8a5473f966fb83a2274e4af4190",
  "pop-formal-initial-simulation-runtime.mjs": "fcd141a0ecdd979f250f8b11cf793ce9f68b2424cd6a3793ade5710e4d4b7970",
  "pop-formal-legacy-runtime.mjs": "c7cddd06ab523da80429735d64ca85be6ac44afec9909976956fe95ca3f1d918",
  "pop-formal-local-scene-runtime.mjs": "b9f1594e29a85f1250cc05cbc19d861c6fd66d14dcfe1ed52b79259768c7b395",
  "pop-formal-motion-encounter-runtime.mjs": "cc510c9380202d7c427d90457927dede2185c70f4dbc49d3180b508525c40c1b",
  "pop-formal-national-600k-runtime.mjs": "77f7e7640cbdb1aebd57bcb2affd46d5885e577feff19b0eb90ce0176e753173",
  "pop-formal-national-activation-private.mjs": "7ebdec7b15682ad9608fa3009d4b93eacc225fec01808cb4af43b037b366f61d",
  "pop-formal-national-activity-owner-runtime.mjs": "5e68ea8e48e57e2651d411a2dfcb413a1dfaafb5fb1bf822d80ff7ddc96e2c6e",
  "pop-formal-physical-worksites-runtime.mjs": "c25d568ccf094abef4e88801be43beaef20c3c566d31515f175e8f5f5cb73660",
  "pop-formal-population-review-inspection-runtime.mjs": "2762b0daa21857ddf988cb50697d4b63ffc04cf110886ec22bb8f926d83fb3ad",
  "pop-formal-workforce-capacity-runtime.mjs": "ee24bbd82bab70b391d5f843ba703dc47c1e4904c77d0912b55037e7088801aa",
  "pop-formal-world-catchup-runtime.mjs": "fd4ab91bf8a3f81c55f2e4f12382a40e3ab9706b5f7043967de3f4f72b76b775",
  "pop-lifecycle-pilot-runtime.mjs": "c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035",
  "pop-named-market-runtime.mjs": "f4305db56e8bb4fb24de853cacfa1e39bd7a821783b2ea3a680e8b56866b126d",
  "pop-national-runtime.mjs": "6663b6b5e64decc2c7ab77ef7cad4ee9fe2447a06e9b621c3598969deb5d108f",
  "pop-pilot-runtime.mjs": "82b46042f445bd91e19b715b8090a9acb5fc88016063e537d47ff19d3dde57a4",
  "pop-retail-pilot-runtime.mjs": "a4c8573b14d28a111c6cd7c5847a6b611aad1836ba92f2a723cdfb29f8054c6a",
  "pop-service-pilot-runtime.mjs": "88bc6e6c07bc6c5afa6d6a52b84b5b336f4ec60d924560a372b1d4000aa0e02d",
  "public-services-runtime.mjs": "6f5e3e4304ef53b38dd743de7cc810897868a056b0fc9c3c9fc23c5a7e9843e4",
  "rescue-depot-bays-runtime.mjs": "e4c50765ba2120abed0fc952b2285ca7ec9eb2ce05c95412030c2823076df412",
  "vehicle-parking-runtime.mjs": "651649fe98336be5f6d1fb426c64adb7973b8f9d85644098711dce681a25bc1a",
  "worker.js": "b8c8801bcace89bee8c5ea1eb0d5f56861cd3e85edec88a35aefc9b9ce25b97f",
  "world63-address-inventory-control.mjs": "326a50b37df5eb2a5bf64999a736ef9082a934cabb60e19477a50d97b292265e",
  "world63-address-inventory-current-frame.mjs": "48115f45eac9aed939ec2653f5a8c99385b7c1d1dea22867cd8acc6b62438252",
  "world63-address-inventory-owner-core.mjs": "af60cf0efc1ebda20385d03cf7164598f630cda1ee3430fbaba305c6f41ca3f1",
  "world63-address-inventory-runtime.mjs": "0c4c81702f07e809126448f2b32cddb8f06e5b50e996943720aaf9401e99c68f",
  "world63-farm-cost-owner-read.mjs": "8ff570751a4d48284e0677a673976cf6be08ad3a7d092bffd185f1a050c01c99",
  "world63-history-mobility-owner-read.mjs": "aa1d2eb0109b4700888f8f7b1b6bb050c377d537506e381623c844d2c1322ee3",
  "world63-initial-housing-runtime.mjs": "ed625dbe4eaacf6dec33c090948a3b7df226eb370594c57e0e334d50228d8fcb",
  "world63-manufacturing-lot-cost-owner-read.mjs": "d1e009083670895dd178e628a8570231f04a94c4d8faa4c673eb71a0cf8b948a",
  "world63-map296-entry.mjs": "f48e90d64d898927a56792f3eb9cbcddac342ec4261a5c84042b813e018cd655",
  "world63-map296-runtime.mjs": "bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562",
  "world63-owner-rural-rights-runtime.mjs": "b6088703e897500a8cfb9b1ec36b56a2e21da5e63b40fd161eeb8038ed57fd9a",
  "world63-pop-approved-national-jobset.mjs": "04abe67f8a998e3f92a1f1ac0d446a7a8ca2f3db3c7aee61777b9975e4dc4eed",
  "world63-pop-first-continuous-national-plan.mjs": "44e70c08fe2af72c18f6152025e28462939871682bea7a9534357b90f3c6dcba",
  "world63-pop-first-pilot-completion-read.mjs": "6644ab522623390b2e78f4211df6c24d33420cf51c14780d8e43a6334b6126c9",
  "world63-pop-frozen-continuation-preflight.mjs": "2e69e7278351a32f1c2225a27194a6f73987f9239eb956aee70a65a0ae213478",
  "world63-pop-historical-national-due-directory.mjs": "df0dbb30fc89c52c2af517afeed866dd475059c896bc8688ba964161e97a5b44",
  "world63-pop-national-continuous-owner-host.mjs": "bbf7d68ec8761323518e64902a730ba64b53f2337e3184e01d70c54b1f1514da",
  "world63-pop-national-historical-clock-fence.mjs": "118b90763187a89bfb3b254808df21f100366ce68e88ae2ba169b77f3b5c3fc3",
  "world63-pop-post-pilot-remaining-plan.mjs": "9bbe5b889c57a06002bc2ef40d6e13ddea73b888d2e10435b0a731dfb60995d3",
  "world63-residential-inventory-manifest.mjs": "91a9962dc4e43dc8171bd95aad4977d9e9ecdd0fd4a52118b89108fce1c4799c",
  "world63-residential-inventory-preflight-core.mjs": "b8c3167050eca22ca3ceaf6d8e0c8a0cae3f4a5466ace156314cdeb00e2f5fc2",
  "world63-reviewed-park-handoff.mjs": "3b82db957b13af72142a01cddef290fd0bbb06b8f74fae9804123d894fd47510",
  "world63-rural-rights-catalogue-data.mjs": "f64df535bed8d906aa0a7839c489f8824b70a826f5eea1c018bdbd2c2f5a98b6",
  "world63-rural-rights-extension-data.mjs": "54216e6b7ac79dc1b1deca50da6a33590e4960205a0156ef0d8b73d802d11cca",
  "world63-statistics-runtime.mjs": "f757cdd4fa8f1bf9f36e1d4b18596c32b9b3ca5d4ab9b08d70560f808736e85e",
  "world63-vehicle-water-map-shared.mjs": "34c1f055b2a40fce55c7ef2936a298aa1d7cbc55750574f08d9be5b29cb94fcc",
  "xlrt-npc-static-reverify-owner.mjs": "960a4dcb6841e8a767d2b0a363eb214ccb893352ecc016853d44cebf9ad43f8c",
  "xlrt-observed-access.mjs": "e753c31ccda1fc2903f620e531de10148d011c52d73b75eb12cbcb7505ca7f29",
  "xlrt-observed-host.mjs": "518bd0b915e5e5ef5bc6ce6332731aa28455aee77246dd9d4abddb696dcc91d8",
  "xlrt-observed-protocol.mjs": "a999cc1b9b035565144661cb38add90c973d9a9289548228925dc13b8f321d01",
  "xlrt-observed-stream.mjs": "c5ef3fcdc89f610a61d8a8007a1562a8f4c74e0f98cf5c58f06c06633a3eb786",
  "xlrt-qa-formal-proof.mjs": "2f2e0cf3a3ab51443955707c6c28100891e779108f2c64003a6b83790614f0b6",
  "xlrt-qa-formal-write-gate.mjs": "92d83bc68a2dc7f0aef42d642271355fe0e6d960abdc4fa354d3ae467a7d0064"
});
const workerName='worker.js',ownerName='pop-formal-current-activity-owner-runtime.mjs',sceneName='pop-formal-local-scene-runtime.mjs',helperName='npc-formal-anchor-current-owner.mjs';
const newDigests=Object.freeze({...originalDigests,[workerName]:'6d8e388e286c2f1d1a5c85bd997915d9d8b7638e82cd9324f40f014277aaa8f1',[ownerName]:'cecb9b43227ccfb7d2d79af70e3fd6cd993efb278e55567d2096a5f9744baa63',[sceneName]:'4f87d45db7478d40ff63fdd1a98f37b870fe8a1e736cdd94b0cebdbf92fa67b2',[helperName]:'9b28ca3ff55cc3729022d7cdfc8107b00cb66397498e1e4daa689c6f4e6de00b'});
const oldReaderSha='25c908c5943a1ed8ab7bd5f0aa6926e2140a2f0b6f82bd1890ad09bf1ba86691',newReaderSha='9bb00bafa91595fabb9afb5c6d3a92898d1fb093a54dced020b27dc696ffbc68';
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
const must=(condition,message)=>{if(!condition)throw Error(message)};
const sameManifest=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.entries(a).every(([n,pin])=>b[n]===pin);
const manifestHash=x=>sha(JSON.stringify(Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b)))));
const header=name=>`Content-Disposition: form-data; name="${name}"`;
const typeHeader=name=>header(name)+`; filename="${name}"\r\nContent-Type: application/javascript+module`;
// The official read-only GET strips type/filename headers. Accept that exact
// shape or the fully typed source artifact shape, never mixed or arbitrary
// headers; the read-only shape is NOT an upload-ready multipart.
function parts(raw){
 must(typeof raw==='string','multipart source text required');
 const nl=raw.indexOf('\r\n'),boundary=raw.slice(0,nl),sep='\r\n'+boundary;
 must(nl>2&&nl<=72&&/^--[A-Za-z0-9'()+_,.\/:=?-]+$/.test(boundary),'exact bounded MIME boundary required');
 let cursor=0,closingStart=-1,style=null;const modules=new Map();
 for(;;){
  must(raw.startsWith(boundary,cursor),'exact MIME delimiter required');
  const a=cursor+boundary.length;
  if(raw.slice(a,a+2)==='--'){must(['','\r\n'].includes(raw.slice(a+2)),'invalid MIME trailer');closingStart=cursor;break}
  must(raw.slice(a,a+2)==='\r\n','invalid MIME delimiter prefix');
  const h=raw.indexOf('\r\n\r\n',a+2),start=h+4,end=raw.indexOf(sep,start),head=raw.slice(a+2,h);
  must(h>=a+2&&h-a<=8192&&end>=start,'invalid MIME part boundary');
  const m=/^Content-Disposition: form-data; name="([A-Za-z0-9._-]+)"/.exec(head),name=m?.[1];
  must(name&&!modules.has(name),'duplicate or unsafe module name');
  const kind=head===header(name)?'official-read-only':head===typeHeader(name)?'typed-source':null;
  must(kind&&(style===null||style===kind),'invalid or mixed MIME filename/type');
  style=kind;modules.set(name,{start,end,body:raw.slice(start,end),head,delimiterStart:cursor});cursor=end+2;
 }
 must(closingStart>=0&&style,'missing original modules');
 return {modules,boundary,closingStart,style};
}
const ownManifest=p=>Object.fromEntries([...p.modules].map(([n,x])=>[n,sha(x.body)]));
function assertManifest(p,digests){
 const got=ownManifest(p);must(sameManifest(got,digests),'exact official module manifest mismatch');
}
function spliceBodies(raw,p,changes){
 for(const [name,value] of [...changes].sort((a,b)=>p.modules.get(b[0]).start-p.modules.get(a[0]).start)){
  const x=p.modules.get(name);must(x&&typeof value==='string','exact module source required');
  raw=raw.slice(0,x.start)+value+raw.slice(x.end);
 }
 return raw;
}
export function composeR1245CurrentSceneReleaseSource(raw,{oldReaderSource,newReaderSource,anchorHelperSource}={}){
 const original=parts(raw);assertManifest(original,originalDigests);
 must(typeof oldReaderSource==='string'&&sha(oldReaderSource)===oldReaderSha&&typeof newReaderSource==='string'&&sha(newReaderSource)===newReaderSha&&typeof anchorHelperSource==='string'&&sha(anchorHelperSource)===newDigests[helperName],'exact reviewed private source inputs required');
 // #2352 private source hook is included but NOT bound or used. The helper
 // import must still be packaged to avoid a missing-module Worker failure.
 // #2372 binds only the real signed current read owner, not anchor preview.
 const originalOf=n=>original.modules.get(n).body;
 const anchor=composeVerifiedCurrentOwnerAnchorPreparation(originalOf(ownerName));
 const hardened=composeVerifiedSelectedCurrentActivity(anchor,oldReaderSource,newReaderSource);
 must(sha(hardened)===newDigests[ownerName],'hardened current owner expected');
 const main=composeR1244SelectedCurrentSceneWorker(originalOf(workerName),hardened);
 must(main.restore(main.candidate)===originalOf(workerName)&&main.proof.previewBound===false,'worker linkage inverse/preview boundary');
 const scene=composeVerifiedFormalSceneDutyStatus(originalOf(sceneName));
 const changes=new Map([[workerName,main.candidate],[ownerName,hardened],[sceneName,scene]]);
 let candidate=spliceBodies(raw,original,changes);
 const beforeHelper=parts(candidate),helperHeader=beforeHelper.style==='typed-source'?typeHeader(helperName):header(helperName);
 const insertion=beforeHelper.boundary+'\r\n'+helperHeader+'\r\n\r\n'+anchorHelperSource+'\r\n';
 candidate=candidate.slice(0,beforeHelper.closingStart)+insertion+candidate.slice(beforeHelper.closingStart);
 const final=parts(candidate);assertManifest(final,newDigests);
 const retained=[...original.modules].filter(([n])=>!changes.has(n));
 must(retained.length===68&&retained.every(([n,p])=>final.modules.get(n)?.body===p.body&&final.modules.get(n)?.head===p.head),'unaffected original modules changed');
 must([...original.modules].every(([n,p])=>final.modules.get(n)?.head===p.head)&&final.modules.get(helperName).head===helperHeader,'MIME module headers changed');
 must(final.modules.get('pop-formal-current-activity-private.mjs').body===originalOf('pop-formal-current-activity-private.mjs'),'original private scope changed');
 const expected=sha(candidate),base=sha(raw);
 if(base===canonicalR1245TypedSource)must(expected===canonicalCurrentSceneTypedCandidate,'exact canonical typed candidate mismatch');
 const restore=proposal=>{
  must(typeof proposal==='string'&&sha(proposal)===expected,'exact candidate required for rollback');
  const p=parts(proposal);assertManifest(p,newDigests);const h=p.modules.get(helperName);
  must(h&&h.end+2===p.closingStart,'new helper must be the exactly added final module');
  const remove=proposal.slice(0,h.delimiterStart)+proposal.slice(p.closingStart);
  const old=spliceBodies(remove,parts(remove),new Map([...changes].map(([n])=>[n,originalOf(n)])));
  must(sha(old)===base,'exact source inverse mismatch');assertManifest(parts(old),originalDigests);return old;
 };
 must(restore(candidate)===raw,'full source inverse mismatch');
 return Object.freeze({candidate,restore,proof:Object.freeze({originalVersion:officialR1245Version,originalWorker:originalDigests[workerName],candidateWorker:newDigests[workerName],originalOwner:originalDigests[ownerName],candidateOwner:newDigests[ownerName],originalScene:originalDigests[sceneName],candidateScene:newDigests[sceneName],helperDigest:newDigests[helperName],originalManifest:manifestHash(originalDigests),candidateManifest:manifestHash(newDigests),originalRaw:base,candidateRaw:expected,mimeStyle:final.style,unchangedOriginalModules:68,originalModules:71,candidateModules:72,exactInverse:true,privateScopeUnchanged:true,previewBound:false,scopeExpanded:false,sourceOnly:true,releaseAuthorized:false,officialQa:false})});
}
