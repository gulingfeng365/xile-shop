// Source-only R1263 ordinary scope wait re-evaluation. No owner or transport edits.
import {createHash} from 'node:crypto';
const H=s=>createHash('sha256').update(s).digest('hex');
export const originalSHA='02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72';
export const scopeWaitEdit=Object.freeze({before:"  if(reviewedScopeWait.localFoot&&pendingLocalFootFrame(t))return true;",after:"  // The same temporary read may outlast an ordinary owner lock. Reuse\n  // the existing local physical frame only after that owner allows it.\n  // No pending arrival, registered control, or scene recovery is promoted.\n  const session=rebuilt.session;\n  if(!reviewedScopeWait.localFoot&&!reviewedFrontageHold&&!registeredFootMode&&\n     !session.nativeArrivalNotice?.()&&!reviewedSceneReader(session)&&\n     reviewedGroundWalk()&&session.localMovementAllowed?.()===true&&\n     pendingLocalFootFrame(t)){\n   const past=reviewedScopeWait;\n   past.localFoot=true;\n   const note=$('world63LoadingText');\n   if(past.owns&&note?.dataset.waiting==='scope-temporary'){\n    delete note.dataset.waiting;\n    $('world63Loading')?.setAttribute('hidden','');\n    if(past.aria===null)canvas.parentElement.removeAttribute('aria-busy');\n    else canvas.parentElement.setAttribute('aria-busy',past.aria);\n    document.body.removeAttribute('data-world63-map-loading');\n    past.owns=false;\n   }\n   return true;\n  }\n  if(reviewedScopeWait.localFoot&&pendingLocalFootFrame(t))return true;"});
export function stageR1263ScopeWaitPromotion(city){
 if(typeof city!=='string'||H(city)!==originalSHA)throw Error('exact original R1263 city source required');
 const {before,after}=scopeWaitEdit;
 if(city.split(before).length!==2)throw Error('unique original wait frame span required');
 const candidate=city.replace(before,()=>after);
 if(candidate.split(after).length!==2||candidate.replace(after,()=>before)!==city)throw Error('complete inverse failed');
 return {city:candidate,originalSHA,citySHA:H(candidate),exactInverse:true,sourceOnly:true,officialAcceptance:false};
}
