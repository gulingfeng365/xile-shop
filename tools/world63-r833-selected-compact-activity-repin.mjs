// Read-only exact R833 repin of #1304. Reuse the original three-module composer.
import {createHash} from 'node:crypto';
import {composeCompactScene} from './world63-r832-selected-compact-activity.mjs';
export const R833_COMPACT_SCENE_PINS=Object.freeze({
  "before": {
    "pop-formal-local-scene-runtime.mjs": "93d27fe2ab0df784d4b4a70c5b7387a19bafe2c40cca000f77588c25c21c379f",
    "pop-formal-national-activity-owner-runtime.mjs": "f14c41760cb7277afd8b8829fc72900cacdc2e0b30a79d48a7946637d390f813",
    "worker.js": "0d2f79b637b2896d848279dec72312b1b1c717485af8cc8128a2531d8f732e6e"
  },
  "after": {
    "pop-formal-local-scene-runtime.mjs": "ffe6f9765828f7090b7cbbe890af758e189f6557fe13e617f84ae77bc7b053e7",
    "pop-formal-national-activity-owner-runtime.mjs": "07cdf4ee4a4809c2908462b14f90af845555c65007847d35aec74b26822653eb",
    "worker.js": "fbe3b44ddc8b804a6faf22181242b77a1c8c5fa756469b02299d29f6d9aaab30"
  },
  "assets": [
    {
      "name": "/city2d-formal-local-scene-overlay.js",
      "parent": "2623a848425c4383ef1f1b62930d0616a41c8d44c27f35dff46be5d4a10b1972",
      "candidate": "3533ca10832e0ca38d5c99af3f1f986ef92fdbf0cf6b1984c56bce711d6b0044"
    },
    {
      "name": "/city2d.js",
      "parent": "bad0f14c39f733ee3bf53f3966baeaea5a03a4d192a0e2293076bd8e16de95a4",
      "candidate": "60371d835bfad7a54497bf72e67e3f4000f3d4324834a11b996b45a8e12cd520"
    },
    {
      "name": "/open-world.html",
      "parent": "d500c62d40bc2e5da97ed96f566c7e0b37034b6c3bc41fe3dea5e3ee06056b06",
      "candidate": "2076c24443639530596b250237a4a9859525552278989e890ae087ae22acd4cd"
    }
  ],
  "staticRevision": "664c1cef3a3f7143d549a76ad07591af74c6f74e8beb21bb02e49d61678252e6",
  "allParentModuleHashes": {
    "pop-formal-national-activity-owner-runtime.mjs": "f14c41760cb7277afd8b8829fc72900cacdc2e0b30a79d48a7946637d390f813",
    "public-services-runtime.mjs": "a677da67f78877e55e8f7fb2d1dd0c564ef7200dd56b26e5845b668f00b0e442",
    "world63-initial-housing-runtime.mjs": "a2a257f1cc127e025b15efcf83b19cda7f074ad1a8817e342308f6700d8dfca3",
    "world63-owner-rural-rights-runtime.mjs": "b6088703e897500a8cfb9b1ec36b56a2e21da5e63b40fd161eeb8038ed57fd9a",
    "pop-formal-append-scene-runtime.mjs": "2486bbb8933ce312313adafb2d7bcfc4b6c0b1305c3403f19dbe588ad926eb6c",
    "pop-formal-income-runtime.mjs": "2d951230dd4773b13d72d01c7e31427d89391778dff46a6f37ff98e10f45f956",
    "pop-formal-motion-encounter-runtime.mjs": "770e7464d54a6b35817dc7015464609f2c65cdb4ea65d97b8c2ffad7d5d93106",
    "formal-household-economy.mjs": "987ac33203a36c4f565040280ae9eb808f8a3ec94fe782f0b74853d6679b768b",
    "pop-compact-simulation-admission-pilot-runtime.mjs": "0f8b2db1d79c08ed9bb7851916aaa9cff3f9e36551a4abc4e090ed2bf379c3bb",
    "pop-formal-bulk-scheduler-pilot-runtime.mjs": "ec3529aef9147141329eeba8aa8416261515f007e90592d2d72b46ff2e18db49",
    "pop-formal-entry-employer-runtime.mjs": "9103b67debf3830d9053b099c8b1582501c9d960166585f2e79876d60e8ce90e",
    "pop-formal-initial-simulation-runtime.mjs": "fcd141a0ecdd979f250f8b11cf793ce9f68b2424cd6a3793ade5710e4d4b7970",
    "pop-formal-physical-worksites-runtime.mjs": "402533e10652f9c0290ae821f8cb4fc77b46ebf3e6a95a909ca0ea8034b84882",
    "pop-formal-workforce-capacity-runtime.mjs": "c6daf503c7803eadc0cc17f6cc389a0752951da18a9de429031b920bff38e101",
    "worker.js": "0d2f79b637b2896d848279dec72312b1b1c717485af8cc8128a2531d8f732e6e",
    "pop-national-runtime.mjs": "6663b6b5e64decc2c7ab77ef7cad4ee9fe2447a06e9b621c3598969deb5d108f",
    "rescue-depot-bays-runtime.mjs": "c86f8cfa650efe78c62211f8003bc14c48d42bd7288c2654bfe5dbd55b54bdb5",
    "pop-formal-economic-pressure-runtime.mjs": "40d1a855b075cc69a3dea1947f65f6ed587dbf81a262999270ff8e1f940cb29b",
    "pop-formal-local-scene-runtime.mjs": "93d27fe2ab0df784d4b4a70c5b7387a19bafe2c40cca000f77588c25c21c379f",
    "pop-formal-national-600k-runtime.mjs": "77f7e7640cbdb1aebd57bcb2affd46d5885e577feff19b0eb90ce0176e753173",
    "pop-formal-world-catchup-runtime.mjs": "fd4ab91bf8a3f81c55f2e4f12382a40e3ab9706b5f7043967de3f4f72b76b775",
    "pop-lifecycle-pilot-runtime.mjs": "c74c373a3909955635659e242eb1e3794d31e7b5c725e42ee78a0c1c8fdfb035",
    "pop-named-market-runtime.mjs": "0e01ddb3c339b3974d2b05589659b70c2894adb5491679a9697738874f2197b4",
    "vehicle-parking-runtime.mjs": "44eea4d22f30aa21095c68c49263f409ef3dd3e88541313b459ef1996bf524c9",
    "world63-statistics-runtime.mjs": "9419b30b003cab7a0b4a54b5900c8b7a1c0a501931fcc7bf6eb1be81c51a50af",
    "pop-service-pilot-runtime.mjs": "4818873e368021e40baf370934f36c59a70a49cec95c24ad32543f22a0cf6b4d",
    "pop-catalog-staffing-runtime.mjs": "4b27037c729d6e0e8004ea8089eecd1b8ed90a4da76ef9ef0c12e3de83431e18",
    "pop-formal-generated-runtime.mjs": "9e3d465bee577c852747a48f0b8fa8444d8ed6d6c2d12ec8ddacf020a9ae7352",
    "pop-formal-legacy-runtime.mjs": "c7cddd06ab523da80429735d64ca85be6ac44afec9909976956fe95ca3f1d918",
    "pop-formal-population-review-inspection-runtime.mjs": "2762b0daa21857ddf988cb50697d4b63ffc04cf110886ec22bb8f926d83fb3ad",
    "pop-retail-pilot-runtime.mjs": "f317f47a10df5b6bb42f2e844ccc63c85b6102689635f36c213926beb101173f",
    "world63-rural-rights-extension-data.mjs": "54216e6b7ac79dc1b1deca50da6a33590e4960205a0156ef0d8b73d802d11cca",
    "world63-rural-rights-catalogue-data.mjs": "f64df535bed8d906aa0a7839c489f8824b70a826f5eea1c018bdbd2c2f5a98b6",
    "pop-campus-vocational-runtime.mjs": "a87f4db475c8d9cf8f0b22da0c58edf95f797d6cf9ffc29588f85d1dc9deaf5b",
    "pop-catalog-demand-runtime.mjs": "1fe5cdbfc837015688ed7596e39cda54760de912a34cbf0abc1be3bb561f8c63",
    "pop-pilot-runtime.mjs": "82b46042f445bd91e19b715b8090a9acb5fc88016063e537d47ff19d3dde57a4",
    "pop-c38-formal-runtime.mjs": "134c8f38baa05e1607362fcf28170a64f4c176e65a1c44e855e528c3971dd8d3"
  }
});
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
const extractAssets=s=>Object.fromEntries([...s.matchAll(/"([^"]+)":"(H4sI[A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
export async function composeR833CompactScene(modules,options={}){
 const p=R833_COMPACT_SCENE_PINS,expectedNames=Object.keys(p.allParentModuleHashes).sort();
 if(JSON.stringify(Object.keys(modules).sort())!==JSON.stringify(expectedNames)||expectedNames.some(n=>sha(modules[n])!==p.allParentModuleHashes[n]))throw Error('R833 exact parent module set/hash mismatch');
 const sceneName='pop-formal-local-scene-runtime.mjs',mainName='worker.js',assetExpected=Object.fromEntries(p.assets.map(a=>[a.name,a.parent]));
 const beforeScene=modules[sceneName],beforePrefix=beforeScene.slice(0,beforeScene.indexOf('async function a6(t,e,o,n,appendScene,refreshAuthority){'));
 if(!beforePrefix.includes(p.staticRevision))throw Error('R833 static map revision missing');
 const result=await composeCompactScene(modules,{...options,expected:p.before,assetExpected});
 if(result.modules[sceneName].slice(0,result.modules[sceneName].indexOf('const __g10CompactActivityUnknown=')).trimEnd()!==beforePrefix.trimEnd())throw Error('R833 static prefix changed');
 if(result.proof.after[sceneName]!==p.after[sceneName]||result.proof.after['pop-formal-national-activity-owner-runtime.mjs']!==p.after['pop-formal-national-activity-owner-runtime.mjs']||JSON.stringify(result.proof.assets)!==JSON.stringify(p.assets))throw Error('R833 raw output pin mismatch');
 if(expectedNames.filter(n=>!Object.hasOwn(p.after,n)).some(n=>result.modules[n]!==modules[n]))throw Error('Untouched module change');
 const a=extractAssets(modules[mainName]),b=extractAssets(result.modules[mainName]);
 const changed=Object.keys(a).filter(n=>a[n]!==b[n]).sort();
 if(Object.keys(a).length!==266||Object.keys(b).length!==266||JSON.stringify(changed)!==JSON.stringify(p.assets.map(a=>a.name).sort()))throw Error('R833 untouched packed asset change');
 // CF CompressionStream output pin. A different native gzip encoder can
 // legitimately give a new main hash; do not accept it for this exact release.
 if(result.proof.after[mainName]!==p.after[mainName])throw Error('R833 CF-compressed main mismatch; fresh explicit output proof required');
 return {...result,proof:{...result.proof,staticRevision:p.staticRevision,staticPrefixExact:true,modules:37,otherModulesUnchanged:34,assetsTotal:266,otherPackedAssetsUnchanged:263}};
}
