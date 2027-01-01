// R1245 original formal map stamina transport/recovery source-only candidate.
// No owner, receipt, elapsed-time/position logic, private data, or deployment.
import {createHash} from 'node:crypto';
export const strideRecoveryAssets=Object.freeze({
 '/city2d-society.js':Object.freeze({parent:'world63-map296-entry.mjs',from:'88000c2b301efe19edfecde37bc7bce66b4fd3f91976e5183019eb2b3fdb2581',to:'4ac61c55e0f436d7b5e2b5fbb03e17a850de207803216375172f300b5fa0255d'}),
 '/city2d.js':Object.freeze({parent:'world63-map296-entry.mjs',from:'ea4f54dd6b11afc9d87e6b861889d80e07e24849e17c1135bed5536cf17ebbd4',to:'d361e83a34eb0ebe23c5eb9eb38965811fb765c7c24befaabbc5a370ee8a10b5'}),
 '/open-world.html':Object.freeze({parent:'worker.js',from:'fc8a6999cf4678dfe5526925d3d189d4ae927c67f5d39f118dc1e04424e9d1f5',to:'e3b303e914bad79adf52cfb3ee39a9aeb213018639e2b9343a6a0931a2758ad2'})
});
const edits=Object.freeze({
 '/city2d-society.js':[
  [
    "const {data,busy,overviewAuthRejected,overviewRecovery,...options}=readInputs();\n  if(busy||overviewAuthRejected||overviewRecovery&&options.hidden)return; // preserve a pending read recovery until foreground",
    "const {data,busy,overviewAuthRejected,overviewRecovery,strideRecoveryRead,...options}=readInputs();\n  if(busy||overviewAuthRejected||overviewRecovery&&options.hidden)return; // preserve a pending read recovery until foreground\n  // The original confirmed-role GET, never a POST or new timer, must\n  // continue at the existing cadence even if a one-shot recovery flag\n  // was consumed by an early return or a blocked foreground read.\n  if(strideRecoveryRead===true){if(!options.hidden){if(options.syncAfterError)clearSyncAfterError();return sync()}return}"
  ],
  [
    "...(pair?{signal:AbortSignal.timeout(15000)}:{}),...(command.type==='stride'&&command.run===false?{keepalive:true}:{})",
    "...(pair?{signal:AbortSignal.timeout(15000)}:command.type==='stride'?{signal:AbortSignal.timeout(12000)}:{}),...(command.type==='stride'&&command.run===false?{keepalive:true}:{})"
  ],
  [
    "   if(data&&command&&command.type==='pulse')syncAfterError=true;",
    "   if(data&&command&&command.type==='pulse')syncAfterError=true;\n   // The original stride transport retains its request identifier. After\n   // an uncertain/failed stride, first obtain a genuine current owner\n   // snapshot, then retry that original action; GET never acknowledges it.\n   if(world63OwnerPlay&&data&&command?.type==='stride'&&!sessionRejected&&!overviewAuthRejected){\n    strideNeedsRead=true;syncAfterError=true;\n   }"
  ],
  [
    "readInputs:()=>({data,busy,officialNational:world63OwnerPlay,readOnly:world63ReadOnly,hidden:document.hidden,tramActive:!!data?.me?.tram&&cab.active(),dialogOpen:dialog.open,tab,focusInside:body.contains(document.activeElement),syncAfterError,overviewAuthRejected,overviewRecovery}),",
    "readInputs:()=>({data,busy,officialNational:world63OwnerPlay,readOnly:world63ReadOnly,hidden:document.hidden,tramActive:!!data?.me?.tram&&cab.active(),dialogOpen:dialog.open,tab,focusInside:body.contains(document.activeElement),syncAfterError,overviewAuthRejected,overviewRecovery,strideRecoveryRead:world63OwnerPlay&&(strideNeedsRead||overviewRecovery&&strideSync.holding())}),"
  ],
  [
    "if(strideNeedsRead)return {...effortDisplay.sample(data.me,projected,now,false,{hold:true,clock}),\n    canRun:false,stopPending:true};",
    "if(strideNeedsRead)return {...effortDisplay.sample(data.me,projected,now,false,{hold:true,clock}),\n    canRun:false,stopPending:strideSync.confirming(),ownerReadPending:true};"
  ],
  [
    "return strideSync.confirming()?{...haltedEffort,canRun:false,stopPending:true}:",
    "return strideSync.confirming()?{...haltedEffort,canRun:false,stopPending:true,ownerReadPending:overviewRecovery}:"
  ]
],
 '/city2d.js':[
  [
    "const label=(stride.stopPending?'停止同步中':stride.winded?'放慢脚步':!stride.canRun?'需要休养':sprintCaption?'跑步':'恢复')+' · 耐力 '+level.toFixed(1)+'%';",
    "const label=(stride.ownerReadPending?'运动状态核实中':stride.stopPending?'停止同步中':stride.winded?'放慢脚步':!stride.canRun?'需要休养':sprintCaption?'跑步':'恢复')+' · 耐力 '+level.toFixed(1)+'%';"
  ],
  ["import * as societyModule from './city2d-society.js?v=case-clock-1180-retail-88000c2b301e';","import * as societyModule from './city2d-society.js?v=case-clock-1180-retail-88000c2b301e-stride-recovery-4ac61c55e0f4';"]
],
 '/open-world.html':[
  [
    "-street-order-retail-v1\"",
    "-street-order-retail-v1-stride-recovery-v1\""
  ]
]
});
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
function unique(s,old,next){
 const at=s.indexOf(old);if(at<0||at!==s.lastIndexOf(old))throw Error('R1245 stride source anchor missing/ambiguous');
 return s.slice(0,at)+next+s.slice(at+old.length);
}
function transform(path,source,reverse=false){
 const pin=strideRecoveryAssets[path];
 if(!Object.hasOwn(strideRecoveryAssets,path)||typeof source!=='string'||sha(source)!==(reverse?pin.to:pin.from))throw Error('R1245 stride exact source mismatch');
 let out=source;
 for(const [a,b] of reverse?[...edits[path]].reverse():edits[path])
  out=reverse?unique(out,b,a):unique(out,a,b);
 if(sha(out)!==(reverse?pin.from:pin.to))throw Error('R1245 stride exact output mismatch');
 return out;
}
// Exact independent assets; the unified integration owner must preserve the
// current overlay parent, HTML cache reference and unrelated candidate edits.
export function composeR1245StrideRecoveryAsset(path,source){
 const candidate=transform(path,source);
 if(transform(path,candidate,true)!==source)throw Error('R1245 stride exact inverse mismatch');
 return candidate;
}
export const reverseR1245StrideRecoveryAsset=(path,candidate)=>transform(path,candidate,true);
