-- Candidate only. Named index must already be approved and available.
-- A missing index is an error, never a fallback to scanning order history.
-- ?1 inclusive UTC ISO, ?2 exclusive UTC ISO, ?3 trusted max order count.
WITH sample AS MATERIALIZED (
 SELECT id,user_id,total FROM orders INDEXED BY retail_report_orders_created_id
 WHERE created_at>=?1 AND created_at<?2 ORDER BY created_at,id LIMIT (?3+1)
),
budget AS MATERIALIZED (
 SELECT CASE WHEN count(*)>?3 THEN 'over-budget' ELSE 'ok' END AS status
 FROM sample
),
admitted AS MATERIALIZED (
 SELECT s.id,s.user_id,s.total FROM sample s CROSS JOIN budget b
 WHERE b.status='ok' AND typeof(s.total)='integer' AND s.total>0
),
channels AS (
 SELECT o.id AS order_id,-w.amount AS value
 FROM admitted o CROSS JOIN wallet_ledger w
 WHERE w.reference_id=o.id AND w.user_id=o.user_id AND w.kind='purchase'
 UNION ALL
 SELECT o.id,d.amount FROM admitted o CROSS JOIN bank_debit_purchases d
 WHERE d.order_id=o.id AND d.user_id=o.user_id
 UNION ALL
 SELECT o.id,c.amount FROM admitted o CROSS JOIN bank_credit_events c
 WHERE c.event_key=o.id AND c.user_id=o.user_id AND c.kind='purchase'
),
one_charge AS (
 SELECT o.id FROM admitted o JOIN channels c ON o.id=c.order_id
 GROUP BY o.id,o.total
 HAVING count(*)=1 AND min(c.value)=o.total AND min(typeof(c.value))='integer'
),
valid_items AS (
 SELECT o.id FROM admitted o JOIN one_charge p ON p.id=o.id
 CROSS JOIN order_items i WHERE i.order_id=o.id
 GROUP BY o.id,o.total
 HAVING sum(i.subtotal)=o.total AND
 sum(CASE WHEN typeof(i.product_id)='text' AND length(i.product_id)>0
    AND typeof(i.unit_price)='integer' AND i.unit_price>=0
    AND typeof(i.quantity)='integer' AND i.quantity>0
    AND typeof(i.subtotal)='integer' AND i.subtotal=i.quantity*i.unit_price
   THEN 0 ELSE 1 END)=0
)
SELECT 0 AS kind,status,NULL AS sku,NULL AS orders,NULL AS quantity,NULL AS evidenced_gross FROM budget
UNION ALL
SELECT 1 AS kind,NULL AS status,i.product_id,count(DISTINCT i.order_id),sum(i.quantity),sum(i.subtotal)
FROM valid_items v CROSS JOIN order_items i WHERE i.order_id=v.id
GROUP BY i.product_id ORDER BY kind,sku;
