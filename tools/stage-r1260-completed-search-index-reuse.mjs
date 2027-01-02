// Exact active R1260 packed map module splice, source-only. Never executes or deploys Worker.
import {createHash} from 'node:crypto';
export const activeSHA='bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562';
export const candidateSHA='6489bcaf2098a2a0d1aea3f70c4d3da8dc079daa15684a2091e27fbe79082dd9';
const sha=s=>createHash('sha256').update(s).digest('hex');
const prior="throw Error(\"district directory changed\");let c=lM({pin:t.pin,manifest:t.manifest,directory:()=>a,district:l=>l===r?s:null},[r]);",next="throw Error(\"district directory changed\");if(o.has(r))return o.get(r);let c=lM({pin:t.pin,manifest:t.manifest,directory:()=>a,district:l=>l===r?s:null},[r]);";
export function stageCompletedSearchIndexReuse(source,expectedSHA=activeSHA){
 if(typeof source!=='string'||sha(source)!==expectedSHA||source.split(prior).length!==2||source.includes(next))throw Error('unexpected map search source');
 const at=source.indexOf(prior),start=source.lastIndexOf('function hM({view:t,rows:e,readDistrict:n})',at);
 if(start<0||at-start>600||source.slice(start,at).split('if(o.has(r))return o.get(r);').length!==2||!source.slice(at,at+500).includes('o.size>=2&&o.delete(o.keys().next().value),o.set(r,c),c'))throw Error('unexpected private cache scope');
 const candidate=source.replace(prior,next);
 if(candidate.split(next).length!==2||candidate.replace(next,prior)!==source||expectedSHA===activeSHA&&sha(candidate)!==candidateSHA)throw Error('unexpected staged result');
 return candidate;
}
