// Isolated release-readiness check, not a Worker binding or a route.
// Probe references come exclusively from the staging controller. This module
// cannot create a registrar event or authorize a continuation.
const scope='isolated-npc-registry-readiness-v1';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(x);
const count=x=>Number.isSafeInteger(x)&&x>=0;
const receiptKeys=['worldId','epochId','receiptId','type','status','sourceSequence','cid','cityId','custody','worldMs'];
const make=status=>Object.freeze({readOnly:true,canExecute:false,status});

export function makeIsolatedNpcRegistryReadiness({mode,readProbe,readRegistrationReceipt,guardedClosure}={}){
 if(mode!==scope||typeof readProbe!=='function'||typeof readRegistrationReceipt!=='function'||
    typeof guardedClosure?.readClosedBirthWindow!=='function'||typeof guardedClosure?.verifyCommittedWindow!=='function')
  return ()=>make('not-connected');
 return async ()=>{
  try{
   const probe=await readProbe();
   if(probe?.scope!==scope||probe?.fixture!==true||
      ![probe?.worldId,probe?.epochId,probe?.receiptId].every(id)||
      !count(probe?.after)||probe.after>=Number.MAX_SAFE_INTEGER||probe.after+1!==probe.sourceSequence)
    return make('not-connected');
   const {worldId,epochId,receiptId,sourceSequence,after}=probe;
   const ref=Object.freeze({worldId,epochId,receiptId});
   const raw=await readRegistrationReceipt(ref);
   const receipt=raw&&Object.freeze(Object.fromEntries(receiptKeys.map(k=>[k,raw[k]])));
   if(receipt?.worldId!==worldId||receipt.epochId!==epochId||receipt.receiptId!==receiptId||
      receipt.type!=='npc.birth.occurred'||receipt.status!=='registrar-committed'||
      receipt.sourceSequence!==sourceSequence||!id(receipt.cid)||!id(receipt.cityId)||
      !id(receipt.custody)||!count(receipt.worldMs))return make('waiting-for-source-receipt');
   const page=await guardedClosure.readClosedBirthWindow({worldId,epochId,after,limit:1});
   if(page?.complete!==true||page?.source!=='world63-native-birth-receipts-v1'||page.worldId!==worldId||
      page.epochId!==epochId||page.commitReceipt!==receiptId||page.through!==sourceSequence||page.after!==after||
      !Array.isArray(page.rows)||page.rows.length!==1)return make('waiting-for-verified-closure');
   const row=page.rows[0];
   if(row?.sequence!==sourceSequence||row.worldId!==worldId||row.epochId!==epochId||
      row.type!=='birth.committed'||row.actorKind!=='npc'||row.receiptId!==receiptId||
      row.cid!==receipt.cid||row.cityId!==receipt.cityId||row.custody!==receipt.custody||row.worldMs!==receipt.worldMs||
      await guardedClosure.verifyCommittedWindow(page)!==true)return make('waiting-for-verified-closure');
   // Re-read the same original registration. A mutable/offline mirror cannot
   // get readiness merely by matching before the closure check.
   const final=await readRegistrationReceipt(ref);
   if(!final||receiptKeys.some(k=>final[k]!==receipt[k]))return make('waiting-for-source-receipt');
   return make('ready-for-isolated-review');
  }catch{return make('not-connected')}
 };
}
