// Exact R1263 rebase of the existing #2640 draft, not a complete driving owner.
import {createHash} from 'node:crypto';
import {edits} from './compose-r1260-registered-drive-gap-same-pose.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const r1263Pins=Object.freeze({entry:'966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d',worker:'d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b',source:'02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72',candidate:'f0124b47c75c860364318a76a733b5e33d6002fbdf48cfe14b69184e8907cd29'});
export function composeR1263RegisteredDriveGap(source){
 if(typeof source!=='string'||sha(source)!==r1263Pins.source)throw Error('actual R1263 leaf required');
 let out=source;const positions=[];
 for(const e of edits){const i=out.indexOf(e.before);if(i<0||out.lastIndexOf(e.before)!==i)throw Error('exact original anchor '+e.label);positions.push([i,e]);out=out.slice(0,i)+e.after+out.slice(i+e.before.length)}
 let inverse=out;for(const [i,e] of positions.reverse()){if(inverse.slice(i,i+e.after.length)!==e.after)throw Error('positional inverse '+e.label);inverse=inverse.slice(0,i)+e.before+inverse.slice(i+e.after.length)}
 if(inverse!==source||sha(out)!==r1263Pins.candidate)throw Error('exact inverse or candidate mismatch');
 return Object.freeze({source:out,sourceOnly:true,formalWrites:0,mayDeploy:false,completeNonFreezing:false,requiresTrueMovingTailAuthority:true,requiresOfficialOwnCarQA:true});
}
