// R1263 exact native local artwork appearance source-only candidate.
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const H=x=>createHash('sha256').update(x).digest('hex'),ck=(x,m)=>{if(!x)throw Error(m)},tag='native-roster-appearance-v1';
export const nativeAppearancePlan=Object.freeze({
  "source": "966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d",
  "candidate": "17d9fd5a60a57921a20a523c82501471347866c66ffff38c15da1ec654c9dfc6",
  "sourceLen": 2917956,
  "candidateLen": 2920676,
  "candidateBytes": 2920676,
  "leaves": {
    "city2d-rebuild-walkers.js": {
      "sourceSHA": "f7b613bc107b4476a93331b7ec5884b97e14d36ca0e3a7372db6c33a94a69a56",
      "candidateSHA": "4e2fae2cf26c99112c94213d7241d97263f4c207884c396833fb33cac33e5575",
      "sourceLen": 17183,
      "candidateLen": 21416,
      "edits": [
        {
          "start": 6751,
          "end": 6813,
          "beforeSHA": "f98e4562ee39e6daf668dc7d6bcab352cccb285f870d5739089b0f305751f412",
          "afterSHA": "ae21f48d3f743f76406cccbe602de901468dfdbe524e48ef6b34350e56dbb1bb",
          "beforeLen": 62,
          "afterLen": 3545
        },
        {
          "start": 9024,
          "end": 9100,
          "beforeSHA": "dede853293b0d2f80531e8257d8cfcca02dd57d2338af092ca39c678a20e8118",
          "afterSHA": "9d8c9529c4c78a2f684faedd3b8638dad6b8eea481a7e6e72c706b06949f73ca",
          "beforeLen": 76,
          "afterLen": 106
        },
        {
          "start": 9650,
          "end": 9720,
          "beforeSHA": "cec81cfadc463f4bd740123d75b97bc7a54b10f91999b4035a256b28890396c5",
          "afterSHA": "0741b12f2b50547175f4da68f568332f77a616656670434c67ee5518659a6933",
          "beforeLen": 70,
          "afterLen": 165
        },
        {
          "start": 11125,
          "end": 11166,
          "beforeSHA": "c45ea9416d4900fddbde45b714e0f04b4bd812dda446e86f912992739d264698",
          "afterSHA": "cf32947713c196f4366b5bcaf2c3066e31caff26f2cb41e67eb839d5d86f66d6",
          "beforeLen": 41,
          "afterLen": 71
        },
        {
          "start": 11632,
          "end": 11689,
          "beforeSHA": "b4a2300f8d02910e656a77d6dc990dad3936d0405af32847a5eb57947c1d1d24",
          "afterSHA": "439c4bbcd97670e481446f05b0c2bfd0597e80c0c109c90cbc61c7d746954150",
          "beforeLen": 57,
          "afterLen": 87
        },
        {
          "start": 12767,
          "end": 12814,
          "beforeSHA": "e55ad4fb47aa0febaed2a0c29279562ad5ea62e2faf7f7e8323ac82c6dbc4189",
          "afterSHA": "dda406d89206b02ecd3cbffb049cb0cb0691cdb2fa2bf41f908a78ac4a9da5b3",
          "beforeLen": 47,
          "afterLen": 76
        },
        {
          "start": 13235,
          "end": 13317,
          "beforeSHA": "85562aeb1a12f41ad47aa86219c538d9a021174d5dc51318ddcf700de6e29b2d",
          "afterSHA": "b3dd77f0fbade51f1905a6fbc7c9a59424a414f050ae9c8baa1c06f4a088693c",
          "beforeLen": 82,
          "afterLen": 116
        },
        {
          "start": 13727,
          "end": 13833,
          "beforeSHA": "83cddba15e9a63d55b10477e099bfd45541b686748b74d95b70897fe2ce1e58a",
          "afterSHA": "f5113fc6c2bcd0a6fcb7a4df0dc8e955833dda40576308f3481b7d73a42d42cc",
          "beforeLen": 106,
          "afterLen": 141
        },
        {
          "start": 13869,
          "end": 13903,
          "beforeSHA": "f05ed805475958b4763660d8beeff267585e5d2aaa0f870c6d11f3407940cd1c",
          "afterSHA": "97fc943ea13c6790f1dd31e3797d77e875e2c52aa5ec283a5aea155a5e7d583e",
          "beforeLen": 34,
          "afterLen": 69
        },
        {
          "start": 14785,
          "end": 14872,
          "beforeSHA": "5167c0f19feec0f755de54537e0a25260995a439d4621ddee6a84a5188de5e94",
          "afterSHA": "f9e8696b7472d3f0a0b3492ab82fcf34f80419706ee4b50c323d6ee2ffdd7037",
          "beforeLen": 87,
          "afterLen": 135
        },
        {
          "start": 15753,
          "end": 15847,
          "beforeSHA": "3bb8a870469b1d8f8394be3579f4224bae9006056267942c7357956cef44250c",
          "afterSHA": "230033a06a85915fc6a538e7735878302e7b98c803b3af6154b87c1324ea9072",
          "beforeLen": 94,
          "afterLen": 124
        },
        {
          "start": 16467,
          "end": 16550,
          "beforeSHA": "2bba726cab2b5748d3c334a85170461e8e210a84dd18f5b98068be753d1f058a",
          "afterSHA": "0083ec65be0f37b300095d04ae9d8fbd20a2ffe37a9bada29323bacda2f48cf4",
          "beforeLen": 83,
          "afterLen": 112
        },
        {
          "start": 16864,
          "end": 16999,
          "beforeSHA": "c42c7f273671f34827e24bb6d9e8c21fd3f26dc9545178257a38d22235cd53df",
          "afterSHA": "3c3c914b9638148f3956c2fcc419f67324ad4fd3fd444bd1d86cbbc1d550c2de",
          "beforeLen": 135,
          "afterLen": 170
        },
        {
          "start": 17010,
          "end": 17053,
          "beforeSHA": "5ed8f51bf98988e542e6619c5aeb0cd63c4e8c829835e3efa301cf123e7473f1",
          "afterSHA": "042e5d78a1fc7f2e34d383e5a0cee185cc28e3cf0aac5e7774600faabb84e553",
          "beforeLen": 43,
          "afterLen": 83
        },
        {
          "start": 17091,
          "end": 17180,
          "beforeSHA": "26be9942f53c2d8381e4c21238f13c834ad39512c5503a8cad03099f8c760373",
          "afterSHA": "4fd88a66fd39d07cea2cf32a2ac2e391e7f0d18fe34298ef0db00460f11ded87",
          "beforeLen": 89,
          "afterLen": 339
        }
      ],
      "slot": {
        "start": 1408205,
        "end": 1417121,
        "originalEncodedSHA": "e637de27bacb212828d4f379ba7297c6e519365350c632555a76bc83bf340e19",
        "candidateEncodedSHA": "51003cb1cdf7bd725e72103ef49b4bfbc6225fd960955cb356a4dbca76ac900b"
      }
    },
    "city2d-rebuild-game.js": {
      "sourceSHA": "83cbdab21d525d946aaac36b752a3dd55779897c3cde37277b28381f4a901f3b",
      "candidateSHA": "8929e8b8a4623d78ae6af8955f5e89c76fffd99f1db91eecb9eaa0bff2696e2f",
      "sourceLen": 59768,
      "candidateLen": 62031,
      "edits": [
        {
          "start": 2241,
          "end": 2266,
          "beforeSHA": "0512802f9a3774e42f4b4ee28eb1dfad042ccd7669e80c1e2375ee9e61b5e85d",
          "afterSHA": "27dd339ceb10f53257183b0d34dbe557b9b10d185cda79674349d896bbe5878e",
          "beforeLen": 25,
          "afterLen": 53
        },
        {
          "start": 7260,
          "end": 7337,
          "beforeSHA": "eb9fcef30647f89dbebc036c0c6ac299655e4474f42136f74a4373ca09bf9385",
          "afterSHA": "10b21909cbc3f79711d76e96fcc7ac1c89f09956d2d1aab6cf50c3bed0842065",
          "beforeLen": 77,
          "afterLen": 1173
        },
        {
          "start": 7475,
          "end": 7543,
          "beforeSHA": "38541b5947757ba2d71196c7ccbc05bf2db7e12ad1c50968b2758d3a4180fc37",
          "afterSHA": "e8f4a0828825ccadd7efde1f4e44e9d59a087138b195bb28aeb3cc4d81ea33a8",
          "beforeLen": 68,
          "afterLen": 72
        },
        {
          "start": 7698,
          "end": 7743,
          "beforeSHA": "29adcf2b086f852a0a2d9c1d2df65746778ab2a9554ee6eea2321b3a84941294",
          "afterSHA": "54c8064466d771b0c6d2479b6e714b3c609eaf2f4582753c25fbc3bcc0c95ef9",
          "beforeLen": 45,
          "afterLen": 111
        },
        {
          "start": 8440,
          "end": 8500,
          "beforeSHA": "c74fe685c33f56ff87101b89213f825f0f29e9445bda88a0b30160cf7cba1356",
          "afterSHA": "334e82998877f61ba7af21bc7928874656d3603e9613d49da1cd1e25a92f0ff8",
          "beforeLen": 60,
          "afterLen": 64
        },
        {
          "start": 8737,
          "end": 8864,
          "beforeSHA": "42e1b6ea5947f0439d47be0d2a8057100e98706c2aba50103ee872f1b87e93de",
          "afterSHA": "2f4d709c6b95c75bff9223ddaf368a85c152567c3e7756a117dffb11166d4ae7",
          "beforeLen": 127,
          "afterLen": 131
        },
        {
          "start": 9180,
          "end": 9249,
          "beforeSHA": "9b1536fbf0069ca5ff1c00b14c1523d183c828d367b26047fe6e0a6310bbcc50",
          "afterSHA": "935cdbc168cf8a101196ce948b238289ad00db08919487a52307edfdf675b971",
          "beforeLen": 69,
          "afterLen": 73
        },
        {
          "start": 9299,
          "end": 9344,
          "beforeSHA": "d21ff77321b3698fa7c2631da02bd683b6b7af74fb57066f1e0272e470638742",
          "afterSHA": "bf4f7cb54bc6308a9300313d43f737f32fc664db2a9e47acbe2ed5b9eade3f5a",
          "beforeLen": 45,
          "afterLen": 49
        },
        {
          "start": 9387,
          "end": 9429,
          "beforeSHA": "cd32b4193f52c2dffadcea3a5deaa2fff5b3c95d628c83dd1cf9b620cc0e6866",
          "afterSHA": "b445eba281d3ed73d1e5648f6ac737f0220630e09420bd3a9ce5cb35f71dffd8",
          "beforeLen": 42,
          "afterLen": 46
        },
        {
          "start": 9548,
          "end": 9595,
          "beforeSHA": "d24a64364571cd6b6ad6a9d8565597ef7f46ff49d2d030a27629d80dcd12dbb1",
          "afterSHA": "7f9a23673bf1852029a4e4dbed9bdc00ceec4adb0779f71e5a31c2c3b6df978c",
          "beforeLen": 47,
          "afterLen": 67
        },
        {
          "start": 10018,
          "end": 10058,
          "beforeSHA": "b8631e4da5bdb49c7cb466338677f30f9af8e6e7d1fae1ea9a7581d0c62d7d14",
          "afterSHA": "8cd512bff1b5a4b152c7e433beb516d0701dcd3761eb7b982d661943b02ea982",
          "beforeLen": 40,
          "afterLen": 60
        },
        {
          "start": 10329,
          "end": 10375,
          "beforeSHA": "41e2ec736f43858c9476e87b68ec4ed789ebe7e1fca18adfae13fcec4c5f5bc5",
          "afterSHA": "231c56d82bde953bcb1bb94c68c2a70090941567a09063896fea307e9af9c946",
          "beforeLen": 46,
          "afterLen": 66
        },
        {
          "start": 10704,
          "end": 10776,
          "beforeSHA": "259299db923b1b0fdbe710535715e70676ceff1469566b7882e06ee993ea7398",
          "afterSHA": "aa7624dcdc9dd5290645c903534c085ec6ee8c0d3739019d869f8bb0b23268b6",
          "beforeLen": 72,
          "afterLen": 76
        },
        {
          "start": 11096,
          "end": 11660,
          "beforeSHA": "7938db6dc0a00c07799dee34b097353a0a2973ab8ca1089410d3978c31c1d537",
          "afterSHA": "50fe5cfbc0911f090e58455a51f85fbc3acd561776358984b2a9478af24587b1",
          "beforeLen": 564,
          "afterLen": 53
        },
        {
          "start": 11665,
          "end": 11684,
          "beforeSHA": "bdd96c2c9d85131b8df3b8d0ffbe5c3f9249f23fe16c34035014bdaebde31712",
          "afterSHA": "dd5a7c6bb72ff913ac6f0aeeead822a3bbbef95a8f9c4f1a805db1e79e943715",
          "beforeLen": 19,
          "afterLen": 1435
        },
        {
          "start": 12461,
          "end": 12498,
          "beforeSHA": "7b6a8b0164632cea2d6199de9e08b515cb2238448fc2cf5de29df2dd1d27fff7",
          "afterSHA": "1e9f5149f321e692ded7fd5f4ddb2bd95d5ce9f5437caf1b2ed4cee7e03ade69",
          "beforeLen": 37,
          "afterLen": 51
        },
        {
          "start": 29388,
          "end": 29468,
          "beforeSHA": "62cbf5212826d3de41820b422565346c0ec395da3dd9acf97d636124d1fab033",
          "afterSHA": "62e583a1dbe07d020fc2f3f0e17d792c321fd075787695cc4c22696fb5b637ff",
          "beforeLen": 80,
          "afterLen": 94
        },
        {
          "start": 55344,
          "end": 55423,
          "beforeSHA": "81535da28ca2e880376d9b195ffa9f1f250f5431cf901e46a96ddb940cb1cf4b",
          "afterSHA": "25682c5e8028825af7849b6e21c3987671fbdbad44e1f1835621a8afc906c782",
          "beforeLen": 79,
          "afterLen": 93
        },
        {
          "start": 56100,
          "end": 56149,
          "beforeSHA": "02cd0703b13ad6cb86c380db6e8926aea4bd2a4c25c64b2eaabd1a4784693ba9",
          "afterSHA": "5615e49c79173cd722d1ad4cd01e52c48d9443c6b024278833b65cd5f9bf62a6",
          "beforeLen": 49,
          "afterLen": 64
        },
        {
          "start": 58662,
          "end": 58787,
          "beforeSHA": "45ce253750752b7dd47ce9f46296a56ae025f53db0d335d31b58575afa82d9d6",
          "afterSHA": "8c79bc67843ddf7866bf1195b3aefbf9ce98a19f920d5352be145655225fb806",
          "beforeLen": 125,
          "afterLen": 148
        }
      ],
      "slot": {
        "start": 1017363,
        "end": 1044175,
        "originalEncodedSHA": "2c2c12d2eddf606b31d56b5c6d9a6920a0138ab9933b1a722dc0f1560d9a07fb",
        "candidateEncodedSHA": "72df0b64d688d890a02ea8a948617d16a657d969411e4d80172d14479c4280d5"
      }
    },
    "city2d.js": {
      "sourceSHA": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
      "candidateSHA": "625edc4c2a15bca19bab8198fdacf1769631a31ab73dc6f29f79bfc1a5971e03",
      "sourceLen": 915465,
      "candidateLen": 916212,
      "edits": [
        {
          "start": 30280,
          "end": 31657,
          "beforeSHA": "6530807145d6754b26d77b929bc9813396c065d1c1eb2ff7afbbf90e9b00fb30",
          "afterSHA": "c65629c01f8b773085af557c8b79315cdf5c0d13af25e2884520df80bf74db76",
          "beforeLen": 1377,
          "afterLen": 1405
        },
        {
          "start": 32713,
          "end": 34098,
          "beforeSHA": "98f9be34a82d681ec2dceee02fd2c5dd591d3e2665ce20cdc52a03cdefba6261",
          "afterSHA": "f4136e842a2a8d7d85c34b3fbea8fb2f27d5d2a3b6e672c21d8ab780b15394ec",
          "beforeLen": 1385,
          "afterLen": 1413
        },
        {
          "start": 338297,
          "end": 338714,
          "beforeSHA": "42c1122806798221bd1d890298ba51f2a6a77ee761099c742448e275083e028d",
          "afterSHA": "dafaf0992d3319734df114a8470c8117f575693ade8038f076fa599215aa37a7",
          "beforeLen": 417,
          "afterLen": 1108
        }
      ],
      "slot": {
        "start": 1967550,
        "end": 2382394,
        "originalEncodedSHA": "e31da5a4a535b2f852cfcc69ec066cf3c53ab0a0be51cf5689f0769de1e69e6d",
        "candidateEncodedSHA": "25d89d1214cf06995b03512e57569201faf1bca0a5f5f0dcd8d3ca8b3a83d82a"
      }
    }
  },
  "slots": [
    {
      "name": "city2d-rebuild-game.js",
      "start": 1017363,
      "end": 1044175
    },
    {
      "name": "city2d-rebuild-walkers.js",
      "start": 1408205,
      "end": 1417121
    },
    {
      "name": "city2d.js",
      "start": 1967550,
      "end": 2382394
    }
  ],
  "syntax4": true,
  "exactInverse": true
});
export const nativeAppearancePairs=Object.freeze({
  "city2d-rebuild-walkers.js": [
    [
      "export function createRebuildWalkers({ground,person,pin}={}) {",
      "// A local model trip has one visual admission, not a durable resident\n// identity. Keep its first anonymous/verified appearance choice only on\n// that already admitted route row. Revocation strips every private value\n// from the current rendered object and makes this trip anonymous thereafter.\nfunction createRosterAppearanceLedger(person,isCurrent){\n  const outputs=new WeakMap(),visuals=new Map(),residentRows=new Set();\n  const currentCode=(row,cards)=>{\n    if(!(cards instanceof Map))return null;\n    const a=cards.get(row.doorA),b=cards.get(row.doorB);\n    return a&&a===b&&row.doorA!==row.doorB&&typeof a.code==='string'&&/^[a-f0-9]{24}$/.test(a.code)?a.code:null;\n  };\n  function eraseVisual(row){\n    const held=visuals.get(row);\n    if(!held)return;\n    // Only a current, already painted local object is referenced. Its\n    // deterministic anonymous fields predate the private decoration.\n    Object.assign(held.p,held.anonymous);\n    delete held.p.residentKey;delete held.p.avatar;\n    visuals.delete(row);\n  }\n  function revoke(row){\n    eraseVisual(row);residentRows.delete(row);delete row.rosterAppearanceCode;\n    row.rosterAppearance='anonymous';\n  }\n  function revalidate(cards=null){\n    // Only rows holding a current private decoration need scanning. Empty\n    // or anonymous street frames do not rescan every admitted model trip.\n    for(const row of residentRows)\n      if(!isCurrent(row)||!cards||row.invalid||currentCode(row,cards)!==row.rosterAppearanceCode)revoke(row);\n  }\n  function releaseVisuals(){for(const row of visuals.keys())eraseVisual(row)}\n  function link(p,row){outputs.set(p,row);return p}\n  function project(people,cards){\n    for(const p of people){\n      const row=outputs.get(p);\n      if(!row||!isCurrent(row))continue;\n      if(row.invalid){revoke(row);continue}\n      const code=currentCode(row,cards);\n      if(row.rosterAppearance===undefined){\n        row.rosterAppearance=code&&typeof person==='function'?'resident':'anonymous';\n        if(row.rosterAppearance==='resident'){row.rosterAppearanceCode=code;residentRows.add(row)}\n      }\n      if(row.rosterAppearance!=='resident'||!code||code!==row.rosterAppearanceCode){revoke(row);continue}\n      const art=person(parseInt(code.slice(0,8),16),0,'stroll',p.x,p.y,p.dir,p.step);\n      if(!art){revoke(row);continue}\n      if(visuals.get(row)?.p!==p){\n        eraseVisual(row);\n        visuals.set(row,{p,anonymous:{color:p.color,hat:p.hat,hair:p.hair,bag:p.bag}});\n      }\n      Object.assign(p,{residentKey:code,color:art.color,hat:art.hat,hair:art.hair,bag:art.bag});\n    }\n    return people;\n  }\n  function canRead(p,cards){\n    const row=outputs.get(p);\n    if(!row||!isCurrent(row)||row.invalid||row.rosterAppearance!=='resident'||visuals.get(row)?.p!==p)return false;\n    const code=currentCode(row,cards);\n    return !!code&&code===row.rosterAppearanceCode&&p.residentKey===code;\n  }\n  function rejectOutput(p){\n    const row=outputs.get(p);\n    if(row&&visuals.get(row)?.p===p){revoke(row);return}\n    // An unowned or older object must never disclose a private code. If\n    // its anonymous provenance is unavailable, do not retain a possibly\n    // private palette. Known older outputs were already restored by erase.\n    if(p&&typeof p.residentKey==='string'){\n      delete p.residentKey;delete p.avatar;delete p.color;delete p.hat;delete p.hair;delete p.bag;\n    }\n  }\n  return Object.freeze({link,revalidate,revoke,releaseVisuals,project,canRead,rejectOutput});\n}\n\nexport function createRebuildWalkers({ground,person,pin}={}) {"
    ],
    [
      "      for(const row of recheck)if(!verified.has(row.proof))row.invalid=true;",
      "      for(const row of recheck)if(!verified.has(row.proof)){row.invalid=true;rosterAppearance.revoke(row)}"
    ],
    [
      "  const admitted=new Map(),pendingProofs=new Map(),maxLocalTrips=2048;",
      "  const admitted=new Map(),pendingProofs=new Map(),maxLocalTrips=2048;\n  const rosterAppearance=createRosterAppearanceLedger(person,row=>admitted.get(row.id)===row);"
    ],
    [
      "  function reset(){\n    admitted.clear();",
      "  function reset(){\n    rosterAppearance.revalidate();admitted.clear();"
    ],
    [
      "  function suspend(){rebindDeparture=frameDeparture=null;",
      "  function suspend(){rosterAppearance.revalidate();rebindDeparture=frameDeparture=null;"
    ],
    [
      "      if(!row.proof){row.invalid=true;continue}",
      "      if(!row.proof){row.invalid=true;rosterAppearance.revoke(row);continue}"
    ],
    [
      "    clearFrameRoutes();frameDeparture=null;\n    if(previous!==null)suspended=true;",
      "    rosterAppearance.releaseVisuals();clearFrameRoutes();frameDeparture=null;\n    if(previous!==null)suspended=true;"
    ],
    [
      "    if(ms!==previousMs||scale!==previousScale||admission!==previous)clearFrameRoutes();",
      "    if(ms!==previousMs||scale!==previousScale||admission!==previous){\n      rosterAppearance.releaseVisuals();clearFrameRoutes();\n    }"
    ],
    [
      "        if(motion>row.end)admitted.delete(key);else firstExpiry=Math.min(firstExpiry,row.end);",
      "        if(motion>row.end){rosterAppearance.revoke(row);admitted.delete(key)}else firstExpiry=Math.min(firstExpiry,row.end);"
    ],
    [
      "        if(old){if(old.invalid||old.proof!==trip.proof){old.invalid=true;continue}}",
      "        if(old){if(old.invalid||old.proof!==trip.proof){old.invalid=true;rosterAppearance.revoke(old);continue}}"
    ],
    [
      "          admitted.set(id,{end:q.arriveAt,proof:trip.proof,block:trip.key,invalid:false});firstExpiry=Math.min(firstExpiry,q.arriveAt);",
      "          admitted.set(id,{id,doorA:trip.a.id,doorB:trip.b.id,end:q.arriveAt,proof:trip.proof,block:trip.key,invalid:false});firstExpiry=Math.min(firstExpiry,q.arriveAt);"
    ],
    [
      "        people.push(walker(person,trip,q));",
      "        people.push(rosterAppearance.link(walker(person,trip,q),admitted.get(id)));"
    ],
    [
      "  return Object.freeze({sample,suspend,rebindGround,invalidate(){clearPlans();reset()}});",
      "  return Object.freeze({sample,suspend,rebindGround,invalidate(){clearPlans();reset()},\n    projectRosterAppearance:rosterAppearance.project,\n    canReadRosterAppearance:rosterAppearance.canRead,rejectRosterAppearanceOutput:rosterAppearance.rejectOutput,\n    revalidateRosterAppearance(cards=null){rosterAppearance.revalidate(cards)}\n  });"
    ],
    [
      "       !Array.isArray(view.bounds)||view.bounds.length!==4||!view.bounds.every(Number.isFinite))return [];",
      "       !Array.isArray(view.bounds)||view.bounds.length!==4||!view.bounds.every(Number.isFinite)){rosterAppearance.releaseVisuals();return []}"
    ],
    [
      "    if(hour!==hourAt(t))return [];",
      "    if(hour!==hourAt(t)){rosterAppearance.releaseVisuals();return []}"
    ]
  ],
  "city2d-rebuild-game.js": [
    [
      "  let rosterJob=null,roster=null,nextRoster=0,streetMode=null,fastRead=false;",
      "  let rosterJob=null,roster=null,nextRoster=0,streetMode=null,fastRead=false,rosterExpiry=null;\n  function setRoster(next){\n    if(rosterExpiry!==null)clearTimeout(rosterExpiry);\n    rosterExpiry=null;\n    const now=performance.now();\n    // A timer delayed by the event loop cannot extend the original card\n    // lifetime, even if the next refresh happens to contain the same code.\n    if(next&&(!Number.isFinite(next.at)||now<next.at||now-next.at>=30000))next=null;\n    const old=roster;roster=next;\n    // A refresh may retain exactly the same currently authorized card.\n    // No previous scope or expired card may retain a private appearance.\n    if(!next||old&&(!Number.isFinite(old.at)||now<old.at||now-old.at>=30000||\n       old.scope!==next.scope||old.district!==next.district||old.driving!==next.driving||\n       !sameRevision(old.pin,next.pin)))sampler?.revalidateRosterAppearance?.(null);\n    else sampler?.revalidateRosterAppearance?.(next.cards);\n    if(next)rosterExpiry=setTimeout(()=>{if(roster===next)setRoster(null)},Math.max(0,next.at+30000-now));\n  }\n  const projectRoster=(people,cards=null)=>sampler?.projectRosterAppearance?.(people,cards)??people;"
    ],
    [
      "    rosterJob=null;roster=null;\n  }\n  if(binding.mode==='approved'){",
      "    rosterJob=null;setRoster(null);\n  }\n  if(binding.mode==='approved'){"
    ],
    [
      "    addEventListener('pagehide',clearRoster);",
      "    addEventListener('pagehide',clearRoster);\n    addEventListener('xile-npc-communication-scope',clearRoster);"
    ],
    [
      "        roster=null;nextRoster=performance.now()+650;return;",
      "        setRoster(null);nextRoster=performance.now()+650;return;"
    ],
    [
      "         !Array.isArray(q.rows)||q.rows.length>96||document.hidden||job.controller.signal.aborted){\n        roster=null;return;",
      "         !Array.isArray(q.rows)||q.rows.length>96||document.hidden||job.controller.signal.aborted){\n        setRoster(null);return;"
    ],
    [
      "          roster=null;return;\n        }\n        cards.set(row.a,row);",
      "          setRoster(null);return;\n        }\n        cards.set(row.a,row);"
    ],
    [
      "      roster={...job,point:q.viewport,cards};",
      "      setRoster({...job,point:q.viewport,cards});"
    ],
    [
      "    }catch{if(rosterJob===job)roster=null}",
      "    }catch{if(rosterJob===job)setRoster(null)}"
    ],
    [
      "    if(binding.mode!=='approved')return people;",
      "    if(binding.mode!=='approved')return projectRoster(people,null);"
    ],
    [
      "      clearRoster();return people;\n    }",
      "      clearRoster();return projectRoster(people,null);\n    }"
    ],
    [
      "    if(!district){clearRoster();return people}",
      "    if(!district){clearRoster();return projectRoster(people,null)}"
    ],
    [
      "    if(roster&&(!currentCard(roster)||now-roster.at>=30000))roster=null;",
      "    if(roster&&(!currentCard(roster)||now-roster.at>=30000))setRoster(null);"
    ],
    [
      "    if(!roster)return people;\n    for(const p of people){\n      const row=roster.cards.get(p.originDoor);\n      if(!row||roster.cards.get(p.destinationDoor)!==row||p.originDoor===p.destinationDoor)continue;\n      const art=person(parseInt(row.code.slice(0,8),16),0,'stroll',p.x,p.y,p.dir,p.step);\n      // Keep the transient trip and a durable resident distinct. Only this\n      // cosmetic palette follows the resident across departures.\n      Object.assign(p,{residentKey:row.code,color:art.color,hat:art.hat,hair:art.hair,bag:art.bag});\n    }\n    return people;",
      "    return projectRoster(people,roster?.cards??null);"
    ],
    [
      "        sampler?.suspend();return [];",
      "        clearRoster();sampler?.suspend();return [];"
    ],
    [
      "    if(mode!=='street'){\n      population.suspend();access?.refresh(null,false);",
      "    if(mode!=='street'){\n      clearRoster();population.suspend();access?.refresh(null,false);"
    ],
    [
      "        population.suspend();retailModels.clear();return holdOwnerFrame(fault);",
      "        clearRoster();population.suspend();retailModels.clear();return holdOwnerFrame(fault);"
    ],
    [
      "        if(!options.outdoor)population.suspend();",
      "        if(!options.outdoor){clearRoster();population.suspend()}"
    ],
    [
      "  function walkers(",
      "  // A previously painted card's 250ms hit-test window does not renew\n  // private authority. Recheck the original live on-foot owner and exact\n  // existing card before the click reads even a shortened resident key.\n  function canReadResidentArtwork(p,cardScope,currentScope){\n    let currentCard=false,sameClickedScope=false;\n    try{\n      const scope=session.scope,pin=session.pin,view=session.map.view(),point=context?.point?.(),now=performance.now();\n      const district=Array.isArray(point)&&point.length===2&&point.every(Number.isFinite)?view?.districtAt(...point):null;\n      sameClickedScope=cardScope===scope;\n      currentCard=binding.mode==='approved'&&!document.hidden&&current()==='street'&&\n        !!scope&&currentScope===scope&&!!district&&!!pin&&!!view?.pin&&sameRevision(pin,view.pin)&&\n        !!world.pin()&&sameRevision(pin,world.pin())&&population.snapshot().mode==='live-v1'&&\n        streetMode===false&&!!roster&&roster.driving===false&&roster.scope===scope&&roster.district===district&&\n        sameRevision(pin,roster.pin)&&closeTo(roster.point,point)&&Number.isFinite(roster.at)&&now>=roster.at&&now-roster.at<30000;\n    }catch{}\n    if(!currentCard){clearRoster();sampler?.rejectRosterAppearanceOutput?.(p);return false}\n    if(!sameClickedScope||sampler?.canReadRosterAppearance?.(p,roster.cards)!==true){sampler?.rejectRosterAppearanceOutput?.(p);return false}\n    return true;\n  }\n  function walkers("
    ],
    [
      "session,world,population,bind,frame,active,inside,interact,walkers,hit,canvasClick,beginNativeAlight,nativeArrivalViewActive,",
      "session,world,population,bind,frame,active,inside,interact,walkers,canReadResidentArtwork,hit,canvasClick,beginNativeAlight,nativeArrivalViewActive,"
    ]
  ],
  "city2d.js": [
    [
      "    const match=streetCards.filter(c=>c.world===world&&c.scope&&c.scope===society?.visualReturnScope()&&\n     performance.now()-c.at>=0&&performance.now()-c.at<250&&Math.abs(i-c.screenX)<12*c.scale&&j<=c.screenY+4*c.scale&&j>=c.screenY-46*c.scale);\n    if(match.length===1){\n     const {p}=match[0];\n     tell('关联居民 '+p.residentKey.slice(0,10).toUpperCase()+' · 模型路线 '+p.origin+' → '+p.destination);\n     return\n    }",
      "    const match=streetCards.filter(c=>c.world===world&&c.scope&&\n     typeof c.p?.residentKey==='string'&&/^[a-f0-9]{24}$/.test(c.p.residentKey)&&\n     performance.now()-c.at>=0&&performance.now()-c.at<250&&Math.abs(i-c.screenX)<12*c.scale&&j<=c.screenY+4*c.scale&&j>=c.screenY-46*c.scale);\n    if(match.length===1){\n     const {p,scope:cardScope}=match[0],currentScope=society?.visualReturnScope();\n     if(rebuilt.canReadResidentArtwork?.(p,cardScope,currentScope)===true&&cardScope===currentScope&&\n        typeof p.residentKey==='string'&&/^[a-f0-9]{24}$/.test(p.residentKey)){\n      tell('关联居民 '+p.residentKey.slice(0,10).toUpperCase()+' · 模型路线 '+p.origin+' → '+p.destination);\n      return\n     }\n     // A mixed or obsolete host without a current proof must not disclose\n     // its key or retain a possibly private appearance. The next ordinary\n     // frame supplies the original anonymous model.\n     if(typeof p.residentKey==='string'){\n      delete p.residentKey;delete p.avatar;delete p.color;delete p.hat;delete p.hair;delete p.bag;\n     }\n     streetCards=streetCards.filter(c=>c.p!==p);\n    }"
    ]
  ]
});
function cache(raw,path,count){const out=[],prefix="'./"+path+"?v=";let at=0;while((at=raw.indexOf(prefix,at))>=0){const start=at+prefix.length,end=raw.indexOf("'",start),old=raw.slice(start,end);ck(/^[A-Za-z0-9.=&-]+$/.test(old),'exact cache token');const replacement=old.includes('&retry=1')?old.replace('&retry=1','-'+tag+'&retry=1'):old+'-'+tag;out.push({start,end,old,replacement});at=end+1}ck(out.length===count,'exact cache count '+path);return out}
function apply(raw,ed){let out=raw,prior=0;for(const x of ed){ck(x.start>=prior&&raw.slice(x.start,x.end)===x.old,'exact source span');prior=x.end}for(const x of ed.slice().reverse())out=out.slice(0,x.start)+x.replacement+out.slice(x.end);let inverse=out;for(const x of ed){ck(inverse.slice(x.start,x.start+x.replacement.length)===x.replacement,'exact inverse span');inverse=inverse.slice(0,x.start)+x.old+inverse.slice(x.start+x.replacement.length)}ck(inverse===raw,'complete exact inverse');return out}
export function originalNativeAppearanceSlot(owner,name){const key=JSON.stringify('/'+name)+':"',i=owner.indexOf(key);ck(i>=0&&owner.lastIndexOf(key)===i,'unique exact packed slot '+name);const start=i+key.length,end=owner.indexOf('"',start),old=owner.slice(start,end);return{start,end,old,raw:gunzipSync(Buffer.from(old,'base64')).toString()}}
export function stageR1263NativeAppearanceLeaf(name,raw){const p=nativeAppearancePlan.leaves[name];ck(p&&typeof raw==='string'&&raw.length===p.sourceLen&&H(raw)===p.sourceSHA,'exact actual original leaf '+name);const ed=name==='city2d.js'?cache(raw,'city2d-rebuild-game.js',2):name==='city2d-rebuild-game.js'?cache(raw,'city2d-rebuild-walkers.js',1):[];for(const [old,replacement] of nativeAppearancePairs[name]){const start=raw.indexOf(old);ck(start>=0&&raw.lastIndexOf(old)===start,'exact unique '+name);ed.push({start,end:start+old.length,old,replacement})}ed.sort((a,b)=>a.start-b.start);ck(ed.length===p.edits.length,'source span count');for(let i=0;i<ed.length;i++){const a=ed[i],b=p.edits[i];ck(a.start===b.start&&a.end===b.end&&a.old.length===b.beforeLen&&a.replacement.length===b.afterLen&&H(a.old)===b.beforeSHA&&H(a.replacement)===b.afterSHA,'exact source span '+name+' '+i)}const source=apply(raw,ed);ck(source.length===p.candidateLen&&H(source)===p.candidateSHA,'exact candidate leaf '+name);return{source,edits:ed,candidate:H(source)}}
const gzip=async s=>Buffer.from(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()).toString('base64');
export async function prepareR1263NativeAppearance(entry){const p=nativeAppearancePlan;ck(typeof entry==='string'&&entry.length===p.sourceLen&&H(entry)===p.source,'exact original modern owner');const edits=[],leaves={},originalLeaves={};for(const [name,lp] of Object.entries(p.leaves)){const s=originalNativeAppearanceSlot(entry,name),leaf=stageR1263NativeAppearanceLeaf(name,s.raw),replacement=await gzip(leaf.source);ck(s.start===lp.slot.start&&s.end===lp.slot.end&&H(s.old)===lp.slot.originalEncodedSHA&&H(replacement)===lp.slot.candidateEncodedSHA,'exact packed slot '+name);leaves[name]=leaf.source;originalLeaves[name]=s.raw;edits.push({name,start:s.start,end:s.end,old:s.old,replacement})}edits.sort((a,b)=>a.start-b.start);const owner=apply(entry,edits);ck(owner.length===p.candidateLen&&Buffer.byteLength(owner)===p.candidateBytes&&H(owner)===p.candidate,'exact candidate owner');for(const x of edits)ck(originalNativeAppearanceSlot(owner,x.name).raw===leaves[x.name],'exact packed candidate '+x.name);return{entry:owner,leaves,originalLeaves,edits,proof:p}}
