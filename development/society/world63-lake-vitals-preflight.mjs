import {isolatedLakeMotionRead} from './world63-lake-dual-motion-read.mjs';

const rejected=reason=>Object.freeze({admitted:false,reason});
const commitId=v=>typeof v==='string'&&/^[-a-zA-Z0-9:_]{8,96}$/.test(v);

// Private development preflight. Full-depth positioning, even when committed,
// authorizes a warning only. There is no approved durable same-life exposure
// + swimmer revision + one-nonce effect receipt source in this branch. Do not
// accept a renderer, path, eligibility flag, elapsed time or nonce from input,
// fabricate an abstract-scene-hazard packet, or call the vitals writer.
export function createIsolatedLakeVitalsPreflight(options={}){
 const owner=options.owner,observe=isolatedLakeMotionRead(options);
 return async (caller,sourceCommit)=>{
  if(!owner||caller!==owner||!commitId(sourceCommit))return rejected('invalid-water-preflight-request');
  const water=await observe(caller,sourceCommit);
  if(!water.observed||water.region!=='deep'||water.completeDeep!==true)
   return rejected('no-current-water-observation');
  return rejected('observation-only-no-effect-receipt');
 };
}
