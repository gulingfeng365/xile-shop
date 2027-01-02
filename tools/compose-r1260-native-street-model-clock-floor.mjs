// Exact actual R1260 raw leaves. The shared packed entry belongs to the integration owner.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const plans=Object.freeze({
  "population": {
    "source": "6a11b972e8f1abfe8e6f8b469e867be3b3d0c0a856f347dc1b3608c195963628",
    "candidate": "94b56ef6a1d4e2f23f8959cbdc3edddb02a89ce8ce7d78fd0ef7f71eb9720f39",
    "edits": [
      {
        "start": 773,
        "end": 822,
        "before": "const validTime=t=>Number.isSafeInteger(t)&&t>=0;",
        "after": "const validTime=t=>Number.isSafeInteger(t)&&t>=0;\n// Render-only lower bound from the already authenticated owner packet.\n// Its final recheck clock filtered current plan windows, while scope.worldMs\n// is the earlier same owner observation. Never change the game clock, renew\n// a packet, extrapolate elapsed wall time, or rebind a different epoch.\nexport function streetModelVisualTime(packet,raw,mode,viewerScope,district,pin){\n if(!validTime(raw))return null;\n if(mode!=='live-v1')return raw;\n if(typeof viewerScope!=='string'||!viewerScope||typeof district!=='string'||!district||typeof pin?.manifestDigest!=='string'||packet?.available!==true||packet.mode!==mode||packet.viewerScope!==viewerScope||packet.district!==district||typeof packet.scope?.epochId!=='string'||!packet.scope.epochId||!validTime(packet.scope.epochAt)||\n    !Number.isSafeInteger(packet.scope.topologyRevision)||packet.scope.topologyRevision!==parseInt(pin?.manifestDigest?.slice(0,13),16)||packet.source!=='anonymous-current-street-scene-v1'||packet.modelOnly!==true||packet.formalPresence!==false||packet.formalWrites!==0||\n    !validTime(packet.scope?.worldMs)||!validTime(packet.worldMs)||!validTime(packet.sealAsOfWorldMs)||\n    packet.sealAsOfWorldMs<packet.scope.epochAt||packet.sealAsOfWorldMs>packet.scope.worldMs||packet.scope.worldMs>packet.worldMs)return null;\n try{if(!sameRevision(packet.pin,pin))return null}catch{return null}\n return Math.max(raw,packet.worldMs);\n}"
      },
      {
        "start": 5367,
        "end": 5423,
        "before": "  try{if(mode==='live-v1'&&last&&packet&&job.mode===mode",
        "after": "  const retryVisual=last&&packet?streetModelVisualTime(packet,last.t,mode,session.scope,last.d,session.pin):null;\n  try{if(mode==='live-v1'&&last&&packet&&job.mode===mode"
      },
      {
        "start": 5610,
        "end": 5758,
        "before": "    last.d===packet.district&&near(last.p,packet.viewport)&&last.t>=packet.sealAsOfWorldMs&&\n    last.t-packet.sealAsOfWorldMs<=fresh&&now()<until){",
        "after": "    last.d===packet.district&&near(last.p,packet.viewport)&&\n    retryVisual!==null&&retryVisual>=packet.sealAsOfWorldMs&&\n    retryVisual-packet.sealAsOfWorldMs<=fresh&&now()<until){"
      },
      {
        "start": 8055,
        "end": 8117,
        "before": "   const emptyStillEvaluated=mode==='live-v1'&&screenEvaluated",
        "after": "   const priorVisual=last&&packet?streetModelVisualTime(packet,last.t,mode,session.scope,last.d,session.pin):null;\n   const emptyStillEvaluated=mode==='live-v1'&&screenEvaluated"
      },
      {
        "start": 8233,
        "end": 8343,
        "before": "    last.t>=packet.sealAsOfWorldMs&&last.t-packet.sealAsOfWorldMs<=fresh&&sameEvaluatedStreetPacket(packet,q);",
        "after": "    priorVisual!==null&&priorVisual>=packet.sealAsOfWorldMs&&\n    priorVisual-packet.sealAsOfWorldMs<=fresh&&sameEvaluatedStreetPacket(packet,q);"
      },
      {
        "start": 10850,
        "end": 11048,
        "before": "  const nearEdge=mode==='live-v1'&&packet&&stamp<until&&t>=packet.sealAsOfWorldMs&&\n   t-packet.sealAsOfWorldMs<=fresh&&Math.hypot(p[0]-packet.viewport[0],p[1]-packet.viewport[1])>=recenterDistance;",
        "after": "  const visualTime=packet?streetModelVisualTime(packet,t,mode,session.scope,d,session.pin):null;\n  const nearEdge=mode==='live-v1'&&packet&&stamp<until&&visualTime!==null&&visualTime>=packet.sealAsOfWorldMs&&\n   visualTime-packet.sealAsOfWorldMs<=fresh&&Math.hypot(p[0]-packet.viewport[0],p[1]-packet.viewport[1])>=recenterDistance;"
      },
      {
        "start": 11497,
        "end": 11725,
        "before": "  if(mode==='live-v1'&&t-packet.sealAsOfWorldMs>fresh){\n   packet=null;change('sealed-model-stale');return [];\n  }\n  const result=[];\n  for(const plan of packet.plans){\n   const q=sampleAnonymousCurrentStreetPlan(plan,packet,t);",
        "after": "  if(visualTime===null||mode==='live-v1'&&visualTime-packet.sealAsOfWorldMs>fresh){\n   packet=null;change('sealed-model-stale');return [];\n  }\n  const result=[];\n  for(const plan of packet.plans){\n   const q=sampleAnonymousCurrentStreetPlan(plan,packet,visualTime);"
      }
    ]
  },
  "game": {
    "source": "8d21bc55d8717b7514c4202f2e4bfbaf771ae2ee0ac0a5bc25fe0021f6f5b6c7",
    "candidate": "073843b1c693d8378547e7ba7f9ad41df2239babc9f9cc7db0a2391f2628c5dc",
    "edits": [
      {
        "start": 1809,
        "end": 1886,
        "before": "'./city2d-rebuild-population.js?v=retail-current-model-v1-order-6a11b972e8f1'",
        "after": "'./city2d-rebuild-population.js?v=retail-current-model-v1-order-94b56ef6a1d4'"
      }
    ]
  }
});
function validate(name,raw){const p=plans[name];if(!p||sha(raw)!==p.source)throw Error('exact original required');let end=0;for(const e of p.edits){if(e.start<end||raw.slice(e.start,e.end)!==e.before)throw Error('original span');end=e.end}return p}
export function compose(name,raw){const p=validate(name,raw);let s=raw;for(const e of p.edits.slice().reverse())s=s.slice(0,e.start)+e.after+s.slice(e.end);if(sha(s)!==p.candidate)throw Error('candidate digest');return s}
export function inverse(name,candidate){const p=plans[name];if(!p||sha(candidate)!==p.candidate)throw Error('exact candidate required');let d=0;const edits=p.edits.map(e=>{const i=e.start+d;d+=e.after.length-e.before.length;return {...e,start:i,end:i+e.after.length}});let raw=candidate;for(const e of edits.reverse()){if(raw.slice(e.start,e.end)!==e.after)throw Error('inverse span');raw=raw.slice(0,e.start)+e.before+raw.slice(e.end)}validate(name,raw);return raw}
