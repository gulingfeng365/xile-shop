// Synthetic SQLite inputs, with the same immutable batch, offer, budget
// and proposal triggers as the isolated employment review owner.
import {readFileSync} from 'node:fs';

export function installReview(db){
 db.exec(readFileSync(new URL('./world63-formal-employment-review-candidate.sql',import.meta.url),'utf8'));
}

export function holdReview(db,scope,{ordinal,cid,offerId='review-offer',funds={},siteId='reserved-site',shiftStart=scope.worldMs+10000,shiftEnd=scope.worldMs+20000}){
 const budget={budgetId:'review-budget',employerId:'review-employer',firmKey:'123',firmRevision:1,receipt:'budget-receipt',approvedAvailable:12,...funds};
 const offer={offerId,budgetId:budget.budgetId,siteId,shiftStart,shiftEnd,wageQuote:12,targetOrdinal:ordinal,targetCid:cid,
  roleKey:'base:0',sector:6,offerReceipt:'review-post',recruitmentReceipt:'review-demand',worksiteReceipt:'review-site'};
 const item={...offer,employerId:budget.employerId,firmKey:budget.firmKey,firmRevision:budget.firmRevision,budgetReceipt:budget.receipt,
  campaignId:'other-campaign',partitionId:'other-part',ordinal,cid,generation:1,reviewReceipt:'9'.repeat(64),originDistrict:'other-district',city:33};
 const summary={scope,originDistrict:item.originDistrict,city:item.city,counts:{'review-proposed':1},catalog:{budgets:[budget],offers:[offer]},proposals:[item]};
 db.prepare('INSERT INTO formal_employment_review_batch VALUES(?,?,?,?,?,?)')
  .run(item.campaignId,item.partitionId,ordinal,1,'c'.repeat(64),JSON.stringify(summary));
}
