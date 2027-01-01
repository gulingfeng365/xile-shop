// #29 independent source-only candidate: official R1244 exact modern asset.
// Never launch a game, fetch data, deploy or touch the existing shared host.
import {createHash} from 'node:crypto';

export const asset='/city2d-rebuild-population.js';
export const baseline='855976367fb2370fb9d204f5f3e10cde91a8d639afd977a34dde42ad05a5949c';
export const candidate='6a11b972e8f1abfe8e6f8b469e867be3b3d0c0a856f347dc1b3608c195963628';
export const hostImportFrom="import {createStreetPopulation} from './city2d-rebuild-population.js?v=retail-current-model-v1';";
export const hostImportTo="import {createStreetPopulation} from './city2d-rebuild-population.js?v=retail-current-model-v1-order-6a11b972e8f1';";
const edits=[
  [
    " let status=enabled?'idle':'not-enabled';",
    " let status=enabled?'idle':'not-enabled',acceptedOrder=null;\n const validRoster=q=>Array.isArray(q.plans)&&q.plans.length<=8&&q.plans.every(p=>/^anon-model-[a-f0-9]{64}$/.test(p?.modelId??''))&&\n  new Set(q.plans.map(p=>p.modelId)).size===q.plans.length;\n // Compare only one authenticated current owner/epoch/map/district. A\n // historical view or intentional elapsed-time rewind starts separately.\n const currentOrder=q=>({scope:q.viewerScope,district:q.district,pin:q.pin,epochId:q.scope.epochId,epochAt:q.scope.epochAt,\n  sealSequence:q.sealSequence,sealTime:q.sealAsOfWorldMs,worldMs:q.worldMs,scopeMs:q.scope.worldMs});\n function regressive(q){\n  const a=acceptedOrder,b=currentOrder(q);\n  return mode==='live-v1'&&a&&a.scope===b.scope&&a.district===b.district&&sameRevision(a.pin,b.pin)&&\n   a.epochId===b.epochId&&a.epochAt===b.epochAt&&(b.sealSequence<a.sealSequence||b.sealTime<a.sealTime||\n    b.worldMs<a.worldMs||b.scopeMs<a.scopeMs||b.sealSequence===a.sealSequence&&b.sealTime!==a.sealTime);\n }"
  ],
  [
    "  hidden=true;\n  clear(",
    "  hidden=true;acceptedOrder=null;\n  clear("
  ],
  [
    "  mode=m;clear(m==='off'?'off':'idle');return true;",
    "  mode=m;acceptedOrder=null;clear(m==='off'?'off':'idle');return true;"
  ],
  [
    "  packet=null;change('projection-unavailable');\n }\n async function read",
    "  packet=null;until=shown=0;screenEvaluated=false;change('projection-unavailable');\n }\n async function read"
  ],
  [
    "    q.modelOnly!==true||q.district!==d||!near(q.viewport,p)||!Array.isArray(q.plans)||q.plans.length>8||\n    q.available&&(q.scope?.topologyRevision!==parseInt(session.pin.manifestDigest.slice(0,13),16)||\n     !validTime(q.worldMs)||!validTime(q.sealAsOfWorldMs)||q.worldMs<q.sealAsOfWorldMs))",
    "    q.modelOnly!==true||q.district!==d||!near(q.viewport,p)||!validRoster(q)||\n    q.available&&(q.scope?.topologyRevision!==parseInt(session.pin.manifestDigest.slice(0,13),16)||\n     typeof q.scope?.epochId!=='string'||!q.scope.epochId||!validTime(q.scope.epochAt)||!validTime(q.scope.worldMs)||\n     !validTime(q.sealSequence)||q.sealSequence===0||!validTime(q.worldMs)||!validTime(q.sealAsOfWorldMs)||\n     q.sealAsOfWorldMs<q.scope.epochAt||q.sealAsOfWorldMs>q.scope.worldMs||q.scope.worldMs>q.worldMs))"
  ],
  [
    "   // If the owner has just re-attested the identical still-fresh scene,",
    "   // Never replace a currently accepted view with an older successful\n   // seal/clock response. Existing retry preserves only its ORIGINAL TTL\n   // and current scope/viewport; no authority or time is renewed here.\n   if(regressive(q)){retry(job);return}\n   if(mode==='live-v1')acceptedOrder=currentOrder(q);\n   // If the owner has just re-attested the identical still-fresh scene,"
  ],
  [
    "  if(last&&(last.scope!==session.scope||mode==='live-v1'&&t<last.t)||",
    "  if(last&&(last.scope!==session.scope||mode==='live-v1'&&t<last.t))acceptedOrder=null;\n  if(last&&(last.scope!==session.scope||mode==='live-v1'&&t<last.t)||"
  ],
  [
    "historical:()=>mode==='historical-v1',close:()=>clear('idle')",
    "historical:()=>mode==='historical-v1',close:()=>{acceptedOrder=null;clear('idle')}"
  ]
];
const digest=s=>createHash('sha256').update(s,'utf8').digest('hex');
function unique(s,from,to){
 if(typeof s!=='string'||s.split(from).length!==2)throw Error('street population anchor is absent or ambiguous');
 return s.replace(from,to);
}
function apply(source,reverse){
 const expected=reverse?candidate:baseline,output=reverse?baseline:candidate;
 if(typeof source!=='string'||digest(source)!==expected)throw Error('street population exact source hash mismatch');
 let result=source;
 for(const [from,to] of reverse?[...edits].reverse():edits)
  result=reverse?unique(result,to,from):unique(result,from,to);
 if(digest(result)!==output)throw Error('street population exact output hash mismatch');
 return result;
}
export const composeStreetPopulation=source=>apply(source,false);
export const reverseStreetPopulation=source=>apply(source,true);
// The designated map integration owner calls this only on an exact verified
// shared source; no complete host replacement or other import changes here.
export const composeStreetPopulationImport=source=>unique(source,hostImportFrom,hostImportTo);
export const reverseStreetPopulationImport=source=>unique(source,hostImportTo,hostImportFrom);
