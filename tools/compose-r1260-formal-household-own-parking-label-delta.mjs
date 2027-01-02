// #2542 post-composition single label correction; source-only, not a release.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
export const pins=Object.freeze({before:'d64a99de9049e3358cec95454a518a93d219ca33caa7300b45e23e19c50dc342',after:'988802e34f4222d720eb730d52956c5ea751bf83c5719f456aac86d6eccdbb96',start:28345,end:28355,beforeSpan:'878fd2649f2e1443df4b1ca909a4b586bee10b12d6ffdcb1c68851b1aa24c7cb',afterSpan:'85d3fb86c9a9e70f220b50bb4e5a5632559c47b0463cda526f22b4d34b7a9589'});
const old="原存档记录为路边临停",next="原存档记录为临时停车";
export function composeR1260FormalOwnParkingLabelDelta(source){
 if(typeof source!=='string'||sha(source)!==pins.before||source.slice(pins.start,pins.end)!==old||source.indexOf(old)!==pins.start||source.indexOf(old,pins.end)!==-1||sha(old)!==pins.beforeSpan||sha(next)!==pins.afterSpan)throw Error('exact #2542 output required');
 const result=source.slice(0,pins.start)+next+source.slice(pins.end);
 if(sha(result)!==pins.after||result.slice(0,pins.start)+old+result.slice(pins.start+next.length)!==source)throw Error('label delta inverse mismatch');
 return Object.freeze({source:result,pins,inverseVerified:true});
}
