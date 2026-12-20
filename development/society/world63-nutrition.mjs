// Official /api/nutrition for the owner-gated world63 entry. Same rules and
// receipts as the public site worker; no production writes beyond the caller's DB.
import {authorizeWorld63} from './world63-auth-entry.mjs';
import {hash} from './worker.mjs';

const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
const json=(data,status=200)=>Response.json(data,{status,headers});
const NUTRITION_MAX_QUANTITY=10;
const NUTRITION_DEFAULT=Object.freeze({satiation:65,thirst:35,updatedAt:null});
const NUTRITION_RULES=Object.freeze(Object.fromEntries(
 Object.entries({
  'red-fuji-apples':['food',13,-5],'bananas':['food',16,-2],'sugar-mandarins':['food',11,-7],
  'vine-tomatoes':['food',9,-6],'carrots':['food',11,-3],'crisp-cucumbers':['food',8,-8],
  'milk-toast':['food',17,2],'butter-croissants':['food',19,4],'red-bean-buns':['food',23,3],
  'whole-wheat-rolls':['food',19,3],'portuguese-egg-tarts':['food',16,3],'plain-yogurt':['food',14,-7],
  'cheese-slices':['food',12,2],'crunchy-peanut-butter':['food',17,5],'vanilla-ice-cream':['food',14,-3],
  'plain-soda-crackers':['food',12,6],'roasted-nori-crisps':['food',8,5],'snack':['food',14,6],
  'noodles':['food',31,-3],'tea':['drink',0,-24],'soda':['drink',3,-18],
  'unsweetened-oolong':['drink',0,-26],'whole-fresh-milk':['drink',12,-17],'unsweetened-soy-milk':['drink',9,-20]
 }).map(([id,[kind,satiationDelta,thirstDelta]])=>[id,Object.freeze({kind,satiationDelta,thirstDelta})])
));
const nutritionRequestId=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const nutritionProductId=/^[a-z0-9][a-z0-9-]{0,79}$/;
const NUTRITION_LATEST_SQL='SELECT satiation_after, thirst_after, created_at FROM nutrition_consumption WHERE user_id = ? ORDER BY seq DESC LIMIT 1';
const NUTRITION_CONSUME_SQL=`
WITH incoming(user_id, request_id, product_id, quantity, food_kind, ds, dt, now, session_hash) AS (
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
), eligible AS (
  SELECT r.*,
    COALESCE((SELECT n.satiation_after FROM nutrition_consumption n WHERE n.user_id = r.user_id ORDER BY n.seq DESC LIMIT 1), 65) AS previous_satiation,
    COALESCE((SELECT n.thirst_after FROM nutrition_consumption n WHERE n.user_id = r.user_id ORDER BY n.seq DESC LIMIT 1), 35) AS previous_thirst
  FROM incoming r
  WHERE EXISTS (
    SELECT 1 FROM sessions s WHERE s.token_hash = r.session_hash AND s.user_id = r.user_id AND s.expires_at > r.now
  )
  AND NOT EXISTS (
    SELECT 1 FROM nutrition_consumption n WHERE n.user_id = r.user_id AND n.request_id = r.request_id
  )
  AND COALESCE((
    SELECT SUM(i.quantity) FROM orders o JOIN order_items i ON i.order_id = o.id
    WHERE o.user_id = r.user_id AND i.product_id = r.product_id
  ), 0) - COALESCE((
    SELECT SUM(n.quantity) FROM nutrition_consumption n WHERE n.user_id = r.user_id AND n.product_id = r.product_id
  ), 0) >= r.quantity
), calculated AS (
  SELECT eligible.*,
    MAX(0, MIN(100, previous_satiation + ds * quantity)) AS next_satiation,
    MAX(0, MIN(100, previous_thirst + dt * quantity)) AS next_thirst
  FROM eligible
)
INSERT INTO nutrition_consumption (user_id, request_id, product_id, quantity, food_kind, satiation_delta, thirst_delta, satiation_after, thirst_after, created_at)
SELECT user_id, request_id, product_id, quantity, food_kind, next_satiation - previous_satiation, next_thirst - previous_thirst, next_satiation, next_thirst, now
FROM calculated WHERE 1
ON CONFLICT (user_id, request_id) DO NOTHING
RETURNING request_id, product_id, quantity, food_kind, satiation_delta, thirst_delta, satiation_after, thirst_after, created_at`;
const NUTRITION_REPLAY_SQL=`SELECT n.request_id, n.product_id, n.quantity, n.food_kind, n.satiation_delta, n.thirst_delta,
  n.satiation_after, n.thirst_after, n.created_at
  FROM nutrition_consumption n JOIN sessions s ON s.user_id = n.user_id
  WHERE n.user_id = ? AND n.request_id = ? AND s.token_hash = ? AND s.expires_at > ?`;
