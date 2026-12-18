// Internal association check only. Neither this file nor its result is a
// fare, an access token, or a write/settlement authority. Callers must supply
// three independently verified in-process sources; never construct them from HTTP.
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_./-]{0,127}$/.test(x);
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const time=x=>Number.isSafeInteger(x)&&x>=0;
const verdict=(status,missing)=>({status,missing,mayCharge:false,mayEdit:false});
const own=(x,key)=>x!==null&&typeof x==='object'&&Object.hasOwn(x,key);
const source=(x,tag)=>own(x,'source')&&x.source===tag;

export function inspectProductionBusTariffLink({route,operator,decision}={}){
 const missing=[];
 // Only the existing reviewed physical Silver timetable is supported in
 // this prototype. Retired four-stop line IDs cannot enter this contract.
 if(!source(route,'silver-reviewed-timetable-v1')||route.route!=='silver-bus:01'||
    !id(route.routeRevision)||!time(route.worldMs))missing.push('reviewed-physical-route');
 if(!source(operator,'approved-world63-transit-operator-v1')||!id(operator.operatorId)||
    !id(operator.revenueLedgerId)||!id(operator.operatorAuthorizationId)||
    !digest(operator.authorizationDigest))missing.push('approved-operator-and-revenue-ledger');
 if(!source(decision,'verified-world63-fare-decision-v1')||!id(decision.decisionId)||
    !digest(decision.approvalDigest)||!id(decision.tariffId)||!id(decision.tariffRevision)||
    !time(decision.effectiveMs)||!time(decision.endsMs)||decision.endsMs<=decision.effectiveMs)
  missing.push('verified-decision-and-tariff-revision');
 if(missing.length)return verdict('unavailable',missing);
 if(decision.route!==route.route||decision.routeRevision!==route.routeRevision||
    decision.operatorId!==operator.operatorId||decision.revenueLedgerId!==operator.revenueLedgerId||
    decision.operatorAuthorizationId!==operator.operatorAuthorizationId||
    decision.operatorAuthorizationDigest!==operator.authorizationDigest||
    route.worldMs<decision.effectiveMs||route.worldMs>=decision.endsMs)
  return verdict('unavailable',['matching-current-route-operator-decision']);
 return verdict('linked-review-only',[]);
}
