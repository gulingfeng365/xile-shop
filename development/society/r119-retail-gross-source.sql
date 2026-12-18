-- R119 opt-in source audit for XILE_DB checkout only. SELECT only.
-- Bind :from_iso inclusive, :until_iso exclusive, canonical UTC ISO timestamps.
-- Returns evidenced gross sales by recorded SKU, in the ledger's stored units.
-- Do not label this merchant profit or assume omitted rows sold nothing.
WITH period_orders AS (
 SELECT id,user_id,total FROM orders
 WHERE created_at>=:from_iso AND created_at<:until_iso
 AND typeof(total)='integer' AND total>0
),
channels AS (
 SELECT o.id AS order_id,-w.amount AS value
 FROM period_orders o JOIN wallet_ledger w
 ON w.reference_id=o.id AND w.user_id=o.user_id AND w.kind='purchase'
 UNION ALL
 SELECT o.id,d.amount FROM period_orders o JOIN bank_debit_purchases d
 ON d.order_id=o.id AND d.user_id=o.user_id
 UNION ALL
 SELECT o.id,c.amount FROM period_orders o JOIN bank_credit_events c
 ON c.event_key=o.id AND c.user_id=o.user_id AND c.kind='purchase'
),
one_charge AS (
 SELECT o.id FROM period_orders o JOIN channels c ON o.id=c.order_id
 GROUP BY o.id,o.total
 HAVING count(*)=1 AND min(c.value)=o.total AND min(typeof(c.value))='integer'
),
valid_items AS (
 SELECT o.id FROM period_orders o JOIN one_charge p ON p.id=o.id
 JOIN order_items i ON i.order_id=o.id
 GROUP BY o.id,o.total
 HAVING sum(i.subtotal)=o.total AND
 sum(CASE WHEN typeof(i.product_id)='text' AND length(i.product_id)>0
    AND typeof(i.unit_price)='integer' AND i.unit_price>=0
    AND typeof(i.quantity)='integer' AND i.quantity>0
    AND typeof(i.subtotal)='integer' AND i.subtotal=i.quantity*i.unit_price
   THEN 0 ELSE 1 END)=0
)
SELECT i.product_id AS sku,count(DISTINCT i.order_id) AS orders,
 sum(i.quantity) AS quantity,sum(i.subtotal) AS evidenced_gross
FROM valid_items v JOIN order_items i ON i.order_id=v.id
GROUP BY i.product_id ORDER BY i.product_id;
