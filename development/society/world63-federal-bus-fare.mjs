// Read-only contract. The existing federal public timetable has no operator,
// approved fare schedule, or receivable ledger. No default adapter is provided.
const routeKey='federal-avenue-bus:01';
const label=v=>typeof v==='string'&&/^[0-9A-Za-z:_-]{1,192}$/.test(v);
const time=v=>Number.isSafeInteger(v)&&v>=0;
const fail=code=>({ok:false,state:'unavailable',code});

// Inputs and readers are supplied by the world service, not a browser request
// body. readApprovedFares must return all applicable published approvals, and
// readOfficialReceivable must resolve their account through formal accounting.
export async function readFederalBusFare({serviceId,worldMs}={},
 {readOperatingService,readApprovedFares,readOfficialReceivable}={}){
 if(!label(serviceId)||!time(worldMs))return fail('bad-fare-scope');
 if([readOperatingService,readApprovedFares,readOfficialReceivable].some(x=>typeof x!=='function'))
  return fail('fare-authority-unavailable');
 try{
  const service=await readOperatingService(serviceId,worldMs);
  if(service?.status!=='operating'||service.serviceId!==serviceId||service.routeKey!==routeKey||
     !label(service.worldEpoch)||!time(service.openedWorldMs)||!time(service.departWorldMs)||
     worldMs<service.openedWorldMs||worldMs>=service.departWorldMs)return fail('service-not-current');
  if(!label(service.operatorId))return fail('fare-authority-unavailable');
  const scope=Object.freeze({routeKey,worldEpoch:service.worldEpoch,operatorId:service.operatorId,serviceId,worldMs});
  const rates=await readApprovedFares(scope);
  if(!Array.isArray(rates)||rates.length>32)return fail('fare-authority-unavailable');
  // Half-open windows, expressed in the same authoritative game clock.
  const inScope=rates.filter(r=>r?.routeKey===routeKey&&r.worldEpoch===scope.worldEpoch&&r.operatorId===scope.operatorId);
  if(inScope.some(r=>!time(r.validFromWorldMs)||!time(r.validUntilWorldMs)||r.validFromWorldMs>=r.validUntilWorldMs))
   return fail('rate-invalid');
  const current=inScope.filter(r=>r.validFromWorldMs<=worldMs&&worldMs<r.validUntilWorldMs);
  if(current.length!==1)return fail(current.length?'rate-ambiguous':'rate-unavailable');
  const rate=current[0];
  if(rate.state!=='approved'||!label(rate.approvalId)||!label(rate.fareVersion)||!label(rate.receivableRef)||
     rate.currency!=='federal-coins'||!Number.isSafeInteger(rate.amount)||rate.amount<=0)return fail('rate-invalid');
  const payee=await readOfficialReceivable(rate.receivableRef,scope);
  if(payee?.state!=='active'||payee.kind!=='operator-receivable'||payee.currency!==rate.currency||
     payee.ref!==rate.receivableRef||payee.operatorId!==scope.operatorId||payee.worldEpoch!==scope.worldEpoch)
   return fail('payee-unverified');
  return {ok:true,state:'quoted',routeKey,serviceId,worldEpoch:scope.worldEpoch,operatorId:scope.operatorId,
   fareVersion:rate.fareVersion,approvalId:rate.approvalId,amount:rate.amount,currency:rate.currency,
   receivableRef:rate.receivableRef,validFromWorldMs:rate.validFromWorldMs,
   validUntilWorldMs:Math.min(rate.validUntilWorldMs,service.departWorldMs)};
 }catch{return fail('fare-authority-unavailable')}
}
