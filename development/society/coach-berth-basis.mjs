// Validation only. The callers must supply verified approval and surveyed geometry
// from the same trusted context; a route pin or a local bus door is not either.
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,95}$/.test(v);
const time=v=>Number.isSafeInteger(v)&&v>=0;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const segment=p=>Array.isArray(p)&&p.length>=2&&p.every(point)&&new Set(p.map(v=>v.join(','))).size>=2;
const same=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1];
const verdict=status=>Object.freeze({status,eligibleForPhysicalCheck:status==='verified-basis'});
export function coachBerthBasis({routeId,stopId,worldNowMs,approval,survey}={}){
 if(!id(routeId)||!id(stopId)||!time(worldNowMs))return verdict('invalid-request');
 if(!approval)return verdict('approval-missing');
 if(approval.verified!==true||!id(approval.id)||approval.routeId!==routeId||approval.stopId!==stopId||
    !id(approval.revision)||!time(approval.fromMs)||!time(approval.untilMs)||approval.untilMs<=approval.fromMs||
    !Object.hasOwn(approval,'revokedAt')||approval.revokedAt!==null&&!time(approval.revokedAt))
  return verdict('approval-invalid');
 if(worldNowMs<approval.fromMs||worldNowMs>=approval.untilMs||
    approval.revokedAt!==null&&worldNowMs>=approval.revokedAt)return verdict('approval-inactive');
 if(!survey||!id(survey.revision)||survey.revision!==approval.revision||survey.routeId!==routeId||survey.stopId!==stopId||
    survey.passengerDoorSide!=='vehicle-right'||survey.berthKind!=='off-road-coach-bay')
  return verdict('survey-unbound');
 if(!point(survey.coachPose?.position)||!Number.isFinite(survey.coachPose.heading)||
    !point(survey.passengerDoor)||!segment(survey.pedestrianPath)||!segment(survey.guardrail)||
    !point(survey.guardrailOpening)||!survey.pedestrianPath.some(v=>same(v,survey.guardrailOpening))||
    !same(survey.passengerDoor,survey.pedestrianPath.at(-1)))
  return verdict('survey-incomplete');
 return verdict('verified-basis');
}
