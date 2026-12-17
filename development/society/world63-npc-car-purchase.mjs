const insert=`
 INSERT INTO npc_car_sale_receipt
 (epoch,order_id,npc_id,vehicle_id,dealer_id,bay_id,quote_rev,total,dealer_credit,tax,insurance,registration,occurred_at)
 SELECT p.epoch,p.order_id,p.npc_id,p.vehicle_id,p.dealer_id,p.bay_id,p.quote_rev,p.accepted_total,
  q.retail,q.tax,q.insurance,q.registration,?
 FROM npc_car_sale_order_proof p
 JOIN npc_car_sale_quote q ON q.epoch=p.epoch AND q.dealer_id=p.dealer_id AND q.model=p.model AND q.quote_rev=p.quote_rev
 WHERE p.epoch=? AND p.npc_id=? AND p.order_id=?
 AND NOT EXISTS (SELECT 1 FROM npc_car_sale_receipt r WHERE r.epoch=p.epoch AND r.order_id=p.order_id)`;
const read=`
 SELECT total,quote_rev AS quoteRevision,occurred_at AS occurredAt
 FROM npc_car_sale_receipt WHERE epoch=? AND npc_id=? AND order_id=?`;
const key=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9:_-]{0,127}$/.test(v);

// No HTTP route. Server actor context only. All asset, price, proof and account
// data reside in private D1 provider rows, never in the caller payload.
export async function settleNpcCarPurchase(db,ctx){
 if(!ctx||Object.keys(ctx).sort().join()!=='epoch,npcId,orderId,worldNow'||
   !key(ctx.epoch)||!key(ctx.npcId)||!key(ctx.orderId)||
   !Number.isSafeInteger(ctx.worldNow)||ctx.worldNow<0)throw new TypeError('Invalid internal NPC purchase context');
 const ids=[ctx.epoch,ctx.npcId,ctx.orderId];
 await db.prepare(insert).bind(ctx.worldNow,...ids).run();
 return await db.prepare(read).bind(...ids).first()??null;
}
