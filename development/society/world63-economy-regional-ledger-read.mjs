// Owner-only regional evidence from pre-existing business books and receipts.
// No new writer, no identity exposure, no forecast promoted into GDP.
import {xl5BusinessPeriodSQL,xl5BookWindowMs} from './world63-economy-business-period-read.mjs';
const nat=v=>Number.isSafeInteger(v)&&v>=0;
const cents=v=>nat(v)&&Number.isSafeInteger(v*100)?v*100:null;
export const regionalLimit=16384;
export const regionalFirmLimit=2048;
export function periodBounds(h){
 if(!['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(h?.epochId)||
 ![h.epochAt,h.worldMs,h.worldVersion,h.tick].every(nat)||h.worldVersion<1||h.worldMs<h.epochAt)return null;
 const index=Math.floor((h.worldMs-h.epochAt)/xl5BookWindowMs),currentStart=h.epochAt+index*xl5BookWindowMs;
 return {index,currentStart,closedStart:index?currentStart-xl5BookWindowMs:null,closedEnd:index?currentStart:null,observedThrough:h.worldMs};
}
// Reuse original commercial registration + PNL conservation CTE exactly.
// The geography of a multi-site firm is city-level only.
export function xl5RegionalBusinessSQL(original){
 const query=xl5BusinessPeriodSQL(original);
 if(query===original)return null;
 const anchor="\n  SELECT (SELECT count(*) FROM firms) firms,";
 const field="FROM book_period_groups g) bookPeriodGroups";
 if(query.split(anchor).length!==2||query.split(field).length!==2)return null;
 const cte=`, book_region_groups AS (
 SELECT b.window,b.storage,
 CASE WHEN b.id LIKE 'firm:%' THEN json_extract(u.body,'$.city') END cityIndex,
 CASE WHEN b.id LIKE 'site:%' THEN p.city END cityId,
 count(*) entries,count(DISTINCT b.id) units,total(b.revenue) revenue,total(b.costs) costs,total(b.wages) wages
 FROM book_period_scope b JOIN units u ON u.id=b.id
 LEFT JOIN permits p ON b.id='site:'||p.door
 WHERE b.window IS NOT NULL GROUP BY b.window,b.storage,cityIndex,cityId)`;
 return query.replace(anchor,cte+anchor).replace(field,field+`,
 (SELECT json_group_array(json_object('window',g.window,'storage',g.storage,'cityIndex',g.cityIndex,'cityId',g.cityId,
 'entries',g.entries,'units',g.units,'revenue',g.revenue,'costs',g.costs,'wages',g.wages)) FROM book_region_groups g) bookRegionalGroups`);
}
const headSQL=`EXISTS(SELECT 1 FROM society_world w JOIN (SELECT request_id,world_ms FROM society_receipts
 WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e
 ON e.request_id=s.epochId AND e.world_ms=s.epochAt WHERE w.singleton=1 AND w.version=s.worldVersion AND json_extract(w.body,'$.now')=s.worldMs AND json_extract(w.body,'$.format')=2)`;
export function regionalReceiptQuery(h,limit=regionalLimit){
 const p=periodBounds(h);if(!p||!nat(limit)||limit<1||limit>regionalLimit)return null;
 const sql=`WITH s(epochId,epochAt,worldVersion,worldMs,currentStart,closedStart) AS (VALUES(?,?,?,?,?,?)),
 raw AS MATERIALIZED (SELECT actor,request_id,command,delta,version,world_ms FROM society_receipts LIMIT ${limit+1}),
 cap AS (SELECT count(*) scanned,count(*)<=${limit} AND ${headSQL} ready FROM raw CROSS JOIN s),
 rows AS MATERIALIZED (SELECT r.*,CASE WHEN r.world_ms>=s.currentStart THEN 'current' ELSE 'closed' END window,
 CASE WHEN json_valid(r.command) THEN r.command ELSE '{}' END obj
 FROM raw r CROSS JOIN cap CROSS JOIN s WHERE cap.ready AND r.actor<>'' AND r.world_ms BETWEEN s.epochAt AND s.worldMs
 AND r.version<=s.worldVersion AND r.version>CASE WHEN s.epochId='national-initial-world.formal.v2' THEN 2 ELSE 1 END
 AND r.world_ms>=coalesce(s.closedStart,s.currentStart) AND typeof(r.delta)='integer' AND r.delta BETWEEN -9007199254740991 AND 9007199254740991 AND r.delta<>0),
 typed AS MATERIALIZED (
 SELECT r.window,a.kind metric,json_extract(a.firm_old,'$.city') cityIndex,
 CASE WHEN a.kind='npc-rent' THEN (SELECT CASE WHEN count(DISTINCT u.district)=1 THEN min(u.district) END
 FROM world63_residential_unit_registration_v1 u
 WHERE u.epoch_id=p.epoch_id AND u.epoch_at=p.epoch_at AND u.world_version<=r.version
 AND u.city=json_extract(a.firm_old,'$.city') AND u.home_id=json_extract(a.actor_next,'$.lease.home')) END district,
 NULL product,abs(r.delta) amount,1 quantity
 FROM rows r CROSS JOIN s JOIN society_npc_economic_authorizations a ON a.principal_key=r.actor AND a.request_id=r.request_id
 JOIN society_npc_economic_principals p ON p.principal_key=a.principal_key AND p.epoch_id=s.epochId AND p.epoch_at=s.epochAt
 JOIN bank_accounts b ON b.npc_principal_key=p.principal_key AND b.user_id IS NULL
 WHERE r.command=a.kind AND a.delta=r.delta AND a.world_version=r.version-1 AND a.world_ms=r.world_ms
 AND p.actor_revision>a.actor_revision AND a.actor_revision>=0 AND p.created_world_ms<=r.world_ms
 AND ((a.kind='npc-wage' AND r.delta>0) OR (a.kind='npc-rent' AND r.delta<0))
 AND json_type(a.firm_old,'$.cash')='integer' AND json_type(a.firm_next,'$.cash')='integer'
 AND json_extract(a.firm_old,'$.cash')-json_extract(a.firm_next,'$.cash')=r.delta
 AND json_extract(a.firm_next,'$.cash')>=0
 AND json_type(a.firm_old,'$.city')='integer' AND json_extract(a.firm_old,'$.city') BETWEEN 0 AND 62),
 farm AS MATERIALIZED (
 SELECT window,CASE json_extract(obj,'$.op') WHEN 'deliver' THEN 'farm-buyback' ELSE 'farm-seed-purchase' END metric,
 json_extract(obj,'$.city') cityIndex,NULL district,json_extract(obj,'$.item') product,abs(delta) amount,
 CASE json_extract(obj,'$.op') WHEN 'deliver' THEN json_extract(obj,'$.quantity') ELSE 1 END quantity
 FROM rows WHERE json_extract(obj,'$.type')='produce' AND json_type(obj,'$.city')='integer' AND json_extract(obj,'$.city') BETWEEN 0 AND 62
 AND json_type(obj,'$.item')='text' AND length(json_extract(obj,'$.item')) BETWEEN 1 AND 80
 AND json_type(obj,'$.price')='integer' AND json_extract(obj,'$.price') BETWEEN 1 AND 100000000
 AND ((json_extract(obj,'$.op')='deliver' AND json_type(obj,'$.quantity')='integer'
 AND json_extract(obj,'$.quantity') BETWEEN 1 AND 20 AND delta=json_extract(obj,'$.price')*json_extract(obj,'$.quantity'))
 OR (json_extract(obj,'$.op')='plant' AND json_extract(obj,'$.source')='farm' AND delta=-json_extract(obj,'$.price')))),
 housing AS MATERIALIZED (
 SELECT window,'player-housing-rent' metric,NULL cityIndex,NULL district,NULL product,-delta amount,1 quantity
 FROM rows WHERE json_extract(obj,'$.type')='homeMarket' AND json_extract(obj,'$.op')='rent'
 AND delta<0 AND json_type(obj,'$.price')='integer' AND -delta=json_extract(obj,'$.price')),
 selected AS (SELECT * FROM typed UNION ALL SELECT * FROM farm UNION ALL SELECT * FROM housing),
 g AS (SELECT window,metric,cityIndex,district,product,count(*) entries,total(amount) amount,total(quantity) quantity
 FROM selected GROUP BY window,metric,cityIndex,district,product)
 SELECT (SELECT scanned FROM cap) scanned,(SELECT ready FROM cap) ready,
 (SELECT count(*) FROM rows) intervalMonetaryReceipts,
 (SELECT json_group_array(json_object('window',window,'metric',metric,'cityIndex',cityIndex,'district',district,'product',product,
 'entries',entries,'amount',amount,'quantity',quantity)) FROM g) groups`;
 return {sql,params:[h.epochId,h.epochAt,h.worldVersion,h.worldMs,p.currentStart,p.closedStart]};
}
export function regionalManufacturingQuery(h,limit=regionalFirmLimit){
 const p=periodBounds(h);if(!p||!nat(limit)||limit<1||limit>regionalFirmLimit)return null;
 const sql=`WITH s(epochId,epochAt,worldVersion,worldMs,currentStart,closedStart) AS (VALUES(?,?,?,?,?,?)),
 firms AS MATERIALIZED (SELECT entity_id,revision,body FROM society_entities WHERE kind='firms' LIMIT ${limit+1}),
 cap AS (SELECT count(*) scanned,count(*)<=${limit} AND ${headSQL} ready FROM firms CROSS JOIN s),
 raw AS MATERIALIZED (SELECT f.entity_id id,json_extract(f.body,'$.city') cityIndex,j.value r
 FROM firms f CROSS JOIN s CROSS JOIN cap JOIN json_each(f.body,'$.manufacturingEvidence') j
 WHERE cap.ready AND f.revision BETWEEN 1 AND s.worldVersion AND json_extract(f.body,'$.sector')=7
 AND json_type(f.body,'$.city')='integer' AND json_extract(f.body,'$.city') BETWEEN 0 AND 62
 AND json_type(f.body,'$.manufacturingEvidence')='array' AND json_array_length(f.body,'$.manufacturingEvidence')<=32
 AND j.type='object'),
 observed AS MATERIALIZED (SELECT *,json_extract(r,'$.operationId') op,
 CASE WHEN json_extract(r,'$.worldMs')>=s.currentStart THEN 'current' ELSE 'closed' END window
 FROM raw CROSS JOIN s WHERE json_extract(r,'$.schema')='world63-formal-manufacturing-receipt-v1'
 AND json_extract(r,'$.formal')=1 AND json_extract(r,'$.currency')='联邦币'
 AND json_type(r,'$.operationId')='text' AND length(json_extract(r,'$.operationId')) BETWEEN 1 AND 160
 AND CAST(json_extract(r,'$.firmId') AS TEXT)=id AND json_extract(r,'$.city')=cityIndex
 AND json_type(r,'$.worldMs')='integer' AND json_extract(r,'$.worldMs') BETWEEN coalesce(s.closedStart,s.currentStart) AND s.worldMs),
 uniqueRows AS (SELECT *,count(*) OVER(PARTITION BY op) occurrences FROM observed),
 valid AS MATERIALIZED (SELECT *,json_extract(r,'$.kind') kind FROM uniqueRows WHERE occurrences=1
 AND json_extract(r,'$.publicFee')=2 AND ((json_extract(r,'$.kind')='production'
 AND json_extract(r,'$.rawUsed')=1 AND json_extract(r,'$.output') IN (2,3) AND json_extract(r,'$.rawPurchase') IN (0,30)
 AND json_type(r,'$.wagePosted')='integer' AND json_extract(r,'$.wagePosted')>=0
 AND json_type(r,'$.wageEscrow')='integer' AND json_extract(r,'$.wageEscrow')>=0
 AND (json_extract(r,'$.wagePosted')=0 OR json_extract(r,'$.wageEscrow')=0)
 AND json_extract(r,'$.factoryCashDelta')=-(json_extract(r,'$.rawPurchase')+2+json_extract(r,'$.wagePosted')+json_extract(r,'$.wageEscrow')))
 OR (json_extract(r,'$.kind')='shipment' AND json_extract(r,'$.shipped')=1 AND json_extract(r,'$.salesRevenue')=30
 AND json_extract(r,'$.buyerCost')=32 AND json_extract(r,'$.buyerOutput') IN(2,3)))),
 g AS (SELECT window,cityIndex,kind,count(*) entries,total(json_extract(r,'$.publicFee')) fee,
 total(json_extract(r,'$.output')) output,total(json_extract(r,'$.rawUsed')) rawUsed,total(json_extract(r,'$.rawPurchase')) rawPurchase,
 total(json_extract(r,'$.shipped')) shipped,total(json_extract(r,'$.salesRevenue')) sales
 FROM valid GROUP BY window,cityIndex,kind)
 SELECT (SELECT scanned FROM cap) scanned,(SELECT ready FROM cap) ready,
 (SELECT count(*) FROM observed) observed,(SELECT count(*) FROM valid) verified,
 (SELECT json_group_array(json_object('window',window,'cityIndex',cityIndex,'kind',kind,'entries',entries,'fee',fee,'output',output,
 'rawUsed',rawUsed,'rawPurchase',rawPurchase,'shipped',shipped,'sales',sales)) FROM g) groups`;
 return {sql,params:[h.epochId,h.epochAt,h.worldVersion,h.worldMs,p.currentStart,p.closedStart]};
}
