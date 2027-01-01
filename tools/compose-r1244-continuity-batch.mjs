// Static composition only: independent original-owner callback results are
// validated by the existing #2347 composer; no runtime/deployment/data API.
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {composeR1244ReleaseBatch,r1244BatchPins} from './compose-r1244-release-batch.mjs';
const parentManifest=Object.freeze({"world63-manufacturing-lot-cost-owner-read.mjs":"d1e009083670895dd178e628a8570231f04a94c4d8faa4c673eb71a0cf8b948a","world63-vehicle-water-map-shared.mjs":"34c1f055b2a40fce55c7ef2936a298aa1d7cbc55750574f08d9be5b29cb94fcc","pop-campus-vocational-runtime.mjs":"393c3fbbf82dfaa5eba7a9364cf370afffc64a395ce2288b080a896719dab846","pop-catalog-staffing-runtime.mjs":"4b27037c729d6e0e8004ea8089eecd1b8ed90a4da76ef9ef0c12e3de83431e18","pop-formal-current-activity-private.mjs":"163d4a829a8ed0465da3a5e0891ef8917256a1cb12162f00b6c8ba65c38b4453","pop-retail-pilot-runtime.mjs":"a4c8573b14d28a111c6cd7c5847a6b611aad1836ba92f2a723cdfb29f8054c6a","world63-address-inventory-control.mjs":"326a50b37df5eb2a5bf64999a736ef9082a934cabb60e19477a50d97b292265e","world63-address-inventory-owner-core.mjs":"af60cf0efc1ebda20385d03cf7164598f630cda1ee3430fbaba305c6f41ca3f1","world63-initial-housing-runtime.mjs":"ed625dbe4eaacf6dec33c090948a3b7df226eb370594c57e0e334d50228d8fcb","world63-residential-inventory-manifest.mjs":"91a9962dc4e43dc8171bd95aad4977d9e9ecdd0fd4a52118b89108fce1c4799c","xlrt-qa-formal-write-gate.mjs":"92d83bc68a2dc7f0aef42d642271355fe0e6d960abdc4fa354d3ae467a7d0064","pop-formal-append-scene-runtime.mjs":"2486bbb8933ce312313adafb2d7bcfc4b6c0b1305c3403f19dbe588ad926eb6c","worker.js":"0626fefd18b23b17484be030c736afad901048e82f0e99ac75c563ed01b42580","world63-map296-entry.mjs":"d9a3cd783709b0377ac32d9d82c85f355b3efd6c67639fcbbd297a9cfa1139dd","world63-pop-approved-national-jobset.mjs":"04abe67f8a998e3f92a1f1ac0d446a7a8ca2f3db3c7aee61777b9975e4dc4eed","world63-pop-first-continuous-national-plan.mjs":"44e70c08fe2af72c18f6152025e28462939871682bea7a9534357b90f3c6dcba","world63-pop-national-historical-clock-fence.mjs":"118b90763187a89bfb3b254808df21f100366ce68e88ae2ba169b77f3b5c3fc3","pop-formal-world-catchup-runtime.mjs":"fd4ab91bf8a3f81c55f2e4f12382a40e3ab9706b5f7043967de3f4f72b76b775","world63-address-inventory-current-frame.mjs":"48115f45eac9aed939ec2653f5a8c99385b7c1d1dea22867cd8acc6b62438252","xlrt-qa-formal-proof.mjs":"2f2e0cf3a3ab51443955707c6c28100891e779108f2c64003a6b83790614f0b6","world63-owner-rural-rights-runtime.mjs":"b6088703e897500a8cfb9b1ec36b56a2e21da5e63b40fd161eeb8038ed57fd9a","world63-pop-national-continuous-owner-host.mjs":"bbf7d68ec8761323518e64902a730ba64b53f2337e3184e01d70c54b1f1514da","world63-residential-inventory-preflight-core.mjs":"b8c3167050eca22ca3ceaf6d8e0c8a0cae3f4a5466ace156314cdeb00e2f5fc2","xlrt-observed-access.mjs":"e753c31ccda1fc2903f620e531de10148d011c52d73b75eb12cbcb7505ca7f29","pop-formal-workforce-capacity-runtime.mjs":"ee24bbd82bab70b391d5f843ba703dc47c1e4904c77d0912b55037e7088801aa","pop-formal-economic-pressure-runtime.mjs":"40d1a855b075cc69a3dea1947f65f6ed587dbf81a262999270ff8e1f940cb29b","formal-household-economy.mjs":"a8661ac830fca47b806710d0b14f12779f106c72faa8248115b8e348ee55d244","pop-catalog-demand-runtime.mjs":"1fe5cdbfc837015688ed7596e39cda54760de912a34cbf0abc1be3bb561f8c63","pop-formal-physical-worksites-runtime.mjs":"c25d568ccf094abef4e88801be43beaef20c3c566d31515f175e8f5f5cb73660","pop-service-pilot-runtime.mjs":"88bc6e6c07bc6c5afa6d6a52b84b5b336f4ec60d924560a372b1d4000aa0e02d","vehicle-parking-runtime.mjs":"651649fe98336be5f6d1fb426c64adb7973b8f9d85644098711dce681a25bc1a","world63-map296-runtime.mjs":"ceb91870b7d725ca3e505c230659f8211978264e2b71d0fbfaa4a228c946009d","national-opening-r2-reader.mjs":"6964c392a21d434454506e9a48961b11ebae879713bc193c3655d6e99aa3c62e","world63-pop-frozen-continuation-preflight.mjs":"2e69e7278351a32f1c2225a27194a6f73987f9239eb956aee70a65a0ae213478","pop-formal-population-review-inspection-runtime.mjs":"2762b0daa21857ddf988cb50697d4b63ffc04cf110886ec22bb8f926d83fb3ad","world63-rural-rights-extension-data.mjs":"54216e6b7ac79dc1b1deca50da6a33590e4960205a0156ef0d8b73d802d11cca","pop-formal-current-activity-scene-readout-runtime.mjs":"5384f46f7c1e33dfe539657a8944bb1b9ffdfcaa7006a28ee24eff19e2234386","pop-formal-legacy-runtime.mjs":"c7cddd06ab523da80429735d64ca85be6ac44afec9909976956fe95ca3f1d918","pop-formal-local-scene-runtime.mjs":"b9f1594e29a85f1250cc05cbc19d861c6fd66d14dcfe1ed52b79259768c7b395","world63-history-mobility-owner-read.mjs":"aa1d2eb0109b4700888f8f7b1b6bb050c377d537506e381623c844d2c1322ee3","world63-pop-post-pilot-remaining-plan.mjs":"9bbe5b889c57a06002bc2ef40d6e13ddea73b888d2e10435b0a731dfb60995d3","world63-reviewed-park-handoff.mjs":"3b82db957b13af72142a01cddef290fd0bbb06b8f74fae9804123d894fd47510","world63-rural-rights-catalogue-data.mjs":"f64df535bed8d906aa0a7839c489f8824b70a826f5eea1c018bdbd2c2f5a98b6","xlrt-npc-static-reverify-owner.mjs":"960a4dcb6841e8a767d2b0a363eb214ccb893352ecc016853d44cebf9ad43f8c","pop-formal-initial-simulation-runtime.mjs":"fcd141a0ecdd979f250f8b11cf793ce9f68b2424cd6a3793ade5710e4d4b7970","pop-formal-motion-encounter-runtime.mjs":"cc510c9380202d7c427d90457927dede2185c70f4dbc49d3180b508525c40c1b","pop-formal-national-activity-owner-runtime.mjs":"5e68ea8e48e57e2651d411a2dfcb413a1dfaafb5fb1bf822d80ff7ddc96e2c6e","pop-pilot-runtime.mjs":"82b46042f445bd91e19b715b8090a9acb5fc88016063e537d47ff19d3dde57a4","public-services-runtime.mjs":"6f5e3e4304ef53b38dd743de7cc810897868a056b0fc9c3c9fc23c5a7e9843e4","world63-pop-first-pilot-completion-read.mjs":"6644ab522623390b2e78f4211df6c24d33420cf51c14780d8e43a6334b6126c9","xlrt-observed-stream.mjs":"c5ef3fcdc89f610a61d8a8007a1562a8f4c74e0f98cf5c58f06c06633a3eb786","current-household-coverage-reader.mjs":"f47f680ede60a3b05a00b718f007a058cbb6400bed6dc8e07516449eb505eb19","pop-formal-current-activity-owner-runtime.mjs":"5098abc8db9eb8680cfc7492f8ea5f44ddfa427750e76e5bee80a03055f50ed7","rescue-depot-bays-runtime.mjs":"e4c50765ba2120abed0fc952b2285ca7ec9eb2ce05c95412030c2823076df412","world63-address-inventory-runtime.mjs":"0c4c81702f07e809126448f2b32cddb8f06e5b50e996943720aaf9401e99c68f","world63-pop-historical-national-due-directory.mjs":"df0dbb30fc89c52c2af517afeed866dd475059c896bc8688ba964161e97a5b44","pop-compact-simulation-admission-pilot-runtime.mjs":"0f8b2db1d79c08ed9bb7851916aaa9cff3f9e36551a4abc4e090ed2bf379c3bb","pop-formal-income-runtime.mjs":"8bdd5abe82799f453d1673c47d85a3a9799bd8a5473f966fb83a2274e4af4190","world63-farm-cost-owner-read.mjs":"8ff570751a4d48284e0677a673976cf6be08ad3a7d092bffd185f1a050c01c99","world63-statistics-runtime.mjs":"5e7d60aac5a957d399ced2612570feb89b66e52e88726afeccd4d7453295a34e","xlrt-observed-host.mjs":"518bd0b915e5e5ef5bc6ce6332731aa28455aee77246dd9d4abddb696dcc91d8","xlrt-observed-protocol.mjs":"a999cc1b9b035565144661cb38add90c973d9a9289548228925dc13b8f321d01","pop-formal-generated-runtime.mjs":"9e3d465bee577c852747a48f0b8fa8444d8ed6d6c2d12ec8ddacf020a9ae7352","pop-formal-national-activation-private.mjs":"7ebdec7b15682ad9608fa3009d4b93eacc225fec01808cb4af43b037b366f61d","pop-lifecycle-pilot-runtime.mjs":"c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035","pop-named-market-runtime.mjs":"f4305db56e8bb4fb24de853cacfa1e39bd7a821783b2ea3a680e8b56866b126d","pop-c38-formal-runtime.mjs":"134c8f38baa05e1607362fcf28170a64f4c176e65a1c44e855e528c3971dd8d3","pop-formal-bulk-scheduler-pilot-runtime.mjs":"ec3529aef9147141329eeba8aa8416261515f007e90592d2d72b46ff2e18db49","pop-formal-entry-employer-runtime.mjs":"c4f3a5457f0837dfec0ab70f12330d2894d927fac87995b1831ff083358fb9ba","pop-formal-national-600k-runtime.mjs":"77f7e7640cbdb1aebd57bcb2affd46d5885e577feff19b0eb90ce0176e753173","pop-national-runtime.mjs":"6663b6b5e64decc2c7ab77ef7cad4ee9fe2447a06e9b621c3598969deb5d108f"});
const proof={
  "modern": {
    "sourceOnly": true,
    "module": "world63-map296-entry.mjs",
    "parent": "d9a3cd783709b0377ac32d9d82c85f355b3efd6c67639fcbbd297a9cfa1139dd",
    "candidate": "42856b1fa59448b4091d257b6921a95e27e05881b13b2c6cc917e32f3bc0b414",
    "assets": [
      {
        "name": "city2d-traffic.js",
        "parent": "998f52f0d9fb7e3dedc2d539b0b4cc14ed194f0dc6b102ef0786e7fe96794c02",
        "candidate": "c0995d486573e64e4f169438812aff89321e63db914a16f86e05f33162bb2380",
        "gzip": "df9823eba76ac72308ee860193811f4306c90e04bebe760057bdec7fff0e154b"
      },
      {
        "name": "city2d-npc-street-mobility.js",
        "parent": "dc12f170b18c146522760c20c0784b26582aae82eb8c7a0b8a88a9665ede33d2",
        "candidate": "526b282d25f86e0f1e071adb3f036e89b2f75bf24146b60d1ccdc15fca9469df",
        "gzip": "277dc7993b1652aa3617f1b28cd3e9d245ca09e6f82a144450057c6ccfccfbc9"
      },
      {
        "name": "city2d-ambient-motion.js",
        "parent": "3ced8fdaa3c51772d5412a122b4983b99358cdaf4197c2c6ebbf8ccb4fd75560",
        "candidate": "dca5c275fe6c2ad8eaec273c58c094d85ffb962eb6bbb604c6e2f76961214455",
        "gzip": "ef8c4da475c9400a98cd87ff6c34b29463500ce1849a5c83638cef9d4bf4ff04"
      },
      {
        "name": "city2d.js",
        "parent": "a7a371ce762ce2be44243d7f904cf58786dcda70ed63fe89fae4fd2108477c4a",
        "candidate": "b041820631a7edf2859305d0a13ef52825c2b059c0740ea7541ff5242ee629eb",
        "gzip": "270e96cb0c22574179d0897246d87b2de45b60d1cfffe762b62eea07e9e32e85"
      },
      {
        "name": "city2d-rebuild-session.js",
        "parent": "bd3e269049b283e5870a2c5be116ecf204f206037d3eb7571c81280eb81b3570",
        "candidate": "11c2c27af4b9287f4ac0c84d355c460b3e7291a5d60c92c3d978047edd3bd019",
        "gzip": "42978b370ba93e1c30e78948d28a644cce3c322292ed9aaf0dfce311dc034b93"
      },
      {
        "name": "city2d-rebuild-game.js",
        "parent": "07c0121fde8f7c678bcf2b5a7e4e04c82b50dc9ab8e0dc9d40363a3e634c1a55",
        "candidate": "74276f1141e49e97ff460793c6c2b627a756a0b77eb431fee56ef2085b026cbf",
        "gzip": "094a86707aa341386fa86d37e283576982b1980b423b4e2f869fc6d12b2ef786"
      }
    ],
    "exactInverse": true
  },
  "html": {
    "name": "open-world.html",
    "parent": "ef305087cd81fe45158516669f07e5d2ec8fbd72b5efdc245a8d7f94f6917ff4",
    "candidate": "d1ae53ce991bdcde6c592fccce5009b8991cb244d7cd064d91f474bd137ef94b",
    "gzip": "497dcc3c78e749e21407fa20fe504d1f12237f8183e1c476ebc4b521adbf6613",
    "exactInverse": true
  },
  "roster": {
    "matches": 1,
    "header": "Content-Disposition: form-data; name=\"world63-map296-runtime.mjs\"; filename=\"world63-map296-runtime.mjs\"",
    "partCount": 71,
    "moduleBytes": 2212126,
    "oldSHA": "ceb91870b7d725ca3e505c230659f8211978264e2b71d0fbfaa4a228c946009d",
    "newSHA": "bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562",
    "inverse": true,
    "oldModuleMatch": 1
  }
};
const modern='world63-map296-entry.mjs',worker='worker.js',rosterModule='world63-map296-runtime.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const require=(ok,msg)=>{if(!ok)throw Error('R1244 continuity batch: '+msg)};
function parse(raw){require(typeof raw==='string','multipart source');const n=raw.indexOf('\r\n'),b=raw.slice(0,n),sep='\r\n'+b,parts=new Map();require(n>2&&n<=72&&/^--[A-Za-z0-9'()+_,.\\/:=?-]+$/.test(b),'multipart boundary');let offset=0;while(true){require(raw.startsWith(b,offset),'delimiter');const a=offset+b.length;if(raw.slice(a,a+2)==='--'){require(['','\r\n'].includes(raw.slice(a+2)),'trailer');break}require(raw.slice(a,a+2)==='\r\n','prefix');const h=raw.indexOf('\r\n\r\n',a);require(h>=0&&h-a<=8192,'bounded header');const start=h+4,end=raw.indexOf(sep,start),headers=raw.slice(a,h),name=headers.match(/^Content-Disposition: form-data; name="([^"]+)"(?:; filename="([^"]+)")?\r?$/m);require(h>=0&&end>=start&&name&&!parts.has(name[1]),'part');if([modern,worker,rosterModule].includes(name[1]))require(name[1]===name[2]&&/^Content-Type: application\/javascript\+module\r?$/m.test(headers),'module MIME');parts.set(name[1],{start,end,body:raw.slice(start,end)});offset=end+2}return parts}
function swap(s,x,y){const i=s.indexOf(x);require(x&&i>=0&&s.indexOf(x,i+x.length)<0,'literal anchor');return s.slice(0,i)+y+s.slice(i+x.length)}
function slot(s,name){const key='"/'+name+'":"';require(s.split(key).length===2,'slot '+name);const start=s.indexOf(key)+key.length,end=s.indexOf('"',start),packed=s.slice(start,end),bytes=Buffer.from(packed,'base64');require(bytes.toString('base64')===packed&&packed.startsWith('H4sIA'),'canonical gzip '+name);const raw=gunzipSync(bytes,{maxOutputLength:2*1024*1024}),text=raw.toString('utf8');require(Buffer.from(text,'utf8').equals(raw),'UTF8');return {packed,text}}
function replace(raw,parts,values){let next=raw;for(const [name,v]of [...values].sort((a,b)=>parts.get(b[0]).start-parts.get(a[0]).start)){const p=parts.get(name);next=next.slice(0,p.start)+v+next.slice(p.end)}return next}
export function composeR1244ContinuityBatch(raw,{modern:makeModern,statistics,composeLanding,landingEdges,composeRoster}={}){
 require([makeModern,statistics,composeLanding,landingEdges,composeRoster].every(x=>typeof x==='function'),'pinned callbacks');const original=parse(raw);require(original.size===71&&Object.keys(parentManifest).length===71,'original module count');for(const [name,pin]of Object.entries(parentManifest))require(original.has(name)&&sha(original.get(name).body)===pin,'exact original module '+name);for(const n of ['city2d-rebuild-session.js','city2d-rebuild-game.js']){const k='"/'+n+'":"',i=raw.indexOf(k);require(i>=0&&raw.indexOf(k,i+k.length)<0,'global modern owner slot '+n)}
 const base=composeR1244ReleaseBatch(raw,{modern:makeModern,statistics});require(base.proof.sourceOnly&&base.rollback(base.content)===raw,'base inverse');const stage=parse(base.content),out=new Map();let m=original.get(modern).body,w=original.get(worker).body;
 require(sha(m)===proof.modern.parent&&sha(w)===r1244BatchPins.modules[worker],'owner pins');
 for(const asset of proof.modern.assets){const name=asset.name,old=slot(original.get(modern).body,name);require(sha(old.text)===asset.parent,'asset parent');let candidate;
 if(name==='city2d-rebuild-session.js'||name==='city2d-rebuild-game.js'){candidate=composeLanding(name,old.text);require(slot(stage.get(modern).body,name).text===old.text,'unexpected overlapping base');}
 else {candidate=slot(stage.get(modern).body,name).text;if(name==='city2d.js'){const exact=composeLanding(name,old.text);require(exact!==old.text,'independent landing source');for(const [a,b]of landingEdges(name))candidate=swap(candidate,a,b);}}
 require(sha(candidate)===asset.candidate,'combined asset '+name);const packed=gzipSync(Buffer.from(candidate,'utf8'),{level:6});require(sha(packed)===asset.gzip,'candidate gzip '+name);m=swap(m,old.packed,packed.toString('base64'))}
 require(sha(m)===proof.modern.candidate,'combined modern owner');out.set(modern,m);
 const oldHtml=slot(w,proof.html.name);require(sha(oldHtml.text)===proof.html.parent,'HTML parent');require(composeLanding(proof.html.name,oldHtml.text)!==oldHtml.text,'independent HTML landing');let html=slot(stage.get(worker).body,proof.html.name).text;
 const edge='-current-activity-scene-v1-seal-stable-v2-ambient-bus-pace-v1-shared-door-v1"';html=swap(html,edge,edge.slice(0,-1)+'-ordinary-link-landing-map-retry-v1"');require(sha(html)===proof.html.candidate,'combined HTML');const zip=gzipSync(Buffer.from(html,'utf8'),{level:6});require(sha(zip)===proof.html.gzip,'HTML gzip');w=swap(w,oldHtml.packed,zip.toString('base64'));out.set(worker,w);
 const roster=original.get(rosterModule).body;require(sha(roster)===proof.roster.oldSHA,'roster parent');const newRoster=composeRoster(roster);require(sha(newRoster)===proof.roster.newSHA,'roster candidate');out.set(rosterModule,newRoster);const stats='world63-statistics-runtime.mjs';out.set(stats,stage.get(stats).body);
 const result=replace(raw,original,out),after=parse(result);require(after.size===71,'candidate module count');for(const [name,p]of original)require(after.get(name).body===(out.get(name)??p.body),'unrelated module changed');const pin=sha(result);const rollback=s=>{require(sha(s)===pin,'candidate changed');const restored=replace(s,parse(s),new Map([...out.keys()].map(n=>[n,original.get(n).body])));require(restored===raw,'exact multipart inverse');return restored};require(rollback(result)===raw,'rollback');return {content:result,rollback,proof:{sourceOnly:true,officialQa:false,releaseAuthorized:false,parts:71,changedModules:[...out.keys()],exactInverse:true}};
}
