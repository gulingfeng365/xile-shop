// G10 #1104. Exact packed source-only composer; never deploys or touches state.
import {createHash} from 'node:crypto';
export const anchors=[
  {
    "label": "guardBeforeAnySimulationMutation",
    "old": "let s=j5(i.level),a=Td(r,{x:i.target?.x,y:i.target?.y,room:i.room});if(!a)continue;",
    "next": "let c=Math.max(Number.isFinite(i.arrival)?i.arrival:-Infinity,Number.isFinite(i.policeAt)?i.policeAt:-Infinity);if(!Number.isFinite(c)||!Number.isFinite(e.now)||e.now<=c)continue;let f=Math.min(8,(e.now-c)/V);let s=j5(i.level),a=Td(r,{x:i.target?.x,y:i.target?.y,room:i.room});if(!a)continue;"
  },
  {
    "label": "removePerRequestMinimum",
    "old": "let c=Number.isFinite(i.policeAt)?i.policeAt:i.arrival??e.now,f=Math.max(0,Math.min(8,(e.now-c)/V));i.policeAt=e.now;let d=C6*Math.max(f,1/60),",
    "next": "i.policeAt=e.now;let d=C6*f,"
  },
  {
    "label": "removePerRequestMinimumSecondary",
    "old": "Math.min(d,64*Math.max(f,1/30))",
    "next": "Math.min(d,64*f)"
  }
];
const sha=s=>createHash('sha256').update(s).digest('hex');
const tally=(s,k)=>s.split(k).length-1;
function exact(s,h){if(typeof s!=='string'||!(/^[a-f0-9]{64}$/).test(h)||sha(s)!==h)throw Error('packed SHA mismatch')}
function unique(s,a,b){if(tally(s,a)!==1||tally(s,b)!==0)throw Error('non-unique or changed clock anchor');return s.replace(a,()=>b)}
export function composePoliceClockStep(source,priorSha){
 exact(source,priorSha);
 // The three locations must be in the same already inspected local simulation loop.
 const offsets=anchors.map(a=>source.indexOf(a.old));
 if(!(offsets[0]>=0&&offsets[0]<offsets[1]&&offsets[1]<offsets[2]&&offsets[2]-offsets[0]<16000))throw Error('clock anchors moved');
 let candidate=source;
 // All existing gameplay, authority, privacy, receipt, and other code remains byte-for-byte.
 for(const a of anchors)candidate=unique(candidate,a.old,a.next);
 const candidateSha=sha(candidate);
 if(restorePoliceClockStep(candidate,candidateSha,priorSha)!==source)throw Error('inverse mismatch');
 return {main:candidate,priorSha,candidateSha,anchors:anchors.length,restoredExact:true,addedBindings:0};
}
export function restorePoliceClockStep(source,candidateSha,priorSha){
 exact(source,candidateSha);let prior=source;
 for(const a of anchors.slice().reverse()){
  // The first after-anchor contains its before-anchor as an unchanged suffix.
  if(tally(prior,a.next)!==1)throw Error('non-unique candidate clock anchor');
  prior=prior.replace(a.next,()=>a.old);
 }
 exact(prior,priorSha);return prior;
}
