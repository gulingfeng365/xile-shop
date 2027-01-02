// Exact current R1260 and two existing V6 source candidates. No deployment.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const visitorEdits=Object.freeze([
  {
    "start": 1466,
    "end": 1503,
    "before": "function sameRetailHandoffScope(a,b){",
    "after": "// Render-only time of an already accepted native retail-floor packet. The\n// server's final same-owner time selected this original shopping window.\n// A delayed independent local clock must not erase a confirmed model at\n// the door. The old local time remains the rollback detector, never a\n// new business clock. No seal, TTL, role, identity or geometry is renewed.\nexport function retailModelVisualTime(packet,raw,viewerScope,district,venue,pin){\n if(!validTime(raw)||typeof viewerScope!=='string'||!viewerScope||typeof district!=='string'||!district||typeof venue!=='string'||!venue||\n    typeof pin?.manifestDigest!=='string'||packet?.ok!==true||packet.available!==true||\n    packet.source!=='anonymous-current-street-scene-v1'||packet.mode!=='live-v1'||packet.surface!=='retail-floor'||\n    packet.modelOnly!==true||packet.formalPresence!==false||packet.formalWrites!==0||packet.modelPopulation!==25000000||packet.actualAttendance!==null||packet.actualPositions!==null||\n    packet.viewerScope!==viewerScope||packet.district!==district||packet.venue!==venue||!verifiedRetailClockPair(packet)||\n    typeof packet.scope?.epochId!=='string'||!packet.scope.epochId||!validTime(packet.scope.epochAt)||!validTime(packet.scope.worldVersion)||packet.scope.worldVersion===0||\n    packet.sealAsOfWorldMs<packet.scope.epochAt||packet.scope.topologyRevision!==parseInt(pin.manifestDigest.slice(0,13),16))return null;\n try{if(!sameRevision(packet.pin,pin))return null}catch{return null}\n const visual=Math.max(raw,packet.worldMs);\n return visual-packet.sealAsOfWorldMs<=LAG?visual:null;\n}\nfunction sameRetailHandoffScope(a,b){"
  },
  {
    "start": 5201,
    "end": 5330,
    "before": "    // deadline. A future packet is retained but sample() still renders\n    // nothing from it before the original owner worldMs.",
    "after": "    // deadline. Sampling uses only the admitted final owner worldMs or\n    // later raw elapsed time under the same original viewer."
  },
  {
    "start": 5331,
    "end": 5563,
    "before": "    const retained=(p,deadline)=>p&&stamp<deadline&&verifiedRetailClockPair(p)&&\n     p.viewerScope===session.scope&&p.venue===lot?.id&&p.district===lot?.district&&\n     sameRevision(p.pin,session.pin)&&prior-p.sealAsOfWorldMs<=LAG;",
    "after": "    const retained=(p,deadline)=>p&&stamp<deadline&&\n     retailModelVisualTime(p,prior,session.scope,lot?.district,lot?.id,session.pin)!==null;"
  },
  {
    "start": 7314,
    "end": 7534,
    "before": "    // Old metadata and its absolute deadline remain unchanged. Only the\n    // exact individually re-verified intersection is sampled until the\n    // new packet's own world time. Never keep a vanished/changed identity.",
    "after": "    // Retain only the exact common old proofs and original deadline as\n    // staging metadata. Sampling promotes the valid new owner packet at\n    // its own final time; no old identity receives extended authority."
  },
  {
    "start": 8591,
    "end": 9112,
    "before": "  if(handoff){\n   if(stamp>=handoffExpires||t-handoff.sealAsOfWorldMs>LAG)discardHandoff();\n   else if(t>=handoff.worldMs){packet=handoff;expires=handoffExpires;discardHandoff()}\n  }\n  if(!packet)return [];\n  if(stamp>=expires||t-packet.sealAsOfWorldMs>LAG){packet=null;expires=0;return []}\n  if(t<packet.worldMs)return [];\n  const out=[];\n  for(const {plan} of uniqueRetailProofs(packet,false).values()){\n   const q=projectSealedShopThreshold({packet,plan,lot,floor:pose,view:floorView(packet,session,lot,pose,t,plan)});",
    "after": "  if(handoff){\n   const nextVisual=retailModelVisualTime(handoff,t,session.scope,lot.district,lot.id,session.pin);\n   if(stamp>=handoffExpires||nextVisual===null)discardHandoff();\n   else{packet=handoff;expires=handoffExpires;discardHandoff()}\n  }\n  if(!packet)return [];\n  const visual=retailModelVisualTime(packet,t,session.scope,lot.district,lot.id,session.pin);\n  if(stamp>=expires||visual===null){packet=null;expires=0;return []}\n  const out=[];\n  for(const {plan} of uniqueRetailProofs(packet,false).values()){\n   const q=projectSealedShopThreshold({packet,plan,lot,floor:pose,view:floorView(packet,session,lot,pose,visual,plan)});"
  }
]);
export const variants=Object.freeze({
  "actual": {
    "visitor": {
      "source": "82afd47637a3d9f3c563d6694bd068758c8d3631ea0ebc8a470e2a6c8535b186",
      "candidate": "dca836d17b48433a7b75298d671af3a9507d9fe0126ae802554f50c854bb809e",
      "spans": [
        [
          1466,
          1503
        ],
        [
          5201,
          5330
        ],
        [
          5331,
          5563
        ],
        [
          7314,
          7534
        ],
        [
          8591,
          9112
        ]
      ]
    },
    "game": {
      "source": "8d21bc55d8717b7514c4202f2e4bfbaf771ae2ee0ac0a5bc25fe0021f6f5b6c7",
      "candidate": "408001cde7d823132bc09d3e59335e5a0c494272f3bb22dfed93e34a266cfa9d",
      "start": 1953,
      "end": 2064,
      "before": "'./city2d-retail-model-visitors.js?v=retail-foyer-gait-v1-handoff-timeout-1ce1aaf6-signed-building-vertical-v1'",
      "after": "'./city2d-retail-model-visitors.js?v=retail-foyer-gait-v1-handoff-timeout-1ce1aaf6-signed-building-vertical-v1-retail-final-floor-dca836d17b48'"
    },
    "threshold": "ebe42a4435763dbaa61053fecc223ad4bc5d08da8539690586b707b283915289"
  },
  "currentIndependentV6": {
    "visitor": {
      "source": "c5cc26b6e6a20f60581d6aa1fece1797ac3521da17de84e880b1fb330bcb472a",
      "candidate": "8add998e398472ca10b72be54519566eb67c6060a39621317fc3469f8d42039b",
      "spans": [
        [
          1492,
          1529
        ],
        [
          5227,
          5356
        ],
        [
          5357,
          5589
        ],
        [
          7340,
          7560
        ],
        [
          8617,
          9138
        ]
      ]
    },
    "game": {
      "source": "0e120982d3f7ada887051c57c3165bb4d83a7d964912f88fa7c211947afd6a6d",
      "candidate": "f8f0222ddca1ec7df68dbef477d907f9daa5236a80ce4c7bb6ec1c7f793f63ac",
      "start": 2005,
      "end": 2142,
      "before": "'./city2d-retail-model-visitors.js?v=retail-foyer-gait-v1-handoff-timeout-1ce1aaf6-signed-building-vertical-v1-r1260-v6-05d2fd5878481355'",
      "after": "'./city2d-retail-model-visitors.js?v=retail-foyer-gait-v1-handoff-timeout-1ce1aaf6-signed-building-vertical-v1-r1260-v6-05d2fd5878481355-retail-final-floor-8add998e3984'"
    },
    "threshold": "ac5bc43daf42cd8e7a8e8c723d750d42914743a5c09de1fb5c9a1aa9151a50f4"
  },
  "ordinaryEvidenceV6": {
    "visitor": {
      "source": "bff72b24e6bde9886f605354f99f4f0dfaf49230e4d7836b8d0788ea6113225e",
      "candidate": "4d0d5d25a6ddf40ddbabbf54e570ca8f799bb8e9b8d30befbed69df3dcf5a009",
      "spans": [
        [
          1492,
          1529
        ],
        [
          5227,
          5356
        ],
        [
          5357,
          5589
        ],
        [
          7340,
          7560
        ],
        [
          8617,
          9138
        ]
      ]
    },
    "game": {
      "source": "a31f470774b64f6d9835c342a0ebcb4a2f9947bac2fdb77c44c69e6cc523d546",
      "candidate": "9bc4b58dcbbdbe5fc881de33c8a6ad0884dd2578187952949368389acb5467b4",
      "start": 2005,
      "end": 2142,
      "before": "'./city2d-retail-model-visitors.js?v=retail-foyer-gait-v1-handoff-timeout-1ce1aaf6-signed-building-vertical-v1-r1260-v6-0d85fd6f54c110d0'",
      "after": "'./city2d-retail-model-visitors.js?v=retail-foyer-gait-v1-handoff-timeout-1ce1aaf6-signed-building-vertical-v1-r1260-v6-0d85fd6f54c110d0-retail-final-floor-4d0d5d25a6dd'"
    },
    "threshold": "df0bc6168e08b9750a8eaed7abdd76cd7e2ab4e19240532357853a8baa4fe062"
  }
});
function applyUnique(source,edits,from='before',to='after'){
 let t=source;
 for(const e of edits){if(!e[from]||t.indexOf(e[from])<0||t.indexOf(e[from])!==t.lastIndexOf(e[from]))throw Error('exact unique span');t=t.replace(e[from],()=>e[to])}
 return t;
}
function get(variant,kind){const p=variants[variant]?.[kind];if(!p||!['visitor','game'].includes(kind))throw Error('unknown pinned variant');return p}
export function compose(variant,kind,source){
 const p=get(variant,kind);if(sha(source)!==p.source)throw Error('exact source required');
 const edits=kind==='visitor'?visitorEdits:[p],t=applyUnique(source,edits);
 if(sha(t)!==p.candidate)throw Error('candidate digest');
 return t;
}
export function inverse(variant,kind,candidate){
 const p=get(variant,kind);if(sha(candidate)!==p.candidate)throw Error('exact candidate required');
 const edits=kind==='visitor'?visitorEdits:[p],raw=applyUnique(candidate,edits.slice().reverse(),'after','before');
 if(sha(raw)!==p.source)throw Error('inverse digest');
 return raw;
}
