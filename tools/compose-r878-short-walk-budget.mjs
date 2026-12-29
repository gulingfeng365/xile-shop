// Source-only R878 exact composition. No upload, binding or deployment.
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const sha=x=>createHash('sha256').update(x).digest('hex');
const before='472498cdc79c5d7aca6706ba146a78995726ff9eaa80b6a9f3d5e2c2631df3bb',after='f58934dfae11f727c853c8605c2fa7f23e814b4dd284acb71db4a907a9dc9bd6';
export function composeR878ShortWalkBudget(main,proof){
 if(typeof main!=='string'||sha(main)!==before)throw Error('wrong exact R878 main');
 for(const [bytes,gzHash,srcHash] of [[proof.originalGzip,proof.originalGzipSHA,proof.originalSourceSHA],[proof.candidateGzip,proof.candidateGzipSHA,proof.candidateSourceSHA]]){
  const b=Buffer.from(bytes,'base64');
  if(sha(b)!==gzHash||sha(gunzipSync(b))!==srcHash)throw Error('gzip proof mismatch');
 }
 const old='"/city2d-traffic-clock.js":"'+proof.originalGzip+'"',next='"/city2d-traffic-clock.js":"'+proof.candidateGzip+'"';
 if(main.split(old).length!==2)throw Error('source marker absent/ambiguous');
 const out=main.replace(old,next);
 if(sha(out)!==after||out.split(next).length!==2||out.replace(next,old)!==main)throw Error('strict pack inverse mismatch');
 return {main:out,beforeSHA:before,afterSHA:after,onlyAsset:'/city2d-traffic-clock.js'};
}
