// Isolated source composition. Never deploys or reads/writes game state.
import {createHash} from 'node:crypto';
import {wageSinkPins as reviewed} from './r891-enterprise-wage-sink-compose.mjs';

export const release = Object.freeze({fixtureSource:'e8294223159b2e841839c771df8c595bd4795f90', runtime:1150, workerVersion:'683c4f09-3d6f-4959-943a-be68a3af9df8'});
export const pins = Object.freeze([
  {
    "name": "pop-service-pilot-runtime.mjs",
    "before": "88bc6e6c07bc6c5afa6d6a52b84b5b336f4ec60d924560a372b1d4000aa0e02d",
    "after": "46d709eec61ebe11ff6f2cc8033808e1064cbcf0102132476f4f634a1d45d082",
    "bytes": 1360991,
    "patchedBytes": 1360873
  },
  {
    "name": "pop-retail-pilot-runtime.mjs",
    "before": "a4c8573b14d28a111c6cd7c5847a6b611aad1836ba92f2a723cdfb29f8054c6a",
    "after": "093572882e5eba1d8c22ebb534b92af557ffb676f7f99f7cc7da4f6307dcfed4",
    "bytes": 1345397,
    "patchedBytes": 1345279
  },
  {
    "name": "worker.js",
    "before": "35bcbb2675230690312a614a1f541e5ee4307d6124aaf53d963302659debb64f",
    "after": "ef0338b3acc559a5ea3d4b282c903eeb1ef6a6ba7c5d65ea096657eb9ee3044c",
    "bytes": 5807443,
    "patchedBytes": 5807325
  }
].map(Object.freeze));
const digest = s=>createHash('sha256').update(s).digest('hex');
function exactReplace(source, a, b) {
  if (!a || !b || source.includes(b) || source.indexOf(a)<0 || source.indexOf(a)!==source.lastIndexOf(a)) throw Error('wage guard: missing or ambiguous source anchor');
  return source.replace(a,()=>b);
}
function wageRoute(source, name) {
  const key='case"'+name+'"', i=source.indexOf(key);
  if(i<0 || i!==source.lastIndexOf(key)) throw Error('wage guard: ambiguous ordinary worker route');
  // dutyPay shares a body with reportIn and cancelDuty.
  const end=source.indexOf(name==='pay'?'case"takeover"':'case"homeMarket"',i+key.length);
  if(end<0) throw Error('wage guard: missing ordinary worker route end');
  return source.slice(i,end);
}
export function compose(name, source, direction='forward') {
  if(direction!=='forward' && direction!=='reverse') throw Error('unknown direction');
  const p=pins.find(q=>q.name===name), spec=reviewed.find(q=>q.name===name);
  if (!p || !spec || spec.steps.length!==2 || typeof source!=='string') throw Error('wage guard: unsupported module');
  const forward=direction==='forward';
  if (Buffer.byteLength(source)!==(forward?p.bytes:p.patchedBytes) || digest(source)!==(forward?p.before:p.after)) throw Error('wage guard: baseline mismatch '+name);
  const steps=forward?spec.steps:[...spec.steps].reverse().map(([a,b])=>[b,a]);
  const transformed=steps.reduce((s,[a,b])=>exactReplace(s,a,b),source);
  if(Buffer.byteLength(transformed)!==(forward?p.patchedBytes:p.bytes) || digest(transformed)!==(forward?p.after:p.before)) throw Error('wage guard: output mismatch '+name);
  if([...steps].reverse().reduce((s,[a,b])=>exactReplace(s,b,a),transformed)!==source) throw Error('wage guard: inverse mismatch');
  for(const route of ['pay','dutyPay']) if(wageRoute(source,route)!==wageRoute(transformed,route)) throw Error('ordinary worker wage route changed: '+route);
  return transformed;
}
// Do not mutate caller-owned source or expose a partially patched collection on error.
export function stage(parts, direction='forward'){
  if(!(parts instanceof Map) || !pins.every(p=>parts.has(p.name))) throw Error('wage guard requires all three pinned providers');
  const staged=new Map(parts);
  for(const {name} of pins) staged.set(name,compose(name,parts.get(name),direction));
  return staged;
}

// Apply to the two *unpacked* official assets together with all three
// server providers. Only a completely verified collection may be repacked.
export const assets = Object.freeze([
 {name:'/city2d-enterprise.js',
  before:'bed607b1173b1abb42f73ea2569a0e7e1506fd3009cb0168cfe050e7fc5ff223',
  after:'610e8ae0bd892135a31d5f9f40afc0ab2b1095240da888fc2020c5b0bb78dd5f',
  from:"    add('发放工资 12 联邦币','payWages');",
  to:"    text.push('柜台暂不支持发薪。员工仍可按原流程领取已结算的工资。');"},
 {name:'/city2d.js',
  before:'49af19091757f098082bb77a6614a3bb3c077280f7494820ad0b0a96a8916b05',
  after:'d5d39c15a4f1a7bcd2b4074607f64a2ac397fb98cff51e51431dab11b416f258',
  from:"-licensed-service-state-v1';",to:"-licensed-service-state-v1-payee-check-v1';"}
].map(Object.freeze));
export function stageComplete(parts,direction='forward'){
 if(!(parts instanceof Map)||!assets.every(p=>parts.has(p.name)))throw Error('both desk assets required');
 const staged=stage(parts,direction), forward=direction==='forward';
 for(const {name,before,after,from,to} of assets){
  const src=parts.get(name), [a,b]=forward?[from,to]:[to,from];
  if(typeof src!=='string'||digest(src)!==(forward?before:after))throw Error('unexpected desk asset '+name);
  const next=exactReplace(src,a,b);
  if(digest(next)!==(forward?after:before)||exactReplace(next,b,a)!==src)throw Error('desk asset mismatch '+name);
  staged.set(name,next);
 }
 return staged;
}
