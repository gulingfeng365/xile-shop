// Existing private owner report: read original virtual-store checkout,
 // separate in-world peer transfer. No real money, wallet mutation, inferred
 // store turnover from seller-free ledger, stock balance, profit or GDP.
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const cents=n=>nat(n)&&nat(n*100)?n*100:null;
const scope=h=>h&&['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(h.epochId)&&
 [h.epochAt,h.worldVersion,h.worldMs].every(nat)&&h.worldVersion>0&&h.worldMs>=h.epochAt;
const cap=4096,lineCap=cap*20;
export function onlineRetailQuery(h){
 if(!scope(h))return null;
 const sql=`WITH s(epochId,epochAt,worldVersion,worldMs) AS (VALUES(?,?,?,?)),
 rawOrders AS MATERIALIZED (SELECT id,user_id,request_id,total,created_at FROM orders LIMIT ${cap+1}),
 rawItems AS MATERIALIZED (SELECT order_id,product_id,product_name,unit_price,quantity,subtotal FROM order_items LIMIT ${lineCap+1}),
 limits AS (SELECT (SELECT count(*) FROM rawOrders) ordersScanned,(SELECT count(*) FROM rawItems) linesScanned,
 (SELECT count(*) FROM rawOrders)<=${cap} AND (SELECT count(*) FROM rawItems)<=${lineCap} AND EXISTS(
 SELECT 1 FROM society_world w JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1) e ON e.request_id=s.epochId AND e.world_ms=s.epochAt
 WHERE w.singleton=1 AND w.version=s.worldVersion AND json_extract(w.body,'$.now')=s.worldMs AND json_extract(w.body,'$.format')=2) ready FROM s),
 orderShape AS MATERIALIZED (SELECT o.*,count(*) OVER(PARTITION BY user_id,request_id) requestUses FROM rawOrders o CROSS JOIN limits l WHERE l.ready),
 lines AS MATERIALIZED (SELECT i.order_id,count(*) lines,count(DISTINCT product_id) distinctProducts,total(quantity) units,total(subtotal) subtotal,
 sum(CASE WHEN typeof(unit_price)='integer' AND unit_price BETWEEN 0 AND 100000 AND typeof(quantity)='integer' AND quantity BETWEEN 1 AND 20
 AND typeof(subtotal)='integer' AND subtotal=unit_price*quantity AND length(product_id) BETWEEN 1 AND 128 AND length(product_name) BETWEEN 1 AND 160 THEN 0 ELSE 1 END) invalid
 FROM rawItems i GROUP BY order_id),
 payments AS MATERIALIZED (
 SELECT o.*,l.lines,l.units,
 (CASE WHEN w.id IS NOT NULL THEN 1 ELSE 0 END)+(CASE WHEN d.order_id IS NOT NULL THEN 1 ELSE 0 END)+(CASE WHEN c.event_key IS NOT NULL THEN 1 ELSE 0 END) paymentCount,
 CASE WHEN w.id IS NOT NULL AND w.amount=-o.total AND w.created_at=o.created_at AND w.description='喜乐便利店虚拟商品' THEN 'wallet'
 WHEN d.order_id IS NOT NULL AND d.user_id=o.user_id AND d.amount=o.total AND d.created_at=o.created_at THEN 'debit'
 WHEN c.event_key IS NOT NULL AND c.amount=o.total AND c.created_at=o.created_at THEN 'credit' END channel
 FROM orderShape o JOIN lines l ON l.order_id=o.id
 LEFT JOIN wallet_ledger w ON w.user_id=o.user_id AND w.kind='purchase' AND w.reference_id=o.id
 LEFT JOIN bank_debit_purchases d ON d.order_id=o.id
 LEFT JOIN bank_credit_events c ON c.user_id=o.user_id AND c.kind='purchase' AND c.event_key=o.id
 WHERE o.requestUses=1 AND typeof(o.total)='integer' AND o.total BETWEEN 1 AND 100000
 AND length(o.request_id)=36 AND lower(o.request_id) NOT GLOB '*[^0-9a-f-]*'
 AND length(o.id)=36 AND lower(o.id) NOT GLOB '*[^0-9a-f-]*'
 AND length(o.created_at)=24 AND strftime('%Y-%m-%dT%H:%M:%fZ',o.created_at)=o.created_at
 AND l.lines BETWEEN 1 AND 20 AND l.lines=l.distinctProducts AND l.invalid=0 AND l.subtotal=o.total),
 verified AS MATERIALIZED (SELECT * FROM payments WHERE paymentCount=1 AND channel IS NOT NULL),
 paymentGroups AS (SELECT channel,count(*) entries,total(lines) lines,total(units) units,total(total) paid FROM verified GROUP BY channel)
 SELECT ordersScanned,linesScanned,ready,(SELECT count(*) FROM verified) verified,
 (SELECT json_group_array(json_object('channel',channel,'entries',entries,'lines',lines,'units',units,'paid',paid)) FROM paymentGroups) groups FROM limits`;
 return {sql,params:[h.epochId,h.epochAt,h.worldVersion,h.worldMs]};
}
export function buildOnlineRetailEvidence(h,r){
 if(!scope(h)||r?.ready!==1||!nat(r.ordersScanned)||!nat(r.linesScanned)||!nat(r.verified)||r.verified>r.ordersScanned||
 r.ordersScanned>cap||r.linesScanned>lineCap)return null;
 let groups;try{groups=JSON.parse(r.groups)}catch{return null}
 if(!Array.isArray(groups)||groups.length>3)return null;
 const seen=new Set(),totals={entries:0,lines:0,units:0,paidCents:0},channels=[];
 for(const g of groups){
  if(!['wallet','debit','credit'].includes(g.channel)||seen.has(g.channel)||!nat(g.entries)||g.entries<1||
    !nat(g.lines)||g.lines<g.entries||g.lines>g.entries*20||!nat(g.units)||g.units<g.lines||g.units>g.lines*20||!nat(g.paid)||g.paid<g.entries||cents(g.paid)===null)return null;
  seen.add(g.channel);const row={channel:g.channel,entries:g.entries,lines:g.lines,units:g.units,paidCents:cents(g.paid)};
  channels.push(row);for(const k of Object.keys(totals)){totals[k]+=row[k];if(!nat(totals[k]))return null}
 }
 if(totals.entries!==r.verified||totals.lines>r.linesScanned)return null;
 return {schema:'xl5-original-online-retail-paid-v1',formal:true,readOnly:true,visibility:'owner',worldVersion:h.worldVersion,worldMs:h.worldMs,
  source:'original-virtual-catalogue-order-payment-lines',basis:'wall-clock-recorded-order-history-not-model-month',observedOrders:r.ordersScanned,verifiedOrders:r.verified,
  unresolvedOrders:r.ordersScanned-r.verified,purchasedLineEntitlements:totals.lines,purchasedUnitEntitlements:totals.units,
  paidCents:r.verified?totals.paidCents:null,channels,inventoryBasis:'ordered-item-entitlements-not-current-shelf-or-backpack-stock',
  sellerRevenueCents:null,merchantCostsCents:null,merchantProfitCents:null,valueAddedCents:null,gdpCents:null,geography:null,
  sellerSource:'no-linked-original-merchant-settlement-or-cost-book',state:r.verified?'recorded-sample-verified':'no-matched-payment-receipt'};
}
// Attach to the exact original regional receipt raw CTE (already capped).
// Original market transaction creates buyer purchase and seller sale:{version}
// once in the same version/time. They represent ONE transfer, not two sales.
export function extendPeerMarketReceiptSQL(original){
 const a="\n selected AS (SELECT * FROM typed UNION ALL SELECT * FROM farm UNION ALL SELECT * FROM housing),",
  b="'entries',entries,'amount',amount,'quantity',quantity)) FROM g) groups";
 if(typeof original!=='string'||original.split(a).length!==2||original.split(b).length!==2)return null;
 const cte=`
 peer_root AS MATERIALIZED (SELECT r.*,CASE WHEN json_valid(command) THEN command ELSE '{}' END obj FROM raw r CROSS JOIN cap CROSS JOIN s
 WHERE cap.ready AND r.actor<>'' AND r.world_ms BETWEEN s.epochAt AND s.worldMs
 AND r.version<=s.worldVersion AND r.version>CASE WHEN s.epochId='national-initial-world.formal.v2' THEN 2 ELSE 1 END AND typeof(r.delta)='integer'
 AND (r.command='sale' OR CASE WHEN json_valid(r.command) THEN json_extract(r.command,'$.type')='purchase' ELSE 0 END)),
 peer_buys AS MATERIALIZED (SELECT p.*,json_extract(obj,'$.sale') listing,json_extract(obj,'$.price') price,
 count(*) OVER(PARTITION BY version) versionUses,count(*) OVER(PARTITION BY json_extract(obj,'$.sale')) listingUses
 FROM peer_root p WHERE json_extract(obj,'$.type')='purchase'),
 peer_sellers AS MATERIALIZED (SELECT *,count(*) OVER(PARTITION BY version) versionUses FROM peer_root WHERE command='sale'),
 peer_valid AS MATERIALIZED (SELECT CASE WHEN p.world_ms>=s.currentStart THEN 'current' ELSE 'closed' END window,p.price
 FROM peer_buys p CROSS JOIN s JOIN peer_sellers r ON r.version=p.version AND r.world_ms=p.world_ms AND r.request_id='sale:'||p.version
 WHERE p.world_ms>=coalesce(s.closedStart,s.currentStart) AND p.versionUses=1 AND p.listingUses=1 AND r.versionUses=1 AND p.actor<>r.actor
 AND json_type(p.obj,'$.request')='text' AND json_extract(p.obj,'$.request')=p.request_id
 AND json_type(p.obj,'$.sale')='integer' AND p.listing>0 AND json_type(p.obj,'$.price')='integer'
 AND p.price BETWEEN 1 AND 90071992547409 AND p.delta=-p.price AND r.delta=p.price),
 peer_group AS (SELECT window,count(*) entries,total(price) turnover FROM peer_valid GROUP BY window),`;
 return original.replace(a,cte+a).replace(b,b+`,
 (SELECT count(*) FROM peer_buys CROSS JOIN s WHERE world_ms>=coalesce(s.closedStart,s.currentStart)) peerObservedBuys,
 (SELECT count(*) FROM peer_sellers CROSS JOIN s WHERE world_ms>=coalesce(s.closedStart,s.currentStart)) peerObservedCredits,
 (SELECT count(*) FROM peer_valid) peerVerified,
 (SELECT json_group_array(json_object('window',window,'entries',entries,'turnover',turnover)) FROM peer_group) peerGroups`);
}
export function buildPeerMarketEvidence(h,r){
 if(!scope(h)||r?.ready!==1||!nat(r.peerObservedBuys)||!nat(r.peerObservedCredits)||!nat(r.peerVerified)||
 r.peerVerified>r.peerObservedBuys||r.peerVerified>r.peerObservedCredits)return null;
 let groups;try{groups=JSON.parse(r.peerGroups)}catch{return null}
 if(!Array.isArray(groups)||groups.length>2)return null;
 const seen=new Set(),windows=[];let verified=0;
 for(const g of groups){
  if(!['current','closed'].includes(g.window)||seen.has(g.window)||!nat(g.entries)||!g.entries||!nat(g.turnover)||g.turnover<g.entries||cents(g.turnover)===null)return null;
  seen.add(g.window);verified+=g.entries;if(!nat(verified))return null;
  windows.push({window:g.window,matchedSales:g.entries,turnoverCents:cents(g.turnover),buyerDebitsCents:cents(g.turnover),sellerCreditsCents:cents(g.turnover)});
 }
 if(verified!==r.peerVerified)return null;
 return {schema:'xl5-formal-peer-market-paired-receipts-v1',formal:true,readOnly:true,visibility:'owner',source:'same-version-buyer-and-seller-receipts',
  worldVersion:h.worldVersion,worldMs:h.worldMs,basis:'elapsed-30-game-day-window',matchedSales:verified,observedBuyerReceipts:r.peerObservedBuys,
  observedSellerReceipts:r.peerObservedCredits,unmatchedBuyerReceipts:r.peerObservedBuys-verified,unmatchedSellerReceipts:r.peerObservedCredits-verified,windows,
  sellerProfitCents:null,costBasisCents:null,valueAddedCents:null,gdpCents:null,geography:null,
  coverage:verified?'matched-recorded-sample-not-full-market':'no-paired-observed-records-unknown-market-total'};
}
