// Exact current #1598 historical owner (not the raw #1482 predecessor).
// Only suppresses a delayed scheduled invocation when this same runtime has
// the exact original authorized queue producer and mode. Queue handler and
// all other code are untouched. No secrets or production operations.
import {createHash} from 'node:crypto';
export const oldHash="68df3641fc9c1fa4d8485cfd4555467b629c44619b4e944c422607aaa8411f1a";
export const newHash="e9b894d5d30bd2999f1903b35959baa6ed0eaf22ba0b587e50437ec2ff4abf74";
export const oldAnchor="async scheduled(e,t){let r=await Q(t,__g10ImmutableScheduledStep);";
export const newAnchor="async scheduled(e,t){if(L2(t))return;let r=await Q(t,__g10ImmutableScheduledStep);";
const sha=s=>createHash('sha256').update(s).digest('hex');
function replace(s,a,b){if(s.split(a).length!==2)throw Error('nonunique anchor');return s.replace(a,b)}
export function patchLateCronGuard(s){if(sha(s)!==oldHash)throw Error('wrong original packed owner');const n=replace(s,oldAnchor,newAnchor);if(sha(n)!==newHash||replace(n,newAnchor,oldAnchor)!==s||Buffer.byteLength(n)!==334645)throw Error('candidate digest/inverse mismatch');return n}
export function restoreLateCronGuard(s){if(sha(s)!==newHash)throw Error('wrong candidate');const n=replace(s,newAnchor,oldAnchor);if(sha(n)!==oldHash)throw Error('inverse digest mismatch');return n}
