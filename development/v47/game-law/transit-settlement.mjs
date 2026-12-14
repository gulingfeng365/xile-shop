/* Adapter contract:
 World reserves seats + versioned quote and creates a bounded invoice atomically.
 An invoice ID binds owner, request id, immutable quote, amount and expiry.
 Wallet operations store the same invoice digest, not a browser-provided amount.
 releaseOnce must atomically tombstone the invoice even if hold isn't present,
 so a late hold cannot appear after cancellation. Capture consumes exactly one
 valid hold. Cancel after capture-committed is not allowed in this coordinator.
 Do not use a TTL to release a wallet hold while World is capture-committed.
 A private recovery job retries reserved, capture-committed and cancelled work;
 it must not discard invoices or issue a second capture on unknown outcomes.
 Until these two trusted adapters are installed, this module moves no money.
*/
// Candidate only. Invoice + seats in World D1, holds/captures in wallet D1.
// Each positive wallet answer is an idempotent persisted receipt, not a transport success.
export async function settleTransit(key, world, wallet) {
  const inv=await world.invoice(key);
  if(!inv || inv.status==='missing')return {state:'missing'};
  if(inv.status==='issued')return {state:'issued'};
  if(inv.status==='cancelled'){await wallet.releaseOnce(inv);return {state:'cancelled'};}
  if(inv.status==='reserved') {
    const hold=await wallet.holdOnce(inv);
    if(hold.state==='declined'){
      await world.cancelIfReserved(inv,hold);
      const actual=await world.invoice(key);
      return {state:actual?.status==='cancelled'?'cancelled':actual?.status==='issued'?'issued':'pending'};
    }
    if(hold.state!=='held')return {state:'pending'};
    // CAS blocks later cancels and commits to honoring these seats. Recovery owns this state.
    if(!await world.commitToCapture(inv,hold)){
      const canonical=await world.invoice(key);
      if(canonical?.status==='cancelled')await wallet.releaseOnce(inv);
      return {state:canonical?.status==='issued'?'issued':'pending'};
    }
  } else if(inv.status!=='capture-committed')throw Error('Unknown durable transit state');
  const committed=await world.invoice(key);
  if(committed?.status==='issued')return {state:'issued'};
  if(committed?.status!=='capture-committed')return {state:'pending'};
  const capture=await wallet.captureOnce(committed);
  if(capture.state!=='captured')return {state:'pending'};
  return {state:await world.issueOnce(committed,capture)?'issued':'pending'};
}
