// Official entitlement inventory: purchased SKU identifiers minus authoritative use records.
// Callers must supply the verified current session's internal user ID, never a client field.
const NUTRITION_INVENTORY_SQL = `WITH purchased AS (
  SELECT i.product_id AS id, MIN(i.product_name) AS name, SUM(i.quantity) AS ordered
  FROM orders o JOIN order_items i ON i.order_id = o.id WHERE o.user_id = ?
  GROUP BY i.product_id
), consumed AS (
  SELECT n.product_id AS id, SUM(n.quantity) AS used FROM nutrition_consumption n
  WHERE n.user_id = ? GROUP BY n.product_id
)
SELECT p.id, p.name, p.ordered AS purchasedQuantity, COALESCE(c.used, 0) AS consumedQuantity,
  p.ordered - COALESCE(c.used, 0) AS quantity
FROM purchased p LEFT JOIN consumed c ON p.id = c.id
WHERE p.ordered > COALESCE(c.used, 0) ORDER BY p.name`;

export async function readOfficialInventory(db,userId){
  const inventory=await db.prepare(NUTRITION_INVENTORY_SQL).bind(userId,userId).all();
  if(!Array.isArray(inventory?.results))throw Error('inventory response missing');
  const items=inventory.results;
  const practice=items.find(item=>item.id==='game-practice-round');
  if(practice){
    const row=await db.prepare('SELECT COUNT(*) AS used FROM practice_round_spend WHERE user_id=?').bind(userId).first();
    if(!row||!Number.isSafeInteger(row.used)||row.used<0)throw Error('practice inventory response missing');
    practice.consumedQuantity=row.used;
    practice.quantity=Math.max(0,practice.purchasedQuantity-practice.consumedQuantity);
  }
  return items.filter(item=>item.quantity>0);
}
