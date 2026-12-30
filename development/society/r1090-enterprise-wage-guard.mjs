// Isolated source composition. Never deploys or reads/writes game state.
import {createHash} from 'node:crypto';
import {wageSinkPins as reviewed} from './r891-enterprise-wage-sink-compose.mjs';

export const release = Object.freeze({fixtureSource:'e8294223159b2e841839c771df8c595bd4795f90', runtime:1090, workerVersion:'f6bc899b-e812-4d82-a1df-46b43d43e5ce'});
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
    "before": "bc8e929baa6e70287fb006d04647a6b6ba089624f3046bd188a62a1f63b6928b",
    "after": "fa6f9277aa14aaaa124587e2be35ed2fd8b737983313c5a403f36c866745461c",
    "bytes": 5784202,
    "patchedBytes": 5784084
  }
].map(Object.freeze));
const digest = s=>createHash('sha256').update(s).digest('hex');
function exactReplace(source, a, b) {
  if (!a || source.indexOf(a)<0 || source.indexOf(a)!==source.lastIndexOf(a)) throw Error('wage guard: missing or ambiguous source anchor');
  return source.replace(a,()=>b);
}
function wageRoute(source, name) {
  const key='case"'+name+'"', i=source.indexOf(key);
  if(i<0 || i!==source.lastIndexOf(key)) throw Error('wage guard: ambiguous ordinary worker route');
  const end=source.indexOf('case"',i+key.length);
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
