// Source-only single-span brake pointer fix for the exact modern R1263 city owner.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const originalCitySHA='02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72';
export const originalBrakeSpan="  e.preventDefault();brakePointer=e.pointerId;\n  pedal.setPointerCapture(e.pointerId);applyStreetBrake(130)";
export const candidateBrakeSpan="  e.preventDefault();\n  // Like the primary stick, a held brake needs a confirmed capture.\n  // A failed capture must not leave a sticky brake on an ended touch.\n  try{\n   pedal.setPointerCapture(e.pointerId);\n   if(typeof pedal.hasPointerCapture==='function'&&pedal.hasPointerCapture(e.pointerId))brakePointer=e.pointerId;\n  }catch{return}\n  applyStreetBrake(130)";
const replaceOnce=(s,a,b)=>{if(typeof s!=='string'||s.split(a).length!==2)throw Error('exact unique brake anchor');return s.replace(a,b)};
export function stageR1263OrdinaryBrakePointer(city){
 if(sha(city)!==originalCitySHA)throw Error('exact immutable R1263 city owner');
 const candidate=replaceOnce(city,originalBrakeSpan,candidateBrakeSpan);
 if(replaceOnce(candidate,candidateBrakeSpan,originalBrakeSpan)!==city)throw Error('original city inverse failed');
 return {city:candidate,sourceOnly:true,mayDeploy:false,officialAcceptance:false,originalSHA:sha(city),candidateSHA:sha(candidate),originalBytes:Buffer.byteLength(city),candidateBytes:Buffer.byteLength(candidate),inverseExact:true};
}
