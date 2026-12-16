// Internal only: audit a completed society purchase, never a partner checkout.
// The actor must come from the authenticated server context. No account IDs,
// command bodies or current balances are returned to the caller.
export async function auditPurchase(db, actor, requestId) {
  if (![actor,requestId].every(s=>typeof s==='string' && s.length))
    return {ok:false, reason:'invalid-key'};
  // One SQLite snapshot. The worker records seller income as sale:<version>.
  const row=await db.prepare(`
    SELECT debit.command AS body, debit.delta AS debit, debit.version AS revision,
      credit.delta AS credit, credit.actor <> debit.actor AS distinctActors,
      credit.world_ms = debit.world_ms AS sameTick,
      (SELECT COUNT(*) FROM society_receipts r WHERE r.version=debit.version AND r.delta<>0) AS postings,
      (SELECT version FROM society_world WHERE singleton=1) AS head
    FROM society_receipts debit
    LEFT JOIN society_receipts credit ON credit.version=debit.version
      AND credit.request_id='sale:'||debit.version AND credit.command='sale'
    WHERE debit.actor=? AND debit.request_id=?`).bind(actor,requestId).first();
  if (!row) return {ok:false,reason:'missing'};
  let cmd;
  try { cmd=JSON.parse(row.body) } catch { return {ok:false,reason:'bad-command'} }
  if (cmd?.type!=='purchase'||cmd.request!==requestId)
    return {ok:false,reason:'wrong-command'};
  if (!Number.isSafeInteger(row.revision)||row.revision<=0||!Number.isSafeInteger(row.head)||row.head<row.revision)
    return {ok:false,reason:'uncommitted'};
  if (!Number.isSafeInteger(cmd.price)||cmd.price<=0||row.postings!==2||
      row.debit!==-cmd.price||row.credit!==cmd.price||!row.distinctActors||!row.sameTick)
    return {ok:false,reason:'unbalanced'};
  return {ok:true,revision:row.revision,amount:cmd.price};
}