const NUTRITION_ACTIVE_SESSION_SQL='SELECT 1 AS active FROM sessions WHERE user_id = ? AND token_hash = ? AND expires_at > ?';

function nutritionSnapshot(row){
 return row?{satiation:row.satiation_after,thirst:row.thirst_after,updatedAt:row.created_at}:{...NUTRITION_DEFAULT};
}
function nutritionReceipt(row){
 return {productId:row.product_id,quantity:row.quantity,requestId:row.request_id,kind:row.food_kind,
  satiationDelta:row.satiation_delta,thirstDelta:row.thirst_delta,createdAt:row.created_at,statusAfter:nutritionSnapshot(row)};
}
function sessionToken(request){
 return request.headers.get('cookie')?.split(/;\s*/).find(c=>c.startsWith('__Host-xile_session='))?.slice(20)||'';
}

export async function world63Nutrition(request,env){
 const url=new URL(request.url);
 if(url.pathname!=='/api/nutrition')return null;
 if(!['GET','POST'].includes(request.method))return json({error:'请求方法不支持。'},405);
 const user=await authorizeWorld63(request,env);
 if(typeof user!=='string')return user;
 try{
  if(request.method==='GET'){
   const row=await env.XILE_DB.prepare(NUTRITION_LATEST_SQL).bind(user).first();
   return json({status:nutritionSnapshot(row),rules:NUTRITION_RULES,maxQuantity:NUTRITION_MAX_QUANTITY});
  }
  if(request.headers.get('origin')!==url.origin||(request.headers.get('content-type')||'').split(';',1)[0].trim().toLowerCase()!=='application/json')
   return json({error:'请在本站的全国地图操作。',code:'invalid_origin'},403);
  const body=await request.json().catch(()=>null);
  if(!body||typeof body!=='object'||Array.isArray(body))return json({error:'使用物品的请求无效。',code:'invalid_body'},400);
  const productId=body.productId;
  const requestId=typeof body.requestId==='string'?body.requestId.toLowerCase():'';
  const quantity=body.quantity===undefined?1:body.quantity;
  if(typeof productId!=='string'||!nutritionProductId.test(productId)||!nutritionRequestId.test(requestId)
     ||!Number.isSafeInteger(quantity)||quantity<1||quantity>NUTRITION_MAX_QUANTITY)
   return json({error:'商品编号、数量或请求编号无效。',code:'invalid_consumption'},400);
  const token=sessionToken(request);
  const tokenHash=token?await hash(token):'';
  const now=new Date().toISOString();
  const rule=NUTRITION_RULES[productId]||null;
  if(rule){
   const result=await env.XILE_DB.prepare(NUTRITION_CONSUME_SQL)
    .bind(user,requestId,productId,quantity,rule.kind,rule.satiationDelta,rule.thirstDelta,now,tokenHash).first();
   if(result)return json({status:nutritionSnapshot(result),consumption:nutritionReceipt(result),replayed:false},201);
  }
  const checkedAt=new Date().toISOString();
  const prior=await env.XILE_DB.prepare(NUTRITION_REPLAY_SQL).bind(user,requestId,tokenHash,checkedAt).first();
  if(prior){
   if(prior.product_id!==productId||prior.quantity!==quantity)
    return json({error:'此请求编号已用于另一项操作，请重新发起。',code:'request_conflict'},409);
   return json({status:nutritionSnapshot(prior),consumption:nutritionReceipt(prior),replayed:true});
  }
  const stillActive=await env.XILE_DB.prepare(NUTRITION_ACTIVE_SESSION_SQL).bind(user,tokenHash,checkedAt).first();
  if(!stillActive)return json({error:'请先登录，再使用食品或饮料。',code:'not_authenticated'},401);
  if(!rule)return json({error:'这件商品不能直接食用或饮用。',code:'not_consumable'},422);
  return json({error:'背包里没有足够数量。',code:'insufficient_inventory'},409);
 }catch{
  return json({error:'状态服务暂不可用，请稍后重试。',code:'nutrition_unavailable'},503);
 }
}
