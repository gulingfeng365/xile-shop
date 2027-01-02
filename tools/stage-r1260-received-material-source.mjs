import {createHash} from 'node:crypto';const h=s=>createHash('sha256').update(s).digest('hex');
export const r1260ReceivedMaterialPlans=Object.freeze([
  {
    "module": "worker.js",
    "originalSHA256": "d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b",
    "candidateSHA256": "04442ba7bd82f94728716e39625cd9c2c29030753eb81f7d89cccd14a3c3427d",
    "inverseSHA256": "d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b",
    "edits": [
      {
        "start": 2150541,
        "end": 2150595,
        "old": "function ut(e,t,n,formalBatch=false){Y(s0(t)&&Y7(t,n),",
        "replacement": "function ut(e,t,n,formalBatch=false){Y(s0(t)&&(n===_xlReceivedMaterialTokenR1260||e.firms.includes(n))&&Y7(t,n),",
        "originalSHA256": "e16564cb7d490e0142cbad19ae47b0d1700fc2f695a1ef78b18a882355a10d75",
        "replacementSHA256": "d28ec601fcaa3cc51bc4cda3fdcffb649da068968fd6180df93d14d80494fe38"
      },
      {
        "start": 2150659,
        "end": 2150698,
        "old": "if(n.delivered){const prior=t.material;",
        "replacement": "if(n===_xlReceivedMaterialTokenR1260){const prior=t.material;",
        "originalSHA256": "12af8e213c27f723e2c67ec6f7275282ce806be13287c1932fff5c3e790dc427",
        "replacementSHA256": "77c1364c17c412570c27e0dd9a8675ac3a08c7fba17bd3556a3453d11578891e"
      },
      {
        "start": 2160893,
        "end": 2161060,
        "old": "function C7(e,t){return t.material?{delivered:!0}:t.contract==null?oh(e,t):e.firms[t.contract]}function Y7(e,t){return t?.delivered||s0(t)&&t.city===e.city&&t.stock>0}",
        "replacement": "const _xlReceivedMaterialTokenR1260=Object.freeze({delivered:!0});function C7(e,t){return Number.isSafeInteger(t.material)&&t.material>0?_xlReceivedMaterialTokenR1260:t.material==null||t.material===0?t.contract==null?oh(e,t):e.firms[t.contract]:null}function Y7(e,t){return t===_xlReceivedMaterialTokenR1260?Number.isSafeInteger(e.material)&&e.material>0:s0(t)&&t.city===e.city&&t.stock>0}",
        "originalSHA256": "ddcb6a24908be63384d7c099db0fd34904672d26f2c6b0b0a105418f0254ab57",
        "replacementSHA256": "2519c27285a0f06422708c87435b44ff2535c7dd90af4bae6f5ea838c43d5497"
      },
      {
        "start": 2185435,
        "end": 2185479,
        "old": "source?.delivered===true?'received-material'",
        "replacement": "source===_xlReceivedMaterialTokenR1260?'received-material'",
        "originalSHA256": "2ca38657e564d9ace7d4b09f897d938dfdb6c74cd0ef78ca377665e4eb917d63",
        "replacementSHA256": "f6f5676808443e418ba29c5e1b04dc18b4fc0cda01ceeca9b4540f8d21c7d92d"
      }
    ]
  },
  {
    "module": "pop-service-pilot-runtime.mjs",
    "originalSHA256": "88bc6e6c07bc6c5afa6d6a52b84b5b336f4ec60d924560a372b1d4000aa0e02d",
    "candidateSHA256": "f87734ed12e5389e71b25de458326197979e199cec4684137a69574ed3fa7891",
    "inverseSHA256": "88bc6e6c07bc6c5afa6d6a52b84b5b336f4ec60d924560a372b1d4000aa0e02d",
    "edits": [
      {
        "start": 1307702,
        "end": 1307738,
        "old": "function Hl(e,t,n){_(p4(t)&&Bl(t,n),",
        "replacement": "function Hl(e,t,n){_(p4(t)&&(n===_xlReceivedMaterialTokenR1260||e.firms.includes(n))&&Bl(t,n),",
        "originalSHA256": "3e04390ca131b2271a9b3276ba14a4fd7c8d67597dc467f3f91eab24a93eda63",
        "replacementSHA256": "4c6a47ac845efc2154e04899e2a8c6be8ace2bdc0866eaee3e8021301a2fb3cb"
      },
      {
        "start": 1307802,
        "end": 1307838,
        "old": "n.delivered?t.material--:(_e(t,n,30)",
        "replacement": "n===_xlReceivedMaterialTokenR1260?t.material--:(_e(t,n,30)",
        "originalSHA256": "d8ddb07447e6e28638d9421ba19700374a119899a918bf4f75d7bb9c10f59d61",
        "replacementSHA256": "1f8c8e98bd1af3e64dc3a01ff400309ab31f7905a52080b38a2e5ab2d835f7ba"
      },
      {
        "start": 1308608,
        "end": 1308775,
        "old": "function Ml(e,t){return t.material?{delivered:!0}:t.contract==null?Nh(e,t):e.firms[t.contract]}function Bl(e,t){return t?.delivered||p4(t)&&t.city===e.city&&t.stock>0}",
        "replacement": "const _xlReceivedMaterialTokenR1260=Object.freeze({delivered:!0});function Ml(e,t){return Number.isSafeInteger(t.material)&&t.material>0?_xlReceivedMaterialTokenR1260:t.material==null||t.material===0?t.contract==null?Nh(e,t):e.firms[t.contract]:null}function Bl(e,t){return t===_xlReceivedMaterialTokenR1260?Number.isSafeInteger(e.material)&&e.material>0:p4(t)&&t.city===e.city&&t.stock>0}",
        "originalSHA256": "0e637e92f2908f7db6219269f57e50666991682fdfe63497fe4d4ac798c167e3",
        "replacementSHA256": "439ee54ac084e4882ebf118bfd765c9e11060d1cc16f9c4f294cb3960adaf5e9"
      }
    ]
  },
  {
    "module": "pop-retail-pilot-runtime.mjs",
    "originalSHA256": "a4c8573b14d28a111c6cd7c5847a6b611aad1836ba92f2a723cdfb29f8054c6a",
    "candidateSHA256": "73a31e0168e435d491a818c3c2fa0ca7dba4ac591c0f2b1203ade20ac3b5e464",
    "inverseSHA256": "a4c8573b14d28a111c6cd7c5847a6b611aad1836ba92f2a723cdfb29f8054c6a",
    "edits": [
      {
        "start": 1307177,
        "end": 1307213,
        "old": "function al(e,t,n){_(p4(t)&&pl(t,n),",
        "replacement": "function al(e,t,n){_(p4(t)&&(n===_xlReceivedMaterialTokenR1260||e.firms.includes(n))&&pl(t,n),",
        "originalSHA256": "49ef44ed89fb945e259514a835114a1f044df4de89109c87989a5694f8fa1509",
        "replacementSHA256": "937f9822afd80d6e66d6e0300496b2b57fc73fdd6d60c41e30f97208034971b4"
      },
      {
        "start": 1307277,
        "end": 1307313,
        "old": "n.delivered?t.material--:(Te(t,n,30)",
        "replacement": "n===_xlReceivedMaterialTokenR1260?t.material--:(Te(t,n,30)",
        "originalSHA256": "9b0670ddbdedce40a8e773f3e87100c8d932517b8ff2e010700cacfda44a1be4",
        "replacementSHA256": "81b34b476978cc7820c2ae5b81270ce19b9b0d80b3f28fe18ad50c3d2cb6856e"
      },
      {
        "start": 1308083,
        "end": 1308250,
        "old": "function Al(e,t){return t.material?{delivered:!0}:t.contract==null?hh(e,t):e.firms[t.contract]}function pl(e,t){return t?.delivered||p4(t)&&t.city===e.city&&t.stock>0}",
        "replacement": "const _xlReceivedMaterialTokenR1260=Object.freeze({delivered:!0});function Al(e,t){return Number.isSafeInteger(t.material)&&t.material>0?_xlReceivedMaterialTokenR1260:t.material==null||t.material===0?t.contract==null?hh(e,t):e.firms[t.contract]:null}function pl(e,t){return t===_xlReceivedMaterialTokenR1260?Number.isSafeInteger(e.material)&&e.material>0:p4(t)&&t.city===e.city&&t.stock>0}",
        "originalSHA256": "4d19649f9f7466cdb5dc780f489ed8b8873e3fc280ee7a6df3915a9dbb1eb9f0",
        "replacementSHA256": "f5e9dac91414b6e0c095941933bb426da0333af617e07ce7115e76d144290130"
      }
    ]
  }
]);
export function stageR1260ReceivedMaterial(module,raw){const p=r1260ReceivedMaterialPlans.find(x=>x.module===module);if(!p||typeof raw!=='string'||h(raw)!==p.originalSHA256)throw Error('exact original required');let c=raw;for(const e of [...p.edits].reverse()){if(raw.slice(e.start,e.end)!==e.old||h(e.old)!==e.originalSHA256||h(e.replacement)!==e.replacementSHA256)throw Error('original span mismatch');c=c.slice(0,e.start)+e.replacement+c.slice(e.end)}let inv=c;for(const e of p.edits){if(inv.slice(e.start,e.start+e.replacement.length)!==e.replacement)throw Error('inverse mismatch');inv=inv.slice(0,e.start)+e.old+inv.slice(e.start+e.replacement.length)}if(inv!==raw||h(c)!==p.candidateSHA256||h(inv)!==p.inverseSHA256)throw Error('candidate/inverse mismatch');return {candidate:c,...p}}
