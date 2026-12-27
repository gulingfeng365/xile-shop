// Optional same-origin client. No UI mounting, storage or automatic writes.
// Keep one unacknowledged request so a lost response retries the exact key.
export function householdExperienceClient({send=(...args)=>globalThis.fetch(...args),requestId=()=>crypto.randomUUID()}={}){
 const url='/api/world/world63/pop-household-pilot',headers={'X-Xile-Map-Mode':'national-63'};
 let last,inFlight=false,pending;
 const request=async init=>{
  const response=await send(url,{credentials:'same-origin',cache:'no-store',redirect:'error',...init});
  // A denied response may be an empty document. Discard the old household
  // version before decoding so it cannot authorize another purchase.
  if(response.status>=400&&response.status<500){last=null;pending=null}
  const result=await response.json();
  if(response.ok&&result.ok===true&&result.formal===false&&result.scope==='isolated-world63-household-demand-v1')return result;
  if(response.status<500){last=null;pending=null}
  throw Error(result.code??'household-unavailable');
 };
 async function read(){
  last=await request({method:'GET',headers});return structuredClone(last);
 }
 async function withLock(run){
  if(inFlight)throw Error('pending-request');
  inFlight=true;try{return await run()}finally{inFlight=false}
 }
 async function act(operation){
  return withLock(async()=>{
   if(!last)throw Error('read-first');
   if(pending&&pending.operation!==operation)throw Error('unconfirmed-receipt');
   pending??={operation,requestId:requestId(),expectedVersion:last.version,
    expectedHouseholdRevision:last.householdRevision,expectedLifecycleRevision:last.lifecycleRevision};
   const ack=await request({method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(pending)});
   if(ack.operation!==operation||ack.version!==pending.expectedVersion+1)throw Error('unconfirmed-receipt');
   pending=null;last=null;return read();
  });
 }
 return Object.freeze({view:()=>withLock(read),act,pendingOperation:()=>pending?.operation??null});
}
