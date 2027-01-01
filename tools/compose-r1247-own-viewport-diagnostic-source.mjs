// Pure source-only R1247 typed MIME assembly. No upload, deploy, D1, new
// role, preview grant, or game execution.
import {createHash} from 'node:crypto';
import {composeR1245FormalViewportGateDiagnostic} from './compose-r1245-formal-viewport-gate-diagnostic.mjs';
export const r1247Version='e543896f-5f4d-46c9-9725-52207fc1250b';
export const canonicalSourceSha='27c81a92346ac0e1d19bd6c493907ca113fe6438c8c5b29b9058f7efee73c156';
export const originalDigests=Object.freeze({
  "current-household-coverage-reader.mjs": "f47f680ede60a3b05a00b718f007a058cbb6400bed6dc8e07516449eb505eb19",
  "formal-household-economy.mjs": "a8661ac830fca47b806710d0b14f12779f106c72faa8248115b8e348ee55d244",
  "national-opening-r2-reader.mjs": "6964c392a21d434454506e9a48961b11ebae879713bc193c3655d6e99aa3c62e",
  "npc-formal-anchor-current-owner.mjs": "9b28ca3ff55cc3729022d7cdfc8107b00cb66397498e1e4daa689c6f4e6de00b",
  "pop-c38-formal-runtime.mjs": "134c8f38baa05e1607362fcf28170a64f4c176e65a1c44e855e528c3971dd8d3",
  "pop-campus-vocational-runtime.mjs": "393c3fbbf82dfaa5eba7a9364cf370afffc64a395ce2288b080a896719dab846",
  "pop-catalog-demand-runtime.mjs": "1fe5cdbfc837015688ed7596e39cda54760de912a34cbf0abc1be3bb561f8c63",
  "pop-catalog-staffing-runtime.mjs": "4b27037c729d6e0e8004ea8089eecd1b8ed90a4da76ef9ef0c12e3de83431e18",
  "pop-compact-simulation-admission-pilot-runtime.mjs": "0f8b2db1d79c08ed9bb7851916aaa9cff3f9e36551a4abc4e090ed2bf379c3bb",
  "pop-formal-append-scene-runtime.mjs": "2486bbb8933ce312313adafb2d7bcfc4b6c0b1305c3403f19dbe588ad926eb6c",
  "pop-formal-bulk-scheduler-pilot-runtime.mjs": "ec3529aef9147141329eeba8aa8416261515f007e90592d2d72b46ff2e18db49",
  "pop-formal-current-activity-owner-runtime.mjs": "cecb9b43227ccfb7d2d79af70e3fd6cd993efb278e55567d2096a5f9744baa63",
  "pop-formal-current-activity-private.mjs": "163d4a829a8ed0465da3a5e0891ef8917256a1cb12162f00b6c8ba65c38b4453",
  "pop-formal-current-activity-scene-readout-runtime.mjs": "5384f46f7c1e33dfe539657a8944bb1b9ffdfcaa7006a28ee24eff19e2234386",
  "pop-formal-economic-pressure-runtime.mjs": "40d1a855b075cc69a3dea1947f65f6ed587dbf81a262999270ff8e1f940cb29b",
  "pop-formal-entry-employer-runtime.mjs": "c4f3a5457f0837dfec0ab70f12330d2894d927fac87995b1831ff083358fb9ba",
  "pop-formal-generated-runtime.mjs": "9e3d465bee577c852747a48f0b8fa8444d8ed6d6c2d12ec8ddacf020a9ae7352",
  "pop-formal-income-runtime.mjs": "8bdd5abe82799f453d1673c47d85a3a9799bd8a5473f966fb83a2274e4af4190",
  "pop-formal-initial-simulation-runtime.mjs": "fcd141a0ecdd979f250f8b11cf793ce9f68b2424cd6a3793ade5710e4d4b7970",
  "pop-formal-legacy-runtime.mjs": "c7cddd06ab523da80429735d64ca85be6ac44afec9909976956fe95ca3f1d918",
  "pop-formal-local-scene-runtime.mjs": "4f87d45db7478d40ff63fdd1a98f37b870fe8a1e736cdd94b0cebdbf92fa67b2",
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
  "worker.js": "6d8e388e286c2f1d1a5c85bd997915d9d8b7638e82cd9324f40f014277aaa8f1",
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
const target='pop-formal-local-scene-runtime.mjs',candidateTarget='568f2bc297ed72c471f320a2c0914d1baf818746b04bda90efb41f13267e414a';
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
function parts(raw){
 if(typeof raw!=='string')throw Error('typed source required');const nl=raw.indexOf('\r\n'),boundary=raw.slice(0,nl),sep='\r\n'+boundary,all=new Map();if(nl<=2||nl>72||!/^--[A-Za-z0-9'()+_,.\/:=?-]+$/.test(boundary))throw Error('MIME boundary');
 let i=0;for(;;){if(!raw.startsWith(boundary,i))throw Error('delimiter');const a=i+boundary.length;if(raw.slice(a,a+2)==='--'){if(!['','\r\n'].includes(raw.slice(a+2)))throw Error('trailer');break}if(raw.slice(a,a+2)!=='\r\n')throw Error('prefix');const h=raw.indexOf('\r\n\r\n',a+2),start=h+4,end=raw.indexOf(sep,start),head=raw.slice(a+2,h),m=/^Content-Disposition: form-data; name="([A-Za-z0-9._-]+)"; filename="([A-Za-z0-9._-]+)"\r\nContent-Type: application\/javascript\+module$/.exec(head);if(!m||m[1]!==m[2]||all.has(m[1])||h<a+2||end<start)throw Error('typed MIME header');all.set(m[1],{start,end,head,body:raw.slice(start,end)});i=end+2}
 return all;
}
function assert(p,digests){if(p.size!==72||Object.keys(digests).length!==72||Object.entries(digests).some(([n,h])=>!p.has(n)||sha(p.get(n).body)!==h))throw Error('exact R1247 module manifest mismatch')}
const splice=(raw,x,value)=>raw.slice(0,x.start)+value+raw.slice(x.end);
export function composeR1247OwnViewportDiagnosticSource(raw){
 if(typeof raw!=='string'||sha(raw)!==canonicalSourceSha)throw Error('exact R1247 canonical typed source required');const p=parts(raw);assert(p,originalDigests);
 const original=p.get(target),r=composeR1245FormalViewportGateDiagnostic(original.body);if(sha(r.candidate)!==candidateTarget||r.restore(r.candidate)!==original.body)throw Error('diagnostic module inverse');
 const candidate=splice(raw,original,r.candidate),q=parts(candidate);assert(q,{...originalDigests,[target]:candidateTarget});
 if([...p].some(([n,v])=>v.head!==q.get(n).head||n!==target&&v.body!==q.get(n).body))throw Error('non-target body or MIME header changed');
 const expected=sha(candidate),restore=other=>{if(sha(other)!==expected)throw Error('exact candidate required');const ps=parts(other),old=splice(other,ps.get(target),r.restore(ps.get(target).body));if(old!==raw)throw Error('complete inverse');return old};
 if(restore(candidate)!==raw)throw Error('complete inverse');
 return Object.freeze({candidate,restore,proof:Object.freeze({version:r1247Version,original:canonicalSourceSha,candidate:expected,originalModule:originalDigests[target],candidateModule:candidateTarget,modules:72,unaffectedOriginalModules:71,originalHeadersUnchanged:true,exactInverse:true,sourceOnly:true,officialQa:false,scopeExpanded:false,privateOwnerUnchanged:true})});
}
