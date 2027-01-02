// R1279 actual active-only society source: reuse the three previously
// independently reviewed #2886 disclosure strings. No action logic.
import {createHash} from 'node:crypto';
import {priorPrepaymentSpans} from './stage-r1278-active-rental-pickup-status.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const originalSHA='f2f42da3d7e3def9dfe281a0d0dc4824ce0901bb074c9101da3596055ec43af0',candidateSHA='a1ea50290f970d65568c69a50841a4a779ae7ebe14f2dbcf63631993988bef37',originalBytes=427603,candidateBytes=427807;
export function stageR1279RentalPrepaymentDisclosure(raw){
 if(typeof raw!=='string'||Buffer.byteLength(raw)!==originalBytes||sha(raw)!==originalSHA)throw Error('wrong actual R1279 society');
 let out=raw;for(const[a,b] of priorPrepaymentSpans){if(out.split(a).length!==2)throw Error('ambiguous original label');out=out.replace(a,b)}
 let back=out;for(const[a,b] of [...priorPrepaymentSpans].reverse()){if(back.split(b).length!==2)throw Error('ambiguous candidate label');back=back.replace(b,a)}
 if(back!==raw||Buffer.byteLength(out)!==candidateBytes||sha(out)!==candidateSHA)throw Error('exact candidate inverse');
 return out
}
