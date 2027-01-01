// Split only by authoritative elapsed simulation day, never displayed date.
// Each interval owns (from,through]; exact midnight belongs to first segment,
// and an event at that boundary is not eligible again in the next segment.
export function splitElapsedEconomicWindow({from,through,epoch,opening}={}){
 const N=x=>Number.isSafeInteger(x)&&x>=0,DAY=86400000;
 if(![from,through,epoch,opening].every(N)||epoch>opening||opening>from||through<=from||through-from>4*3600000)throw Error('bounded elapsed economic window');
 const dayEnd=epoch+(Math.floor((from-epoch)/DAY)+1)*DAY;
 const ends=through>dayEnd?[dayEnd,through]:[through],segments=ends.map((end,i)=>Object.freeze({segmentIndex:i,segmentCount:ends.length,from:i?ends[i-1]:from,through:end,elapsedDayClose:end===dayEnd}));
 return Object.freeze(segments);
}
