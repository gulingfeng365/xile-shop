// Isolated evidence capture for one existing shop. This module never changes
// the balance, stock, economy time or finance policy.
export const isolatedMerchantBooks=Symbol('isolatedMerchantBooks');
export function beforeShop(env,s,uid,a){
 const configured=env[isolatedMerchantBooks];
 if(env.SOCIETY!=='sandbox'||a.type!=='shop'||!configured||a.firm!==configured.firm)return null;
 const f=s.firms[a.firm],p=s.people[uid];
 if(!Number.isInteger(a.firm)||a.firm<0||!f||!p||f.open!==true||
   !f.owner||f.owner!==configured.owner||f.owner===uid||
   !Number.isSafeInteger(f.cash)||f.cash<0||!Number.isSafeInteger(f.stock)||f.stock<1)
  throw new Error('merchant accounting scope not verified');
 const items=p.bag?.[f.sector]??0;
 if(!Number.isSafeInteger(items)||items<0)throw new Error('buyer goods state not verified');
 return {firm:a.firm,owner:f.owner,sector:f.sector,cash:f.cash,stock:f.stock,items};
}
export function observeShop(before,s,uid,a,delta,{now,version}){
 if(!before)return null;
 const f=s.firms[before.firm],afterItems=s.people[uid]?.bag?.[before.sector];
 if(!f||!Number.isSafeInteger(delta)||delta>=0||a.price!==-delta||
   !Number.isSafeInteger(f.cash)||f.cash-before.cash!==-delta||f.stock!==before.stock-1||
   f.sector!==before.sector||f.owner!==before.owner||afterItems!==before.items+1)
  throw new Error('merchant accounting reconciliation failed');
 return {actor:uid,request:a.request,now,version,firm:before.firm,owner:before.owner,sector:before.sector,
  amount:-delta,beforeCash:before.cash,afterCash:f.cash,beforeStock:before.stock,afterStock:f.stock,
  beforeItems:before.items,afterItems};
}
export function merchantEvidenceStatement(db,e){
 return db.prepare(`INSERT INTO society_merchant_sale_evidence
  VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(e.actor,e.request,e.firm,e.owner,e.sector,e.version,e.now,e.amount,
  e.beforeCash,e.afterCash,e.beforeStock,e.afterStock,e.beforeItems,e.afterItems);
}

// Scope is server-resolved existing UID; the current operating owner must
// also have owned the shop when the receipt posted. No customer IDs leak.
// No route binds directly to an unverified/request-supplied owner identity.
export async function readOwnMerchantSales(db,owner,firm,from,to){
 if(typeof owner!=='string'||!owner||!Number.isSafeInteger(firm)||firm<0||
  !Number.isSafeInteger(from)||from<0||!Number.isSafeInteger(to)||from>=to)return null;
 const r=await db.prepare(`SELECT f.entity_id AS firm, COALESCE(SUM(e.amount),0) AS amount, COUNT(e.actor) AS entries
  FROM society_entities f
  LEFT JOIN society_merchant_sale_evidence e ON e.firm=? AND e.owner=? AND e.world_ms>=? AND e.world_ms<?
  WHERE f.kind='firms' AND f.entity_id=? AND json_extract(f.body,'$.owner')=?
  GROUP BY f.entity_id`).bind(firm,owner,from,to,String(firm),owner).first();
 if(!r||!Number.isSafeInteger(r.amount)||r.amount<0||!Number.isSafeInteger(r.entries))return null;
 return {firm,from,to,basis:'posted-cash',currency:'FED',status:'partial',
  salesPostedSubtotal:r.entries? r.amount : null,salesEntries:r.entries,operatingCashNet:null};
}
