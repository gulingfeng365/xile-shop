// Actual R1263 private native door-animation clock candidate. Source only.
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const H=x=>createHash('sha256').update(x).digest('hex'),ck=(x,m)=>{if(!x)throw Error(m)};
const tag='native-door-phase-v1';
export const sourcePlan=Object.freeze({
  "leaves": {
    "city2d-world-calendar.js": {
      "owner": "worker.js",
      "sourceSHA": "4ac688361b35ab210daf60755fac3412f7b7f18ae505e3c06a2beaf21967223c",
      "candidateSHA": "6e1e3dce83e3649d875c0ca2e155d5412c6b0fe4b4602ded872f77ff55900a01",
      "sourceLen": 6828,
      "candidateLen": 7944,
      "slot": {
        "start": 3854464,
        "end": 3858436,
        "originalEncodedSHA": "f9c9c5fd85347b7da40b3dcbc49c0f710587a6de19a64ba949abb4cd5bb6cce4",
        "candidateEncodedSHA": "6d22851a1de55ba8365d1a7470aa949ccf9703dca7e2b1045271c4e6b6ada8f8"
      },
      "edits": [
        {
          "start": 1423,
          "end": 1461,
          "beforeSHA": "4cee0c954bdfb64ca56205d47696ab72a1f624229e32abcabdc18807023528af",
          "afterSHA": "c75b9883bccca3ef391737d9e9967485000178e7da29529afe070ee0e5032019",
          "beforeLen": 38,
          "afterLen": 96
        },
        {
          "start": 1926,
          "end": 1990,
          "beforeSHA": "afc116d2a3725097de8b955d5dfbb9d99880ff6e739cd44b617a7fba294e6b5f",
          "afterSHA": "0a74dfa31d9f96bf82beb0ff8a4381aee9dee57a27bad9837eeeb37ca77019b3",
          "beforeLen": 64,
          "afterLen": 419
        },
        {
          "start": 2971,
          "end": 3022,
          "beforeSHA": "486064ad88d959021019079e064a84c5ffac324eea90f57b469bf58528a00db9",
          "afterSHA": "f68141beb8472b196cd18e07789383cae21a598717be243e80b97e3b1ee6ee1c",
          "beforeLen": 51,
          "afterLen": 151
        },
        {
          "start": 3044,
          "end": 3067,
          "beforeSHA": "f78046da1b65ea00d148586f345eb89459316828324776e598b1589c75f0f48d",
          "afterSHA": "7ca937dead633ee99dc4db135547737a44b2081aded55e23aaae8a0fdfa89679",
          "beforeLen": 23,
          "afterLen": 626
        }
      ]
    },
    "city2d-society.js": {
      "owner": "world63-map296-entry.mjs",
      "sourceSHA": "e11644c0db295577afe8a6b98d5041eef47f66c02a7b6f4a137a90a3eb8cb27e",
      "candidateSHA": "593e2bd88a9b013e5105e959d0775d2e0950036ee50884f9e1d7896368dded47",
      "sourceLen": 376349,
      "candidateLen": 379751,
      "slot": {
        "start": 2562845,
        "end": 2737153,
        "originalEncodedSHA": "626702331c472c5e5899d3012a9e5075201d11d2df0aa7151a3b8cee006cd603",
        "candidateEncodedSHA": "0a1e32072922b0bcf524a0cdb0077fc4d6e8396a20c71ad4878d0d44e9bfcad8"
      },
      "edits": [
        {
          "start": 13833,
          "end": 13883,
          "beforeSHA": "17c641d0097ab547269700ec17ff6bc4dfa433dfa93837b0b001db1de9abe99a",
          "afterSHA": "3c778520e3d0738c2bc3da78b15233be216cd58a97d06fe12ec59c1436049a55",
          "beforeLen": 50,
          "afterLen": 71
        },
        {
          "start": 193320,
          "end": 193432,
          "beforeSHA": "5feb4ab0134c1d6edbec86e6800a71921b0786fca96b711126fa6f4e232ad948",
          "afterSHA": "d838a09886ab06190f9c611bbea4ff9f5b0f2e4202301065d4e4801d520b6c0e",
          "beforeLen": 112,
          "afterLen": 3331
        },
        {
          "start": 199675,
          "end": 199731,
          "beforeSHA": "23466fa09bf6f85ccb2dfdf1a8c9d572642d03cba9c4cc09377fc5021387cb56",
          "afterSHA": "4a4c5cb44b0313b222f6fc724acfbe148836ca7fb41abb5f24f03b2598e37595",
          "beforeLen": 56,
          "afterLen": 108
        },
        {
          "start": 346805,
          "end": 347005,
          "beforeSHA": "a7cbb38f44329c54cab1985bfb59b30b1c61a2db3f7a280a4c57a06d2d1eb206",
          "afterSHA": "bbdd83e5dd436eabd1a7014ee7245918b0942fbd855779d42063073fe9371b35",
          "beforeLen": 200,
          "afterLen": 231
        },
        {
          "start": 349143,
          "end": 349215,
          "beforeSHA": "6e115fd09d56221c4ec4516420c184dde6751beaa128f07700a6e24a6d241f36",
          "afterSHA": "6bd18d80c3637b62735fc9a58044919f3c0dd0823e5653d1471c17ee04fefc4e",
          "beforeLen": 72,
          "afterLen": 133
        },
        {
          "start": 375267,
          "end": 375332,
          "beforeSHA": "c5cffabbe7ec07a3db23fc486ae13bc3d8029a608d0f72e1899dc1a0b1cce799",
          "afterSHA": "b89966d38607f2b9c1dd972161daba36c922fbe5773d1184d19057376f6fde06",
          "beforeLen": 65,
          "afterLen": 83
        }
      ]
    },
    "city2d.js": {
      "owner": "world63-map296-entry.mjs",
      "sourceSHA": "02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72",
      "candidateSHA": "a67322dfdb5c2d943d73ec41a96713b4deb72479ee2c8f64ce9ccbb0ebd1485c",
      "sourceLen": 915465,
      "candidateLen": 915721,
      "slot": {
        "start": 1967550,
        "end": 2382394,
        "originalEncodedSHA": "e31da5a4a535b2f852cfcc69ec066cf3c53ab0a0be51cf5689f0769de1e69e6d",
        "candidateEncodedSHA": "5079c0d0da69dcf8a502a446bc0cd80831211cfe939d2cb83a64ead8efed616f"
      },
      "edits": [
        {
          "start": 24063,
          "end": 24216,
          "beforeSHA": "9cfadc47bf7e4d0d1512e07893b5449cc666dbfa9154d983d6bf1afe8d530ebe",
          "afterSHA": "4bbb0d19355f2d720dcc71b9f552f3e0b6bfe44cc0270e67148b710c19ea7b8e",
          "beforeLen": 153,
          "afterLen": 174
        },
        {
          "start": 30280,
          "end": 31657,
          "beforeSHA": "6530807145d6754b26d77b929bc9813396c065d1c1eb2ff7afbbf90e9b00fb30",
          "afterSHA": "4e20a5e3d0eac93ca3cd3bef061be67450f1fee92d812313853b0ad527476bee",
          "beforeLen": 1377,
          "afterLen": 1398
        },
        {
          "start": 32713,
          "end": 34098,
          "beforeSHA": "98f9be34a82d681ec2dceee02fd2c5dd591d3e2665ce20cdc52a03cdefba6261",
          "afterSHA": "e8b84d1c17625a9014ae89890ea08f5aaf76c98fd225d7e1004bd5d9bc2a5ef3",
          "beforeLen": 1385,
          "afterLen": 1406
        },
        {
          "start": 231454,
          "end": 231550,
          "beforeSHA": "d2937f90f771d0047d5dc1fbdfa8862be46ef1eb8c6b769e68a32f327aab3f0e",
          "afterSHA": "2b8ada5b3413f2d81dd0d69f9a625131569599856df4d23879cc9362bbad8386",
          "beforeLen": 96,
          "afterLen": 289
        }
      ]
    },
    "city2d-rebuild-game.js": {
      "owner": "world63-map296-entry.mjs",
      "sourceSHA": "83cbdab21d525d946aaac36b752a3dd55779897c3cde37277b28381f4a901f3b",
      "candidateSHA": "379f8f5ae73bd50b5165309bdf0371a5d655cd6d23f3819ce4539cf28b95a119",
      "sourceLen": 59768,
      "candidateLen": 59911,
      "slot": {
        "start": 1017363,
        "end": 1044175,
        "originalEncodedSHA": "2c2c12d2eddf606b31d56b5c6d9a6920a0138ab9933b1a722dc0f1560d9a07fb",
        "candidateEncodedSHA": "e3c8c5ac40ff4109bf7fb47e5efe223773d5d50ff5cd8a44c60dc1c492576fc8"
      },
      "edits": [
        {
          "start": 2210,
          "end": 2267,
          "beforeSHA": "51b3d6a0526e676e046af5591aed8010c8f0edde110a3e7fabbfe591e6a7f319",
          "afterSHA": "ce8591b5f3c216ee9c39c0f8a1d62be4130c3c720fca92bf73fb57b96b3be40a",
          "beforeLen": 57,
          "afterLen": 78
        },
        {
          "start": 13678,
          "end": 13739,
          "beforeSHA": "9655d12c5a5b0b072c743266ea6ec35db8317a10514ef4711000eca8945d4da9",
          "afterSHA": "debaacce2c90e7a86334d0ffe8b81ff29f28d8249723a508546765cdcc7d55ce",
          "beforeLen": 61,
          "afterLen": 183
        }
      ]
    },
    "city2d-rebuild-walkers.js": {
      "owner": "world63-map296-entry.mjs",
      "sourceSHA": "f7b613bc107b4476a93331b7ec5884b97e14d36ca0e3a7372db6c33a94a69a56",
      "candidateSHA": "42dd6b2f9b4a5840252d8cc0d53a5fc26b6e1d28e7c6ec52376be3a0e5fb225e",
      "sourceLen": 17183,
      "candidateLen": 20797,
      "slot": {
        "start": 1408205,
        "end": 1417121,
        "originalEncodedSHA": "e637de27bacb212828d4f379ba7297c6e519365350c632555a76bc83bf340e19",
        "candidateEncodedSHA": "a0cc80477b0fa4fcb835fe9aedb197de8db7ecca16a876beeda3c811ec607abc"
      },
      "edits": [
        {
          "start": 6751,
          "end": 6813,
          "beforeSHA": "f98e4562ee39e6daf668dc7d6bcab352cccb285f870d5739089b0f305751f412",
          "afterSHA": "bd7010b2a15588b0bafed6c769bba84c29a740ca7c5f457d4a4495e01903b8a6",
          "beforeLen": 62,
          "afterLen": 2371
        },
        {
          "start": 9836,
          "end": 9926,
          "beforeSHA": "92430562c257a9b04537a0ee16c6897b45f3d56ec648c0ad039d8d07843e7727",
          "afterSHA": "38b59ae582dd7ed7cff8bff63aef0e5cdcb7c1bb6ea480e454d543943efb8f3d",
          "beforeLen": 90,
          "afterLen": 152
        },
        {
          "start": 11292,
          "end": 11392,
          "beforeSHA": "21045f03bf0da7cd61775793bfaad016cec753873b17a1e0a7c2294027e9a39e",
          "afterSHA": "81a5721454f8fd8972e757f5e388a0176b65576415f87a1043aebd1384d2de9c",
          "beforeLen": 100,
          "afterLen": 156
        },
        {
          "start": 11632,
          "end": 11743,
          "beforeSHA": "f86c376a7117cb0431d102145306974f81583d6f6a01a71ed723473835ebacfe",
          "afterSHA": "ba2cd2944bb5a5c79935fa09b2a7463c277f7acedd1740d59dbaf7547f1142d0",
          "beforeLen": 111,
          "afterLen": 134
        },
        {
          "start": 13339,
          "end": 13398,
          "beforeSHA": "ec1f842358fd218de0329f36a12db6656ea9c5045381008f9613af15a33792da",
          "afterSHA": "2f3c95b37ce7a5e1c948482fd9c317b755a657365e4cb471a29de605e1836649",
          "beforeLen": 59,
          "afterLen": 78
        },
        {
          "start": 13904,
          "end": 13986,
          "beforeSHA": "421689a1d223c09e235be80f08f33116a9e359e6b4039f3ce2e8e7dd982b5d38",
          "afterSHA": "e156e8835b0c6c599f82c648d094862ac55212028c03bed1990d8dd714b2cebc",
          "beforeLen": 82,
          "afterLen": 907
        },
        {
          "start": 14614,
          "end": 14664,
          "beforeSHA": "b0a98ccae5fffd816fa8b832b04fff3c115bebe25f558e020b9b86bb835f6c61",
          "afterSHA": "34300a2c8d284c34e1ac466f6b59042e6d93c61e462920e029c4b45b7d0a6d90",
          "beforeLen": 50,
          "afterLen": 370
        }
      ]
    }
  },
  "proof": {
    "worker.js": {
      "source": "d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b",
      "candidate": "ca0dc36a1d9e82dd0dfe91647dcce3eb75b30ebf6f8475d986ef6a784e134392",
      "sourceLen": 5813319,
      "candidateLen": 5813775,
      "candidateBytes": 5824402,
      "slots": [
        {
          "name": "city2d-world-calendar.js",
          "start": 3854464,
          "end": 3858436
        }
      ],
      "exactInverse": true
    },
    "world63-map296-entry.mjs": {
      "source": "966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d",
      "candidate": "fded37ef7b1caff5eebd36fa606a384e379b85797a81153888606f425894b436",
      "sourceLen": 2917956,
      "candidateLen": 2920996,
      "candidateBytes": 2920996,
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
        },
        {
          "name": "city2d-society.js",
          "start": 2562845,
          "end": 2737153
        }
      ],
      "exactInverse": true
    }
  }
});
const configured=Object.freeze({
  "city2d-world-calendar.js": [
    [
      " let sample=null;\n const clockWorldMs=",
      " let sample=null,walkGeneration=Object.freeze({}),walkRejectedAnchor=false;\n const clockWorldMs="
    ],
    [
      "   sample={...next,offset,floorWorldMs,receivedAt};",
      "   if(!sample||sample.epoch!==next.epoch)walkGeneration=Object.freeze({});\n   sample={...next,offset,floorWorldMs,receivedAt};walkRejectedAnchor=false;"
    ],
    [
      "  clear(){sample=null},",
      "  // Private visual phase only. No scene/business clock or persisted time is changed.\n  localWalkProjection(frameAt){\n   if(sample?.epoch!=='world63-dual-phase-v1'||!Number.isFinite(frameAt)||frameAt<sample.receivedAt)return null;\n   const phase=sample.phase+(sample.paused?0:Math.min(36000,frameAt-sample.receivedAt));\n   return Object.freeze({token:walkGeneration,epoch:sample.epoch,revision:sample.revision,\n    anchorWorldMs:sample.worldMs,anchorMotionMs:sample.phase,phase,paused:sample.paused,\n    contradiction:walkRejectedAnchor});\n  },\n  clear(){sample=null;walkGeneration=Object.freeze({});walkRejectedAnchor=false},"
    ],
    [
      "   if(!clockAnchorAccepted(sample,next,receivedAt))return false;",
      "   if(!clockAnchorAccepted(sample,next,receivedAt)){\n    // This is the original owner's actual raw-anchor rejection, not an\n    // inferred missing data read. It is private to local walker projection.\n    if(sample?.epoch==='world63-dual-phase-v1'&&next?.epoch===sample.epoch&&\n       (next.revision<sample.revision||next.worldMs<sample.worldMs||next.phase<sample.phase))walkRejectedAnchor=true;\n    return false;\n   }"
    ]
  ],
  "city2d-society.js": [
    [
      " const npcWorldTime=()=>world63OwnerPlay||world63ReadOnly?sceneClock.worldMs(performance.now()):incident.time();",
      " const npcWorldTime=()=>world63OwnerPlay||world63ReadOnly?sceneClock.worldMs(performance.now()):incident.time();\n // A private local-artwork fence is bound only to an already accepted\n // original scene clock and the original current identity. Rejected raw\n // anchors must not disappear into the ordinary legacy/missing proof path.\n let nativeWalkClockOwner=null;\n const nativeWalkIdentity=result=>{\n  const scope=visualReturnScope,me=result?.me,generation=roleGeneration(result);\n  if(!world63OwnerPlay||world63ReadOnly||sessionRejected||document.hidden||sceneWakePending||sceneAsleep||!me||me.suspended||\n   typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||result.visualReturnScope!==scope||\n   typeof me.cid!=='string'||!me.cid||!Number.isSafeInteger(generation)||generation<1||\n   !Number.isSafeInteger(result.worldVersion)||result.worldVersion<1||!Number.isSafeInteger(sceneWakeEpoch)||sceneWakeEpoch<0)return null;\n  return {scope,cid:me.cid,generation,scene:sceneWakeEpoch,worldVersion:result.worldVersion};\n };\n const sameNativeWalkOwner=(a,b)=>!!a&&!!b&&a.scope===b.scope&&a.cid===b.cid&&a.generation===b.generation&&a.scene===b.scene;\n const nativeWalkMatches=(clock,observed)=>!!clock&&!!observed&&clock.epoch===observed.epoch&&clock.revision===observed.revision&&\n  clock.worldMs===observed.anchorWorldMs&&clock.phase===observed.anchorMotionMs&&clock.paused===observed.paused;\n const rememberNativeWalkClockOwner=(result,accepted)=>{\n  const identity=nativeWalkIdentity(result);\n  if(nativeWalkClockOwner&&!sameNativeWalkOwner(nativeWalkClockOwner,identity))nativeWalkClockOwner=null;\n  if(!identity)return;\n  const observed=sceneClock.localWalkProjection?.(performance.now()),clock=readPublicClock(result.trafficClock);\n  if(observed&&nativeWalkClockOwner?.token===observed.token&&sameNativeWalkOwner(nativeWalkClockOwner,identity)&&\n     identity.worldVersion<nativeWalkClockOwner.worldVersion){\n   // Record the actual same-owner version contradiction at installation,\n   // before any tile can sample it. A later missing raw clock must not\n   // discard the already known fence even if it carries a larger version.\n   nativeWalkClockOwner=Object.freeze({...nativeWalkClockOwner,versionContradiction:true});return;\n  }\n  if(accepted!==true||!observed||observed.contradiction||!nativeWalkMatches(clock,observed))return;\n  nativeWalkClockOwner=Object.freeze({...identity,token:observed.token,versionContradiction:false});\n };\n const npcWalkProjection=()=>{\n  const identity=nativeWalkIdentity(data),observed=sceneClock.localWalkProjection?.(performance.now()),owner=nativeWalkClockOwner;\n  if(!identity||!observed||!owner||owner.token!==observed.token||!sameNativeWalkOwner(owner,identity))return null;\n  // The original scene-clock owner explicitly rejected a lower raw anchor.\n  // Even if the ordinary overview subsequently installs that result into\n  // data, this typed marker stays bound to the previously accepted owner.\n  if(observed.contradiction||owner.versionContradiction||identity.worldVersion<owner.worldVersion)\n   return Object.freeze({...observed,...identity,worldVersion:owner.worldVersion,contradiction:true});\n  if(identity.worldVersion!==owner.worldVersion||!nativeWalkMatches(readPublicClock(data.trafficClock),observed))return null;\n  return Object.freeze({...observed,...identity});\n };"
    ],
    [
      "sceneTime:incident.time,npcWorldTime,residentAgeTime,trafficTime,",
      "sceneTime:incident.time,npcWorldTime,npcWalkProjection,residentAgeTime,trafficTime,"
    ],
    [
      "'./city2d-world-calendar.js?v=w63owner2-r149-pr71'",
      "'./city2d-world-calendar.js?v=w63owner2-r149-pr71-native-door-phase-v1'"
    ],
    [
      "   data=result;\n   verifiedCaseSnapshot=effortClockAccepted?result:null;",
      "   data=result;\n   rememberNativeWalkClockOwner(result,effortClockAccepted);\n   verifiedCaseSnapshot=effortClockAccepted?result:null;"
    ],
    [
      "    strideSync.reset();effortDisplay.reset();effortShown=haltedEffort=null;journal?.reset();data=null;officialFarm=null;\n    observePersonalScope(world63OwnerPlay?result.visualReturnScope??null:null);",
      "    strideSync.reset();effortDisplay.reset();effortShown=haltedEffort=null;journal?.reset();data=null;officialFarm=null;\n    nativeWalkClockOwner=null;\n    observePersonalScope(world63OwnerPlay?result.visualReturnScope??null:null);"
    ],
    [
      "  const changed=next!==visualReturnScope;\n  if(changed){",
      "  const changed=next!==visualReturnScope;\n  if(next==null||changed)nativeWalkClockOwner=null;\n  if(changed){"
    ]
  ],
  "city2d.js": [
    [
      "  const npcFrame=world63OwnerPlay||world63ReadOnly?npcSceneSample(society?.npcWorldTime()):null;",
      "  const npcFrame=world63OwnerPlay||world63ReadOnly?npcSceneSample(society?.npcWorldTime()):null;\n  if(npcFrame&&world63OwnerPlay&&rebuilt&&!rebuilt.managed&&!document.hidden&&!indoor())\n   Object.defineProperty(npcFrame,'nativeWalkProjection',{value:society?.npcWalkProjection?.()??null});"
    ]
  ],
  "city2d-rebuild-game.js": [
    [
      "'./city2d-rebuild-walkers.js?v=verified-ground-rebind-v1'",
      "'./city2d-rebuild-walkers.js?v=verified-ground-rebind-v1-native-door-phase-v1'"
    ],
    [
      "sampler.sample(tile,frame?.artMs,frame?.hour,scale,admission)",
      "sampler.sample(tile,frame?.artMs,frame?.hour,scale,admission,\n      binding.mode==='approved'&&pin&&frame?.nativeWalkProjection?.scope===session.scope?frame.nativeWalkProjection:null)"
    ]
  ],
  "city2d-rebuild-walkers.js": [
    [
      "export function createRebuildWalkers({ground,person,pin}={}) {",
      "// Pure, private visual clock reconciliation. Use only the exact current\n// authenticated clock owner's token and monotonically accepted anchor.\n// The already observed visual phase may wait for a lower estimate to catch\n// up after pause/rate/revision corrections; it never creates elapsed time.\nfunction nativeWalkPhase(previous,evidence){\n  if(!evidence||typeof evidence.token!=='object'||evidence.token===null||\n    evidence.epoch!=='world63-dual-phase-v1'||typeof evidence.scope!=='string'||!/^[a-f0-9]{64}$/.test(evidence.scope)||\n    typeof evidence.cid!=='string'||!evidence.cid||!Number.isSafeInteger(evidence.generation)||evidence.generation<1||\n    !Number.isSafeInteger(evidence.revision)||evidence.revision<0||\n    !Number.isSafeInteger(evidence.scene)||evidence.scene<0||!Number.isSafeInteger(evidence.worldVersion)||evidence.worldVersion<1||\n    !Number.isSafeInteger(evidence.anchorWorldMs)||evidence.anchorWorldMs<0||\n    !Number.isSafeInteger(evidence.anchorMotionMs)||evidence.anchorMotionMs<0||\n    typeof evidence.paused!=='boolean'||!Number.isFinite(evidence.phase)||\n    evidence.phase<evidence.anchorMotionMs||evidence.phase-evidence.anchorMotionMs>36000||\n    evidence.paused&&evidence.phase!==evidence.anchorMotionMs)return null;\n  const same=!!previous&&previous.token===evidence.token&&previous.epoch===evidence.epoch&&\n    previous.scope===evidence.scope&&previous.cid===evidence.cid&&previous.generation===evidence.generation&&previous.scene===evidence.scene;\n  if(same&&(evidence.revision<previous.revision||evidence.worldVersion<previous.worldVersion||evidence.anchorWorldMs<previous.anchorWorldMs||\n    evidence.anchorMotionMs<previous.anchorMotionMs))return {invalid:true,fence:previous};\n  // A true original owner rejection keeps an accepted fence even before\n  // the first tile has admitted any local visual path.\n  if(evidence.contradiction===true)return {invalid:true,fence:{...evidence,contradiction:false,\n    high:same?Math.max(previous.high,evidence.phase):evidence.phase}};\n  if(previous&&!same)return {continuous:false,reset:true,state:{...evidence,high:evidence.phase},seconds:0};\n  const high=same?Math.max(previous.high,evidence.phase):evidence.phase;\n  return {continuous:same,reset:false,state:{...evidence,high},seconds:same?(high-previous.high)/1000:0};\n}\nexport function createRebuildWalkers({ground,person,pin}={}) {"
    ],
    [
      "  let artAnchor=0,motionAnchor=0,suspended=false,rebindDeparture=null,frameDeparture=null;",
      "  let artAnchor=0,motionAnchor=0,suspended=false,rebindDeparture=null,frameDeparture=null,walkPhase=null,walkPhasePresent=false,walkPhaseRejected=false;"
    ],
    [
      "    artAnchor=motionAnchor=0;suspended=false;rebindDeparture=frameDeparture=null;clearFrameRoutes();",
      "    artAnchor=motionAnchor=0;walkPhase=null;walkPhasePresent=walkPhaseRejected=false;suspended=false;rebindDeparture=frameDeparture=null;clearFrameRoutes();"
    ],
    [
      "  function suspend(){rebindDeparture=frameDeparture=null;clearFrameRoutes();if(previous!==null)suspended=true;}",
      "  function suspend(){rebindDeparture=frameDeparture=null;walkPhasePresent=false;clearFrameRoutes();if(previous!==null)suspended=true;}"
    ],
    [
      "  function sample(tile,ms,hour,scale=1,admission='start') {",
      "  function sample(tile,ms,hour,scale=1,admission='start',clockEvidence=null) {"
    ],
    [
      "    if(ms<previousMs)reset();\n    if(previousScale!==null&&scale!==previousScale){",
      "    const observed=pinKey?nativeWalkPhase(walkPhase,clockEvidence):null;\n    // Genuine clear/identity/anchor reversal invalidates prior admissions.\n    // An absent or unsupported clock proof retains the old conservative\n    // behavior. Only same-owner accepted phase can bridge projection drift.\n    if(observed?.invalid){\n      // Do not let another tile in this same contradictory frame become a\n      // fresh first admission. Retain the last accepted clock fence only.\n      const last=observed.fence??walkPhase;reset();walkPhase=last;walkPhaseRejected=true;return [];\n    }\n    if(!observed&&walkPhaseRejected)return [];\n    const provenContinuation=!!observed?.continuous&&walkPhasePresent;\n    if(observed?.reset||ms<previousMs&&!provenContinuation)reset();\n    const phaseContinuous=provenContinuation&&previousMotion!==null;\n    if(previousScale!==null&&scale!==previousScale&&!phaseContinuous){"
    ],
    [
      "    const motion=motionAnchor+(t-artAnchor)/scale;",
      "    const motion=phaseContinuous?previousMotion+observed.seconds:motionAnchor+(t-artAnchor)/scale;\n    if(phaseContinuous){\n      if(previousScale!==scale||ms<previousMs)admitFrom=motion;\n      artAnchor=t;motionAnchor=motion;\n    }\n    if(observed?.state)walkPhase=observed.state;\n    walkPhasePresent=!!observed?.state;\n    if(walkPhasePresent)walkPhaseRejected=false;"
    ]
  ]
});
function cacheEdits(raw){const out=[];for(const path of ['city2d-society.js','city2d-rebuild-game.js']){const prefix="'./"+path+'?v=';let at=0,count=0;while((at=raw.indexOf(prefix,at))>=0){const start=at+prefix.length,end=raw.indexOf("'",start),old=raw.slice(start,end);ck(/^[A-Za-z0-9.=&-]+$/.test(old),'exact cache edge');const replacement=old.includes('&retry=1')?old.replace('&retry=1','-'+tag+'&retry=1'):old+'-'+tag;out.push({start,end,old,replacement});count++;at=end+1}ck(count===(path==='city2d-society.js'?1:2),'exact cache edge count')}return out}
function apply(raw,ed){let out=raw,prior=0;for(const x of ed){ck(x.start>=prior&&raw.slice(x.start,x.end)===x.old,'exact source span');prior=x.end}for(const x of ed.slice().reverse())out=out.slice(0,x.start)+x.replacement+out.slice(x.end);let inverse=out;for(const x of ed){ck(inverse.slice(x.start,x.start+x.replacement.length)===x.replacement,'exact inverse span');inverse=inverse.slice(0,x.start)+x.old+inverse.slice(x.start+x.replacement.length)}ck(inverse===raw,'complete exact inverse');return out}
export function stageR1263NativeDoorPhaseLeaf(name,raw){const p=sourcePlan.leaves[name];ck(p&&typeof raw==='string'&&raw.length===p.sourceLen&&H(raw)===p.sourceSHA,'exact actual original leaf '+name);const edits=name==='city2d.js'?cacheEdits(raw):[];for(const [old,replacement] of configured[name]){const start=raw.indexOf(old);ck(start>=0&&raw.lastIndexOf(old)===start,'unique source anchor '+name);edits.push({start,end:start+old.length,old,replacement})}edits.sort((a,b)=>a.start-b.start);ck(edits.length===p.edits.length,'source edit count');for(let i=0;i<edits.length;i++){const a=edits[i],b=p.edits[i];ck(a.start===b.start&&a.end===b.end&&a.old.length===b.beforeLen&&a.replacement.length===b.afterLen&&H(a.old)===b.beforeSHA&&H(a.replacement)===b.afterSHA,'exact source edit pin '+name+' '+i)}const source=apply(raw,edits);ck(source.length===p.candidateLen&&H(source)===p.candidateSHA,'exact candidate leaf '+name);return{source,edits,candidate:H(source)}}
export function originalNativeDoorPhaseSlot(owner,name){const key=JSON.stringify('/'+name)+':"',i=owner.indexOf(key);ck(i>=0&&owner.lastIndexOf(key)===i,'unique exact packed slot '+name);const start=i+key.length,end=owner.indexOf('"',start),old=owner.slice(start,end);return{start,end,old,raw:gunzipSync(Buffer.from(old,'base64')).toString()}}
const gzip=async s=>Buffer.from(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()).toString('base64');
export async function prepareR1263NativeDoorPhase({originalWorker,originalEntry}){const owners={'worker.js':originalWorker,'world63-map296-entry.mjs':originalEntry},leaves={},originalLeaves={},out={},editsByOwner={};for(const [owner,raw] of Object.entries(owners)){const p=sourcePlan.proof[owner];ck(typeof raw==='string'&&raw.length===p.sourceLen&&H(raw)===p.source,'exact actual original owner '+owner);const edits=[];for(const [name,lp] of Object.entries(sourcePlan.leaves)){if(lp.owner!==owner)continue;const slot=originalNativeDoorPhaseSlot(raw,name),leaf=stageR1263NativeDoorPhaseLeaf(name,slot.raw),replacement=await gzip(leaf.source);ck(slot.start===lp.slot.start&&slot.end===lp.slot.end&&H(slot.old)===lp.slot.originalEncodedSHA&&H(replacement)===lp.slot.candidateEncodedSHA,'exact actual packed slot '+name);leaves[name]=leaf.source;originalLeaves[name]=slot.raw;edits.push({name,start:slot.start,end:slot.end,old:slot.old,replacement})}edits.sort((a,b)=>a.start-b.start);const candidate=apply(raw,edits);ck(candidate.length===p.candidateLen&&Buffer.byteLength(candidate)===p.candidateBytes&&H(candidate)===p.candidate,'exact candidate owner '+owner);for(const x of edits)ck(originalNativeDoorPhaseSlot(candidate,x.name).raw===leaves[x.name],'packed candidate exact '+x.name);out[owner]=candidate;editsByOwner[owner]=edits}
return{worker:out['worker.js'],entry:out['world63-map296-entry.mjs'],leaves,originalLeaves,editsByOwner,proof:sourcePlan}}
