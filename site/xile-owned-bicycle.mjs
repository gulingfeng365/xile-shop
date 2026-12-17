import {ownedBicycleAtBay} from './city2d-two-wheel.js';

// Internal trusted UID from the existing formal session, never request input.
// No checkout, seeds, balance writes, or alternate vehicle registry.
export const officialBicycleSku='world-standard-bicycle-v1';
export async function readOfficialBicyclePickup(db,authenticatedUid){
 if(typeof authenticatedUid!=='string'||!authenticatedUid||!db?.prepare)return null;
 const installed=await db.prepare("SELECT 1 AS ready FROM sqlite_master WHERE type='table' AND name='owned_standard_bicycle'").first();
 if(installed?.ready!==1)return null;
 const title=await db.prepare(`SELECT t.order_item_id AS id
  FROM owned_standard_bicycle t JOIN order_items i ON i.id=t.order_item_id
  JOIN orders o ON o.id=i.order_id AND o.user_id=t.user_id
  WHERE t.user_id=? AND i.product_id=? AND i.quantity=1
   AND i.subtotal=i.unit_price AND i.subtotal>0 AND i.subtotal<=o.total
   AND (EXISTS(SELECT 1 FROM wallet_ledger w WHERE w.user_id=o.user_id AND w.reference_id=o.id AND w.kind='purchase' AND w.amount=-o.total)
     + EXISTS(SELECT 1 FROM bank_debit_purchases d WHERE d.user_id=o.user_id AND d.order_id=o.id AND d.amount=o.total)
     + EXISTS(SELECT 1 FROM bank_credit_events c WHERE c.user_id=o.user_id AND c.event_key=o.id AND c.kind='purchase' AND c.amount=o.total))=1`)
  .bind(authenticatedUid,officialBicycleSku).first();
 if(typeof title?.id!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(title.id))return null;
 return {kind:'standard-bicycle-v1',sku:officialBicycleSku,id:title.id}
}
// Private map consumer calls after authenticated projection. The official
// inventory row alone is never a title, and a surveyed bay can be blocked.
export function locatePaidOfficialBicycle(title,inventory,geometry){
 if(title?.sku!==officialBicycleSku||!Array.isArray(inventory)||
    !inventory.some(row=>row.id===officialBicycleSku&&Number.isSafeInteger(row.quantity)&&row.quantity>0))return null;
 return ownedBicycleAtBay(title,geometry)
}
