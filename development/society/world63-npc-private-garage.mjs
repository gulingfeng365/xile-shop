// Internal candidate: do not register this as an HTTP action or accept browser proof.
// Bindings contain existing title and bay rights, not allocations of assets.
const consumeSql=`
 INSERT INTO npc_garage_receipt (epoch,proof_id,npc_id,action,revision,occurred_at)
 SELECT p.epoch,p.proof_id,p.npc_id,p.action,p.prior_rev+1,?
 FROM npc_garage_motion_proof p
 WHERE p.epoch=? AND p.npc_id=? AND p.proof_id=? AND (? IS NULL OR p.action=?)
 AND NOT EXISTS (SELECT 1 FROM npc_garage_receipt r WHERE r.epoch=p.epoch AND r.proof_id=p.proof_id)`;
const receiptSql=`
 SELECT action,revision,occurred_at AS occurredAt FROM npc_garage_receipt
 WHERE epoch=? AND npc_id=? AND proof_id=? AND (? IS NULL OR action=?)`;
const key=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,127}$/.test(v);

/** D1/SQLite adapter. ctx is built by a trusted scheduler, never from a request body.
 * A retry returns the original receipt (including its original time), not current state.
 * Do not serialize proof IDs, ownership or bay associations to public projections.
 */
export async function applyNpcGarageProof(db,ctx,expectedAction=null){
 if(!ctx||Object.keys(ctx).sort().join()!=='epoch,npcId,proofId,worldNow'||
    !key(ctx.epoch)||!key(ctx.npcId)||!key(ctx.proofId)||
    ![null,'bind','depart','return'].includes(expectedAction)||!Number.isSafeInteger(ctx.worldNow)||ctx.worldNow<0)throw new TypeError('Invalid internal NPC garage context');
 const ids=[ctx.epoch,ctx.npcId,ctx.proofId,expectedAction,expectedAction];
 await db.prepare(consumeSql).bind(ctx.worldNow,...ids).run();
 return await db.prepare(receiptSql).bind(...ids).first()??null;
}
