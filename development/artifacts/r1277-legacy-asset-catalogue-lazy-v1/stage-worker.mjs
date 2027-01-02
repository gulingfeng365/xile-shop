// Preserve every exact original legacy payload and existing route/callback.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex'),check=(x,m)=>{if(!x)throw Error(m)};
export const proof=Object.freeze({
  "rawSHA": "a695a21666761ccaa1d576dc1a49717043d82cbe45ab99046e2b6be86b17f866",
  "bytes": 5824471,
  "candidateSHA": "83291947873e12d82f9db6f65d327349a8148b8d77b33b81cb7d9028a962b95d",
  "candidateBytes": 5824630,
  "statement": [
    2671514,
    5675355
  ],
  "literal": [
    2671521,
    5675344
  ],
  "literalSHA": "0da430b526a3ee6b5a1a1f6e83f718e4bede26215c4302e600654cdd02105a71",
  "pairs": [
    {
      "at": 2671514,
      "oldSHA": "0377dbf6ee6b8201154ce19db6c979471dc5e400ab34bda840c99e0a0d5c366b",
      "newSHA": "7111211b91d94068923c417ae446b0fbba116184453c0aabf4903fed660ab5fc",
      "oldChars": 3003841,
      "newChars": 3003970
    },
    {
      "at": 2534754,
      "oldSHA": "946600bc248499fedb91473defc19f05f43438764d8f169cb6aac347ef05d598",
      "newSHA": "14bd6ecc7e53ceb55d3fa6fe802f5a2013f4d3dbc93df06c4ee1a5598272edee",
      "oldChars": 43,
      "newChars": 67
    },
    {
      "at": 2545594,
      "oldSHA": "5077283be48095476f11ac2e9b949a3129d52ea6853aecf3618585fe89e3c9cf",
      "newSHA": "c457e1425d4ad0aebac5a6e5f127932a249ab7a9dbdca1265236f94ba877ff03",
      "oldChars": 56,
      "newChars": 29
    },
    {
      "at": 2546154,
      "oldSHA": "f620ec14a22ed34ff0698ed3e2771b3ab2345d931d0984d1faf9f97ef7ad6417",
      "newSHA": "51b3c52a8f142fd8cd0d73670d2047cce90af6084c85e053a234946b72b250ee",
      "oldChars": 45,
      "newChars": 78
    }
  ],
  "uses": {
    "fp": [
      {
        "at": 2534754,
        "parent": "MemberExpression"
      },
      {
        "at": 5675351,
        "parent": "CallExpression"
      }
    ],
    "qc": [
      {
        "at": 5675348,
        "parent": "CallExpression"
      }
    ],
    "Dc": [
      {
        "at": 2615710,
        "parent": "CallExpression"
      }
    ]
  },
  "assetKeys": 271,
  "assetValuesSHA": "d50481a15d5151ce261f11272f9cb3506d91d7714558fed8552d0dc9cd1c27b7",
  "ruralKeys": 44,
  "unknownAndEmptyCases": 6,
  "mapAllocBeforeAnyAsset": 0,
  "mapAllocAfterAllAssets": 1,
  "memoStable": true,
  "syntax": 2,
  "inverse": true
});
export function exactLegacyAssetParts(raw){
 check(typeof raw==='string'&&sha(raw)===proof.rawSHA&&Buffer.byteLength(raw)===proof.bytes,'exact current Worker');
 const literal=raw.slice(...proof.literal),old=raw.slice(...proof.statement),factory='var XileLegacyAssetCatalogueCache;function XileLegacyAssetCatalogue(){return XileLegacyAssetCatalogueCache??='+literal+';}',next=factory+'var uS=qc(XileLegacyAssetCatalogue);';
 check(old==='var fp='+literal+',uS=qc(fp);'&&sha(literal)===proof.literalSHA&&!raw.includes('XileLegacyAssetCatalogue'),'exact existing payload');
 const pairs=[[old,next],['fp[p.slice("/world63-assets".length)]??null','XileLegacyAssetCatalogue()[p.slice("/world63-assets".length)]??null'],['let d=new Map(Object.entries(e));return{async fetch(u,m)','let d;return{async fetch(u,m)'],['b=g&&d.get(g);if(!b||!h&&g.endsWith(".html"))','b=g&&(d??=new Map(Object.entries(e()))).get(g);if(!b||!h&&g.endsWith(".html"))']];
 for(let i=0;i<pairs.length;i++){const[a,b]=pairs[i],p=proof.pairs[i];check(raw.split(a).length===2&&raw.indexOf(a)===p.at&&sha(a)===p.oldSHA&&sha(b)===p.newSHA&&a.length===p.oldChars&&b.length===p.newChars,'exact span '+i)}
 return {literal,factory,pairs};
}
function one(s,a,b){check(s.split(a).length===2,'unique span');return s.replace(a,b)}
export function stageLegacyAssets(raw){const {pairs}=exactLegacyAssetParts(raw);let out=raw;for(const[a,b]of pairs)out=one(out,a,b);check(sha(out)===proof.candidateSHA&&Buffer.byteLength(out)===proof.candidateBytes,'exact candidate');let inverse=out;for(const[a,b]of [...pairs].reverse())inverse=one(inverse,b,a);check(inverse===raw,'complete raw inverse');return out;}
