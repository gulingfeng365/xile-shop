import {composeAnonymousSceneR871} from './compose-scene.mjs';
import {composeAnonymousCityAssets} from './compose-city.mjs';
const expected={
  "active": [
    {
      "version_id": "bbe918fb-1b73-4ff4-9b4d-f2570030aebf",
      "percentage": 100
    }
  ],
  "oldMain": "67355f6939fc4ffec9c987d17923c115cf5d5b98af25d05822d95aad1328c20e",
  "newMain": "62ce1c8723828938a606536e20c11fdea94cb471a356e81184090a686d631e69",
  "oldScene": "ffe6f9765828f7090b7cbbe890af758e189f6557fe13e617f84ae77bc7b053e7",
  "newScene": "81b5e2266f1565049e275fdc41b0c36f768801e06cb2734bf8c7b8f9176fb1d1",
  "projector": "1e0d1630d1cf6cf222a7bfe7c551a35cb51d9adff18703c98b02c5945282c972",
  "oldAssets": [
    [
      "/city2d.js",
      "b54c6ca07680dc4b6e2a70400ae70bd341bfbbe99c769169f1a8cd4a6f5eb188"
    ],
    [
      "/open-world.html",
      "c18f79d199f85c510f9c987fc7077cbaea8d0c9487a8a261e1096017d742418a"
    ],
    [
      "/city2d-formal-local-scene-overlay.js",
      "3533ca10832e0ca38d5c99af3f1f986ef92fdbf0cf6b1984c56bce711d6b0044"
    ],
    [
      "/city2d-formal-local-scene-render.js",
      "d754859447f53992930b96cb53c69117e6f69ecc9212b7de163b656b2e818a4f"
    ],
    [
      "/city2d-society.js",
      "e7448d981dbb3c04a3b31f8fddfd4724fc9c20984b57fd6989de8371e00db647"
    ]
  ],
  "newAssets": [
    [
      "/city2d.js",
      "c615ba82f479bc20567f8a67331e7f0e7bb27ddc387f02cd5cef5e8ed7b4e1ed"
    ],
    [
      "/open-world.html",
      "c90ac0dc7e9db8511670437af288329541c05315bd1e0ac9c0cb36bd6b48e9fc"
    ],
    [
      "/city2d-formal-local-scene-overlay.js",
      "1dde961ae0895e37e826799214790fcf5e73f57ec15b6a2a19f10f214726e307"
    ],
    [
      "/city2d-formal-local-scene-render.js",
      "15c0dbd803cfc891ca5e89cc8c2f21ba23225dc0dd7319c960a990b5ff9558b9"
    ]
  ],
  "modules": 59,
  "bindings": 84,
  "unchangedModuleCount": 56,
  "assets": 271,
  "unchangedAssetCount": 267,
  "preservedSociety": "e7448d981dbb3c04a3b31f8fddfd4724fc9c20984b57fd6989de8371e00db647",
  "defaultOff": true,
  "productionWrites": 0
};
export async function composeAnonymousR874({parts,bindings,assets,active,sha,pack,candidate}){
 const main=parts.find(p=>p.name==='worker.js'),scene=parts.find(p=>p.name==='pop-formal-local-scene-runtime.mjs'),projectorName='anonymous-model-visual-projector.mjs';
 if(active!==expected.active[0].version_id||parts.length!==58||bindings.length!==84||new Set(bindings.map(b=>b.name)).size!==84||assets.size!==271||await sha(main.code)!==expected.oldMain||await sha(scene.code)!==expected.oldScene||parts.some(p=>p.name===projectorName)||bindings.some(b=>['WORLD63_ANONYMOUS_MODEL_CROWD','WORLD63_ANONYMOUS_MODEL_VISUAL_SCOPE','WORLD63_ANONYMOUS_MODEL_ALIAS_SECRET'].includes(b.name)))throw Error('exact R874 pins');
 for(const [p,h] of expected.oldAssets)if(await sha(assets.get(p))!==h)throw Error('asset baseline drift: '+p);
 const [city,shell,overlay,render]=expected.oldAssets.map(x=>x[0]);const {projector,overlayCode,renderCode}=candidate;
 if(await sha(projector)!==expected.projector)throw Error('projector drift');
 const {city:newCity,shell:newShell}=composeAnonymousCityAssets(assets.get(city),assets.get(shell));
 const nextAssets=new Map([[city,newCity],[shell,newShell],[overlay,overlayCode],[render,renderCode]]);
 for(const [p,h] of expected.newAssets)if(await sha(nextAssets.get(p))!==h)throw Error('candidate asset drift '+p);
 const nextScene=composeAnonymousSceneR871(scene.code);if(await sha(nextScene)!==expected.newScene)throw Error('candidate scene drift');
 let nextMain=main.code;for(const [path,s] of nextAssets){const entry=[...nextMain.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)].filter(x=>x[1]===path);if(entry.length!==1||nextMain.split(entry[0][2]).length!==2)throw Error('packed asset mismatch '+path);nextMain=nextMain.replace(entry[0][2],await pack(s))}
 if(await sha(nextMain)!==expected.newMain)throw Error('candidate packed main drift');
 return {defaultOff:true,parts:parts.map(p=>p.name===main.name?{...p,code:nextMain}:p.name===scene.name?{...p,code:nextScene}:p).concat({name:projectorName,code:projector}),bindings:bindings.slice(),proof:expected};
}
