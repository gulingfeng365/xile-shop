// Source-only change to the exact official R1263 measured pedestrian route guard.
// Do not change sweep, crossing priority, route selection, manual stop or vehicle state.
import { createHash } from 'node:crypto';
const sha = s => createHash('sha256').update(s).digest('hex');
export const originalGuideSHA = 'c9ede1b90ae1b1920bb631fee9ca77d47bf624203b96321953bed0156439e037';
export const oldWait = `  function wait(path,x,y,now,tell){
    if(route!==path||!path?.length)return false;
    if(!held||held.x!==x||held.y!==y){
      held={x,y,since:now};
      tell('等车辆通过后继续步行。');
    }
    return now-held.since<30000;
  }`;
export const newWait = `  function wait(path,x,y,now,tell){
    if(route!==path||!path?.length)return false;
    if(!held||held.x!==x||held.y!==y||now<held.since){
      held={x,y,since:now,longNotice:false};
      tell('等车辆通过后继续步行。');
    }
    if(!held.longNotice&&now-held.since>=30000){
      held.longNotice=true;
      tell('车流尚未通过，已保留步行路线；车辆通过后自动继续。');
    }
    // The caller only invokes wait while the actual dynamic obstruction exists.
    // Never turn a long temporary yield into cancellation of the current route.
    return true;
  }`;
const replaceOnce=(s,a,b)=>{
 if(typeof s!=='string'||s.split(a).length!==2)throw Error('unique exact crossing guard');
 return s.replace(a,b);
};
export function stageR1263CrossingRetain(guide){
 if(sha(guide)!==originalGuideSHA)throw Error('exact immutable R1263 guide required');
 const candidate=replaceOnce(guide,oldWait,newWait);
 if(replaceOnce(candidate,newWait,oldWait)!==guide)throw Error('exact inverse failed');
 return {guide:candidate,sourceOnly:true,mayDeploy:false,officialAcceptance:false,
 originalSHA:sha(guide),candidateSHA:sha(candidate),originalBytes:Buffer.byteLength(guide),
 candidateBytes:Buffer.byteLength(candidate),inverseExact:true};
}
